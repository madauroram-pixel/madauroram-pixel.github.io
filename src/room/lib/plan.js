// ---------------------------------------------------------------------------
// Kat planının geometrisi. three.js'e bağlı değil: duvarlar (shell.js),
// yürüme ve yerleştirme (fit.js, engine.js) ve ölçü çizgileri (overlay.js) hep
// buradan okur. Böylece bir ölçü değişince hepsi birlikte değişir.
//
// Yönlenme: giriş kapısından içeri +z yönünde yürüyorsun. Bu yönde SAĞ taraf -x,
// SOL taraf +x. Oda -x tarafında, gömme dolap +x tarafında, banyo koridorun
// ucunda ve +x yönüne taşıyor.
//
// Odanın duvarları:  z1 kanepe · z0 yatak · x0 pencere · x1 kapı
// Banyonun duvarları: x0 desenli · z0 kapı · z1 lavabo · x1 küvet
// ---------------------------------------------------------------------------

export const PLAN_REV = 2

const rect = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 })
const has = (s) => s.x1 - s.x0 > 0.005 && s.z1 - s.z0 > 0.005

export function derive(plan) {
  const wt = plan.wallT
  const H = plan.ceilH
  const cw = plan.corridor.w
  const cl = plan.corridor.l

  // --------------------------------------------------------------- koridor
  const corridor = rect(-cw / 2, cw / 2, 0, cl)
  const jog = {
    ...rect(corridor.x0, corridor.x0 + plan.corridor.jogD, 0, Math.min(plan.corridor.jogL, cl)),
    id: 'jog',
    label: 'Koridor çıkıntısı',
  }

  // ------------------------------------------------------------------- oda
  const rx1 = corridor.x0 - wt
  const room = rect(rx1 - plan.room.w, rx1, plan.room.z0, plan.room.z0 + plan.room.d)
  const c = plan.room.column
  const colX = room.x0 + c.from
  const column = {
    ...rect(colX, Math.min(colX + c.w, room.x1), room.z1 - c.d, room.z1),
    id: 'column',
    label: 'Kolon',
  }
  const k = plan.room.corner
  const corner = {
    ...rect(room.x1 - k.d, room.x1, room.z1 - k.w, room.z1),
    id: 'corner',
    label: 'Kapı duvarı çıkıntısı',
  }

  // ----------------------------------------------------------------- banyo
  const b = plan.bath
  const bz0 = cl + wt
  const bath = rect(corridor.x0, corridor.x0 + b.w, bz0, bz0 + b.d)
  const nicheX0 = Math.max(bath.x1 - b.niche.w, corridor.x1 + wt)
  const niche = rect(nicheX0, bath.x1, bath.z0 - b.niche.d, bath.z0)
  const alcove = rect(bath.x1, bath.x1 + b.tub.d, bath.z0 - b.tub.back, bath.z1)
  const tubEnd = Math.min(alcove.z0 + b.tub.l, alcove.z1)
  const tub = rect(alcove.x0, alcove.x1, alcove.z0, tubEnd)
  const ledge = rect(alcove.x0, alcove.x1, tubEnd, alcove.z1)
  const bathColumn = {
    ...rect(bath.x0, bath.x0 + b.column.w, bath.z1 - b.column.l, bath.z1),
    id: 'bathColumn',
    label: 'Banyo kolonu',
  }

  // ------------------------------------------------------- kapılar, pencere
  const winZ1 = room.z1 - plan.window.off
  const window = { z0: winZ1 - plan.window.w, z1: winZ1, z: winZ1 - plan.window.w / 2 }
  const rdZ0 = room.z0 + plan.roomDoor.off
  const roomDoor = { z0: rdZ0, z1: rdZ0 + plan.roomDoor.w, z: rdZ0 + plan.roomDoor.w / 2 }
  const bdX0 = bath.x0 + plan.bathDoor.off
  const bathDoor = { x0: bdX0, x1: bdX0 + plan.bathDoor.w, x: bdX0 + plan.bathDoor.w / 2 }
  const entryDoor = {
    x0: plan.entryDoor.x - plan.entryDoor.w / 2,
    x1: plan.entryDoor.x + plan.entryDoor.w / 2,
    x: plan.entryDoor.x,
  }

  // Her bölge = dış dikdörtgen eksi dolu parçalar. Yerleştirme ve mesafe
  // ölçümü yalnızca bunu bilir; duvar mı kolon mu diye ayırmaz.
  const zones = {
    room: { name: 'room', rect: room, solids: [column, corner].filter(has) },
    corridor: { name: 'corridor', rect: corridor, solids: [jog].filter(has) },
    bath: {
      name: 'bath',
      rect: rect(bath.x0, alcove.x1, Math.min(niche.z0, alcove.z0), bath.z1),
      solids: [
        bathColumn,
        { ...rect(bath.x0, niche.x0, Math.min(niche.z0, alcove.z0), bath.z0), id: 'bw', label: 'Kapı duvarı' },
        { ...rect(alcove.x0, alcove.x1, Math.min(niche.z0, alcove.z0), alcove.z0), id: 'tw', label: 'Duvar' },
        { ...rect(niche.x0, alcove.x0, Math.min(niche.z0, alcove.z0), niche.z0), id: 'nw', label: 'Duvar' },
      ].filter(has),
    },
  }

  // Kapılar: menteşe noktası, kapalıyken uzandığı yön, açıldığı yön (bkz. doors.js)
  const swings = [
    { id: 'entryDoor', label: 'Giriş kapısı', x: entryDoor.x0, z: 0, r: plan.entryDoor.w, h: plan.entryDoor.h, shut: [1, 0], into: [0, 1], max: 88 },
    { id: 'roomDoor', label: 'Oda kapısı', x: room.x1, z: roomDoor.z0, r: plan.roomDoor.w, h: plan.roomDoor.h, shut: [0, 1], into: [-1, 0], max: 84 },
    { id: 'bathDoor', label: 'Banyo kapısı', x: bathDoor.x0, z: bath.z0, r: plan.bathDoor.w, h: plan.bathDoor.h, shut: [1, 0], into: [0, 1], max: 88 },
  ]

  return {
    wt,
    H,
    bathH: Math.min(b.ceil, H),
    crownY: H - (plan.trim?.crown || 0),
    pelmet: plan.trim?.pelmet || 0,
    corridor,
    jog,
    room,
    column,
    corner,
    bath,
    niche,
    alcove,
    tub,
    ledge,
    bathColumn,
    window,
    roomDoor,
    bathDoor,
    entryDoor,
    zones,
    swings,
  }
}

