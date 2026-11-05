// ---------------------------------------------------------------------------
// Düzenler (konfigürasyonlar).
//
// Üç yer var:
//   1) Tarayıcı kayıtları : isimli düzenler, sadece bu tarayıcıda.
//   2) Dosya              : .zip dışa/içe aktarma. Zip'in içinde her şey var:
//                           config.json + kullanılan modeller ve fotoğraflar.
//   3) Repo               : src/room/configs/ içine atılan .zip dosyaları
//                           sayfada "Hazır düzenler" olarak listelenir.
//                           Adı "varsayilan.zip" olan, ilk açılışta yüklenir.
//
// Zip yapısı:
//   config.json
//   assets/<id>/<dosya yolu>
// ---------------------------------------------------------------------------
import { DEFAULT_PLAN, DEFAULT_SETTINGS } from '../data/defaults'
import { getAsset, putAsset, storeImage } from './assetStore'

export const CONFIG_FORMAT = 'odamiz-config'
export const CONFIG_VERSION = 1

const SAVES_KEY = 'odamiz_saves_v1'
const clone = (o) => JSON.parse(JSON.stringify(o))

// GitHub tek dosyada 100 MB'ı reddeder, 50 MB'ta uyarır.
export const REPO_WARN_BYTES = 50 * 1024 * 1024
export const REPO_LIMIT_BYTES = 100 * 1024 * 1024

// ------------------------------------------------------------- doğrulama
// Dış dosyadan gelen veriyi sahneye vermeden önce şekline bak: varsayılanın
// sayısal alanı sayı olmalı, bilinmeyen alanlar atılır.
function mergeShape(base, input) {
  if (base === null || typeof base !== 'object' || Array.isArray(base)) {
    if (typeof base === 'number') return Number.isFinite(input) ? input : base
    if (typeof base === 'boolean') return typeof input === 'boolean' ? input : base
    if (typeof base === 'string') return typeof input === 'string' ? input : base
    return base
  }
  const out = {}
  Object.keys(base).forEach((k) => {
    out[k] = mergeShape(base[k], input && typeof input === 'object' ? input[k] : undefined)
  })
  return out
}

export const normalizePlan = (plan) => mergeShape(DEFAULT_PLAN, plan || {})
export const normalizeSettings = (s) => ({ ...mergeShape(DEFAULT_SETTINGS, s || {}), view: 'orbit' })

function normalizeItems(items) {
  if (!Array.isArray(items)) throw new Error('Dosyada eşya listesi yok.')
  const seen = new Set()
  return items
    .filter(
      (i) =>
        i &&
        typeof i.type === 'string' &&
        Array.isArray(i.pos) &&
        i.pos.length === 3 &&
        i.pos.every(Number.isFinite)
    )
    .map((i, n) => {
      const id = typeof i.id === 'string' && i.id && !seen.has(i.id) ? i.id : i.type + '-' + n
      seen.add(id)
      return { ...i, id, rot: Number.isFinite(i.rot) ? i.rot : 0, scale: Number.isFinite(i.scale) ? i.scale : 1 }
    })
}

export function normalizeConfig(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Geçerli bir düzen dosyası değil.')
  if (raw.format && raw.format !== CONFIG_FORMAT) throw new Error('Bu dosya Odamız düzeni değil.')
  if (!raw.items || !raw.plan) throw new Error('Dosyada plan ya da eşya bilgisi yok.')
  if ((raw.version || 1) > CONFIG_VERSION) {
    throw new Error('Bu düzen sayfanın daha yeni bir sürümüyle yapılmış.')
  }
  return {
    format: CONFIG_FORMAT,
    version: CONFIG_VERSION,
    name: typeof raw.name === 'string' ? raw.name : 'Düzen',
    savedAt: raw.savedAt || null,
    plan: normalizePlan(raw.plan),
    items: normalizeItems(raw.items),
    settings: normalizeSettings(raw.settings),
    custom: Array.isArray(raw.custom) ? raw.custom.filter((c) => c && c.template) : [],
    camera: raw.camera || null,
  }
}

// O anki durumun tam kopyası
export function snapshot(layout, name, camera) {
  return {
    format: CONFIG_FORMAT,
    version: CONFIG_VERSION,
    name,
    savedAt: new Date().toISOString(),
    plan: clone(layout.plan),
    items: clone(layout.items),
    settings: { ...clone(layout.settings), view: 'orbit' },
    custom: clone(layout.custom || []),
    camera: camera || null,
  }
}

