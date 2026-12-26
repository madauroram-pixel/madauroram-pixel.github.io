// ---------------------------------------------------------------------------
// The architecture itself: walls with real openings, floors, ceilings, trim,
// doors and the window. Everything is derived from the numbers in
// data/defaults.js, so changing a slider rebuilds the flat correctly.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import * as T from './textures'
import { buildAsset } from './assets'
import { LEAF_GAP, LEAF_T } from './doors'
import { mergeGeometries, mergeGroup, scaleUV } from './merge'
import { derive, outlines } from './plan'

const mesh = (geo, mat, cast = true, receive = true) => {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = cast
  m.receiveShadow = receive
  return m
}

const boxMesh = (w, h, d, mat, cast = true, receive = true) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, cast, receive)

// Görünmez gölge kaynağı: duvar ya da tavan gizlendiğinde bile güneş içeri
// sızmasın diye tüm kabuğun tek parça bir kopyası gölge haritasına çizilir.
const shadowOnlyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })

// Dokunun bir tekrarı kaç metre? Banyo fayansı 15,25 cm (6 göz), koridor 33,5 cm.
const TILE_WALL = 0.1525 * 6
const TILE_HALL = 0.335 * 4
const TILE_BATH = 0.2 * 6
const texScale = (mat, M) => (mat === M.wallTileBath ? TILE_WALL : 1.35)

export { derive }

function placeFaceUV(geo, face, u0, v0, uw, vh) {
  const a = geo.attributes.uv
  for (let i = face * 4; i < face * 4 + 4; i++) a.setXY(i, u0 + a.getX(i) * uw, v0 + a.getY(i) * vh)
  a.needsUpdate = true
}

