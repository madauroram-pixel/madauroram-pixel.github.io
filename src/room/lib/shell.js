// ---------------------------------------------------------------------------
// The architecture itself: walls with real openings, floors, ceilings, trim,
// doors and the window. Everything is derived from the numbers in
// data/defaults.js, so changing a slider rebuilds the flat correctly.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import * as T from './textures'
import { buildAsset } from './assets'
import { mergeGeometries, mergeGroup, scaleBoxFaceUV, scaleUV } from './merge'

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

const texScale = (mat, M) => (mat === M.wallTileBath ? 1.1 : 1.35)

// ---------------------------------------------------------------------------
// Derived plan geometry (also used by walk-mode collision + the UI).
//
// Yönlenme: giriş kapısından içeri +z yönünde yürüyorsun. Bu yönde SAĞ taraf
// -x, SOL taraf +x olur. Oda -x tarafında, dolap +x tarafında, banyo koridorun
// ucunda ve +x yönüne taşıyor; notch = klozetin durduğu girinti.
// ---------------------------------------------------------------------------
export function derive(plan) {
  const wt = plan.wallT
  const cw = plan.corridor.w
  const cl = plan.corridor.l
  const corridor = { x0: -cw / 2, x1: cw / 2, z0: 0, z1: cl }
  const room = {
    x1: -cw / 2 - wt,
    x0: -cw / 2 - wt - plan.room.w,
    z0: plan.room.z0,
    z1: plan.room.z0 + plan.room.d,
  }
  const bath = {
    x0: -cw / 2,
    x1: -cw / 2 + plan.bath.w,
    z0: cl + wt,
    z1: cl + wt + plan.bath.d,
  }
  const notchLen = plan.bath.notch || 0
  const notch =
    notchLen > 0.02 && bath.x1 > corridor.x1 + wt + 0.05
      ? { x0: corridor.x1 + wt, x1: bath.x1, z0: bath.z0 - notchLen, z1: bath.z0 }
      : null
  return { wt, corridor, room, bath, notch, H: plan.ceilH }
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
    interiorA = false,
    interiorB = false,
    openings = [],
    trim,
    cutNormal = null,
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
  const faces = [edge, edge, cut, cut, matA, matB]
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
    scaleBoxFaceUV(geo, 4, w / sA, hh / sA)
    scaleBoxFaceUV(geo, 5, w / sB, hh / sB)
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

  // ---- trim: skirting stops at doors, crown runs the whole wall ----
  const addTrim = (side, z) => {
    const runs = []
    let c = 0
    sorted.forEach((o) => {
      const x0 = o.at - o.w / 2
      const x1 = o.at + o.w / 2
      if (o.bottom > 0) return // window: skirting passes underneath
      if (x0 > c) runs.push([c, x0])
      c = x1
    })
    runs.push([c, len])
    runs.forEach(([a, b]) => {
      const w = b - a
      if (w < 0.03) return
      const sk = boxMesh(w, trim.base, 0.019, M.trim, false, true)
      sk.position.set(a + w / 2, trim.base / 2, z + side * 0.0095)
      g.add(sk)
    })
    const c1 = boxMesh(len, trim.crown * 0.62, 0.034, M.trim, false, true)
    c1.position.set(len / 2, h - trim.crown * 0.31, z + side * 0.017)
    g.add(c1)
    const c2 = boxMesh(len, trim.crown * 0.38, 0.055, M.trim, false, true)
    c2.position.set(len / 2, h - trim.crown * 0.81, z + side * 0.0275)
    g.add(c2)
  }
  if (interiorA) addTrim(1, t / 2)
  if (interiorB) addTrim(-1, -t / 2)

  sorted.forEach((o) => {
    if (o.type === 'door') addDoorway(g, o, t, M, out)
    if (o.type === 'window') addWindow(g, o, t, M, out)
  })

  mergeGroup(g)
  out.group.add(g)
  return g
}

