// ---------------------------------------------------------------------------
// Düzenler (konfigürasyonlar).
//
// Dört yer var:
//   1) Tarayıcı kayıtları : isimli düzenler, sadece bu tarayıcıda.
//   2) Dosya              : .zip dışa/içe aktarma. Zip'in içinde her şey var:
//                           config.json + kullanılan modeller ve fotoğraflar.
//   3) Repo               : src/room/configs/ içine atılan .zip dosyaları
//                           sayfada "Hazır düzenler" olarak listelenir.
//                           Adı "varsayilan.zip" olan, ilk açılışta yüklenir.
//   4) Bağlantı           : fotoğraf/model içermeyen düzen adresin içine sığar;
//                           açan kişiye yüklenir, sunucuya bir şey gitmez.
//                           Hazır düzenin kısa adresi #room&plan=<dosya adı>.
//
// Zip yapısı:
//   config.json
//   assets/<id>/<dosya yolu>
// ---------------------------------------------------------------------------
import { DEFAULT_ITEMS, DEFAULT_PLAN, DEFAULT_SETTINGS } from '../data/defaults'
import { getAsset, putAsset, storeImage } from './assetStore'
import { parseColor } from './color'
import { isLegacyPlan, migrateLegacy } from './plan'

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

// 30 m'den büyük duvar bozuk veridir; sayfayı kilitlemesin
const capNumbers = (v) =>
  typeof v === 'number' ? Math.min(30, Math.max(-30, v)) : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, capNumbers(x)])) : v
// Boyalar: tanınmayan renk varsayılana döner. roomDoor boşsa kapı ahşap kalır.
const cleanFinish = (f) =>
  Object.fromEntries(
    Object.entries(f).map(([k, v]) => [k, k === 'accentSide' || v === '' ? v : parseColor(v) || DEFAULT_PLAN.finish[k]])
  )
export const normalizePlan = (plan) => {
  const next = capNumbers(mergeShape(DEFAULT_PLAN, plan || {}))
  return { ...next, finish: cleanFinish(next.finish) }
}
export const normalizeSettings = (s) => ({ ...mergeShape(DEFAULT_SETTINGS, s || {}), view: 'orbit' })

const MAX_ITEMS = 400
const LIMIT = 60 // metre: bundan uzaktaki konum bozuk veridir
const bounded = (v, lo, hi, or) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)

// Dosya ya da bağlantıdan gelen ayarlar: yalnızca sayı, metin, açık/kapalı.
// Fotoğraf ancak depodan ya da gömülü olabilir; dış adrese istek atılmaz.
function cleanParams(params) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) return undefined
  const out = {}
  Object.entries(params).forEach(([k, v]) => {
    if (typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) < 1e4 : typeof v === 'boolean') out[k] = v
    else if (typeof v !== 'string') return
    else if (k === 'image') {
      if (v.startsWith('asset:') || v.startsWith('data:image/')) out[k] = v
    } else out[k] = v.slice(0, 300)
  })
  return out
}
function cleanLight(l) {
  if (!l || typeof l !== 'object') return undefined
  const out = { ...cleanParams(l) }
  if (typeof out.color === 'string' && !/^#[0-9a-f]{3,8}$/i.test(out.color)) delete out.color
  if ('intensity' in out) out.intensity = bounded(out.intensity, 0, 60, 4)
  if ('distance' in out) out.distance = bounded(out.distance, 0, 40, 6)
  return out
}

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
        i.pos.every((v) => Number.isFinite(v) && Math.abs(v) < LIMIT)
    )
    .slice(0, MAX_ITEMS)
    .map((i, n) => {
      const id = typeof i.id === 'string' && i.id && !seen.has(i.id) ? i.id : i.type + '-' + n
      seen.add(id)
      const it = {
        id,
        type: i.type,
        name: typeof i.name === 'string' ? i.name.slice(0, 120) : i.type,
        zone: typeof i.zone === 'string' ? i.zone : 'any',
        pos: [...i.pos],
        rot: bounded(i.rot, -3600, 3600, 0),
        scale: bounded(i.scale, 0.05, 20, 1),
      }
      const params = cleanParams(i.params)
      const light = cleanLight(i.light)
      if (params) it.params = params
      if (light) it.light = light
      if (i.hidden === true) it.hidden = true
      return it
    })
}

