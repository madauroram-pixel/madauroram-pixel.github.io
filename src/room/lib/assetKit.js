// ---------------------------------------------------------------------------
// Eşya üreticilerinin ortak parçaları.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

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

// Pürüzsüz köşeli kutu; sonuç tam w × h × d. UV metre cinsinden, böylece kumaş
// dokusu her parçada aynı boyda görünür.
export function roundedBoxGeo(w, h, d, r = 0.05) {
  const rr = Math.min(r, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005)
  const geo = new RoundedBoxGeometry(w, h, d, 3, rr)
  const uv = geo.attributes.uv
  const per = uv.count / 6
  const size = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ]
  for (let i = 0; i < uv.count; i++) {
    const [su, sv] = size[Math.floor(i / per)]
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
  }
  geo.clearGroups()
  return geo
}

// Dolgun yastık: ortası şişkin, kenarları dikişe doğru incelen iki yüz
export function pillowGeo(w, h, t, n = 14) {
  const pos = []
  const uv = []
  const idx = []
  for (const side of [1, -1]) {
    const base = pos.length / 3
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1
        const v = (j / n) * 2 - 1
        const puff = Math.pow((1 - Math.pow(Math.abs(u), 5)) * (1 - Math.pow(Math.abs(v), 5)), 0.55)
        pos.push(
          u * (w / 2) * (1 - 0.045 * (1 - v * v)),
          v * (h / 2) * (1 - 0.045 * (1 - u * u)),
          side * (t / 2) * puff
        )
        uv.push(i / n, j / n)
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = base + j * (n + 1) + i
        const c = a + n + 1
        if (side > 0) idx.push(a, a + 1, c, a + 1, c + 1, c)
        else idx.push(a, c, a + 1, a + 1, c, c + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export const PILLOW = (w, h, t, mat) => mesh(pillowGeo(w, h, t), mat)

// Yatağın üstüne serilmiş yorgan: üstte kapitone kabarıklık, yanlardan ve ayak
// ucundan sarkar. Orijin üst yüzeyin ortası; w × l örtülen yüzey.
export function drapeGeo(w, l, { side = 0.2, foot = 0.2, puff = 0.018, cell = 0.17, seed = 1 } = {}) {
  const nx = 48
  const nz = 64
  const r = 0.05
  // s: yüzey boyunca uzaklık -> [yatay, düşey]; kenarda yarıçap r ile kıvrılır
  const bend = (over) => {
    if (over <= 0) return [over, 0]
    const arc = (Math.PI / 2) * r
    if (over < arc) return [Math.sin(over / r) * r, -(1 - Math.cos(over / r)) * r]
    return [r, -r - (over - arc)]
  }
  const pos = []
  const uv = []
  const idx = []
  const hw = w / 2 - r
  const S = hw + (Math.PI / 2) * r + side
  const hl = l / 2 - (foot ? r : 0)
  const L = l / 2 + hl + (foot ? (Math.PI / 2) * r + foot : 0)
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const s = (i / nx) * 2 * S - S
      const q = (j / nz) * L
      const [bx, by] = bend(Math.abs(s) - hw)
      const [bz, bzY] = bend(q - l / 2 - hl)
      const x = Math.sign(s) * (hw + bx)
      const z = hl + bz
      const drop = Math.min(by, bzY)
      // kapitone: dikişlerde çöken, arada kabaran yumuşak kareler
      const a = Math.abs(Math.sin((s / cell) * Math.PI + Math.sin(q * 5 + seed) * 0.5))
      const b = Math.abs(Math.sin((q / cell) * Math.PI + Math.sin(s * 6 + seed) * 0.5))
      const p = puff * Math.pow(a * b, 0.45) + puff * 0.5 * Math.sin(s * 9 + q * 7 + seed)
      const onSide = Math.min(1, Math.max(0, -drop / 0.1))
      const wave = Math.sin(q * 17 + seed) * 0.012 * onSide
      pos.push(
        x + Math.sign(s) * onSide * (by < 0 ? p + wave : 0),
        drop + p * (1 - onSide),
        z + onSide * (bzY < 0 ? p + Math.sin(s * 15) * 0.01 : 0)
      )
      uv.push(s, -q)
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i
      const c = a + nx + 1
      idx.push(a, c, a + 1, a + 1, c, c + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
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

// Kapalı halkalar arasında yüzey: küvet ve lavabo çanağı. rings: [{ y, pts:[[x,z]..] }]
// yukarıdan aşağı verilirse yüzey içe, aşağıdan yukarı verilirse dışa bakar.
// cap: son halka kapansın mı.
export function loft(rings, mat, cap = true) {
  const n = rings[0].pts.length
  const pos = []
  const idx = []
  rings.forEach(({ y, pts }) => pts.forEach(([x, z]) => pos.push(x, y, z)))
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const a = r * n + i
      const b = r * n + ((i + 1) % n)
      idx.push(a, a + n, b, b, a + n, b + n)
    }
  }
  const last = rings[rings.length - 1]
  const c = pos.length / 3
  if (cap) {
    const mid = last.pts.reduce((m, [x, z]) => [m[0] + x / n, m[1] + z / n], [0, 0])
    pos.push(mid[0], last.y - 0.004, mid[1])
    const base = (rings.length - 1) * n
    for (let i = 0; i < n; i++) idx.push(base + i, c, base + ((i + 1) % n))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return mesh(g, mat, false, true)
}
// Yuvarlak köşeli dikdörtgen / elips halkası (superelips)
export const ring = (hx, hz, pow = 5, n = 40) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2
    const k = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / pow)
    return [k(Math.cos(t)) * hx, k(Math.sin(t)) * hz]
  })
// Yatay levha: pts dış kenar [x,z], hole iç boşluk; üst yüzü y = 0'da
export function slabGeo(pts, h, hole) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))
  if (hole) s.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))))
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  g.translate(0, -h, 0)
  return g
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