// --------------------------------------------------------------- door frame
function addDoorway(parent, o, t, M, out) {
  const frameW = 0.04
  const casing = 0.07
  const cw = o.w
  const ch = o.top
  const matFrame = o.frameMat || M.doorWood

  // jamb lining inside the reveal
  const lining = (x, w, hh, y) => {
    const m = boxMesh(w, hh, t + 0.004, matFrame, true, true)
    m.position.set(x, y, 0)
    parent.add(m)
  }
  lining(o.at - cw / 2 - frameW / 2, frameW, ch + frameW, (ch + frameW) / 2)
  lining(o.at + cw / 2 + frameW / 2, frameW, ch + frameW, (ch + frameW) / 2)
  lining(o.at, cw + frameW * 2, frameW, ch + frameW / 2)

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

  if (o.door === false) return

  // ---- the leaf ----
  const leaf = new THREE.Group()
  const lw = cw - 0.01
  const lh = ch - 0.015
  const lt = 0.042
  const slab = boxMesh(lw, lh, lt, matFrame, true, true)
  slab.position.set(lw / 2, lh / 2, 0)
  leaf.add(slab)

  const glassFrac = o.glass ?? 0
  let panels = [
    [0.56, 0.2],
    [0.33, 0.2],
    [0.1, 0.2],
  ]
  if (glassFrac > 0) {
    // upper frosted pane like the photos, three raised panels below
    const paneW = lw * 0.6
    const paneH = lh * glassFrac
    const paneY = lh - paneH / 2 - lh * 0.1
    const pane = boxMesh(paneW, paneH, lt + 0.002, M.glassFrosted, false, false)
    pane.position.set(lw / 2, paneY, 0)
    leaf.add(pane)
    const bar = 0.03
    const bars = [
      [paneW + bar * 2, bar, 0, paneH / 2 + bar / 2],
      [paneW + bar * 2, bar, 0, -paneH / 2 - bar / 2],
      [bar, paneH, -paneW / 2 - bar / 2, 0],
      [bar, paneH, paneW / 2 + bar / 2, 0],
    ]
    bars.forEach(([bw, bh, bx, by]) => {
      const b = boxMesh(bw, bh, lt + 0.012, matFrame, true, true)
      b.position.set(lw / 2 + bx, paneY + by, 0)
      leaf.add(b)
    })
    const room = (lh * (0.9 - glassFrac) - 0.14) / 3
    panels = [0, 1, 2].map((i) => [(0.09 + i * (room + 0.035)) / lh, (room - 0.02) / lh])
  }
  panels.forEach(([yFrac, hFrac]) => {
    const ph = lh * hFrac
    const py = lh * yFrac + ph / 2
    ;[1, -1].forEach((s) => {
      const p = boxMesh(lw * 0.68, ph, 0.008, matFrame, false, true)
      p.position.set(lw / 2, py, s * (lt / 2 + 0.004))
      leaf.add(p)
    })
  })

  // handle
  const plate = boxMesh(0.04, 0.2, 0.006, M.chrome, false, false)
  plate.position.set(lw - 0.06, lh * 0.47, lt / 2 + 0.003)
  leaf.add(plate)
  const lever = boxMesh(0.11, 0.018, 0.018, M.chrome)
  lever.position.set(lw - 0.11, lh * 0.5, lt / 2 + 0.03)
  leaf.add(lever)
  const plate2 = plate.clone()
  plate2.position.z = -lt / 2 - 0.003
  leaf.add(plate2)
  const lever2 = lever.clone()
  lever2.position.z = -lt / 2 - 0.03
  leaf.add(lever2)

  const hingeRight = o.hinge === 'right'
  leaf.position.set(hingeRight ? o.at + cw / 2 : o.at - cw / 2, 0.012, 0)
  if (hingeRight) leaf.scale.x = -1
  leaf.rotation.y = THREE.MathUtils.degToRad(o.open ?? 70) * (hingeRight ? -1 : 1) * (o.flip ? -1 : 1)
  mergeGroup(leaf)
  parent.add(leaf)
  out.doors.push(leaf)
}

