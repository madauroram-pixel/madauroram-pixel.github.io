// ---------------------------------------------------------------------------
// Kapılar: kanat menteşesinden döner, önündeki eşyaya değince durur.
//
// Kapı (plan.js içindeki swings): menteşe noktası x,z; kapalıyken kanadın
// uzandığı yön `shut`, açıldığı yön `into`; r kapı genişliği, max tam açık açı.
// Menteşe, kapının açıldığı odanın duvar yüzünde (fotoğraflardaki gibi).
// Açı derece: 0 kapalı.
// ---------------------------------------------------------------------------
import { boxDistance, obbDepth } from './obb'

export const LEAF_T = 0.042 // kanat kalınlığı
export const LEAF_GAP = 0.01 // kanat, boşluktan bu kadar dar
const RELIEF = 0.012 // kanadın kabartmalı aynaları
const HANDLE = { from: 0.17, to: 0.05, out: 0.042, y0: 0.85, y1: 1.05 } // kolun kanat ucundan uzaklığı, çıkıntısı, yüksekliği
const TOUCH = 0.003
// Bundan dar geçiş sorun sayılır: yan dönmeden geçilmiyor
export const DOOR_MIN = 0.6

const rad = (deg) => (deg * Math.PI) / 180

// Kanadın o açıda kapladığı yer
export function leafBox(s, deg, { from = 0, to = 0, out = 0 } = {}) {
  const c = Math.cos(rad(deg))
  const k = Math.sin(rad(deg))
  const dir = [s.shut[0] * c + s.into[0] * k, s.shut[1] * c + s.into[1] * k]
  const back = [-s.into[0] * c + s.shut[0] * k, -s.into[1] * c + s.shut[1] * k] // menteşe yüzünden kanadın içine
  const len = s.r - LEAF_GAP
  const a = from ? len - from : 0
  const b = len - to
  const mid = (a + b) / 2
  return {
    cx: s.x + dir[0] * mid + (back[0] * LEAF_T) / 2,
    cz: s.z + dir[1] * mid + (back[1] * LEAF_T) / 2,
    hx: (b - a) / 2,
    hz: LEAF_T / 2 + out,
    rot: Math.atan2(-dir[1], dir[0]),
  }
}

function hitDepth(s, deg, f) {
  const slab = obbDepth(leafBox(s, deg, { out: RELIEF }), f)
  if (f.y0 > HANDLE.y1 || f.y1 < HANDLE.y0) return slab
  return Math.max(slab, obbDepth(leafBox(s, deg, HANDLE), f))
}

// Kapı kapalıdan başlayıp kaç dereceye kadar açılır, neye dayanır?
// things: [{ id, name, f }]. Dönen: { deg, by } (by yoksa önü boş)
export function doorLimit(s, things) {
  const reach = s.r + 0.05
  const near = things.filter(({ f }) => f.y0 < s.h - 0.02 && f.y1 > 0.03 && boxDistance(f, s.x, s.z) < reach)
  if (!near.length) return { deg: s.max, by: null }
  const hit = (deg) => {
    let top = null
    near.forEach((t) => {
      const depth = hitDepth(s, deg, t.f)
      if (depth > TOUCH && (!top || depth > top.depth)) top = { t, depth }
    })
    return top
  }
  for (let deg = 0; deg <= s.max; deg++) {
    const at = hit(deg)
    if (!at) continue
    let lo = Math.max(0, deg - 1)
    let hi = deg
    for (let i = 0; i < 6 && deg; i++) {
      const mid = (lo + hi) / 2
      if (hit(mid)) hi = mid
      else lo = mid
    }
    return { deg: lo, by: isLimited(s, lo) ? { id: at.t.id, name: at.t.name } : null }
  }
  return { deg: s.max, by: null }
}

// O açıda kapıdan geçerken kalan açıklık: kanat ile karşı kasanın arası
export function doorClear(s, deg) {
  const jamb = [s.x + s.shut[0] * s.r, s.z + s.shut[1] * s.r]
  return Math.max(0, boxDistance(leafBox(s, deg), ...jamb))
}

export const isLimited = (s, deg) => deg < s.max - 0.5

// d: motorun doorStates() satırı
export function doorSentence(d) {
  if (!d.by) return d.label + ' sonuna kadar açılıyor.'
  if (d.limit < 4) return d.label + ' açılamıyor, önünde ' + d.by.name + ' var.'
  return d.label + ' ' + Math.round(d.limit) + '° açılıyor, arkasında ' + d.by.name + ' var. Geçiş ≈' + Math.round(d.clear * 100) + ' cm.'
}

// "73° açılır, geçiş ≈68 cm"
export const doorText = (deg, clear) => (deg < 4 ? 'açılamıyor' : Math.round(deg) + '° açılır, geçiş ≈' + Math.round(clear * 100) + ' cm')