const isPoint = (p) => Array.isArray(p) && p.length === 3 && p.every((v) => Number.isFinite(v) && Math.abs(v) < LIMIT)
const cleanCamera = (c) => (c && isPoint(c.pos) && isPoint(c.target) ? { pos: [...c.pos], target: [...c.target] } : null)

export function normalizeConfig(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Geçerli bir düzen dosyası değil.')
  if (raw.format && raw.format !== CONFIG_FORMAT) throw new Error('Bu dosya Odamız düzeni değil.')
  if (!raw.items || !raw.plan) throw new Error('Dosyada plan ya da eşya bilgisi yok.')
  if ((raw.version || 1) > CONFIG_VERSION) {
    throw new Error('Bu düzen sayfanın daha yeni bir sürümüyle yapılmış.')
  }
  // Metreyle ölçmeden önceki düzenler yanlış bir odanın içinde duruyor: mimariyi
  // gerçek ölçüyle değiştir, eşyaları yeni duvarlara taşı.
  const legacy = isLegacyPlan(raw.plan)
  let plan = raw.plan
  let items = normalizeItems(raw.items)
  if (legacy) ({ plan, items } = migrateLegacy(raw.plan, items, DEFAULT_PLAN, DEFAULT_ITEMS))
  return {
    format: CONFIG_FORMAT,
    version: CONFIG_VERSION,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 120) : 'Düzen',
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null,
    migrated: legacy,
    plan: normalizePlan(plan),
    items,
    settings: normalizeSettings(raw.settings),
    custom: Array.isArray(raw.custom)
      ? raw.custom.filter((c) => c && typeof c.template === 'string').map((c) => ({ ...c, params: cleanParams(c.params) || {} }))
      : [],
    // eski kameranın baktığı yer artık başka bir yer
    camera: legacy ? null : cleanCamera(raw.camera),
  }
}

const LATE_PAINTS = ['ceiling', 'crown']

// Yerleşimin parmak izi: kaydedildikten sonra duvar ya da eşya değişti mi?
// Saat, ışık düğmesi gibi görünüm ayarları değişiklik sayılmaz.
export function fingerprint({ plan, items }) {
  // Sonradan eklenen boyalar ilk rengindeyken yazılmaz: eski kayıtlar durduk
  // yerde "değişti" görünmesin.
  const finish = plan?.finish && { ...plan.finish }
  LATE_PAINTS.forEach((k) => finish?.[k] === DEFAULT_PLAN.finish[k] && delete finish[k])
  const text = JSON.stringify([
    finish ? { ...plan, finish } : plan,
    items.map((i) => [i.id, i.type, i.name, i.pos, i.rot || 0, i.scale ?? 1, i.params || 0, !!i.hidden, i.light ? [i.light.color, i.light.intensity] : 0]),
  ])
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36) + '.' + text.length.toString(36)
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

// Kaydedilmemiş yerleşimin üstüne başka düzen gelince eskisi kaybolmasın
const AUTO = 'auto-'
const AUTO_KEEP = 3
export const isAutoSave = (s) => s.id.startsWith(AUTO)
export function autoBackup(config, thumb) {
  const list = readSaves()
  const autos = list.filter(isAutoSave).sort((a, b) => (b.config.savedAt || '').localeCompare(a.config.savedAt || ''))
  const keep = new Set(autos.slice(0, AUTO_KEEP - 1).map((s) => s.id))
  const rest = list.filter((s) => !isAutoSave(s) || keep.has(s.id))
  rest.push({ id: AUTO + Date.now().toString(36), thumb: thumb || null, config })
  writeSaves(rest)
}