// ---------------------------------------------------------------------------
// Süpürgelik ve kartonpiyer: bir kesit, duvar çizgisi boyunca kaydırılır ve
// köşelerde gönyeli birleşir. Kolonun etrafını da gerçekteki gibi döner.
// profile: [duvardan dışarı, yükseklik] noktaları, tavandan/üstten aşağı doğru.
// ---------------------------------------------------------------------------
function sweep(seg, prev, next, profile, range = null) {
  const dir = (s) => {
    const x = s.b[0] - s.a[0]
    const z = s.b[1] - s.a[1]
    const l = Math.hypot(x, z)
    return [x / l, z / l, l]
  }
  const [dx, dz, len] = dir(seg)
  const n = [dz, -dx] // iç taraf
  const [px, pz] = dir(prev)
  const [qx, qz] = dir(next)
  const t0 = range ? range[0] : 0
  const t1 = range ? range[1] : len
  // iç köşede kısalır, dış köşede (kolon) uzar
  const kStart = t0 <= 0.001 ? dx * pz - dz * px : 0
  const kEnd = t1 >= len - 0.001 ? -(qx * n[0] + qz * n[1]) : 0
  const pt = (t, k, [o, y]) => {
    const s = t + k * o
    return [seg.a[0] + dx * s + n[0] * o, y, seg.a[1] + dz * s + n[1] * o]
  }
  const pos = []
  const uv = []
  const tri = (p, q, r, a, b, c) => {
    pos.push(...p, ...q, ...r)
    uv.push(...a, ...b, ...c)
  }
  let v = 0
  for (let i = 0; i < profile.length - 1; i++) {
    const A = pt(t0, kStart, profile[i])
    const B = pt(t1, kEnd, profile[i])
    const C = pt(t0, kStart, profile[i + 1])
    const D = pt(t1, kEnd, profile[i + 1])
    const v2 = v + Math.hypot(profile[i + 1][0] - profile[i][0], profile[i + 1][1] - profile[i][1])
    tri(A, B, C, [t0, v], [t1, v], [t0, v2])
    tri(B, D, C, [t1, v], [t1, v2], [t0, v2])
    v = v2
  }
  // açıkta kalan uçları kapat (kapı yanında biten süpürgelik)
  const cap = (t, flip) => {
    const c = pt(t, 0, [0, profile[profile.length - 1][1]])
    for (let i = 0; i < profile.length - 1; i++) {
      const a = pt(t, 0, profile[i])
      const b = pt(t, 0, profile[i + 1])
      if (flip) tri(c, b, a, [0, 0], [0, 0], [0, 0])
      else tri(c, a, b, [0, 0], [0, 0], [0, 0])
    }
  }
  if (range && t0 > 0.001) cap(t0, false)
  if (range && t1 < len - 0.001) cap(t1, true)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

// Fotoğraftaki kademeli alçı kartonpiyer
const crownProfile = (H, h) =>
  [
    [0.115, 0],
    [0.115, 0.1],
    [0.104, 0.12],
    [0.1, 0.22],
    [0.082, 0.3],
    [0.078, 0.38],
    [0.058, 0.47],
    [0.044, 0.58],
    [0.038, 0.68],
    [0.03, 0.72],
    [0.028, 0.84],
    [0.014, 0.88],
    [0.012, 1],
    [0, 1],
  ].map(([o, f]) => [o, H - f * h])
const skirtProfile = (h, t = 0.014) => [
  [0, h],
  [t * 0.6, h],
  [t, h - 0.006],
  [t, 0],
]

// Duvar dibinde ve köşelerde doğal kararma. Gerçek zamanlı hesap yerine ince,
// saydam şeritler: ekran kartına yük getirmez.
const shadeMat = new THREE.MeshBasicMaterial({
  color: 0x20262a,
  transparent: true,
  depthWrite: false,
  vertexColors: true,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
})
function shadeStrip(quads) {
  const pos = []
  const col = []
  quads.forEach(([p, q, r, s, a]) => {
    // p-q koyu kenar, r-s saydam kenar (p-s ve q-r karşılıklı)
    ;[
      [p, a],
      [q, a],
      [r, 0],
      [p, a],
      [r, 0],
      [s, 0],
    ].forEach(([pt, al]) => {
      pos.push(...pt)
      col.push(1, 1, 1, al)
    })
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4))
  const m = new THREE.Mesh(g, shadeMat)
  m.userData.noRay = true
  m.renderOrder = 1
  return m
}

// Bir bölgenin iç çizgisini gezip süpürgelik, kartonpiyer ve kararmaları kurar.
// cuts: kesit görünümünde o duvarla birlikte gizlenecek parçaların yönü.
function trimZone(M, out, segs, opts) {
  const { H, base, crown, skirtMat, crownMat = M.trim, gaps = {}, cuts = {}, shade = 0.3 } = opts
  const n = segs.length
  segs.forEach((seg, i) => {
    const prev = segs[(i + n - 1) % n]
    const next = segs[(i + 1) % n]
    const len = Math.hypot(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1])
    const dx = (seg.b[0] - seg.a[0]) / len
    const dz = (seg.b[1] - seg.a[1]) / len
    const nx = dz
    const nz = -dx
    const cut = cuts[seg.wall] || null
    // her duvar için iki grup: hep görünen (süpürgelik) ve tavanla gizlenen
    const holder = (ceil) => {
      const g = new THREE.Group()
      g.position.set(seg.a[0], 0, seg.a[1])
      g.updateMatrix()
      if (cut) g.userData.cutNormal = cut
      g.userData.ceil = ceil
      out.group.add(g)
      if (cut || ceil) out.walls.push(g)
      return g
    }
    const put = (g, geo, mat) => {
      geo.translate(-seg.a[0], 0, -seg.a[1])
      const m = mesh(geo, mat, false, true)
      g.add(m)
      return m
    }
    const low = holder(false)
    if (base > 0) {
      // kapı kasalarında kesilen süpürgelik parçaları
      const holes = (gaps[seg.wall] || [])
        .map(([p, q]) => {
          const t = (pt) => (pt[0] - seg.a[0]) * dx + (pt[1] - seg.a[1]) * dz
          const off = Math.abs((p[0] - seg.a[0]) * nx + (p[1] - seg.a[1]) * nz)
          return off < 0.03 ? [Math.min(t(p), t(q)), Math.max(t(p), t(q))] : null
        })
        .filter(Boolean)
        .sort((a, b) => a[0] - b[0])
      let c = 0
      const runs = []
      holes.forEach(([a, b]) => {
        if (a > c + 0.02) runs.push([c, Math.min(a, len)])
        c = Math.max(c, b)
      })
      if (c < len - 0.02) runs.push([c, len])
      runs.forEach((r) => put(low, sweep(seg, prev, next, skirtProfile(base), r), skirtMat))
    }
    if (crown > 0) put(holder(true), sweep(seg, prev, next, crownProfile(H, crown)), crownMat)

    if (shade > 0) {
      // zemin boyunca
      const w = 0.3
      const e = 0.004
      const p = [seg.a[0], e, seg.a[1]]
      const q = [seg.b[0], e, seg.b[1]]
      const floor = shadeStrip([[p, q, [q[0] + nx * w, e, q[2] + nz * w], [p[0] + nx * w, e, p[2] + nz * w], shade]])
      out.group.add(floor)
      // iç köşelerde yukarı doğru (duvarla birlikte gizlenir)
      const inner = (d1, d2) => d2[0] * d1[1] - d2[1] * d1[0] > 0.5
      const nd = [next.b[0] - next.a[0], next.b[1] - next.a[1]]
      const nl = Math.hypot(...nd)
      const pd = [prev.b[0] - prev.a[0], prev.b[1] - prev.a[1]]
      const pl = Math.hypot(...pd)
      const cw = Math.min(0.24, len)
      const k = 0.002
      const quads = []
      const at = (t, y) => [seg.a[0] + dx * t + nx * k - seg.a[0], y, seg.a[1] + dz * t + nz * k - seg.a[1]]
      if (inner([dx, dz], [nd[0] / nl, nd[1] / nl])) quads.push([at(len, 0), at(len, H), at(len - cw, H), at(len - cw, 0), shade * 0.6])
      if (inner([pd[0] / pl, pd[1] / pl], [dx, dz])) quads.push([at(0, H), at(0, 0), at(cw, 0), at(cw, H), shade * 0.6])
      if (quads.length) low.add(shadeStrip(quads))
    }
  })
}

