// ---------------------------------------------------------------------------
// Geçişler: kapıdan yatağa, dolaba, pencereye giderken en dar yer kaç santim?
//
// Oda 4 cm'lik karelere bölünür; her karenin en yakın engele uzaklığı bulunur.
// Kapıdan başlayıp hep en geniş yolu seçerek yayılınca, bir yere giden yolun en
// dar noktası (darboğaz) ortaya çıkar. Genişlik = o noktadaki uzaklığın iki katı.
// ---------------------------------------------------------------------------
import { doorLimit, isLimited, leafBox } from './doors'
import { SOFT } from './fit'
import { boxDistance as toBox } from './obb'

const CELL = 0.04
const REACH = 0.45 // eşyayı kullanmak için durulan şerit
const HEAD = 1.5 // bundan yüksekte başlayan raf yolu kesmez
const LOW = 0.1 // halı kadar alçak şey yolu kesmez

// İtilip çekilen oturaklar yol kapatmış sayılmaz
const MOVABLE = new Set(['deskChair', 'vanityStool', 'pouf', 'chair', 'armChair', 'barrelChair'])

const GOALS = {
  bed: 'Yatak',
  bedQueen: 'Yatak',
  bedKing: 'Yatak',
  customWardrobe: 'Dolap',
  archWardrobe: 'Dolap',
  cabinet: 'Dolap',
  shelfUnit: 'Raf',
  cubeShelf: 'Raf',
  clothesRail: 'Askı',
  desk: 'Masa',
  workDesk: 'Masa',
  fittedDesk: 'Masa',
  makeupVanity: 'Makyaj masası',
  sofa: 'Kanepe',
  loungeChair: 'Koltuk',
}

const box = (r) => ({ cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2, rot: 0 })