// ------------------------------------------------------------------- window
function addWindow(parent, o, t, M, out) {
  const w = o.w
  const sill = o.bottom
  const h = o.top - o.bottom
  const g = new THREE.Group()
  g.position.set(o.at, 0, 0)
  parent.add(g)

  const fw = 0.055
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
  const board = boxMesh(w + 0.14, 0.03, t + 0.12, M.mdfWhite, true, true)
  board.position.set(0, sill - 0.015, 0.06)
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
  const floor = mesh(scaleUV(new THREE.PlaneGeometry(w, d), w / sc, d / sc), floorMat, false, true)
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
function ceilingRose(M, x, z, H, r = 0.46) {
  const g = new THREE.Group()
  const rings = [
    [r, 0.012],
    [r * 0.74, 0.016],
    [r * 0.52, 0.02],
    [r * 0.3, 0.024],
  ]
  rings.forEach(([rr, hh], i) => {
    const m = mesh(new THREE.CylinderGeometry(rr, rr, hh, 48), M.trim, false, true)
    m.position.set(0, -hh / 2 - i * 0.004, 0)
    g.add(m)
  })
  g.position.set(x, H, z)
  return mergeGroup(g)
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
  const { wt, corridor, room, bath, notch, H } = d
  const trim = plan.trim
  const bathCeil = Math.min(plan.bath.ceil ?? H, H)

  // ---------------------------------------------------------------- floors
  addSlabs(out, corridor, M.floorTile, M.ceiling, H, { roofY: H })
  addSlabs(out, room, M.floorWood, M.ceiling, H, { roofY: H })
  addSlabs(out, bath, M.floorBath, M.ceiling, bathCeil, { roofY: H })
  if (notch) addSlabs(out, notch, M.floorBath, M.ceiling, bathCeil, { roofY: H })

  // doorway floor patches so there is no gap under the jambs
  const patch = (x, z, w, dd, matF) => {
    const m = mesh(scaleUV(new THREE.PlaneGeometry(w, dd), w / 1.35, dd / 1.35), matF, false, true)
    m.rotation.x = -Math.PI / 2
    m.position.set(x, 0.001, z)
    out.group.add(m)
  }
  patch(0, -wt / 2, plan.entryDoor.w + 0.1, wt + 0.02, M.floorTile)
  patch(room.x1 + wt / 2, plan.roomDoor.z, wt + 0.02, plan.roomDoor.w + 0.1, M.floorTile)
  patch(plan.bathDoor.x, corridor.z1 + wt / 2, plan.bathDoor.w + 0.1, wt + 0.02, M.floorBath)

  // --------------------------------------------------------------- ceiling
  // Tavan gizlendiğinde kartonpiyer göbekleri de gizlensin.
  ;[
    ceilingRose(M, 0, corridor.z1 * 0.62, H, 0.42),
    ceilingRose(M, (room.x0 + room.x1) / 2, (room.z0 + room.z1) / 2, H, 0.5),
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
  const W = (o) => buildWall({ h: H, t: wt, trim, ...o }, M, out)
  const sharedX = corridor.x0 - wt / 2 // koridor <-> oda duvarı
  const eastX = corridor.x1 + wt / 2 // koridor <-> dolap duvarı
  const farZ = Math.max(room.z1, bath.z1)

  // 1 · giriş duvarı -------------------------------------------------------
  W({
    from: [-(corridor.x1 + wt), -wt / 2],
    to: [corridor.x1 + wt, -wt / 2],
    matA: mCor,
    matB: mOut,
    interiorA: true,
    cutNormal: new THREE.Vector3(0, 0, 1),
    openings: [
      {
        at: corridor.x1 + wt,
        w: plan.entryDoor.w,
        bottom: 0,
        top: plan.entryDoor.h,
        type: 'door',
        open: 94,
        hinge: 'left', // yürürken sağ taraftan menteşeli, içeri açılır
        flip: true,
        glass: 0.27,
      },
    ],
  })

  // 2 · koridorun sağ duvarı (odanın kapı duvarı) --------------------------
  if (room.z0 > 0.02) {
    W({
      from: [sharedX, Math.min(room.z0, corridor.z1)],
      to: [sharedX, -wt],
      matA: mCor,
      matB: mOut,
      interiorA: true,
      cutNormal: new THREE.Vector3(1, 0, 0),
    })
  }
  W({
    from: [sharedX, corridor.z1],
    to: [sharedX, Math.min(room.z0, corridor.z1)],
    matA: mCor,
    matB: paint('door'),
    interiorA: true,
    interiorB: true,
    openings: [
      {
        at: corridor.z1 - plan.roomDoor.z,
        w: plan.roomDoor.w,
        bottom: 0,
        top: plan.roomDoor.h,
        type: 'door',
        open: 84,
        hinge: 'right', // menteşe yatak tarafında, odaya doğru açılır
        glass: 0.19,
        frameMat: fin.roomDoor ? M.doorPainted : null,
      },
    ],
  })
  // koridor bittikten sonra oda banyo ile komşu
  W({
    from: [sharedX, corridor.z1],
    to: [sharedX, farZ + wt],
    matA: paint('door'),
    matB: mTile,
    interiorA: true,
  })

  // 3 · koridorun sol duvarı + gömme dolap nişi ----------------------------
  const wd = plan.wardrobe
  const eastEnd = notch ? notch.z0 : corridor.z1 + wt
  W({
    from: [eastX, -wt],
    to: [eastX, eastEnd],
    matA: mCor,
    matB: mOut,
    interiorA: true,
    cutNormal: new THREE.Vector3(-1, 0, 0),
    openings: [{ at: wd.z0 + wd.len / 2 + wt, w: wd.len, bottom: 0, top: wd.h, type: 'niche' }],
  })
  if (notch) {
    W({
      from: [eastX, notch.z0],
      to: [eastX, corridor.z1 + wt],
      matA: mCor,
      matB: mTile,
      interiorA: true,
    })
  }
  const wardrobe = buildAsset('wardrobe', M, { w: wd.len, h: wd.h, d: wd.depth, open: wd.open })
  wardrobe.position.set(corridor.x1 + wd.depth / 2, 0, wd.z0 + wd.len / 2)
  wardrobe.rotation.y = -Math.PI / 2
  wardrobe.userData.cutNormal = new THREE.Vector3(-1, 0, 0)
  out.group.add(wardrobe)
  out.walls.push(wardrobe)

  // 4 · koridorun ucu = banyonun giriş duvarı ------------------------------
  W({
    from: [corridor.x0 - wt, corridor.z1 + wt / 2],
    to: [corridor.x1 + wt, corridor.z1 + wt / 2],
    matA: mTile,
    matB: mCor,
    interiorB: true,
    openings: [
      {
        at: plan.bathDoor.x - (corridor.x0 - wt),
        w: plan.bathDoor.w,
        bottom: 0,
        top: plan.bathDoor.h,
        type: 'door',
        open: 88,
        hinge: 'left', // yürürken sağdan menteşeli, sağ duvara yaslanır
        flip: true,
      },
    ],
  })
  // klozet girintisinin dibi (girinti yoksa aynı hizada devam eder)
  const notchWallZ = (notch ? notch.z0 : bath.z0) - wt / 2
  W({
    from: [corridor.x1, notchWallZ],
    to: [bath.x1 + wt, notchWallZ],
    matA: mTile,
    matB: mOut,
    cutNormal: new THREE.Vector3(0, 0, 1),
  })

  // 5 · banyonun sol duvarı ------------------------------------------------
  W({
    from: [bath.x1 + wt / 2, notchWallZ - wt / 2],
    to: [bath.x1 + wt / 2, bath.z1 + wt],
    matA: mTile,
    matB: mOut,
    cutNormal: new THREE.Vector3(-1, 0, 0),
  })

  // 6 · banyonun dip duvarı ------------------------------------------------
  W({
    from: [bath.x1 + wt, bath.z1 + wt / 2],
    to: [corridor.x0 - wt, bath.z1 + wt / 2],
    matA: mTile,
    matB: mOut,
    cutNormal: new THREE.Vector3(0, 0, -1),
  })

  // 7 · odanın kanepe duvarı -----------------------------------------------
  W({
    from: [room.x1 + wt, room.z1 + wt / 2],
    to: [room.x0 - wt, room.z1 + wt / 2],
    matA: paint('z1'),
    matB: mOut,
    interiorA: true,
    cutNormal: new THREE.Vector3(0, 0, -1),
  })

  // 8 · odanın yatak/masa duvarı -------------------------------------------
  W({
    from: [room.x0 - wt, room.z0 - wt / 2],
    to: [room.x1 + wt, room.z0 - wt / 2],
    matA: paint('z0'),
    matB: mOut,
    interiorA: true,
    cutNormal: new THREE.Vector3(0, 0, 1),
  })

  // 9 · pencere duvarı -----------------------------------------------------
  W({
    from: [room.x0 - wt / 2, room.z1 + wt],
    to: [room.x0 - wt / 2, room.z0 - wt],
    matA: paint('window'),
    matB: mOut,
    interiorA: true,
    cutNormal: new THREE.Vector3(1, 0, 0),
    openings: [
      {
        at: room.z1 + wt - plan.window.z,
        w: plan.window.w,
        bottom: plan.window.sill,
        top: plan.window.sill + plan.window.h,
        type: 'window',
      },
    ],
  })

  // kanepe duvarındaki kolon ----------------------------------------------
  const pil = plan.room.pilaster
  if (pil && pil.d > 0.005 && pil.w > 0.01) {
    const px = room.x1 - pil.x
    const pz = room.z1 - pil.d / 2
    const geo = new THREE.BoxGeometry(pil.w, H, pil.d)
    ;[0, 1, 4, 5].forEach((f) => scaleBoxFaceUV(geo, f, (f < 2 ? pil.d : pil.w) / 1.35, H / 1.35))
    const pm = paint('z1')
    const faces = [pm, pm, M.ceiling, M.ceiling, pm, pm]
    const column = mesh(geo, faces, false, true)
    column.position.set(px, H / 2, pz)
    out.group.add(column)
    const sk = boxMesh(pil.w + 0.04, trim.base, pil.d + 0.02, M.trim, false, true)
    sk.position.set(px, trim.base / 2, pz)
    out.group.add(sk)
    const cr = boxMesh(pil.w + 0.1, trim.crown, pil.d + 0.05, M.trim, false, true)
    cr.position.set(px, H - trim.crown / 2, pz)
    out.group.add(cr)
  }

  // ------------------------------------------------------------ outside view
  const view = T.cityView(false)
  const viewNight = T.cityView(true)
  const outdoorMat = new THREE.MeshBasicMaterial({ map: view.map })
  const outdoor = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.5), outdoorMat)
  outdoor.position.set(room.x0 - wt - 3.4, 1.9, plan.window.z)
  outdoor.rotation.y = Math.PI / 2
  outdoor.userData.noRay = true
  out.group.add(outdoor)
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
    pos: new THREE.Vector3(room.x0 - wt / 2, plan.window.sill + plan.window.h / 2, plan.window.z),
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
    ...(notch ? [{ ...notch, z0: notch.z0, name: 'bath' }] : []),
    {
      x0: -plan.entryDoor.w / 2 + 0.1,
      x1: plan.entryDoor.w / 2 - 0.1,
      z0: -wt - 0.4,
      z1: reach,
      name: 'door',
    },
    {
      x0: room.x1 - reach,
      x1: corridor.x0 + reach,
      z0: plan.roomDoor.z - plan.roomDoor.w / 2 + 0.1,
      z1: plan.roomDoor.z + plan.roomDoor.w / 2 - 0.1,
      name: 'door',
    },
    {
      x0: plan.bathDoor.x - plan.bathDoor.w / 2 + 0.1,
      x1: plan.bathDoor.x + plan.bathDoor.w / 2 - 0.1,
      z0: corridor.z1 - reach,
      z1: bath.z0 + reach,
      name: 'door',
    },
  ]
  out.bounds = new THREE.Box3(
    new THREE.Vector3(room.x0 - wt, 0, -wt),
    new THREE.Vector3(bath.x1 + wt, H, farZ + wt)
  )
  return out
}
