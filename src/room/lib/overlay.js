// ---------------------------------------------------------------------------
// Ölçü çizgileri ve seçili eşyanın boşlukları. Etiketler ekranda hep aynı boyda
// duran küçük kartlar: yakınlaşınca büyümez, ekran görüntüsünde de çıkar.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { mergeGeometries } from './merge'
import { planDims } from './plan'

const INK = { base: '#e8eef2', hot: '#ffc46b', strong: '#ffffff', warn: '#ff7b6b' }

const lineMat = (color, onTop) =>
  new THREE.MeshBasicMaterial({
    color,
    toneMapped: false,
    transparent: true,
    opacity: 0.95,
    depthTest: !onTop,
    depthWrite: false,
  })

// Çizgi + uçlarında çentik. İnce kutular; WebGL çizgileri hep 1 piksel kalıyor.
function dimGeometry(a, b, t = 0.009, tick = 0.05) {
  const A = new THREE.Vector3(...a)
  const B = new THREE.Vector3(...b)
  const dir = B.clone().sub(A)
  const len = dir.length()
  dir.normalize()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir)
  const side = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-dir.z, 0, dir.x)
  const list = []
  const bar = new THREE.BoxGeometry(len, t, t)
  bar.applyQuaternion(q)
  bar.translate(...A.clone().add(B).multiplyScalar(0.5).toArray())
  list.push(bar)
  ;[A, B].forEach((p) => {
    const k = new THREE.BoxGeometry(tick, t * 1.3, t * 1.3)
    k.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), side))
    k.translate(p.x, p.y, p.z)
    list.push(k)
  })
  return list
}

const FONT = 26
const PAD = 11
const ROW = 40
const measure = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
const font = (bold) => (bold ? '700 ' : '600 ') + FONT + 'px system-ui, "Segoe UI", sans-serif'

function drawLabel(c, text, ink) {
  measure.font = font(ink !== INK.base)
  const w = Math.ceil(measure.measureText(text).width) + PAD * 2
  c.width = w
  c.height = ROW
  const ctx = c.getContext('2d')
  ctx.fillStyle = 'rgba(16,20,28,0.84)'
  ctx.beginPath()
  ctx.roundRect(1, 1, w - 2, ROW - 2, 11)
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.font = font(ink !== INK.base)
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, w / 2, ROW / 2 + 2)
}

function makeLabel(text, ink, onTop) {
  const c = document.createElement('canvas')
  drawLabel(c, text, ink)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.minFilter = THREE.LinearFilter
  map.generateMipmaps = false
  const mat = new THREE.SpriteMaterial({
    map,
    transparent: true,
    depthTest: !onTop,
    depthWrite: false,
    toneMapped: false,
    sizeAttenuation: false,
  })
  const s = new THREE.Sprite(mat)
  s.raycast = () => {}
  s.renderOrder = 12
  s.userData = { noRay: true, text, ink, px: [c.width / 2, c.height / 2] }
  return s
}

const disposeGroup = (g) => {
  g.traverse((o) => {
    if (o === g) return
    o.geometry?.dispose?.()
    if (o.isSprite) {
      o.material.map.dispose()
      o.material.dispose()
    }
  })
  g.clear()
}

