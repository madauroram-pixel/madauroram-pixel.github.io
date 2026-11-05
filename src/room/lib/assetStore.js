// ---------------------------------------------------------------------------
// İçe aktarılan dosyaların (3B model, fotoğraf) deposu. localStorage bunlar için
// çok küçük, o yüzden tarayıcının IndexedDB'sine yazıyoruz.
//
// Kayıt: { id, kind: 'model' | 'image', name, main, files: { yol: Blob }, size }
// `main` asıl dosyanın yolu; .gltf + .bin + dokular gibi çok dosyalı modeller
// aynı kaydın `files` alanında birlikte durur.
//
// IndexedDB yoksa (bazı gizli pencereler) kayıtlar sadece bellekte tutulur.
// ---------------------------------------------------------------------------
const DB_NAME = 'odamiz-assets'
const STORE = 'assets'

const memory = new Map()
const urlCache = new Map()
let dbPromise = null

function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB yok'))
    const r = indexedDB.open(DB_NAME, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' })
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
    r.onblocked = () => reject(new Error('IndexedDB engellendi'))
  })
  return dbPromise
}

async function tx(mode, fn) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode)
    const req = fn(t.objectStore(STORE))
    t.oncomplete = () => resolve(req?.result)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  })
}

// İçerikten kimlik üret: aynı dosya iki kez yüklenirse tek kayıt olur.
async function contentId(files, main) {
  const names = Object.keys(files).sort()
  const summary = names.map((n) => n + ':' + files[n].size).join('|')
  let h = 2166136261
  for (let i = 0; i < summary.length; i++) {
    h ^= summary.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  const tail = (h >>> 0).toString(16).padStart(8, '0')
  if (globalThis.crypto?.subtle) {
    const bytes = await files[main].arrayBuffer()
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
    return hex.slice(0, 16) + tail
  }
  return files[main].size.toString(16) + tail // http üzerinde crypto.subtle olmayabilir
}

export async function putAsset({ kind, name, main, files }) {
  const id = await contentId(files, main)
  const size = Object.values(files).reduce((a, b) => a + b.size, 0)
  const rec = { id, kind, name, main, files, size, addedAt: Date.now() }
  memory.set(id, rec)
  try {
    await tx('readwrite', (s) => s.put(rec))
  } catch (e) {
    if (e?.name === 'QuotaExceededError') {
      throw new Error('Tarayıcıda yer kalmadı. Kullanılmayan modelleri silmeyi dene.')
    }
    console.warn('[odamız] dosya kalıcı kaydedilemedi, sadece bu oturumda duracak:', e)
  }
  return rec
}

export async function getAsset(id) {
  if (memory.has(id)) return memory.get(id)
  try {
    const rec = await tx('readonly', (s) => s.get(id))
    if (rec) memory.set(id, rec)
    return rec || null
  } catch (e) {
    return null
  }
}

export async function listAssets() {
  try {
    const all = await tx('readonly', (s) => s.getAll())
    const seen = new Set((all || []).map((r) => r.id))
    return [...(all || []), ...[...memory.values()].filter((r) => !seen.has(r.id))]
  } catch (e) {
    return [...memory.values()]
  }
}

export async function deleteAsset(id) {
  memory.delete(id)
  const url = urlCache.get(id)
  if (url) URL.revokeObjectURL(url)
  urlCache.delete(id)
  try {
    await tx('readwrite', (s) => s.delete(id))
  } catch (e) {
    /* zaten yok */
  }
}

export async function imageUrl(id) {
  if (urlCache.has(id)) return urlCache.get(id)
  const rec = await getAsset(id)
  if (!rec) return null
  const url = URL.createObjectURL(rec.files[rec.main])
  urlCache.set(id, url)
  return url
}

// Fotoğrafı makul boyuta küçültüp depoya koyar, "asset:<id>" döndürür.
export async function storeImage(source, name = 'foto', maxSize = 1600, quality = 0.88) {
  const blob = source instanceof Blob ? source : await (await fetch(source)).blob()
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(8, Math.round(bitmap.width * scale))
  canvas.height = Math.max(8, Math.round(bitmap.height * scale))
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  const small = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality))
  const rec = await putAsset({
    kind: 'image',
    name,
    main: 'image.jpg',
    files: { 'image.jpg': small },
  })
  return { ref: 'asset:' + rec.id, width: canvas.width, height: canvas.height }
}