export function zoneAt(d, x, z) {
  const order = ['room', 'bath', 'corridor']
  for (const name of order) {
    const r = d.zones[name].rect
    if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue
    // banyonun dış dikdörtgeni koridor duvarıyla çakışabilir: dolu parçadaysa sayma
    const blocked = d.zones[name].solids.some((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)
    if (blocked && name !== 'room') continue
    return d.zones[name]
  }
  // duvarın içinde ya da dışarıda: en yakın bölge
  let best = null
  let bestD = Infinity
  order.forEach((name) => {
    const r = d.zones[name].rect
    const dx = Math.max(r.x0 - x, 0, x - r.x1)
    const dz = Math.max(r.z0 - z, 0, z - r.z1)
    const dist = Math.hypot(dx, dz)
    if (dist < bestD) {
      bestD = dist
      best = d.zones[name]
    }
  })
  return best
}

// ---------------------------------------------------------------------------
// İç duvar çizgileri (süpürgelik, kartonpiyer ve köşe gölgeleri bunu izler).
// Sıra: iç taraf gidiş yönünün (dz, -dx) tarafında kalır.
// ---------------------------------------------------------------------------
const chain = (pts) =>
  pts
    .map((p, i) => ({ a: p.slice(0, 2), b: pts[(i + 1) % pts.length].slice(0, 2), wall: p[2] }))
    .filter((s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 0.004)

// pelmet: kartonpiyer çizgisi pencere duvarından bu kadar öne çekilir (perdelik).
export function outlines(d, pelmet = 0) {
  const { column: c, corner: k, corridor: h, jog: j } = d
  const r = { ...d.room, x0: d.room.x0 + Math.min(pelmet, Math.max(0, c.x0 - d.room.x0 - 0.02)) }
  const roomPts = [[r.x0, r.z1, 'z1']]
  if (has(c)) {
    roomPts.push([c.x0, r.z1, 'z1'], [c.x0, c.z0, 'z1'], [c.x1, c.z0, 'z1'], [c.x1, r.z1, 'z1'])
  }
  if (has(k)) roomPts.push([k.x0, r.z1, 'door'], [k.x0, k.z0, 'door'], [r.x1, k.z0, 'door'])
  else roomPts.push([r.x1, r.z1, 'door'])
  roomPts.push([r.x1, r.z0, 'z0'], [r.x0, r.z0, 'window'])

  const hallPts = [
    [h.x0, h.z1, 'end'],
    [h.x1, h.z1, 'wardrobe'],
    [h.x1, h.z0, 'entry'],
  ]
  if (has(j)) hallPts.push([j.x1, h.z0, 'jog'], [j.x1, j.z1, 'jog'], [h.x0, j.z1, 'side'])
  else hallPts.push([h.x0, h.z0, 'side'])

  const { bath: b, bathColumn: bc, niche: n, alcove: al } = d
  const bathPts = [[b.x0, b.z1, 'far']]
  if (has(bc)) {
    bathPts.length = 0
    bathPts.push([b.x0, bc.z0, 'far'], [bc.x1, bc.z0, 'far'], [bc.x1, b.z1, 'far'])
  }
  bathPts.push([al.x1, b.z1, 'tub'], [al.x1, al.z0, 'tubEnd'], [n.x1, al.z0, 'nicheSide'], [n.x1, n.z0, 'niche'])
  bathPts.push([n.x0, n.z0, 'nicheLeft'], [n.x0, b.z0, 'door'], [b.x0, b.z0, 'pattern'])
  return { room: chain(roomPts), corridor: chain(hallPts), bath: chain(bathPts) }
}

// ---------------------------------------------------------------------------
// Hangi ölçü nereden geldi? Metre ile ölçülenler kesin, diğerleri fotoğraflardan
// (perspektif çözümüyle) çıkarıldı. Panel ve etiketler bunu gösterir.
// ---------------------------------------------------------------------------
export const PHOTO_BASED = new Set([
  'wallT',
  'corridor.w',
  'corridor.l',
  'corridor.jogD',
  'corridor.jogL',
  'room.corner.w',
  'room.corner.d',
  'bath.ceil',
  'bath.tub.back',
  'bath.tub.h',
  'window.sill',
  'window.h',
  'roomDoor.w',
  'roomDoor.h',
  'roomDoor.off',
  'bathDoor.w',
  'bathDoor.h',
  'bathDoor.off',
  'entryDoor.w',
  'entryDoor.h',
  'entryDoor.x',
  'wardrobe.len',
  'wardrobe.depth',
  'wardrobe.h',
  'wardrobe.z0',
  'trim.pelmet',
])

const cm = (v) => {
  const n = Math.round(v * 1000) / 10
  return (Math.abs(n - Math.round(n)) < 0.06 ? Math.round(n) : n).toLocaleString('tr-TR')
}

// Ölçü çizgileri. view 'out': kamera tavanın üstündeyken (plan gibi okunur),
// 'in': odanın içindeyken duvar yüzeylerinde. small: kısa ölçü, etiketi yanına konur.
export function planDims(plan, d) {
  const out = []
  const add = (view, a, b, text, path, o = {}) =>
    out.push({ view, a, b, zone: path.startsWith('bath') ? 'bath' : 'room', text: (PHOTO_BASED.has(path) ? '≈' : '') + text, len: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), ...o })
  const { room: r, column: c, corner: k, corridor: h, bath: b, bathColumn: bc, niche: n, alcove: al, tub, ledge, H, wt } = d
  const T = H + 0.02
  const span = (s, axis) => (axis === 'x' ? s.x1 - s.x0 : s.z1 - s.z0)

  // ------------------------------------------------ oda: dış ölçü zincirleri
  const z1 = r.z1 + wt + 0.16
  const z2 = z1 + 0.3
  if (has(c)) {
    add('out', [r.x0, T, z1], [c.x0, T, z1], cm(c.x0 - r.x0), 'room.column.from')
    add('out', [c.x0, T, z1], [c.x1, T, z1], 'Kolon ' + cm(span(c, 'x')), 'room.column.w', { hot: true })
    add('out', [c.x1, T, z1], [r.x1, T, z1], cm(r.x1 - c.x1), 'room.w')
    add('out', [c.x1 + 0.07, T, r.z1], [c.x1 + 0.07, T, c.z0], cm(span(c, 'z')), 'room.column.d', { hot: true, small: [0.14, 0, 0] })
  }
  add('out', [r.x0, T, z2], [r.x1, T, z2], cm(r.x1 - r.x0), 'room.w', { strong: true })
  const w1 = r.x0 - wt - 0.16
  const w2 = w1 - 0.3
  const w = d.window
  add('out', [w1, T, r.z1], [w1, T, w.z1], cm(r.z1 - w.z1), 'window.off')
  add('out', [w1, T, w.z1], [w1, T, w.z0], 'Pencere ' + cm(w.z1 - w.z0), 'window.w')
  add('out', [w1, T, w.z0], [w1, T, r.z0], cm(w.z0 - r.z0), 'window.w')
  add('out', [w2, T, r.z1], [w2, T, r.z0], cm(r.z1 - r.z0), 'room.d', { strong: true, at: 0.24 })
  if (has(k)) {
    const kx = k.x0 - 0.1
    add('out', [kx, T, k.z1], [kx, T, k.z0], 'Çıkıntı ' + cm(span(k, 'z')), 'room.corner.w', { hot: true })
    add('out', [k.x0, T, k.z0 - 0.07], [r.x1, T, k.z0 - 0.07], cm(span(k, 'x')), 'room.corner.d', { hot: true, small: [0, 0, -0.12] })
  }
  add('out', [r.x1 + wt / 2, T, d.roomDoor.z0], [r.x1 + wt / 2, T, d.roomDoor.z1], cm(plan.roomDoor.w), 'roomDoor.w')
  add('out', [r.x0 - 0.02 - wt, 0, r.z0 - wt - 0.05], [r.x0 - 0.02 - wt, H, r.z0 - wt - 0.05], 'Tavan ' + cm(H), 'ceilH')

  // --------------------------------------------------------------- koridor
  add('out', [h.x0, T, 0.45], [h.x1, T, 0.45], cm(h.x1 - h.x0), 'corridor.w')
  add('out', [h.x1 - 0.22, T, h.z0], [h.x1 - 0.22, T, h.z1], cm(h.z1 - h.z0), 'corridor.l')

  // ----------------------------------------------------------------- banyo
  add('out', [b.x0, T, b.z0 + 0.42], [b.x1, T, b.z0 + 0.42], cm(b.x1 - b.x0), 'bath.w')
  add('out', [bc.x1 + 0.42, T, b.z0], [bc.x1 + 0.42, T, b.z1], cm(b.z1 - b.z0), 'bath.d')
  if (has(bc)) {
    add('out', [bc.x0, T, bc.z0 - 0.07], [bc.x1, T, bc.z0 - 0.07], cm(span(bc, 'x')), 'bath.column.w', { hot: true, small: [0, 0, -0.1] })
    add('out', [bc.x1 + 0.08, T, bc.z0], [bc.x1 + 0.08, T, bc.z1], cm(span(bc, 'z')), 'bath.column.l', { hot: true })
  }
  add('out', [n.x0, T, n.z0 + 0.16], [n.x1, T, n.z0 + 0.16], cm(n.x1 - n.x0), 'bath.niche.w')
  add('out', [n.x0 + 0.14, T, n.z0], [n.x0 + 0.14, T, n.z1], cm(n.z1 - n.z0), 'bath.niche.d')
  add('out', [al.x1 + wt + 0.14, T, tub.z0], [al.x1 + wt + 0.14, T, tub.z1], 'Küvet ' + cm(tub.z1 - tub.z0), 'bath.tub.l')
  add('out', [al.x1 + wt + 0.14, T, ledge.z0], [al.x1 + wt + 0.14, T, ledge.z1], cm(ledge.z1 - ledge.z0), 'bath.d')
  add('out', [al.x0, T, tub.z0 + 0.3], [al.x1, T, tub.z0 + 0.3], cm(al.x1 - al.x0), 'bath.tub.d')

  // --------------------------------------------------- içeriden: oda duvarları
  const y = 2.12
  if (has(c)) {
    add('in', [r.x0, y, r.z1 - 0.012], [c.x0, y, r.z1 - 0.012], cm(c.x0 - r.x0), 'room.column.from')
    add('in', [c.x0, y, c.z0 - 0.012], [c.x1, y, c.z0 - 0.012], 'Kolon ' + cm(span(c, 'x')), 'room.column.w', { hot: true })
    add('in', [c.x1, y, r.z1 - 0.012], [r.x1, y, r.z1 - 0.012], cm(r.x1 - c.x1), 'room.w')
    add('in', [c.x1 + 0.012, y - 0.2, r.z1], [c.x1 + 0.012, y - 0.2, c.z0], cm(span(c, 'z')), 'room.column.d', { hot: true, small: [0.14, 0, -0.04] })
  }
  if (has(k)) {
    add('in', [k.x0 - 0.012, y + 0.12, k.z1], [k.x0 - 0.012, y + 0.12, k.z0], 'Çıkıntı ' + cm(span(k, 'z')), 'room.corner.w', { hot: true })
    add('in', [k.x0, y, k.z0 - 0.012], [r.x1, y, k.z0 - 0.012], cm(span(k, 'x')), 'room.corner.d', { hot: true, small: [-0.05, 0, -0.14] })
  }
  const wx = r.x0 + 0.14
  const wy = 2.3
  add('in', [wx, wy, r.z1], [wx, wy, w.z1], cm(r.z1 - w.z1), 'window.off')
  add('in', [wx, wy, w.z1], [wx, wy, w.z0], 'Pencere ' + cm(w.z1 - w.z0), 'window.w')
  add('in', [wx, wy, w.z0], [wx, wy, r.z0], cm(w.z0 - r.z0), 'window.w')
  add('in', [r.x0 + 0.05, 0, r.z0 + 0.03], [r.x0 + 0.05, H, r.z0 + 0.03], 'Tavan ' + cm(H), 'ceilH')
  add('in', [r.x1 - 0.03, plan.roomDoor.h + 0.13, d.roomDoor.z0], [r.x1 - 0.03, plan.roomDoor.h + 0.13, d.roomDoor.z1], 'Kapı ' + cm(plan.roomDoor.w), 'roomDoor.w')

  // --------------------------------------------------------- içeriden: banyo
  if (has(bc)) {
    add('in', [bc.x0, 1.62, bc.z0 - 0.012], [bc.x1, 1.62, bc.z0 - 0.012], cm(span(bc, 'x')), 'bath.column.w', { hot: true, small: [0, 0.1, -0.02] })
    add('in', [bc.x1 + 0.012, 1.3, bc.z0], [bc.x1 + 0.012, 1.3, bc.z1], cm(span(bc, 'z')), 'bath.column.l', { hot: true })
  }
  add('in', [n.x0, 1.3, n.z0 + 0.012], [n.x1, 1.3, n.z0 + 0.012], cm(n.x1 - n.x0), 'bath.niche.w')
  add('in', [n.x0 + 0.012, 1.1, n.z0], [n.x0 + 0.012, 1.1, n.z1], cm(n.z1 - n.z0), 'bath.niche.d')
  return out
}

// ---------------------------------------------------------------------------
// Eski (rev 1) planlar: ölçüler fotoğraftan tahmindi ve yanlıştı (5,0 x 3,4 oda,
// 4 m koridor). Mimari yeni ölçülerle değişir, renkler korunur, oda eşyaları en
// yakın duvarlarına göre taşınır.
// ---------------------------------------------------------------------------
export const isLegacyPlan = (plan) => !!plan && !(plan.rev >= PLAN_REV)

function legacyRects(p) {
  const num = (v, or) => (Number.isFinite(v) && Math.abs(v) < 30 ? v : or)
  const cw = num(p.corridor?.w, 1.2)
  const wt = num(p.wallT, 0.12)
  const cl = num(p.corridor?.l, 4)
  const z0 = num(p.room?.z0, 2.6)
  const x1 = -cw / 2 - wt
  return {
    H: num(p.ceilH, 2.75),
    room: rect(x1 - num(p.room?.w, 5), x1, z0, z0 + num(p.room?.d, 3.4)),
    corridor: rect(-cw / 2, cw / 2, 0, cl),
    bath: rect(-cw / 2, -cw / 2 + num(p.bath?.w, 2.7), cl + wt, cl + wt + num(p.bath?.d, 1.9)),
  }
}

const OLD_ROOM_WALL = '#d3ece5'

// basePlan / baseItems: koddaki güncel varsayılanlar
export function migrateLegacy(plan, items, basePlan, baseItems) {
  const old = legacyRects(plan)
  const next = JSON.parse(JSON.stringify(basePlan))
  if (plan.finish) {
    next.finish = { ...next.finish, ...plan.finish }
    if (next.finish.roomWall === OLD_ROOM_WALL) next.finish.roomWall = basePlan.finish.roomWall
  }
  const d = derive(next)
  const a = old.room
  const b = d.room
  const defaults = new Map(baseItems.map((i) => [i.id, i]))
  const near = (v, lo, hi, lo2, hi2) => (v - lo <= hi - v ? lo2 + (v - lo) : hi2 - (hi - v))
  const fixed = baseItems.filter((i) => i.zone !== 'room').map((i) => JSON.parse(JSON.stringify(i)))
  const fixedIds = new Set(fixed.map((i) => i.id))
  const moved = items
    .filter((i) => {
      if (fixedIds.has(i.id)) return false
      const [x, , z] = i.pos
      return i.zone === 'room' || (x > a.x0 - 0.1 && x < a.x1 + 0.1 && z > a.z0 - 0.1 && z < a.z1 + 0.1)
    })
    .map((i) => {
      const def = defaults.get(i.id)
      if (def && def.type === i.type) return { ...i, pos: [...def.pos], rot: def.rot, params: def.params ?? i.params }
      let [x, y, z] = i.pos
      x = near(x, a.x0, a.x1, b.x0, b.x1)
      z = near(z, a.z0, a.z1, b.z0, b.z1)
      if (Math.abs(y - old.H) < 0.01) y = next.ceilH
      const params = i.params ? { ...i.params } : undefined
      if (params?.h > next.ceilH - 0.14) params.h = next.ceilH - 0.14
      return { ...i, ...(params ? { params } : {}), pos: [x, y, z].map((v) => Math.round(v * 1000) / 1000) }
    })
  return { plan: next, items: [...fixed, ...moved] }
}