// ---------------------------------------------------------------------------
// One wall: a line in plan, with openings punched through it.
// Local space: +x runs from `from` to `to`, +z is the "A" face.
// A face normal in world space = (-dz, dx) / length.
// ---------------------------------------------------------------------------
function buildWall(opts, M, out) {
  const {
    from,
    to,
    h,
    t,
    matA,
    matB,
    openings = [],
    cutNormal = null,
    matTo = null, // bitiş ucu açıkta kalıyorsa kaplaması
  } = opts

  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const len = Math.hypot(dx, dz)
  const g = new THREE.Group()
  g.position.set(from[0], 0, from[1])
  g.rotation.y = Math.atan2(-dz, dx)
  g.updateMatrix()
  // Kesit görünümünde duvar; süpürgelik, kartonpiyer ve kapı kasasıyla birlikte
  // gizlenir. Gölge kaynakları ayrı, onlar hep yerinde kalır.
  if (cutNormal) {
    g.userData.cutNormal = cutNormal
    out.walls.push(g)
  }

  const edge = M.wallOuter
  const cut = M.wallCut // üstten bakınca duvar kesiti koyu görünsün, plan gibi okunsun
  const faces = [matTo || edge, edge, cut, cut, matA, matB]
  const sA = texScale(matA, M)
  const sB = texScale(matB, M)
  const addProxy = (x, y, w, hh) => {
    const pg = new THREE.BoxGeometry(w, hh, t)
    pg.translate(x, y, 0)
    pg.applyMatrix4(g.matrix)
    out.proxies.push(pg)
  }

  const addSlab = (x0, x1, y0, y1) => {
    const w = x1 - x0
    const hh = y1 - y0
    if (w <= 0.001 || hh <= 0.001) return
    const geo = new THREE.BoxGeometry(w, hh, t)
    // UV duvarın kendisine bağlı: kapı üstündeki parça ile yanındaki aynı hizada
    // kalsın, fayans derzleri kaymasın.
    placeFaceUV(geo, 4, x0 / sA, y0 / sA, w / sA, hh / sA)
    placeFaceUV(geo, 5, (len - x1) / sB, y0 / sB, w / sB, hh / sB)
    if (matTo) placeFaceUV(geo, 0, 0, y0 / texScale(matTo, M), t / texScale(matTo, M), hh / texScale(matTo, M))
    const m = mesh(geo, faces, false, true)
    m.position.set(x0 + w / 2, y0 + hh / 2, 0)
    g.add(m)
    addProxy(x0 + w / 2, y0 + hh / 2, w, hh)
  }

  const sorted = [...openings].sort((a, b) => a.at - b.at)
  let cursor = 0
  sorted.forEach((o) => {
    const x0 = o.at - o.w / 2
    const x1 = o.at + o.w / 2
    addSlab(cursor, x0, 0, h)
    if (o.bottom > 0) addSlab(x0, x1, 0, o.bottom)
    if (o.top < h) addSlab(x0, x1, o.top, h)
    // nişin arkası model tarafından kapatılıyor, gölge sızmasın diye dolduruyoruz
    if (o.type === 'niche') addProxy(o.at, o.top / 2, o.w, o.top)
    cursor = x1
  })
  addSlab(cursor, len, 0, h)

  const leaves = []
  sorted.forEach((o) => {
    if (o.type === 'door') leaves.push(addDoorway(g, o, t, M))
    if (o.type === 'window') addWindow(g, o, t, M, out)
  })

  mergeGroup(g)
  // kanatlar dönüyor: duvarın geometrisine karışmaz ama onunla birlikte gizlenir
  leaves.forEach((leaf) => g.add(leaf))
  out.doors.push(...leaves)
  out.group.add(g)
  return g
}

