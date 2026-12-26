// ---------------------------------------------------------------------------
// Yerleştirme: bir eşya duvara, kolona ve diğer eşyalara göre nerede duruyor?
//  - constrain : taşırken duvarın ya da kolonun içine girmesin, yakınsa yapışsın
//  - clearances: dört yöndeki ilk engele kadar kalan boşluk
//  - conflicts : iç içe geçen eşyalar ve kapının açılmasını engelleyenler
//
// Ayak izi (footprint): { x0,x1,z0,z1,y0,y1 } dünya kutusu + { cx,cz,hx,hz,rot }
// döndürülmüş dikdörtgen. Kutu duvar mesafesi için tam doğru, çakışma kontrolü
// ise döndürülmüş dikdörtgenle yapılır.
// ---------------------------------------------------------------------------
import { zoneAt } from './plan'

// Zemine serilen, duvara yapışık ya da kumaş olanlar engel sayılmaz
export const SOFT = new Set([
  'rug',
  'rugBerber',
  'curtains',
  'linenCurtains',
  'ledHalo',
  'lightSwitch',
  'freeLight',
  'cableBox',
  'smallWindow',
  'ventLouver',
  'paperHolder',
])
const CHAIRS = new Set(['chair', 'armChair', 'deskChair', 'vanityStool', 'pouf'])
const TABLES = new Set(['desk', 'workDesk', 'makeupVanity', 'photoTable'])

// Duvara asılanlar: bir şeyin üstünde durmaz, eklenince en yakın duvara takılır
export const WALL_HUNG = new Set([
  'framedArt',
  'bigCanvas',
  'photoPanel',
  'mirrorCabinet',
  'wallTowel',
  'upperCabinet',
  'cableBox',
  'lightSwitch',
  'tvWall',
  'mediaConsole',
  'acUnit',
  'floatingShelf',
  'floatingNightstand',
  'wallShelfRun',
  'pegRail',
  'pegboard',
  'planBoard',
  'jewelryBoard',
  'towelRadiator',
])
// Ölçüye yapılıp kolonu içine alan parçalar
const WRAPS = new Set(['headboardPanel'])

const area = (f) => f.hx * f.hz
// a, b'nin üstünde mi duruyor? (masadaki lamba, dolabın üstündeki çiçek)
export const restsOn = (a, b) =>
  !WALL_HUNG.has(a.type) &&
  a.f.y0 > 0.2 &&
  a.f.y0 < b.f.y1 + 0.1 &&
  a.f.y1 > b.f.y1 - 0.6 &&
  area(a.f) < area(b.f) &&
  a.f.cx > b.f.x0 &&
  a.f.cx < b.f.x1 &&
  a.f.cz > b.f.z0 &&
  a.f.cz < b.f.z1

// Masanın altına giren kasa, koli, çekmece çakışma değil
const underTable = (type, f, table, tf) => TABLES.has(table) && !TABLES.has(type) && f.y0 < 0.05 && f.y1 < tf.y1 - 0.08
// Birlikte tasarlanmış çiftler: ayna dolabı tezgâhın üstünde, başlık yatağın arkasında
const PAIRS = [
  ['vanitySink', 'mirrorCabinet'],
  ['headboardPanel', 'bed'],
  ['headboardPanel', 'bedQueen'],
  ['headboardPanel', 'bedKing'],
]
const paired = (a, b) => PAIRS.some((p) => p.includes(a) && p.includes(b) && a !== b)

const EPS = 0.004
const over = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0)