// things: [{ id, name, type, f }]
export function passages(d, things) {
  const r = d.room
  const door = d.roomDoor
  const nx = Math.max(2, Math.round((r.x1 - r.x0) / CELL))
  const nz = Math.max(2, Math.round((r.z1 - r.z0) / CELL))
  const X = (i) => r.x0 + ((i + 0.5) * (r.x1 - r.x0)) / nx
  const Z = (j) => r.z0 + ((j + 0.5) * (r.z1 - r.z0)) / nz
  const blocks = things.filter(
    (t) => !SOFT.has(t.type) && !MOVABLE.has(t.type) && t.f.y0 < HEAD && t.f.y1 > LOW && t.f.cx > r.x0 && t.f.cx < r.x1 && t.f.cz > r.z0 && t.f.cz < r.z1
  )
  const solids = d.zones.room.solids.map(box)
  // kapı kanadı: sonuna kadar açık, önünde eşya varsa ona dayanmış
  const leaf = d.swings.find((s) => s.id === 'roomDoor')
  const { deg } = doorLimit(leaf, things.filter((t) => !SOFT.has(t.type)))
  solids.push(
    isLimited(leaf, deg) ? leafBox(leaf, deg) : box({ x0: r.x1 - (door.z1 - door.z0), x1: r.x1, z0: door.z0 - 0.04, z1: door.z0 })
  )
  const shapes = [...solids, ...blocks.map((t) => t.f)]

  // noktanın en yakın engele uzaklığı
  const freeAt = (x, z) => {
    let m = Math.min(x - r.x0, z - r.z0, r.z1 - z)
    // kapı boşluğu duvar değil; iki kenarı engel
    const jamb = Math.min(Math.hypot(r.x1 - x, z - door.z0), Math.hypot(r.x1 - x, door.z1 - z))
    m = Math.min(m, z > door.z0 && z < door.z1 ? jamb : r.x1 - x)
    for (const f of shapes) {
      if (m <= 0) break
      m = Math.min(m, toBox(f, x, z))
    }
    return m
  }
  const free = new Float32Array(nx * nz)
  let open = 0
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const m = freeAt(X(i), Z(j))
      free[j * nx + i] = m
      if (m > 0) open++
    }
  }
  // Kare ortası iki engelin tam arasına denk gelmez: en yakın engelden bir kare
  // boyu uzaklaşarak gerçek orta noktayı bul
  const refine = ([x, z]) => {
    const e = 0.004
    const gx = freeAt(x + e, z) - freeAt(x - e, z)
    const gz = freeAt(x, z + e) - freeAt(x, z - e)
    const g = Math.hypot(gx, gz)
    let top = { v: freeAt(x, z), at: [x, z] }
    for (let s = 0.004; g > 1e-6 && s <= CELL * 1.5; s += 0.004) {
      const p = [x + (gx / g) * s, z + (gz / g) * s]
      const v = freeAt(...p)
      if (v > top.v) top = { v, at: p }
    }
    return top
  }

  // en geniş yol: 1 cm'lik kovalarla, büyükten küçüğe
  const best = new Float32Array(nx * nz).fill(-1)
  const buckets = Array.from({ length: 260 }, () => [])
  const push = (k, v) => {
    if (v <= best[k] || v <= 0) return
    best[k] = v
    buckets[Math.min(259, Math.floor(v * 100))].push(k)
  }
  const dj = Math.min(nz - 1, Math.max(0, Math.floor(((door.z0 + door.z1) / 2 - r.z0) / CELL)))
  const start = dj * nx + nx - 1
  push(start, free[start])
  const done = new Uint8Array(nx * nz)
  for (let b = 259; b >= 0; b--) {
    while (buckets[b].length) {
      const k = buckets[b].pop()
      if (done[k]) continue
      done[k] = 1
      const i = k % nx
      const j = (k - i) / nx
      if (i > 0) push(k - 1, Math.min(best[k], free[k - 1]))
      if (i < nx - 1) push(k + 1, Math.min(best[k], free[k + 1]))
      if (j > 0) push(k - nx, Math.min(best[k], free[k - nx]))
      if (j < nz - 1) push(k + nx, Math.min(best[k], free[k + nx]))
    }
  }

  // Aynı genişlikteki yolların en kısası, köşeleri düzeltilmiş
  const trace = (inside, top) => {
    const pass = (k) => free[k] >= top - 1e-4
    const cost = new Float32Array(nx * nz).fill(Infinity)
    const from = new Int32Array(nx * nz).fill(-1)
    const queue = [[], [], [], []] // adım uzunluğuna göre sıralı kovalar (10 = bir kare, 14 = çapraz)
    const at = (c) => (queue[c] ||= [])
    cost[start] = 0
    at(0).push(start)
    let end = -1
    for (let c = 0; c < queue.length && end < 0; c++) {
      for (const k of queue[c] || []) {
        if (cost[k] !== c) continue
        const i = k % nx
        const j = (k - i) / nx
        if (inside(X(i), Z(j))) {
          end = k
          break
        }
        for (let b = -1; b <= 1; b++) {
          for (let a = -1; a <= 1; a++) {
            if ((!a && !b) || i + a < 0 || i + a >= nx || j + b < 0 || j + b >= nz) continue
            const n = k + a + b * nx
            const v = c + (a && b ? 14 : 10)
            if (v >= cost[n] || !pass(n)) continue
            cost[n] = v
            from[n] = k
            at(v).push(n)
          }
        }
      }
    }
    if (end < 0) return { path: [], neck: null }
    const cells = []
    for (let k = end; k >= 0; k = from[k]) cells.push(k)
    const pt = (k) => [X(k % nx), Z((k - (k % nx)) / nx)]
    // yol köşelere sürtünür; asıl dar yer, ortalandığında bile en dar kalan nokta
    const neck = cells.map((k) => refine(pt(k))).reduce((m, p) => (p.v < m.v ? p : m))
    // iki nokta arası düz gidilebiliyorsa aradakileri at
    const clear = (p, q) => {
      const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (CELL / 2))
      for (let s = 1; s < n; s++) {
        const i = Math.floor((p[0] + ((q[0] - p[0]) * s) / n - r.x0) / ((r.x1 - r.x0) / nx))
        const j = Math.floor((p[1] + ((q[1] - p[1]) * s) / n - r.z0) / ((r.z1 - r.z0) / nz))
        if (!pass(j * nx + i)) return false
      }
      return true
    }
    const path = [pt(cells[0])]
    for (let i = 0; i < cells.length - 1; ) {
      let n = cells.length - 1
      while (n > i + 1 && !clear(pt(cells[i]), pt(cells[n]))) n--
      path.push(pt(cells[n]))
      i = n
    }
    return { path, neck: neck.at, width: neck.v * 2 }
  }

  // bir bölgeye ulaşan en geniş yol
  const reach = (inside) => {
    let top = -1
    let any = false
    for (let k = 0; k < best.length; k++) {
      const i = k % nx
      const j = (k - i) / nx
      if (!inside(X(i), Z(j))) continue
      any = true
      if (best[k] > top) top = best[k]
    }
    if (!any) return null
    if (top <= 0) return { width: 0, path: [], neck: null }
    const t = trace(inside, top)
    return { width: t.width || top * 2, path: t.path, neck: t.neck }
  }

  const rows = []
  const beds = things.filter((t) => GOALS[t.type] === 'Yatak').length
  const add = (id, label, res) => res && rows.push({ id, label, ...res })
  const w = d.window
  add('window', 'Pencere önü', reach((x, z) => x < r.x0 + REACH && z > w.z0 && z < w.z1))
  things.forEach((t) => {
    if (!GOALS[t.type]) return
    const f = t.f
    if (GOALS[t.type] !== 'Yatak') {
      add(t.id, t.name, reach((x, z) => toBox(f, x, z) < REACH && toBox(f, x, z) > 0))
      return
    }
    // yatağın her kenarı ayrı: hangi yanından inilebiliyor?
    const sides = [
      ['x0', (x, z) => x < f.x0 && x > f.x0 - REACH && z > f.z0 + 0.2 && z < f.z1 - 0.2],
      ['x1', (x, z) => x > f.x1 && x < f.x1 + REACH && z > f.z0 + 0.2 && z < f.z1 - 0.2],
      ['z0', (x, z) => z < f.z0 && z > f.z0 - REACH && x > f.x0 + 0.2 && x < f.x1 - 0.2],
      ['z1', (x, z) => z > f.z1 && z < f.z1 + REACH && x > f.x0 + 0.2 && x < f.x1 - 0.2],
    ]
    const where = { x0: 'pencere tarafı', x1: 'kapı tarafı', z0: 'kolonun karşı tarafı', z1: 'kolon tarafı' }
    const along = Math.abs(Math.cos(f.rot)) > 0.7 === f.hz > f.hx ? 'z' : 'x' // yatağın boyu
    sides.forEach(([side, inside]) => {
      const foot = side[0] === along
      const res = reach(inside)
      // duvara dayalı kenar ve geçilmeyen ayak ucu listeye girmez
      if (!res || res.width < (foot ? 0.4 : 0.2)) return
      add(t.id + ':' + side, (beds > 1 ? t.name : 'Yatak') + ', ' + (foot ? 'ayak ucu' : where[side]), res)
    })
  })
  const area = (r.x1 - r.x0) * (r.z1 - r.z0)
  return { rows, floor: (open / (nx * nz)) * area, area }
}

// 85 cm'den genişini ayırt etmiyoruz: durulan şerit de kapı da o kadar
export const widthText = (w) => (w < 0.2 ? 'geçilmez' : w >= 0.84 ? '85+ cm' : '≈' + Math.round(w * 100) + ' cm')
export const grade = (w) => (w >= 0.68 ? 'ok' : w >= 0.5 ? 'mid' : 'bad')