// ------------------------------------------------------- kullanılan dosyalar
const paramRefs = (params) => {
  const ids = []
  if (params?.assetId) ids.push(params.assetId)
  if (typeof params?.image === 'string' && params.image.startsWith('asset:')) {
    ids.push(params.image.slice(6))
  }
  return ids
}

export function usedAssetIds(cfg, includeLibrary = false) {
  const ids = new Set()
  cfg.items.forEach((i) => paramRefs(i.params).forEach((id) => ids.add(id)))
  if (includeLibrary) cfg.custom.forEach((c) => paramRefs(c.params).forEach((id) => ids.add(id)))
  return ids
}

// Eski kayıtlarda fotoğraflar metin olarak (data:) gömülü olabilir.
async function inlineImagesToAssets(cfg) {
  const fix = async (params) => {
    if (typeof params?.image === 'string' && params.image.startsWith('data:')) {
      params.image = (await storeImage(params.image, 'foto')).ref
    }
  }
  for (const i of cfg.items) await fix(i.params)
  for (const c of cfg.custom) await fix(c.params)
}

// Dışa aktarılan dosyada kütüphane: kullanılanlar + (istenirse) geri kalanı.
function libraryFor(cfg, ids) {
  return cfg.custom.filter((c) => paramRefs(c.params).every((id) => ids.has(id)))
}