// --------------------------------------------------------------- door frame
// Kasayı duvara ekler, kanadı ayrı döndürür (açısını motor verir)
function addDoorway(parent, o, t, M) {
  const frameW = 0.04
  const casing = o.casing ?? 0.075
  const cw = o.w
  const ch = o.top
  const matFrame = o.frameMat || M.doorWood
  const matGroove = o.frameMat ? matFrame : M.doorGroove

  // jamb lining inside the reveal
  const lining = (x, w, hh, y) => {
    const m = boxMesh(w, hh, t + 0.004, matFrame, true, true)
    m.position.set(x, y, 0)
    parent.add(m)
  }
  // duvarın kesit yüzüyle aynı düzleme düşmesin diye 3 mm içeride
  const e = 0.003
  lining(o.at - cw / 2 - frameW / 2 + e, frameW, ch + frameW, (ch + frameW) / 2)
  lining(o.at + cw / 2 + frameW / 2 - e, frameW, ch + frameW, (ch + frameW) / 2)
  lining(o.at, cw + frameW * 2, frameW, ch + frameW / 2 - e)

  // architrave on both faces
  ;[1, -1].forEach((s) => {
    const z = s * (t / 2 + 0.008)
    const left = boxMesh(casing, ch + casing, 0.016, matFrame, false, true)
    left.position.set(o.at - cw / 2 - casing / 2, (ch + casing) / 2, z)
    parent.add(left)
    const right = left.clone()
    right.position.x = o.at + cw / 2 + casing / 2
    parent.add(right)
    const top = boxMesh(cw + casing * 2, casing, 0.016, matFrame, false, true)
    top.position.set(o.at, ch + casing / 2, z)
    parent.add(top)
  })

  const thr = boxMesh(cw, 0.012, t, M.alu, false, true)
  thr.position.set(o.at, 0.006, 0)
  parent.add(thr)

  // ---- the leaf ----
  const leaf = new THREE.Group()
  const lw = cw - LEAF_GAP
  const lh = ch - 0.015
  const lt = LEAF_T
  const slab = boxMesh(lw, lh, lt, matFrame, true, true)
  slab.position.set(lw / 2, lh / 2, 0)
  leaf.add(slab)

  const glassFrac = o.glass ?? 0
  const inset = 0.115 // kanadın düz kenarı
  const pw = lw - inset * 2
  let top = lh - 0.13
  if (glassFrac > 0) {
    // üstte buzlu cam: fotoğraflardaki bütün kapılarda aynı
    const paneH = lh * glassFrac
    const paneY = top - paneH / 2
    const pane = boxMesh(pw, paneH, lt + 0.002, o.glassMat || M.glassFrosted, false, false)
    pane.position.set(lw / 2, paneY, 0)
    leaf.add(pane)
    const bar = 0.022
    ;[
      [pw + bar * 2, bar, 0, paneH / 2 + bar / 2],
      [pw + bar * 2, bar, 0, -paneH / 2 - bar / 2],
      [bar, paneH, -pw / 2 - bar / 2, 0],
      [bar, paneH, pw / 2 + bar / 2, 0],
    ].forEach(([bw, bh, bx, by]) => {
      const m = boxMesh(bw, bh, lt + 0.014, matFrame, true, true)
      m.position.set(lw / 2 + bx, paneY + by, 0)
      leaf.add(m)
    })
    top = paneY - paneH / 2 - 0.085
  }
  // altta üç eş kabartmalı ayna
  const rows = [1 / 3, 1 / 3, 1 / 3]
  const gap = 0.1
  const free = top - 0.13 - gap * (rows.length - 1)
  rows.forEach((f) => {
    const ph = free * f
    ;[1, -1].forEach((s) => {
      ;[
        [pw, ph, 0.01, matFrame],
        [pw - 0.024, ph - 0.024, 0.0106, matGroove],
        [pw - 0.052, ph - 0.052, 0.017, matFrame],
      ].forEach(([bw, bh, bd, mat]) => {
        const p = boxMesh(bw, bh, bd, mat, false, true)
        p.position.set(lw / 2, top - ph / 2, s * (lt / 2 + bd / 2))
        leaf.add(p)
      })
    })
    top -= ph + gap
  })

  // handle
  const plate = boxMesh(0.036, 0.2, 0.005, M.brass, false, false)
  plate.position.set(lw - 0.06, lh * 0.47, lt / 2 + 0.003)
  leaf.add(plate)
  const lever = mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.11, 10).rotateZ(Math.PI / 2), M.brass)
  lever.position.set(lw - 0.11, lh * 0.5, lt / 2 + 0.034)
  leaf.add(lever)
  const plate2 = plate.clone()
  plate2.position.z = -lt / 2 - 0.003
  leaf.add(plate2)
  const lever2 = lever.clone()
  lever2.position.z = -lt / 2 - 0.034
  leaf.add(lever2)

  const hingeRight = o.hinge === 'right'
  const turn = (hingeRight ? -1 : 1) * (o.flip ? -1 : 1)
  const side = hingeRight ? turn : -turn // açıldığı yüz: +1 A yüzü, -1 B yüzü
  // menteşe pimleri açıldığı yüzde görünür
  ;[0.16, 0.5, 0.84].forEach((f) => {
    const pin = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), M.alu, false, false)
    pin.position.set(0, lh * f, side * (lt / 2 + 0.004))
    leaf.add(pin)
  })
  // dönme ekseni kanadın köşesi: kapalıyken yüzle bir hizada, açılınca boşluğun içinde kalır
  leaf.children.forEach((m) => (m.position.z -= (side * lt) / 2))
  mergeGroup(leaf)
  leaf.position.set(hingeRight ? o.at + cw / 2 : o.at - cw / 2, 0.012, (side * t) / 2)
  if (hingeRight) leaf.scale.x = -1
  leaf.userData.door = o.id
  leaf.userData.turn = turn
  return leaf
}