export function footprint(local, pos, rotDeg) {
  const a = (rotDeg * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const lx = (local.min.x + local.max.x) / 2
  const lz = (local.min.z + local.max.z) / 2
  const hx = (local.max.x - local.min.x) / 2
  const hz = (local.max.z - local.min.z) / 2
  const cx = pos[0] + lx * cos + lz * sin
  const cz = pos[2] - lx * sin + lz * cos
  const ex = Math.abs(cos) * hx + Math.abs(sin) * hz
  const ez = Math.abs(sin) * hx + Math.abs(cos) * hz
  return {
    x0: cx - ex,
    x1: cx + ex,
    z0: cz - ez,
    z1: cz + ez,
    y0: pos[1] + local.min.y,
    y1: pos[1] + local.max.y,
    cx,
    cz,
    hx,
    hz,
    rot: a,
  }
}

const shift = (f, dx, dz) => ({
  ...f,
  x0: f.x0 + dx,
  x1: f.x1 + dx,
  z0: f.z0 + dz,
  z1: f.z1 + dz,
  cx: f.cx + dx,
  cz: f.cz + dz,
})

const SNAP = 0.07

// f: istenen yerdeki ayak izi. Dönen: uygulanacak ek kayma [dx, dz].
export function constrain(f, d, others, { snap = true, type } = {}) {
  const zone = zoneAt(d, f.cx, f.cz)
  const r = zone.rect
  const solids = zone.solids.filter((s) => !(WRAPS.has(type) && s.id === 'column'))
  let g = f
  const move = (dx, dz) => (g = shift(g, dx, dz))

  const walls = () => {
    // odadan büyükse ortala, yoksa içeri al
    if (g.x1 - g.x0 > r.x1 - r.x0) move((r.x0 + r.x1) / 2 - g.cx, 0)
    else if (g.x0 < r.x0) move(r.x0 - g.x0, 0)
    else if (g.x1 > r.x1) move(r.x1 - g.x1, 0)
    if (g.z1 - g.z0 > r.z1 - r.z0) move(0, (r.z0 + r.z1) / 2 - g.cz)
    else if (g.z0 < r.z0) move(0, r.z0 - g.z0)
    else if (g.z1 > r.z1) move(0, r.z1 - g.z1)
  }
  walls()

  if (snap) {
    const xs = [r.x0, r.x1]
    const zs = [r.z0, r.z1]
    solids.forEach((s) => {
      if (over(g.z0, g.z1, s.z0, s.z1) > EPS) xs.push(s.x0, s.x1)
      if (over(g.x0, g.x1, s.x0, s.x1) > EPS) zs.push(s.z0, s.z1)
    })
    others.forEach((o) => {
      if (SOFT.has(o.type) || SOFT.has(type)) return
      if (over(g.y0, g.y1, o.f.y0, o.f.y1) < 0.03) return
      if (over(g.z0, g.z1, o.f.z0, o.f.z1) > EPS) xs.push(o.f.x0, o.f.x1)
      if (over(g.x0, g.x1, o.f.x0, o.f.x1) > EPS) zs.push(o.f.z0, o.f.z1)
    })
    const best = (lo, hi, list) => {
      let m = null
      list.forEach((v) => {
        ;[v - lo, v - hi].forEach((k) => {
          if (Math.abs(k) < SNAP && (m === null || Math.abs(k) < Math.abs(m))) m = k
        })
      })
      return m || 0
    }
    // önce uzak eksen değil, iki eksen ayrı ayrı
    move(best(g.x0, g.x1, xs), 0)
    move(0, best(g.z0, g.z1, zs))
  }

  // kolonun / dolu parçanın içinden en kısa yönden çıkar
  for (let pass = 0; pass < 2; pass++) {
    solids.forEach((s) => {
      const ox = over(g.x0, g.x1, s.x0, s.x1)
      const oz = over(g.z0, g.z1, s.z0, s.z1)
      if (ox <= EPS || oz <= EPS) return
      const opts = [
        [s.x0 - g.x1, 0],
        [s.x1 - g.x0, 0],
        [0, s.z0 - g.z1],
        [0, s.z1 - g.z0],
      ].filter(([dx, dz]) => {
        const t = shift(g, dx, dz)
        return t.x0 > r.x0 - EPS && t.x1 < r.x1 + EPS && t.z0 > r.z0 - EPS && t.z1 < r.z1 + EPS
      })
      if (!opts.length) return
      opts.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
      move(...opts[0])
    })
  }
  walls()
  return { dx: g.cx - f.cx, dz: g.cz - f.cz, f: g, zone }
}

const WALL_NAMES = {
  room: { x0: 'Pencere duvarı', x1: 'Kapı duvarı', z0: 'Yatak duvarı', z1: 'Kanepe duvarı' },
  bath: { x0: 'Desenli duvar', x1: 'Küvet duvarı', z0: 'Kapı duvarı', z1: 'Lavabo duvarı' },
  corridor: { x0: 'Oda duvarı', x1: 'Dolap', z0: 'Giriş', z1: 'Banyo duvarı' },
}
export const wallNames = (zone) => WALL_NAMES[zone] || WALL_NAMES.room

export function clearances(f, d, others) {
  const zone = zoneAt(d, f.cx, f.cz)
  const r = zone.rect
  const names = wallNames(zone.name)
  const best = {
    x0: { v: r.x0, to: names.x0, wall: true },
    x1: { v: r.x1, to: names.x1, wall: true },
    z0: { v: r.z0, to: names.z0, wall: true },
    z1: { v: r.z1, to: names.z1, wall: true },
  }
  const consider = (b, to) => {
    const slack = 0.02
    if (over(f.z0, f.z1, b.z0, b.z1) > 0.01) {
      if (b.x1 <= f.x0 + slack && b.x1 > best.x0.v) best.x0 = { v: b.x1, to }
      if (b.x0 >= f.x1 - slack && b.x0 < best.x1.v) best.x1 = { v: b.x0, to }
    }
    if (over(f.x0, f.x1, b.x0, b.x1) > 0.01) {
      if (b.z1 <= f.z0 + slack && b.z1 > best.z0.v) best.z0 = { v: b.z1, to }
      if (b.z0 >= f.z1 - slack && b.z0 < best.z1.v) best.z1 = { v: b.z0, to }
    }
  }
  zone.solids.forEach((s) => consider(s, s.label))
  others.forEach((o) => {
    if (SOFT.has(o.type)) return
    if (over(f.y0, f.y1, o.f.y0, o.f.y1) < 0.03) return
    consider(o.f, o.name)
  })
  const dist = {
    x0: f.x0 - best.x0.v,
    x1: best.x1.v - f.x1,
    z0: f.z0 - best.z0.v,
    z1: best.z1.v - f.z1,
  }
  return {
    zone: zone.name,
    sides: ['x0', 'x1', 'z0', 'z1'].map((k) => ({
      side: k,
      dist: Math.max(0, Math.round(dist[k] * 1000) / 1000),
      to: best[k].to,
      // kolon/eşya araya girse de duvara olan uzaklık
      wall: names[k],
      wallDist: Math.round((k[1] === '0' ? f[k] - r[k] : r[k] - f[k]) * 1000) / 1000,
    })),
  }
}

// Döndürülmüş iki dikdörtgen ne kadar iç içe? (0 = değmiyor)
function obbDepth(a, b) {
  const axes = []
  ;[a.rot, b.rot].forEach((t) => {
    axes.push([Math.cos(t), -Math.sin(t)], [Math.sin(t), Math.cos(t)])
  })
  const ext = (o, [ux, uz]) => {
    const c = Math.cos(o.rot)
    const s = Math.sin(o.rot)
    return o.hx * Math.abs(c * ux - s * uz) + o.hz * Math.abs(s * ux + c * uz)
  }
  let min = Infinity
  axes.forEach((u) => {
    const dist = Math.abs((b.cx - a.cx) * u[0] + (b.cz - a.cz) * u[1])
    min = Math.min(min, ext(a, u) + ext(b, u) - dist)
  })
  return Math.max(0, min)
}

const TOL = 0.015

export function conflicts(self, d, others) {
  const { f, type } = self
  if (SOFT.has(type)) return []
  const list = []
  const zone = zoneAt(d, f.cx, f.cz)
  zone.solids.forEach((s) => {
    if (WRAPS.has(type) && s.id === 'column') return
    const n = Math.min(over(f.x0, f.x1, s.x0, s.x1), over(f.z0, f.z1, s.z0, s.z1))
    if (n > TOL) list.push({ kind: 'solid', to: s.label, depth: n })
  })
  const r = zone.rect
  const out = Math.max(r.x0 - f.x0, f.x1 - r.x1, r.z0 - f.z0, f.z1 - r.z1)
  if (out > TOL) list.push({ kind: 'wall', to: 'Duvar', depth: out })
  if (f.y1 > d.H + TOL) list.push({ kind: 'ceiling', to: 'Tavan', depth: f.y1 - d.H })
  // pencere duvarında öne çıkan perdelik: yüksek eşya altından geçemiyor
  const px = d.room.x0 + (d.pelmet || 0)
  if (d.pelmet > 0.03 && zone.name === 'room' && f.y1 > d.crownY + TOL && f.x0 < px - 0.02 && f.x1 > px + 0.005) {
    list.push({ kind: 'pelmet', to: 'Perdelik', depth: f.y1 - d.crownY })
  }
  others.forEach((o) => {
    if (SOFT.has(o.type)) return
    if (over(f.y0, f.y1, o.f.y0, o.f.y1) < 0.03) return
    if ((CHAIRS.has(type) && TABLES.has(o.type)) || (CHAIRS.has(o.type) && TABLES.has(type))) return
    if (underTable(type, f, o.type, o.f) || underTable(o.type, o.f, type, f) || paired(type, o.type)) return
    if (restsOn(self, o) || restsOn(o, self)) return
    // masanın üstündeki ekranın arkasında kalan pano ya da raf
    if (TABLES.has(type) && WALL_HUNG.has(o.type) && o.f.y0 > 0.9) return
    if (TABLES.has(o.type) && WALL_HUNG.has(type) && f.y0 > 0.9) return
    const depth = obbDepth(f, o.f)
    if (depth > TOL) list.push({ kind: 'item', id: o.id, to: o.name, depth })
  })
  // kapı kanadının süpürdüğü alan
  if (f.y0 < 1.95 && f.y1 > 0.03) {
    d.swings.forEach((s) => {
      const qx = s.sx > 0 ? [s.x, s.x + s.r] : [s.x - s.r, s.x]
      const qz = s.sz > 0 ? [s.z, s.z + s.r] : [s.z - s.r, s.z]
      if (over(f.x0, f.x1, ...qx) <= TOL || over(f.z0, f.z1, ...qz) <= TOL) return
      const nx = Math.min(Math.max(s.x, f.x0), f.x1)
      const nz = Math.min(Math.max(s.z, f.z0), f.z1)
      const depth = s.r - Math.hypot(nx - s.x, nz - s.z)
      if (depth > TOL) list.push({ kind: 'door', to: s.label, depth })
    })
  }
  // önce duvar, tavan, kapı; sonra en çok iç içe geçen eşya
  const rank = (c) => (c.kind === 'item' ? 0 : 10) + c.depth
  return list.sort((a, b) => rank(b) - rank(a))
}

// Boyutu ya da yönü değişen eşya: dayandığı duvara (yoksa kolona, eşyaya) dayalı
// kalsın, boştaysa ortasından büyüsün. before: değişmeden önceki { f, sides }.
export function anchorShift(before, f) {
  if (!before) return [0, 0]
  const near = (k) => {
    const s = before.sides.find((x) => x.side === k)
    return s ? [Math.abs(s.wallDist) < 0.03, s.dist < 0.03] : [false, false]
  }
  const axis = (lo, hi) => {
    const [wLo, oLo] = near(lo)
    const [wHi, oHi] = near(hi)
    const keepLo = before.f[lo] - f[lo]
    const keepHi = before.f[hi] - f[hi]
    if (wLo && !wHi) return keepLo
    if (wHi && !wLo) return keepHi
    if (oLo && !oHi) return keepLo
    if (oHi && !oLo) return keepHi
    return (keepLo + keepHi) / 2
  }
  return [axis('x0', 'x1'), axis('z0', 'z1')]
}

const cmText = (m) => Math.max(1, Math.round(m * 100)) + ' cm'

export function conflictText(c) {
  const n = cmText(c.depth)
  if (c.kind === 'solid') return c.to + ': ' + n + ' içine giriyor'
  if (c.kind === 'wall') return 'Duvardan ' + n + ' taşıyor'
  if (c.kind === 'ceiling') return 'Tavana sığmıyor, ' + n + ' fazla'
  if (c.kind === 'pelmet') return 'Perdeliğe çarpıyor, ' + n + ' yüksek'
  if (c.kind === 'door') return c.to + ' açılırken çarpar (' + n + ')'
  return c.to + ' ile ' + n + ' iç içe'
}

// Yeni eklenen eşyaya boş yer: istenen noktaya en yakın, çakışmayan konum.
// at(rot): o dönüşte orijindeki ayak izi. Dönen: { x, z, rot } ya da null.
export function findSpot(at, type, want, d, others) {
  const zone = zoneAt(d, want[0], want[1])
  const r = zone.rect
  const spots = []
  const push = (x0, z0, rot, g) => {
    const f = shift(g, x0 - g.x0, z0 - g.z0)
    spots.push({ f, rot, x: x0 - g.x0, z: z0 - g.z0, far: Math.hypot(f.cx - want[0], f.cz - want[1]) })
  }
  const STEP = 0.1
  if (WALL_HUNG.has(type)) {
    // arkası duvara dönük
    ;[
      [0, 'z', r.z0],
      [180, 'z', r.z1],
      [90, 'x', r.x0],
      [-90, 'x', r.x1],
    ].forEach(([rot, axis, wall]) => {
      const g = at(rot)
      const w = g.x1 - g.x0
      const l = g.z1 - g.z0
      if (axis === 'z') {
        const z = wall === r.z0 ? r.z0 : r.z1 - l
        for (let x = r.x0; x <= r.x1 - w + 1e-6; x += STEP) push(x, z, rot, g)
      } else {
        const x = wall === r.x0 ? r.x0 : r.x1 - w
        for (let z = r.z0; z <= r.z1 - l + 1e-6; z += STEP) push(x, z, rot, g)
      }
    })
  } else {
    ;[0, 90].forEach((rot) => {
      const g = at(rot)
      for (let x = r.x0; x <= r.x1 - (g.x1 - g.x0) + 1e-6; x += STEP) {
        for (let z = r.z0; z <= r.z1 - (g.z1 - g.z0) + 1e-6; z += STEP) push(x, z, rot, g)
      }
    })
  }
  spots.sort((a, b) => a.far - b.far)
  const free = spots.find((s) => !conflicts({ f: s.f, type }, d, others).length)
  return free ? { x: free.x, z: free.z, rot: free.rot } : null
}