// "Masa pencerede" varsa "Masa pencerede (2)"
export function freeName(name) {
  const taken = new Set(readSaves().map((s) => s.config.name))
  if (!taken.has(name)) return name
  const stem = name.replace(/ \(\d+\)$/, '')
  let n = 2
  while (taken.has(stem + ' (' + n + ')')) n++
  return stem + ' (' + n + ')'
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

// Verilen kimliklerin dosyalarını zip girdilerine çevir
async function packAssets(ids) {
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

  return { missing, assets, entries }
}

async function makeZip(entries, jsonName, json) {
  const { strToU8, zip } = await import('three/examples/jsm/libs/fflate.module.js')
  entries[jsonName] = [strToU8(JSON.stringify(json, null, 2)), { level: 6 }]
  return new Promise((resolve, reject) => {
    zip(entries, (err, out) => (err ? reject(err) : resolve(out)))
  })
}

export async function exportConfig(config, { includeLibrary = false } = {}) {
  const cfg = clone(config)
  await inlineImagesToAssets(cfg)
  const ids = usedAssetIds(cfg, includeLibrary)
  const { missing, assets, entries } = await packAssets(ids)
  cfg.custom = libraryFor(cfg, ids)
  const bytes = await makeZip(entries, 'config.json', { ...cfg, assets })
  return {
    blob: new Blob([bytes], { type: 'application/zip' }),
    fileName: safeName(cfg.name) + '.zip',
    size: bytes.length,
    assetCount: Object.keys(assets).length,
    missing,
  }
}

// Bütün kayıtlı düzenler tek dosyada: tarayıcı değişince ya da silinince lazım
const BACKUP_FORMAT = 'odamiz-yedek'
const BACKUP_FILE = 'yedek.json'
export async function exportAll() {
  const saves = clone(readSaves())
  const ids = new Set()
  for (const s of saves) {
    await inlineImagesToAssets(s.config)
    usedAssetIds(s.config, true).forEach((id) => ids.add(id))
  }
  const { missing, assets, entries } = await packAssets(ids)
  const bytes = await makeZip(entries, BACKUP_FILE, { format: BACKUP_FORMAT, version: 1, saves, assets })
  return {
    blob: new Blob([bytes], { type: 'application/zip' }),
    fileName: 'odamiz-yedek-' + new Date().toISOString().slice(0, 10) + '.zip',
    size: bytes.length,
    count: saves.length,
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
async function readZip(bytes) {
  const { strFromU8, unzip } = await import('three/examples/jsm/libs/fflate.module.js')
  const entries = await new Promise((resolve, reject) => {
    unzip(bytes, (err, out) => (err ? reject(err) : resolve(out)))
  })
  const find = (name) => Object.keys(entries).find((k) => k === name || k.endsWith('/' + name))
  const backupKey = find(BACKUP_FILE)
  const rootKey = backupKey || find('config.json')
  if (!rootKey) throw new Error('Zip içinde config.json yok. Bu bir Odamız düzeni mi?')
  const prefix = rootKey.slice(0, rootKey.lastIndexOf('/') + 1)
  const raw = JSON.parse(strFromU8(entries[rootKey]))
  const saves = backupKey && Array.isArray(raw.saves) ? raw.saves.filter((s) => s?.config) : null
  const cfgs = saves ? saves.map((s) => normalizeConfig(s.config)) : [normalizeConfig(raw)]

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
  cfgs.forEach((cfg) => {
    cfg.items.forEach((i) => fix(i.params))
    cfg.custom.forEach((c) => fix(c.params))
  })
  if (!saves) return cfgs[0]
  return {
    backup: cfgs.map((config, n) => ({
      id: typeof saves[n].id === 'string' ? saves[n].id : null,
      thumb: typeof saves[n].thumb === 'string' && saves[n].thumb.startsWith('data:image/') ? saves[n].thumb : null,
      config,
    })),
  }
}

// Yedekten dön: aynı kayıt zaten varsa dokunma, farklıysa yanına ekle
export function restoreBackup(entries) {
  const list = readSaves()
  let added = 0
  entries.forEach((e, n) => {
    const same = list.find((s) => s.id === e.id)
    if (same && same.config.savedAt === e.config.savedAt) return
    const id = e.id && !same ? e.id : 'save-' + Date.now().toString(36) + n
    list.push({ id, thumb: e.thumb, config: e.config })
    added++
  })
  writeSaves(list)
  return added
}

// ------------------------------------------------------------- bağlantı
// Varsayılanla aynı olan her şey atılır, kalanı sıkıştırılıp adrese yazılır.
const LINK_KEY = 'd'
function diff(base, value) {
  if (base === null || typeof base !== 'object' || Array.isArray(base)) return JSON.stringify(base) === JSON.stringify(value) ? undefined : value
  const out = {}
  Object.keys(base).forEach((k) => {
    const v = value ? diff(base[k], value[k]) : undefined
    if (v !== undefined) out[k] = v
  })
  return Object.keys(out).length ? out : undefined
}
const defaults = new Map(DEFAULT_ITEMS.map((i) => [i.id, i]))

export const canLink = (cfg) => usedAssetIds(cfg).size === 0 && !cfg.items.some((i) => i.params?.image)

export async function configToLink(cfg) {
  if (!canLink(cfg)) throw new Error('Bu düzende fotoğraf ya da 3B model var, bağlantıya sığmaz. Zip olarak paylaş.')
  const small = {
    v: CONFIG_VERSION,
    n: cfg.name,
    p: diff(DEFAULT_PLAN, cfg.plan),
    s: diff(DEFAULT_SETTINGS, cfg.settings),
    c: cfg.camera || undefined,
    i: cfg.items.map((i) => {
      const d = defaults.get(i.id)
      if (d && fingerprint({ plan: 0, items: [d] }) === fingerprint({ plan: 0, items: [i] })) return i.id
      const { zone, scale, rot, ...rest } = i
      return { ...rest, ...(zone !== 'room' && { zone }), ...(scale !== 1 && { scale }), ...(rot && { rot }) }
    }),
  }
  const { strToU8, deflateSync } = await import('three/examples/jsm/libs/fflate.module.js')
  const bytes = deflateSync(strToU8(JSON.stringify(small)), { level: 9 })
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  const code = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return window.location.origin + window.location.pathname + '#room&' + LINK_KEY + '=' + code
}

const LINK_MAX = 60000
export const linkCode = (hash) => hash.match(new RegExp('[&?]' + LINK_KEY + '=([A-Za-z0-9_-]+)'))?.[1] || null

export async function configFromLink(code) {
  const bad = new Error('Bağlantı bozuk ya da yarım kopyalanmış.')
  if (code.length > LINK_MAX) throw bad
  let small
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    const { strFromU8, inflateSync } = await import('three/examples/jsm/libs/fflate.module.js')
    // sabit boy: küçücük bir bağlantı açılınca belleği dolduramasın
    const out = inflateSync(Uint8Array.from(bin, (c) => c.charCodeAt(0)), { out: new Uint8Array(1 << 20) })
    small = JSON.parse(strFromU8(out))
  } catch (e) {
    throw bad
  }
  if (!small || !Array.isArray(small.i)) throw bad
  return normalizeConfig({
    format: CONFIG_FORMAT,
    version: small.v,
    name: small.n,
    plan: { ...normalizePlan(small.p), rev: DEFAULT_PLAN.rev },
    settings: normalizeSettings({ ...DEFAULT_SETTINGS, ...small.s }),
    camera: small.c,
    items: small.i.map((i) => (typeof i === 'string' ? clone(defaults.get(i) || null) : { zone: 'room', scale: 1, rot: 0, ...i })).filter(Boolean),
  })
}

async function configFromBytes(bytes) {
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b
  if (isZip) return readZip(bytes)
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
  return names.some((n) => /(^|\/)(config|yedek)\.json$/.test(n))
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
// aynı adlı .txt kısa açıklama, .jpg küçük resim (ikisi de isteğe bağlı)
const repoNotes = import.meta.glob('../configs/*.txt', { eager: true, query: '?raw', import: 'default' })
const repoThumbs = import.meta.glob('../configs/*.jpg', { eager: true, query: '?url', import: 'default' })

export const repoConfigs = Object.entries(repoFiles)
  .map(([path, url]) => {
    const file = path.split('/').pop()
    const stem = file.replace(/\.[^.]+$/, '')
    return {
      id: stem,
      file,
      url,
      name: repoNames[path] || stem.replace(/[-_]+/g, ' '),
      about: (repoNotes['../configs/' + stem + '.txt'] || '').trim(),
      thumb: repoThumbs['../configs/' + stem + '.jpg'] || null,
      isDefault: stem.toLowerCase() === 'varsayilan',
    }
  })
  // üzerinde çalıştığımız planlar (plan-1, plan-2...) en üstte
  .sort((a, b) => b.id.startsWith('plan-') - a.id.startsWith('plan-') || a.name.localeCompare(b.name, 'tr'))

// Hazır düzenin kısa adresi: düzen güncellenince aynı bağlantı yeni halini açar
export const planLink = (id) => window.location.origin + window.location.pathname + '#room&plan=' + id
export const linkedPlan = (hash) => {
  const id = hash.match(/[&?]plan=([\w-]+)/)?.[1]
  return id ? repoConfigs.find((c) => c.id === id.toLowerCase()) || { missing: id } : null
}

export async function loadRepoConfig(entry) {
  const res = await fetch(entry.url)
  if (!res.ok) throw new Error('Düzen indirilemedi: ' + entry.file)
  return configFromBytes(new Uint8Array(await res.arrayBuffer()))
}