// ------------------------------------------------------------------- window
function addWindow(parent, o, t, M, out) {
  const w = o.w
  const sill = o.bottom
  const h = o.top - o.bottom
  const g = new THREE.Group()
  g.position.set(o.at, 0, 0)
  parent.add(g)

  const fw = 0.072
  const addF = (x, y, ww, hh, d = t * 0.6) => {
    const m = boxMesh(ww, hh, d, M.mdfWhite, true, true)
    m.position.set(x, y, 0)
    g.add(m)
  }
  addF(-w / 2 + fw / 2, sill + h / 2, fw, h)
  addF(w / 2 - fw / 2, sill + h / 2, fw, h)
  addF(0, o.top - fw / 2, w, fw)
  addF(0, sill + fw / 2, w, fw)
  addF(0, sill + h / 2, 0.05, h) // centre mullion

  // inner sill board (interior side = local +z)
  const board = boxMesh(w + 0.06, 0.03, t + 0.05, M.mdfWhite, true, true)
  board.position.set(0, sill - 0.015, 0.025)
  g.add(board)

  const glass = mesh(new THREE.PlaneGeometry(w - fw * 2, h - fw * 2), M.glass, false, false)
  glass.position.set(0, sill + h / 2, 0)
  glass.userData.noRay = true
  g.add(glass)
  out.windows.push(g)
}

// ---------------------------------------------------------------------------
// Floors + ceilings
// ---------------------------------------------------------------------------
function addSlabs(out, rect, floorMat, ceilMat, H, opts = {}) {
  const w = rect.x1 - rect.x0
  const d = rect.z1 - rect.z0
  const cx = (rect.x0 + rect.x1) / 2
  const cz = (rect.z0 + rect.z1) / 2

  const sc = opts.floorScale || 1.35
  const floor = mesh(scaleUV(new THREE.PlaneGeometry(w, d), w / sc / (opts.stretch || 1), d / sc), floorMat, false, true)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(cx, 0, cz)
  floor.userData.floor = true
  out.group.add(floor)
  out.floors.push(floor)

  const ceil = mesh(new THREE.PlaneGeometry(w, d), ceilMat, false, true)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(cx, H, cz)
  out.group.add(ceil)
  out.ceilings.push(ceil)

  const roof = new THREE.BoxGeometry(w + 0.3, 0.1, d + 0.3)
  roof.translate(cx, opts.roofY + 0.05, cz)
  out.proxies.push(roof)
}

