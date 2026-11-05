// ---------------------------------------------------------------------------
// Eşya üreticilerinin ortak parçaları.
// ---------------------------------------------------------------------------
import * as THREE from 'three'

// --------------------------------------------------------------- helpers
export const mesh = (geo, mat, cast = true, rec = true) => {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = cast
  m.receiveShadow = rec
  return m
}
export const B = (w, h, d, mat, cast = true, rec = true) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, cast, rec)
export const CYL = (rt, rb, h, mat, seg = 20, cast = true) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, cast, true)
export const at = (m, x, y, z) => {
  m.position.set(x, y, z)
  return m
}
// Düz renkli materyaller paylaşılır, böylece parçaları birleştirilebilir.
// Dokulu, saydam ya da lamba gibi parlayanlar eşyaya özel kalır.
const stdCache = new Map()
export const std = (o) => {
  if (o.map || o.emissive !== undefined || o.transparent) return new THREE.MeshStandardMaterial(o)
  const key = JSON.stringify(o)
  if (!stdCache.has(key)) stdCache.set(key, new THREE.MeshStandardMaterial(o))
  return stdCache.get(key)
}

export function roundedBoxGeo(w, h, d, r = 0.05) {
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)
  const s = new THREE.Shape()
  const W = w / 2 - rr
  const H = h / 2 - rr
  s.moveTo(-W, -H - rr)
  s.lineTo(W, -H - rr)
  s.quadraticCurveTo(W + rr, -H - rr, W + rr, -H)
  s.lineTo(W + rr, H)
  s.quadraticCurveTo(W + rr, H + rr, W, H + rr)
  s.lineTo(-W, H + rr)
  s.quadraticCurveTo(-W - rr, H + rr, -W - rr, H)
  s.lineTo(-W - rr, -H)
  s.quadraticCurveTo(-W - rr, -H - rr, -W, -H - rr)
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.002, d - rr * 2),
    bevelEnabled: true,
    bevelSize: rr,
    bevelThickness: rr,
    bevelSegments: 3,
    curveSegments: 5,
  })
  geo.center()
  return geo
}
// Dikkat: pah dışa doğru eklendiği için genişlik ve yükseklik 2r kadar büyük çıkar.
export const RB = (w, h, d, r, mat, cast = true, rec = true) => mesh(roundedBoxGeo(w, h, d, r), mat, cast, rec)

// Dört kenar çıtası: resim çerçeveleri için
export function frameBars(g, w, h, fw, depth, mat) {
  ;[
    [w + fw * 2, fw, 0, h / 2 + fw / 2],
    [w + fw * 2, fw, 0, -h / 2 - fw / 2],
    [fw, h, -w / 2 - fw / 2, 0],
    [fw, h, w / 2 + fw / 2, 0],
  ].forEach(([bw, bh, bx, by]) => g.add(at(B(bw, bh, depth, mat), bx, by, 0)))
}

// Kıvrımlı kumaş. tie varsa o yükseklikte toplanır (perde bağı):
// anchor = -1 sol kenar, 1 sağ kenar sabit kalır.
export function fabricPanel(w, h, mat, { folds = 6, amp = 0.04, tie = null, pinch = 0.45, anchor = 0 } = {}) {
  const segY = tie === null ? 2 : 24
  const geo = new THREE.PlaneGeometry(w, h, folds * 4, segY)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i) + h / 2 // 0 = alt
    let nx = x
    let a = amp
    if (tie !== null) {
      const dist = Math.abs(y - tie) / (y > tie ? h - tie : tie)
      const squeeze = pinch + (1 - pinch) * Math.pow(dist, y > tie ? 1.4 : 2.2)
      const pivot = (anchor * w) / 2
      nx = pivot + (x - pivot) * squeeze
      a = amp * (1.5 - squeeze * 0.5)
    }
    p.setX(i, nx)
    p.setZ(i, Math.sin((x / w) * Math.PI * 2 * folds) * a)
  }
  geo.computeVertexNormals()
  return mesh(geo, mat, true, true)
}