export function createOverlay(scene) {
  const root = new THREE.Group()
  root.name = 'overlay'
  root.userData.noRay = true
  scene.add(root)
  const sets = { out: new THREE.Group(), in: new THREE.Group() }
  const gaps = new THREE.Group()
  const route = new THREE.Group()
  const doors = new THREE.Group()
  root.add(sets.out, sets.in, gaps, route, doors)

  const mats = {
    out: { base: lineMat(0x9fb4c0, true), hot: lineMat(0xffb545, true), strong: lineMat(0xffffff, true) },
    in: { base: lineMat(0x5f7f86, false), hot: lineMat(0xe08a1c, false), strong: lineMat(0xffffff, false) },
    fill: new THREE.MeshBasicMaterial({
      color: 0xffb545,
      toneMapped: false,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
    swing: new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    swingShort: new THREE.MeshBasicMaterial({
      color: 0xffc46b,
      toneMapped: false,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    gap: lineMat(0x7fe0b0, true),
    gapTight: lineMat(0xffc46b, true),
    route: lineMat(0x7fd4ff, true),
  }
  let labels = []
  let rooms = null
  let on = true

  function setPlan(plan, d) {
    disposeGroup(sets.out)
    disposeGroup(sets.in)
    labels = []
    rooms = d
    const buckets = {}
    planDims(plan, d).forEach((m) => {
      if (m.len < 0.004) return
      const kind = m.hot ? 'hot' : m.strong ? 'strong' : 'base'
      const key = m.view + ':' + kind
      ;(buckets[key] = buckets[key] || []).push(...dimGeometry(m.a, m.b, m.view === 'out' ? 0.012 : 0.007, m.small ? 0.03 : 0.06))
      // içeride etiket duvara yarı gömülmesin diye hep üstte; hangi odadaysan onunki görünür
      const s = makeLabel(m.text, INK[kind], true)
      s.userData.zone = m.zone
      const at = m.at ?? 0.5
      const mid = m.a.map((v, i) => v + (m.b[i] - v) * at + (m.small ? m.small[i] : 0))
      s.position.set(...mid)
      s.userData.len = m.small ? 0.42 : m.len
      s.userData.small = !!m.small
      sets[m.view].add(s)
      labels.push(s)
    })
    Object.entries(buckets).forEach(([key, list]) => {
      const [view, kind] = key.split(':')
      const g = mergeGeometries(list, false)
      list.forEach((x) => x.dispose())
      const m = new THREE.Mesh(g, mats[view][kind])
      m.userData.noRay = true
      m.renderOrder = 11
      sets[view].add(m)
    })
    // kolonların üst kesiti: plana bakınca hemen görünsün
    ;[d.column, d.corner, d.bathColumn, d.jog].forEach((s) => {
      const w = s.x1 - s.x0
      const l = s.z1 - s.z0
      if (w < 0.006 || l < 0.006) return
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mats.fill)
      p.rotation.x = -Math.PI / 2
      p.position.set((s.x0 + s.x1) / 2, d.H + 0.004, (s.z0 + s.z1) / 2)
      p.userData.noRay = true
      p.renderOrder = 10
      sets.out.add(p)
    })
  }

  // Kapıların gerçekten açılabildiği alan, zeminde. Eşyaya dayanan turuncu olur.
  function setDoors(list) {
    disposeGroup(doors)
    list.forEach(({ spec: s, limit, by }) => {
      if (limit < 1) return
      const N = 24
      const pos = [s.x, 0, s.z]
      const idx = []
      for (let i = 0; i <= N; i++) {
        const a = THREE.MathUtils.degToRad((limit * i) / N)
        const dir = [0, 1].map((k) => s.shut[k] * Math.cos(a) + s.into[k] * Math.sin(a))
        pos.push(s.x + dir[0] * s.r, 0, s.z + dir[1] * s.r)
        if (i) idx.push(0, i, i + 1)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setIndex(idx)
      const p = new THREE.Mesh(g, by ? mats.swingShort : mats.swing)
      p.position.y = 0.007
      p.userData.noRay = true
      p.renderOrder = 2
      doors.add(p)
    })
  }

  // Seçili eşyanın dört yanındaki boşluk
  function setGaps(f, info) {
    disposeGroup(gaps)
    if (!f || !info) return
    const y = Math.min(Math.max(f.y0 + 0.05, 0.05), 2.3)
    const mx = (f.x0 + f.x1) / 2
    const mz = (f.z0 + f.z1) / 2
    info.sides.forEach((s) => {
      if (s.dist < 0.005) return
      const a = { x0: [f.x0, y, mz], x1: [f.x1, y, mz], z0: [mx, y, f.z0], z1: [mx, y, f.z1] }[s.side]
      const b = [...a]
      const k = s.side[0] === 'x' ? 0 : 2
      b[k] += s.side[1] === '0' ? -s.dist : s.dist
      const parts = dimGeometry(a, b, 0.012, 0.07)
      const g = mergeGeometries(parts, false)
      parts.forEach((x) => x.dispose())
      const tight = s.dist < 0.6
      const m = new THREE.Mesh(g, tight ? mats.gapTight : mats.gap)
      m.renderOrder = 11
      m.userData.noRay = true
      gaps.add(m)
      const l = makeLabel(Math.round(s.dist * 100) + ' cm', tight ? INK.hot : '#a8f0cc', true)
      l.position.set((a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2)
      l.renderOrder = 14
      gaps.add(l)
    })
  }

  // Kapıdan bir eşyaya giden yol ve en dar yeri
  function setRoute(p) {
    disposeGroup(route)
    if (!p?.path?.length) return
    const pts = p.path
    const parts = []
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i]
      const [bx, bz] = pts[i + 1]
      const len = Math.hypot(bx - ax, bz - az)
      const g = new THREE.BoxGeometry(len + 0.02, 0.008, 0.035)
      g.rotateY(-Math.atan2(bz - az, bx - ax))
      g.translate((ax + bx) / 2, 0.03, (az + bz) / 2)
      parts.push(g)
    }
    if (parts.length) {
      const m = new THREE.Mesh(mergeGeometries(parts, false), mats.route)
      parts.forEach((x) => x.dispose())
      m.renderOrder = 11
      m.userData.noRay = true
      route.add(m)
    }
    if (!p.neck) return
    const ring = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.03, p.width / 2 - 0.02), Math.max(0.06, p.width / 2 + 0.01), 40).rotateX(-Math.PI / 2), mats.gapTight)
    ring.position.set(p.neck[0], 0.035, p.neck[1])
    ring.renderOrder = 11
    ring.userData.noRay = true
    route.add(ring)
    const l = makeLabel(p.width < 0.2 ? p.text : 'en dar ' + p.text, INK.hot, true)
    l.position.set(p.neck[0], 0.12, p.neck[1])
    l.renderOrder = 14
    route.add(l)
  }

  // Her karede: etiketleri ekrana göre ölçekle, sığmayanı gizle
  const v = new THREE.Vector3()
  function update(camera, viewH, outside) {
    sets.out.visible = on && outside
    sets.in.visible = on && !outside
    doors.visible = sets.out.visible
    const k = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    // telefonda etiketler küçülür, yoksa üst üste binerler
    const px = (k / viewH) * (camera.aspect * viewH < 560 ? 0.8 : 1)
    const size = (s) => s.scale.set(s.userData.px[0] * px, s.userData.px[1] * px, 1)
    gaps.children.forEach((o) => o.isSprite && size(o))
    route.children.forEach((o) => o.isSprite && size(o))
    if (!on) return
    const { x, z } = camera.position
    const r = rooms.room
    const b = rooms.bath
    const zone = x > b.x0 - 0.05 && z > b.z0 - 0.15 ? 'bath' : x < r.x1 + 0.4 && z > r.z0 - 0.1 ? 'room' : z > b.z0 - 0.5 ? 'bath' : 'hall'
    labels.forEach((s) => {
      if (!s.parent.visible) return
      if (!outside && s.userData.zone !== zone) {
        s.visible = false
        return
      }
      size(s)
      const dist = v.copy(s.position).sub(camera.position).length()
      const shown = s.userData.len / (dist * px)
      s.visible = shown > s.userData.px[0] * (s.userData.small ? 1.1 : 0.62)
    })
  }

  return {
    root,
    setPlan,
    setGaps,
    setRoute,
    setDoors,
    update,
    setVisible: (value) => (on = value),
    hide: (value) => (root.visible = !value),
    dispose() {
      disposeGroup(sets.out)
      disposeGroup(sets.in)
      disposeGroup(gaps)
      disposeGroup(route)
      disposeGroup(doors)
      root.parent?.remove(root)
      ;[...Object.values(mats.out), ...Object.values(mats.in), mats.fill, mats.swing, mats.swingShort, mats.gap, mats.gapTight, mats.route].forEach((m) =>
        m.dispose()
      )
    },
  }
}