// plaster ceiling rose, like the one over the corridor light
function ceilingRose(mat, x, z, H, r = 0.46) {
  const pts = [
    [0, -0.03],
    [0.16, -0.028],
    [0.2, -0.018],
    [0.5, -0.016],
    [0.58, -0.022],
    [0.66, -0.013],
    [0.88, -0.011],
    [0.94, -0.015],
    [1, -0.008],
    [1, 0],
  ].map(([k, y]) => new THREE.Vector2(k * r, y))
  const m = mesh(new THREE.LatheGeometry(pts, 56), mat, false, true)
  m.position.set(x, H, z)
  return m
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
export function buildShell(plan, M) {
  const out = {
    group: new THREE.Group(),
    walls: [],
    floors: [],
    ceilings: [],
    doors: [],
    windows: [],
    proxies: [],
  }
  out.group.name = 'shell'

  const d = derive(plan)
  const { wt, corridor, jog, room, column, corner, bath, niche, alcove, bathColumn, H, bathH } = d
  const farZ = Math.max(room.z1, bath.z1)

  // ---------------------------------------------------------------- floors
  addSlabs(out, corridor, M.floorTile, M.ceiling, H, { roofY: H, floorScale: TILE_HALL })
  addSlabs(out, room, M.floorWood, M.ceilingRoom, H, { roofY: H, floorScale: 1.4, stretch: 2 })
  ;[bath, niche, alcove].forEach((r) =>
    addSlabs(out, r, M.floorBath, M.ceilingBath, bathH, { roofY: H, floorScale: TILE_BATH })
  )

  // doorway floor patches so there is no gap under the jambs
  const patch = (x, z, w, dd, matF, sc) => {
    const m = mesh(scaleUV(new THREE.PlaneGeometry(w, dd), w / sc, dd / sc), matF, false, true)
    m.rotation.x = -Math.PI / 2
    m.position.set(x, 0.001, z)
    out.group.add(m)
  }
  patch(d.entryDoor.x, -wt / 2, plan.entryDoor.w + 0.1, wt + 0.02, M.floorTile, TILE_HALL)
  patch(room.x1 + wt / 2, d.roomDoor.z, wt + 0.02, plan.roomDoor.w + 0.1, M.floorTile, TILE_HALL)
  patch(d.bathDoor.x, corridor.z1 + wt / 2, plan.bathDoor.w + 0.1, wt + 0.02, M.floorBath, TILE_BATH)

  // --------------------------------------------------------------- ceiling
  // Tavan gizlendiğinde kartonpiyer göbekleri de gizlensin.
  ;[
    ceilingRose(M.trim, 0.02, corridor.z1 * 0.45, H, 0.26),
    ceilingRose(M.crownRoom, (room.x0 + room.x1) / 2, (room.z0 + room.z1) / 2, H, 0.26),
  ].forEach((r) => {
    out.group.add(r)
    out.ceilings.push(r)
  })

  // ----------------------------------------------------------------- walls
  const fin = plan.finish
  const paint = (side) => (fin.accentSide === side ? M.wallAccent : M.wallRoom)
  const mCor = M.wallCorridor
  const mTile = M.wallTileBath
  const mOut = M.wallOuter
  const W = (o) => buildWall({ h: H, t: wt, ...o }, M, out)
  const V = (x, z) => new THREE.Vector3(x, 0, z)
  const sharedX = corridor.x0 - wt / 2 // koridor <-> oda duvarı
  const eastX = corridor.x1 + wt / 2 // koridor <-> dolap duvarı

  // 1 · giriş duvarı -------------------------------------------------------
  W({
    from: [-(corridor.x1 + wt), -wt / 2],
    to: [corridor.x1 + wt, -wt / 2],
    matA: mCor,
    matB: mOut,
    cutNormal: V(0, 1),
    openings: [
      {
        at: corridor.x1 + wt + d.entryDoor.x,
        w: plan.entryDoor.w,
        bottom: 0,
        top: plan.entryDoor.h,
        type: 'door',
        id: 'entryDoor',
        hinge: 'left', // yürürken sağ taraftan menteşeli, içeri açılır
        flip: true,
        glass: 0.2,
        casing: 0.07,
      },
    ],
  })

  // 2 · koridorun sağ duvarı (odanın kapı duvarı) --------------------------
  const splitZ = Math.min(Math.max(room.z0, 0), corridor.z1)
  if (splitZ > 0.02) {
    W({ from: [sharedX, splitZ], to: [sharedX, -wt], matA: mCor, matB: mOut, cutNormal: V(1, 0) })
  }
  W({
    from: [sharedX, corridor.z1],
    to: [sharedX, splitZ],
    matA: mCor,
    matB: paint('door'),
    openings: [
      {
        at: corridor.z1 - d.roomDoor.z,
        w: plan.roomDoor.w,
        bottom: 0,
        top: plan.roomDoor.h,
        type: 'door',
        id: 'roomDoor',
        hinge: 'right', // menteşe yatak tarafında, odaya doğru açılır
        glass: 0.2,
        frameMat: fin.roomDoor ? M.doorPainted : null,
      },
    ],
  })
  // koridor bittikten sonra oda banyo ile komşu
  W({ from: [sharedX, corridor.z1], to: [sharedX, farZ + wt], matA: paint('door'), matB: mTile })

  // 3 · koridorun sol duvarı + gömme dolap nişi ----------------------------
  const wd = plan.wardrobe
  W({
    from: [eastX, -wt],
    to: [eastX, niche.z0],
    matA: mCor,
    matB: mOut,
    cutNormal: V(-1, 0),
    openings: [{ at: wd.z0 + wd.len / 2 + wt, w: wd.len, bottom: 0, top: wd.h, type: 'niche' }],
  })
  W({ from: [eastX, niche.z0], to: [eastX, corridor.z1], matA: mCor, matB: mTile })
  const wardrobe = buildAsset('wardrobe', M, { w: wd.len, h: wd.h, d: wd.depth, open: wd.open })
  wardrobe.position.set(corridor.x1 + wd.depth / 2, 0, wd.z0 + wd.len / 2)
  wardrobe.rotation.y = -Math.PI / 2
  wardrobe.userData.cutNormal = V(-1, 0)
  out.group.add(wardrobe)
  out.walls.push(wardrobe)

  // 4 · koridorun ucu = banyonun giriş duvarı ------------------------------
  W({
    // oda duvarının içinden başlar; ucu odaya taşarsa boyanın üstünde şerit olur
    from: [corridor.x0 - wt / 2, corridor.z1 + wt / 2],
    to: [corridor.x1 + wt, corridor.z1 + wt / 2],
    matA: mTile,
    matB: mCor,
    matTo: mTile,
    openings: [
      {
        at: d.bathDoor.x - (corridor.x0 - wt / 2),
        w: plan.bathDoor.w,
        bottom: 0,
        top: plan.bathDoor.h,
        type: 'door',
        id: 'bathDoor',
        hinge: 'left', // yürürken sağdan menteşeli, desenli duvara yaslanır
        flip: true,
        glass: 0.2,
        glassMat: M.glassBlue,
        casing: 0.08,
      },
    ],
  })

  // 5 · klozet girintisi ve küvetin baş duvarı -----------------------------
  W({
    from: [corridor.x1 + wt, niche.z0 - wt / 2],
    to: [niche.x1 + wt, niche.z0 - wt / 2],
    matA: mTile,
    matB: mOut,
    cutNormal: V(0, 1),
  })
  W({
    from: [niche.x1 + wt / 2, niche.z0],
    to: [niche.x1 + wt / 2, alcove.z0],
    matA: mTile,
    matB: mOut,
    matTo: mTile,
    cutNormal: V(-1, 0),
  })
  W({
    from: [niche.x1 + wt, alcove.z0 - wt / 2],
    to: [alcove.x1 + wt, alcove.z0 - wt / 2],
    matA: mTile,
    matB: mOut,
    cutNormal: V(0, 1),
  })

  // 6 · küvet duvarı ve lavabo duvarı --------------------------------------
  W({
    from: [alcove.x1 + wt / 2, alcove.z0],
    to: [alcove.x1 + wt / 2, bath.z1 + wt],
    matA: mTile,
    matB: mOut,
    cutNormal: V(-1, 0),
  })
  W({
    from: [alcove.x1 + wt, bath.z1 + wt / 2],
    to: [corridor.x0 - wt, bath.z1 + wt / 2],
    matA: mTile,
    matB: mOut,
    cutNormal: V(0, -1),
  })

  // 7 · odanın kanepe duvarı -----------------------------------------------
  W({
    from: [room.x1 + wt, room.z1 + wt / 2],
    to: [room.x0 - wt, room.z1 + wt / 2],
    matA: paint('z1'),
    matB: mOut,
    cutNormal: V(0, -1),
  })

  // 8 · odanın yatak/masa duvarı -------------------------------------------
  W({
    from: [room.x0 - wt, room.z0 - wt / 2],
    to: [room.x1 + wt, room.z0 - wt / 2],
    matA: paint('z0'),
    matB: mOut,
    cutNormal: V(0, 1),
  })

  // 9 · pencere duvarı -----------------------------------------------------
  W({
    from: [room.x0 - wt / 2, room.z1 + wt],
    to: [room.x0 - wt / 2, room.z0 - wt],
    matA: paint('window'),
    matB: mOut,
    cutNormal: V(1, 0),
    openings: [
      {
        at: room.z1 + wt - d.window.z,
        w: plan.window.w,
        bottom: plan.window.sill,
        top: plan.window.sill + plan.window.h,
        type: 'window',
      },
    ],
  })

  // -------------------------------------------------- kolonlar ve çıkıntılar
  const block = (s, mat, scale, cutNormal, h = H) => {
    const w = s.x1 - s.x0
    const dd = s.z1 - s.z0
    if (w < 0.006 || dd < 0.006) return
    const geo = new THREE.BoxGeometry(w, h, dd)
    placeFaceUV(geo, 0, 0, 0, dd / scale, h / scale)
    placeFaceUV(geo, 1, 0, 0, dd / scale, h / scale)
    placeFaceUV(geo, 4, 0, 0, w / scale, h / scale)
    placeFaceUV(geo, 5, 0, 0, w / scale, h / scale)
    const m = mesh(geo, [mat, mat, M.wallCut, M.wallCut, mat, mat], false, true)
    m.position.set((s.x0 + s.x1) / 2, h / 2, (s.z0 + s.z1) / 2)
    m.userData.solid = s.id
    if (cutNormal) {
      m.userData.cutNormal = cutNormal
      out.walls.push(m)
    }
    out.group.add(m)
    const pg = geo.clone()
    pg.translate(m.position.x, m.position.y, m.position.z)
    out.proxies.push(pg)
  }
  block(column, paint('z1'), 1.35, V(0, -1))
  block(corner, paint('door'), 1.35, null)
  block(jog, mCor, 1.35, splitZ > 0.02 ? V(1, 0) : null)
  block(bathColumn, mTile, TILE_WALL, V(0, -1))
  // küvetin ucundaki fayanslı set
  const lg = d.ledge
  if (lg.z1 - lg.z0 > 0.02) {
    const [w, l, h] = [lg.x1 - lg.x0, lg.z1 - lg.z0, plan.bath.tub.h]
    const geo = new THREE.BoxGeometry(w, h, l)
    placeFaceUV(geo, 0, 0, 0, l / TILE_WALL, h / TILE_WALL)
    placeFaceUV(geo, 1, 0, 0, l / TILE_WALL, h / TILE_WALL)
    placeFaceUV(geo, 2, 0, 0, w / TILE_WALL, l / TILE_WALL)
    placeFaceUV(geo, 4, 0, 0, w / TILE_WALL, h / TILE_WALL)
    placeFaceUV(geo, 5, 0, 0, w / TILE_WALL, h / TILE_WALL)
    const m = mesh(geo, mTile, true, true)
    m.position.set((lg.x0 + lg.x1) / 2, h / 2, (lg.z0 + lg.z1) / 2)
    out.group.add(m)
  }

  // ------------------------------------ süpürgelik, kartonpiyer, kararmalar
  const lines = outlines(d)
  const around = (a, b, axis, fixed, casing) =>
    axis === 'x'
      ? [
          [a - casing, fixed],
          [b + casing, fixed],
        ]
      : [
          [fixed, a - casing],
          [fixed, b + casing],
        ]
  const roomCuts = { z1: V(0, -1), z0: V(0, 1), window: V(1, 0) }
  trimZone(M, out, lines.room, {
    H,
    base: plan.trim.base,
    crown: 0,
    skirtMat: M.skirtWood,
    cuts: roomCuts,
    gaps: { door: [around(d.roomDoor.z0, d.roomDoor.z1, 'z', room.x1, 0.075)] },
  })
  // kartonpiyer pencere duvarında öne çıkıp perdelik oluyor
  const pelmet = plan.trim.pelmet || 0
  trimZone(M, out, outlines(d, pelmet).room, { H, base: 0, crown: plan.trim.crown, crownMat: M.crownRoom, shade: 0, cuts: roomCuts })
  if (pelmet > 0.03 && plan.trim.crown > 0) {
    const g = new THREE.Group()
    g.position.set(room.x0 + pelmet - 0.008, H - plan.trim.crown / 2, d.window.z)
    g.userData.cutNormal = V(1, 0)
    g.userData.ceil = true
    const len = room.z1 - room.z0
    const back = boxMesh(0.016, plan.trim.crown, len, M.crownRoom, false, true)
    back.position.z = (room.z0 + room.z1) / 2 - d.window.z
    g.add(back)
    // perde rayı
    const rail = boxMesh(0.03, 0.02, len - 0.04, M.trim, false, true)
    rail.position.set(-pelmet / 2 + 0.01, plan.trim.crown / 2 - 0.012, back.position.z)
    g.add(rail)
    out.group.add(g)
    out.walls.push(g)
  }
  trimZone(M, out, lines.corridor, {
    H,
    base: plan.trim.base,
    crown: plan.trim.crown,
    skirtMat: M.skirtHall,
    cuts: { jog: splitZ > 0.02 ? V(1, 0) : null, entry: V(0, 1), wardrobe: V(-1, 0) },
    gaps: {
      side: [around(d.roomDoor.z0, d.roomDoor.z1, 'z', corridor.x0, 0.075)],
      end: [around(d.bathDoor.x0, d.bathDoor.x1, 'x', corridor.z1, 0.08)],
      entry: [around(d.entryDoor.x0, d.entryDoor.x1, 'x', 0, 0.07)],
      wardrobe: [around(wd.z0, wd.z0 + wd.len, 'z', corridor.x1, 0)],
    },
  })
  trimZone(M, out, lines.bath, {
    H: bathH,
    base: 0,
    crown: 0,
    shade: 0.26,
    cuts: {
      far: V(0, -1),
      tub: V(-1, 0),
      tubEnd: V(0, 1),
      nicheSide: V(-1, 0),
      niche: V(0, 1),
    },
  })

  // ------------------------------------------------------------ outside view
  const view = T.cityView(false)
  const viewNight = T.cityView(true)
  const outdoorMat = new THREE.MeshBasicMaterial({ map: view.map })
  const outdoor = new THREE.Mesh(new THREE.PlaneGeometry(13, 8.1), outdoorMat)
  outdoor.position.set(room.x0 - wt - 3.4, 1.9, d.window.z)
  outdoor.rotation.y = Math.PI / 2
  outdoor.userData.noRay = true
  out.group.add(outdoor)
  out.outdoor = outdoor
  out.setOutdoorNight = (night) => {
    outdoorMat.map = night ? viewNight.map : view.map
    outdoorMat.needsUpdate = true
  }

  // tüm gölge kaynakları tek çizim çağrısı
  const proxy = new THREE.Mesh(mergeGeometries(out.proxies, false), shadowOnlyMat)
  proxy.castShadow = true
  proxy.receiveShadow = false
  proxy.frustumCulled = false
  proxy.userData.noRay = true
  out.group.add(proxy)
  out.proxies.forEach((g) => g.dispose())
  out.proxies = []

  // --------------------------------------------------------------- exports
  out.derived = d
  out.windowWorld = {
    pos: new THREE.Vector3(room.x0 - wt / 2, plan.window.sill + plan.window.h / 2, d.window.z),
    normal: new THREE.Vector3(1, 0, 0), // pencereden odaya bakan yön
    w: plan.window.w,
    h: plan.window.h,
  }
  // Kapı geçitleri odalara taşacak kadar uzun; yoksa duvar payı yüzünden
  // kapıdan geçmek mümkün olmuyor.
  const reach = 0.34
  out.walkRects = [
    { ...corridor, name: 'corridor' },
    { ...room, name: 'room' },
    { ...bath, name: 'bath' },
    { ...niche, z1: bath.z0 + 0.6, name: 'bath' },
    { x0: d.entryDoor.x0 + 0.1, x1: d.entryDoor.x1 - 0.1, z0: -wt - 0.4, z1: reach, name: 'door' },
    {
      x0: room.x1 - reach,
      x1: corridor.x0 + reach,
      z0: d.roomDoor.z0 + 0.1,
      z1: d.roomDoor.z1 - 0.1,
      name: 'door',
    },
    {
      x0: d.bathDoor.x0 + 0.1,
      x1: d.bathDoor.x1 - 0.1,
      z0: corridor.z1 - reach,
      z1: bath.z0 + reach,
      name: 'door',
    },
  ]
  // kolonların içinden yürünmesin
  out.solids = [column, corner, jog, bathColumn].filter((s) => s.x1 - s.x0 > 0.01 && s.z1 - s.z0 > 0.01)
  out.bounds = new THREE.Box3(
    new THREE.Vector3(room.x0 - wt, 0, -wt),
    new THREE.Vector3(alcove.x1 + wt, H, farZ + wt)
  )
  return out
}