// ------------------------------------------------------ tarayıcı kayıtları
function readSaves() {
  try {
    const list = JSON.parse(localStorage.getItem(SAVES_KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch (e) {
    return []
  }
}

function writeSaves(list) {
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(list))
  } catch (e) {
    throw new Error('Tarayıcı kayıt alanı doldu. Eski düzenleri silmeyi dene.')
  }
}

export const listSaves = () =>
  readSaves().sort((a, b) => (b.config.savedAt || '').localeCompare(a.config.savedAt || ''))

export function saveConfig(config, thumb, id) {
  const list = readSaves()
  const saveId = id || 'save-' + Date.now().toString(36)
  const entry = { id: saveId, thumb: thumb || null, config }
  const at = list.findIndex((s) => s.id === saveId)
  if (at >= 0) list[at] = entry
  else list.push(entry)
  writeSaves(list)
  return saveId
}

export function deleteSave(id) {
  writeSaves(readSaves().filter((s) => s.id !== id))
}

export function renameSave(id, name) {
  const list = readSaves()
  const s = list.find((x) => x.id === id)
  if (s) {
    s.config.name = name
    writeSaves(list)
  }
}

// ---------------------------------------------------------------- dışa aktar
const safeName = (name) =>
  (name || 'duzen')
    .toLowerCase()
    .replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'duzen'

export async function exportConfig(config, { includeLibrary = false } = {}) {
  const cfg = clone(config)
  await inlineImagesToAssets(cfg)
  const ids = usedAssetIds(cfg, includeLibrary)
  const missing = []
  const assets = {}
  const entries = {}

  for (const id of ids) {
    const rec = await getAsset(id)
    if (!rec) {
      missing.push(id)
      continue
    }
    assets[id] = {
      kind: rec.kind,
      name: rec.name,
      main: rec.main,
      files: Object.keys(rec.files),
    }
    for (const [path, blob] of Object.entries(rec.files)) {
      // sıkıştırılmış formatları tekrar sıkıştırmak zaman kaybı
      const level = /\.(jpe?g|png|webp|glb|ktx2|zip)$/i.test(path) ? 0 : 6
      entries['assets/' + id + '/' + path] = [new Uint8Array(await blob.arrayBuffer()), { level }]
    }
  }

  cfg.custom = libraryFor(cfg, ids)
  const { strToU8, zip } = await import('three/examples/jsm/libs/fflate.module.js')
  entries['config.json'] = [strToU8(JSON.stringify({ ...cfg, assets }, null, 2)), { level: 6 }]
  const bytes = await new Promise((resolve, reject) => {
    zip(entries, (err, out) => (err ? reject(err) : resolve(out)))
  })
  return {
    blob: new Blob([bytes], { type: 'application/zip' }),
    fileName: safeName(cfg.name) + '.zip',
    size: bytes.length,
    assetCount: Object.keys(assets).length,
    missing,
  }
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

// ---------------------------------------------------------------- içe aktar
async function configFromZip(bytes) {
  const { strFromU8, unzip } = await import('three/examples/jsm/libs/fflate.module.js')
  const entries = await new Promise((resolve, reject) => {
    unzip(bytes, (err, out) => (err ? reject(err) : resolve(out)))
  })
  const rootKey = Object.keys(entries).find((k) => k === 'config.json' || k.endsWith('/config.json'))
  if (!rootKey) throw new Error('Zip içinde config.json yok. Bu bir Odamız düzeni mi?')
  const prefix = rootKey.slice(0, -'config.json'.length)
  const raw = JSON.parse(strFromU8(entries[rootKey]))
  const cfg = normalizeConfig(raw)

  // zip'teki dosyaları yeniden depoya yaz; kimlik içerikten üretildiği için
  // düzendeki referansları yeni kimliğe çevirmek gerekebilir
  const remap = new Map()
  for (const [id, meta] of Object.entries(raw.assets || {})) {
    if (!meta || !Array.isArray(meta.files) || typeof meta.main !== 'string') continue
    const files = {}
    meta.files.forEach((path) => {
      const data = entries[prefix + 'assets/' + id + '/' + path]
      if (data) files[path] = new Blob([data])
    })
    if (!files[meta.main]) continue
    const rec = await putAsset({
      kind: meta.kind === 'image' ? 'image' : 'model',
      name: String(meta.name || 'dosya'),
      main: meta.main,
      files,
    })
    remap.set(id, rec.id)
  }
  const fix = (params) => {
    if (!params) return
    if (remap.has(params.assetId)) params.assetId = remap.get(params.assetId)
    if (typeof params.image === 'string' && params.image.startsWith('asset:')) {
      const next = remap.get(params.image.slice(6))
      if (next) params.image = 'asset:' + next
    }
  }
  cfg.items.forEach((i) => fix(i.params))
  cfg.custom.forEach((c) => fix(c.params))
  return cfg
}

async function configFromBytes(bytes) {
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b
  if (isZip) return configFromZip(bytes)
  let raw
  try {
    raw = JSON.parse(new TextDecoder().decode(bytes))
  } catch (e) {
    throw new Error('Dosya okunamadı: geçerli bir .zip ya da .json düzeni değil.')
  }
  return normalizeConfig(raw)
}

// Bırakılan zip bir düzen mi yoksa model arşivi mi?
export async function isConfigFile(file) {
  if (/\.json$/i.test(file.name)) return true
  if (!/\.zip$/i.test(file.name)) return false
  const { unzipSync } = await import('three/examples/jsm/libs/fflate.module.js')
  const names = []
  unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      names.push(f.name)
      return false
    },
  })
  return names.some((n) => n === 'config.json' || n.endsWith('/config.json'))
}

export async function importConfigFile(file) {
  return configFromBytes(new Uint8Array(await file.arrayBuffer()))
}

// Düzendeki dosyaların bu tarayıcıda olup olmadığını kontrol et
export async function missingAssets(cfg) {
  const out = []
  for (const id of usedAssetIds(cfg)) {
    if (!(await getAsset(id))) out.push(id)
  }
  return out
}

// ----------------------------------------------------------- repo düzenleri
const repoFiles = import.meta.glob('../configs/*.{zip,json}', {
  eager: true,
  query: '?url',
  import: 'default',
})

// .json düzenlerin görünen adı dosyanın içinden gelir (Türkçe karakterli olabilsin)
const repoNames = import.meta.glob('../configs/*.json', { eager: true, import: 'name' })

export const repoConfigs = Object.entries(repoFiles)
  .map(([path, url]) => {
    const file = path.split('/').pop()
    const stem = file.replace(/\.[^.]+$/, '')
    return {
      id: stem,
      file,
      url,
      name: repoNames[path] || stem.replace(/[-_]+/g, ' '),
      isDefault: stem.toLowerCase() === 'varsayilan',
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'tr'))

export async function loadRepoConfig(entry) {
  const res = await fetch(entry.url)
  if (!res.ok) throw new Error('Düzen indirilemedi: ' + entry.file)
  return configFromBytes(new Uint8Array(await res.arrayBuffer()))
}
