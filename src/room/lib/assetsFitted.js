// ---------------------------------------------------------------------------
// "Dolaplı Yatak" düzeninin ölçüye yapılan parçaları: kemerli kapaklı boy
// dolabı, yatağın üstünden geçen dolap, çekmeceli komodin, çıtalı başlık.
// Hepsi ayrı eşya: tek tek taşınır, ölçüsü tek tek değişir. Ön yüz +z.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import * as T from './textures'
import { B, CYL, RB, at, frameBars, mesh, std } from './assetKit'
import { brass, lacquer, linen, oak, oakV, shared, steel } from './assetsDesign'
import { mergeGeometries } from './merge'

const GREIGE = '#dad2c5'
const CROWN = 0.06 // üstteki meşe bant
const PLINTH = 0.07
const LEAF = 0.02 // kapak kalınlığı

const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString()
const groove = (hex) => lacquer(shade(hex, 0.62))

// Alt kenarı y = 0'da, üstü kemerli dikdörtgen
function archShape(w, h, r) {
  const x = w / 2
  const k = Math.min(r, x)
  const s = new THREE.Shape()
  s.moveTo(-x, 0)
  s.lineTo(x, 0)
  s.lineTo(x, h - k)
  s.absarc(x - k, h - k, k, 0, Math.PI / 2)
  s.lineTo(-x + k, h)
  s.absarc(-x + k, h - k, k, Math.PI / 2, Math.PI)
  s.lineTo(-x, 0)
  return s
}
const flat = (shape, mat) => mesh(new THREE.ShapeGeometry(shape, 14), mat, false, true)

// Kapak: ince derz, içinde frezeyle açılmış kemer, kenarında meşe kulp
function door(g, x, y, w, h, z, { hex = GREIGE, arch = true, pull = 0, pullY = 0.5, pullL = 0.24 } = {}) {
  g.add(at(B(w - 0.004, h - 0.004, LEAF, lacquer(hex)), x, y + h / 2, z - LEAF / 2))
  if (arch) {
    const m = Math.min(0.065, w * 0.17)
    const [aw, ah] = [w - m * 2, h - m * 2]
    const r = aw * 0.5
    g.add(at(flat(archShape(aw, ah, r), groove(hex)), x, y + m, z + 0.0006))
    const inner = flat(archShape(aw - 0.009, ah - 0.009, r), lacquer(hex))
    g.add(at(inner, x, y + m + 0.0045, z + 0.0012))
  }
  if (pull) g.add(at(B(0.014, pullL, 0.008, oakV(), false), x + pull * (w / 2 - 0.009), y + h * pullY, z + 0.002))
}

// Çekmece önü: çerçeveli, üst kenarında tutma oyuğu
function drawer(g, x, y, w, h, z, hex = GREIGE) {
  g.add(at(B(w - 0.004, h - 0.004, LEAF, lacquer(hex)), x, y + h / 2, z - LEAF / 2))
  const m = 0.035
  g.add(at(B(w - m * 2, h - m * 2 - 0.012, 0.001, groove(hex), false), x, y + h / 2 - 0.006, z + 0.0003))
  g.add(at(B(w - m * 2 - 0.008, h - m * 2 - 0.02, 0.0016, lacquer(hex), false), x, y + h / 2 - 0.006, z + 0.0006))
  g.add(at(B(Math.min(0.16, w * 0.4), 0.014, 0.004, lacquer('#6d5640'), false), x, y + h - 0.013, z + 0.0005))
}

// Kapakları n eşit parçaya böl; kulplar ikişer ikişer karşılıklı
function doorRow(g, n, w, y, h, z, o) {
  const dw = w / n
  for (let i = 0; i < n; i++) {
    const pull = n === 1 ? o.side ?? 1 : i % 2 ? -1 : 1
    door(g, -w / 2 + dw * (i + 0.5), y, dw, h, z, { ...o, pull })
  }
}

const crown = (g, w, d, h) => g.add(at(B(w, CROWN, d + 0.006, oak()), 0, h - CROWN / 2, 0.003))

const BOOKS = ['#6f7355', '#e6dccb', '#b7a68c', '#efe6d6', '#8b6f56', '#c9bda9']

// Açık raf gözlerini doldur; hepsi y tabanına oturur
const deco = {
  books(g, x, y, z) {
    let cx = x - 0.1
    BOOKS.forEach((c, i) => {
      const t = 0.02 + (i % 3) * 0.006
      const h = 0.135 + ((i * 7) % 4) * 0.011
      g.add(at(B(t, h, 0.12, lacquer(c)), cx + t / 2, y + h / 2, z))
      cx += t + 0.001
    })
  },
  frames(g, x, y, z) {
    ;[
      [-0.07, 0.11, 0.15, T.artLine],
      [0.07, 0.1, 0.125, T.artArches],
    ].forEach(([dx, w, h, art]) => {
      const f = new THREE.Group()
      frameBars(f, w, h, 0.01, 0.012, steel())
      f.add(at(mesh(new THREE.PlaneGeometry(w, h), std({ map: art().map, roughness: 0.8 }), false, false), 0, 0, 0.002))
      f.rotation.x = -0.12
      f.position.set(x + dx, y + h / 2 + 0.012, z)
      g.add(f)
    })
  },
  vase(g, x, y, z) {
    const m = lacquer('#cfc3b0')
    const body = mesh(new THREE.SphereGeometry(0.058, 20, 14), m)
    body.scale.y = 0.85
    g.add(at(body, x - 0.03, y + 0.048, z))
    g.add(at(CYL(0.018, 0.026, 0.04, m, 16), x - 0.03, y + 0.108, z))
    g.add(at(CYL(0.028, 0.024, 0.075, lacquer('#8b6f56'), 16), x + 0.07, y + 0.038, z + 0.01))
  },
  // saksıdan aşağı sarkan sarmaşık. Sarkan kısım altındaki eşyaya çarpmış
  // sayılmasın diye ölçü kutusuna girmez.
  ivy(g, x, y, z, M) {
    g.add(at(CYL(0.058, 0.044, 0.09, lacquer('#cbb79a'), 18), x, y + 0.045, z))
    const leaf = (px, py, pz, a, k) => {
      const l = new THREE.Object3D()
      l.scale.set(0.7 * k, k, 0.16)
      l.rotation.set(0.45 * Math.sin(a), a, 0.6 * Math.cos(a))
      l.position.set(px, py, pz)
      l.updateMatrix()
      return new THREE.SphereGeometry(0.024, 8, 6).applyMatrix4(l.matrix)
    }
    const crownLeaves = Array.from({ length: 26 }, (_, i) => {
      const a = i * 2.4
      return leaf(x + Math.cos(a) * 0.055, y + 0.1 + (i % 5) * 0.013, z + 0.02 + Math.sin(a) * 0.045, a, 1)
    })
    const trails = []
    ;[-0.05, -0.012, 0.03, 0.062].forEach((dx, n) => {
      const len = [0.3, 0.42, 0.24, 0.35][n]
      const steps = Math.round(len / 0.028)
      for (let i = 0; i < steps; i++) {
        const s = i / steps
        trails.push(leaf(x + dx + Math.sin(i * 1.7 + n) * 0.014, y + 0.085 - s * len, z + 0.09 + Math.sin(i + n) * 0.006, i * 2.1 + n, 1 - s * 0.35))
      }
    })
    g.add(mesh(mergeGeometries(crownLeaves), M.plant, false, false))
    const hang = mesh(mergeGeometries(trails), M.plant, false, false)
    Object.assign(hang.userData, { noRay: true, noBox: true })
    g.add(hang)
  },
}

// Kalın minder gibi kıvrılan sırt: kesit açı boyunca süpürülür, yanlara doğru alçalır
function shellBack(rx, rz, t, y0, high, low, mat) {
  const N = 40
  const from = -0.36
  const to = Math.PI + 0.36
  const pos = []
  const idx = []
  const ring = 14
  for (let i = 0; i <= N; i++) {
    const a = from + ((to - from) * i) / N
    const back = Math.max(0, Math.sin(a))
    const cap = Math.sqrt(Math.min(1, (Math.min(i, N - i) + 0.35) / 3)) // uçlar yuvarlansın
    const top = y0 + (low + (high - low) * Math.pow(back, 0.8)) * (0.86 + 0.14 * cap)
    const mid = (top + y0) / 2
    const hh = (top - y0) / 2
    for (let j = 0; j < ring; j++) {
      const b = (j / ring) * Math.PI * 2
      const k = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p)
      const r = (k(Math.cos(b), 0.7) * t * cap) / 2
      const y = mid + k(Math.sin(b), 0.34) * hh
      const lean = back * (y - y0) * 0.16
      pos.push(Math.cos(a) * (rx + r), y, -Math.sin(a) * (rz + r + lean))
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * ring + j
      const b = i * ring + ((j + 1) % ring)
      idx.push(a, a + ring, b, b, a + ring, b + ring)
    }
  }
  ;[0, N].forEach((i) => {
    const c = pos.length / 3
    const m = [0, 0, 0]
    for (let j = 0; j < ring; j++) for (let k = 0; k < 3; k++) m[k] += pos[(i * ring + j) * 3 + k] / ring
    pos.push(...m)
    for (let j = 0; j < ring; j++) {
      const a = i * ring + j
      const b = i * ring + ((j + 1) % ring)
      if (i) idx.push(b, a, c)
      else idx.push(a, b, c)
    }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const uv = []
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] + pos[i + 2], pos[i + 1])
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, mat)
}

export const FITTED_ASSETS = {
  // Yerden tavana dolap: üstte kemerli kapak, altta çekmeceler
  archWardrobe: {
    label: 'Kemerli boy dolabı',
    icon: '🚪',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.64
      const d = p.d ?? 0.6
      const h = p.h ?? 2.36
      const hex = p.color || GREIGE
      const drawers = p.drawers ?? 2
      const doors = p.doors ?? 1
      const g = new THREE.Group()
      const body = lacquer(hex)
      const front = d / 2
      const back = -d / 2
      g.add(at(B(w - 0.01, PLINTH, d - 0.05, groove(hex)), 0, PLINTH / 2, -0.02))
      g.add(at(B(w, h - PLINTH - CROWN, d - LEAF - 0.002, body), 0, (h - CROWN + PLINTH) / 2, (back + front - LEAF - 0.002) / 2))
      crown(g, w, d, h)
      const dh = 0.21
      for (let i = 0; i < drawers; i++) drawer(g, 0, PLINTH + i * dh, w, dh, front, hex)
      const y = PLINTH + drawers * dh
      doorRow(g, doors, w, y, h - CROWN - y, front, { hex, side: p.side ?? 1, pullY: 0.3, pullL: 0.36 })
      return g
    },
  },

  // Yatağın ya da komodinin üstünden geçen dolap; niche > 0 ise altı açık raf
  archUpper: {
    label: 'Kemerli üst dolap',
    icon: '🗄️',
    zone: 'room',
    mountY: 1.5,
    build(M, p = {}) {
      const w = p.w ?? 1.8
      const d = p.d ?? 0.34
      const h = p.h ?? 0.86
      const niche = p.niche ?? 0.24
      const doors = p.doors ?? 4
      const hex = p.color || GREIGE
      const g = new THREE.Group()
      const body = lacquer(hex)
      const front = d / 2
      const y0 = niche
      g.add(at(B(w, h - CROWN - y0, d - LEAF - 0.002, body), 0, (h - CROWN + y0) / 2, -(LEAF + 0.002) / 2))
      crown(g, w, d, h)
      doorRow(g, doors, w, y0, h - CROWN - y0, front, { hex, side: p.side ?? 1, pullY: 0.2, pullL: 0.2 })
      if (niche) {
        const t = 0.018
        g.add(at(B(w, t, d, oak()), 0, t / 2, 0))
        g.add(at(B(w, niche, 0.012, lacquer(shade(hex, 0.93))), 0, niche / 2, -d / 2 + 0.006))
        const cells = p.cells ?? 4
        for (let i = 0; i <= cells; i++) {
          g.add(at(B(t, niche - t, d - 0.004, body), -w / 2 + t / 2 + ((w - t) * i) / cells, (niche + t) / 2, -0.002))
        }
        ;(p.fill || 'books,frames,vase,ivy').split(',').forEach((name, i) => {
          if (i < cells) deco[name.trim()]?.(g, -w / 2 + (w / cells) * (i + 0.5), t, d * 0.08, M)
        })
      }
      // altındaki LED profili (ışığını şerit LED eşyası verir)
      g.add(at(B(w - 0.04, 0.006, 0.014, lacquer('#fff1d8'), false, false), 0, -0.002, -d / 2 + 0.05))
      return g
    },
  },

  // Çekmeceli komodin; back > 0 ise arkasında duvara kadar çıkan meşe pano
  drawerNightstand: {
    label: 'Çekmeceli komodin',
    icon: '🪵',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.4
      const d = p.d ?? 0.45
      const h = p.h ?? 0.56
      const hex = p.color || GREIGE
      const n = p.drawers ?? 2
      const g = new THREE.Group()
      const top = 0.025
      g.add(at(B(w - 0.01, PLINTH, d - 0.05, groove(hex)), 0, PLINTH / 2, -0.02))
      g.add(at(B(w, h - PLINTH - top, d - LEAF - 0.002, lacquer(hex)), 0, (h - top + PLINTH) / 2, -(LEAF + 0.002) / 2))
      g.add(at(B(w, top, d + 0.004, oak()), 0, h - top / 2, 0.002))
      const dh = (h - PLINTH - top) / n
      for (let i = 0; i < n; i++) drawer(g, 0, PLINTH + i * dh, w, dh, d / 2, hex)
      if (p.back) {
        g.add(at(B(w, p.back - h, 0.018, oakV()), 0, (p.back + h) / 2, -d / 2 + 0.009))
        g.add(at(RB(0.15, 0.08, 0.008, 0.003, steel()), (p.plug ?? 1) * (w / 2 - 0.1), h + 0.26, -d / 2 + 0.022))
      }
      if (p.decor === 'vase') {
        const x = (p.plug ?? 1) * 0.1
        g.add(at(CYL(0.03, 0.036, 0.11, lacquer('#cfc3b0'), 18), x, h + 0.055, 0.04))
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4
          const l = mesh(new THREE.SphereGeometry(0.02, 8, 6), M.plant, false, false)
          l.scale.set(0.45, 1.1, 0.2)
          l.rotation.set(0.6 * Math.sin(a), a, 0.6 * Math.cos(a))
          g.add(at(l, x + Math.cos(a) * 0.035, h + 0.14 + (i % 4) * 0.022, 0.04 + Math.sin(a) * 0.03))
        }
      } else if (p.decor !== false) {
        ;['#b7a68c', '#efe6d6', '#6f7355'].forEach((c, i) => {
          const b = B(0.19 - i * 0.012, 0.02, 0.135, lacquer(c))
          b.rotation.y = (i - 1) * 0.07
          g.add(at(b, (p.plug ?? 1) * 0.03, h + 0.01 + i * 0.0205, 0.11))
        })
      }
      return g
    },
  },

  // Yatak başı: ince dikey çıtalı pano, önünde alçak yumuşak başlık
  flutedPanel: {
    label: 'Çıtalı yatak başı',
    icon: '🧵',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 1.8
      const h = p.h ?? 1.5
      const d = p.d ?? 0.1
      const g = new THREE.Group()
      const m = lacquer(p.color || '#e3dbce')
      g.add(at(B(w, h, 0.018, lacquer(shade(p.color || '#e3dbce', 0.86))), 0, h / 2, -d / 2 + 0.009))
      const n = Math.round(w / 0.045)
      const step = w / n
      for (let i = 0; i < n; i++) {
        const c = CYL(step * 0.44, step * 0.44, h, m, 10)
        c.scale.z = 0.55
        g.add(at(c, -w / 2 + step * (i + 0.5), h / 2, -d / 2 + 0.018))
      }
      const pad = p.pad ?? 0.96
      if (pad) {
        const cloth = linen('#cdbfab')
        ;[-1, 1].forEach((s) => g.add(at(RB(w / 2 - 0.09, 0.42, 0.065, 0.03, cloth), s * (w / 4 - 0.04), pad - 0.21, d / 2 - 0.034)))
      }
      return g
    },
  },

  // Dolabın yanında duvardan duvara çalışma tezgâhı
  fittedDesk: {
    label: 'Ölçüye çalışma masası',
    icon: '💻',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 1.28
      const d = p.d ?? 0.58
      const h = p.h ?? 0.75
      const hex = p.color || GREIGE
      const s = p.side ?? -1 // çekmecelerin durduğu yan
      const g = new THREE.Group()
      const top = 0.036
      g.add(at(RB(w, top, d, 0.006, oak()), 0, h - top / 2, 0))
      const pw = Math.min(0.38, w * 0.34)
      const px = s * (w / 2 - pw / 2)
      const ph = h - top
      g.add(at(B(pw - 0.01, PLINTH, d - 0.08, groove(hex)), px, PLINTH / 2, -0.02))
      g.add(at(B(pw, ph - PLINTH, d - 0.04, lacquer(hex)), px, (ph + PLINTH) / 2, -0.01))
      for (let i = 0; i < 3; i++) drawer(g, px, PLINTH + (i * (ph - PLINTH)) / 3, pw, (ph - PLINTH) / 3, d / 2 - 0.01, hex)
      g.add(at(B(0.025, ph, d - 0.04, lacquer(hex)), -s * (w / 2 - 0.0125), ph / 2, -0.01))
      if (p.setup !== false) {
        const x = -s * (pw / 2 - 0.02) // diz boşluğunun ortası
        g.add(at(RB(0.33, 0.012, 0.23, 0.006, lacquer('#b9bcc0')), x, h + 0.008, 0.03))
        const lid = RB(0.33, 0.21, 0.008, 0.006, lacquer('#b9bcc0'))
        lid.rotation.x = -0.28
        g.add(at(lid, x, h + 0.112, -0.11))
        g.add(at(B(0.2, 0.026, 0.27, lacquer('#6f7355')), px, h + 0.014, 0.05))
        g.add(at(B(0.18, 0.02, 0.25, lacquer('#efe6d6')), px, h + 0.037, 0.05))
        // çubuklu oda kokusu
        const ox = px + s * 0.1
        g.add(at(CYL(0.032, 0.034, 0.08, shared('amber', () => std({ color: 0x4a3423, roughness: 0.15 })), 16), ox, h + 0.04, -0.16))
        for (let i = 0; i < 5; i++) {
          const r = CYL(0.0022, 0.0022, 0.2, lacquer('#c7a073'), 5, false)
          r.rotation.set(Math.sin(i * 1.3) * 0.22, 0, Math.cos(i * 1.3) * 0.22)
          g.add(at(r, ox - Math.cos(i * 1.3) * 0.02, h + 0.165, -0.16 + Math.sin(i * 1.3) * 0.02))
        }
      }
      return g
    },
  },

  // Buklet kumaşlı, sırtı saran sandalye
  barrelChair: {
    label: 'Buklet sandalye',
    icon: '🪑',
    zone: 'room',
    build(M, p = {}) {
      const g = new THREE.Group()
      const cloth = linen(p.color || '#e4dccf')
      const sh = 0.46
      const seat = CYL(0.225, 0.215, 0.1, cloth, 30)
      seat.scale.z = 0.98
      g.add(at(seat, 0, sh - 0.05, 0.02))
      const pad = mesh(new THREE.SphereGeometry(0.222, 28, 14), cloth)
      pad.scale.set(1, 0.16, 0.98)
      g.add(at(pad, 0, sh, 0.02))
      g.add(shellBack(0.235, 0.225, 0.062, sh - 0.12, 0.47, 0.2, cloth))
      ;[
        [-0.15, 0.16],
        [0.15, 0.16],
        [-0.15, -0.14],
        [0.15, -0.14],
      ].forEach(([x, z]) => {
        const leg = CYL(0.014, 0.01, sh - 0.09, steel(), 10)
        leg.rotation.set(z * 0.6, 0, -x * 0.6)
        g.add(at(leg, x * 1.14, (sh - 0.09) / 2, z * 1.14))
      })
      return g
    },
  },

  // Siyah koni ayak üstünde opal küre
  globeLamp: {
    label: 'Küre abajur',
    icon: '💡',
    zone: 'room',
    light: true,
    build(M, p = {}) {
      const r = p.r ?? 0.075
      const h = p.h ?? 0.34
      const g = new THREE.Group()
      const stem = h - r * 1.7
      g.add(at(CYL(0.026, 0.05, stem, steel(), 24), 0, stem / 2, 0))
      g.add(at(CYL(0.03, 0.03, 0.012, brass(), 20, false), 0, stem + 0.003, 0))
      const m = M.shade.clone()
      m.opacity = 1
      m.transparent = false
      g.add(at(mesh(new THREE.SphereGeometry(r, 26, 18), m, false, false), 0, h - r, 0))
      g.userData.lightOffset = new THREE.Vector3(0, h - r, 0)
      g.userData.glow = [m]
      return g
    },
  },

  // Tavana yakın keten tambur
  drumLamp: {
    label: 'Keten tavan lambası',
    icon: '🏮',
    zone: 'room',
    light: true,
    build(M, p = {}) {
      const r = p.r ?? 0.24
      const h = p.h ?? 0.17
      const drop = p.drop ?? 0.09
      const g = new THREE.Group()
      g.add(at(CYL(0.055, 0.055, 0.02, brass(), 20), 0, -0.03, 0))
      g.add(at(CYL(0.008, 0.008, drop, brass(), 10, false), 0, -0.02 - drop / 2, 0))
      const cloth = std({ color: 0xe2cfae, emissive: 0xffc98a, emissiveIntensity: 0, roughness: 0.95, side: THREE.DoubleSide })
      cloth.userData.glowGain = 0.5
      const glass = std({ color: 0xfff6e6, emissive: 0xffe2b8, emissiveIntensity: 0, roughness: 0.6 })
      glass.userData.glowGain = 0.95
      const y = -0.02 - drop - h / 2
      g.add(at(mesh(new THREE.CylinderGeometry(r, r, h, 44, 1, true), cloth, false, false), 0, y, 0))
      g.add(at(CYL(r - 0.006, r - 0.006, 0.006, glass, 40, false), 0, y - h / 2 + 0.012, 0))
      ;[-1, 1].forEach((s) => {
        const rim = mesh(new THREE.TorusGeometry(r, 0.004, 8, 48), brass(), false, false)
        rim.rotation.x = Math.PI / 2
        g.add(at(rim, 0, y + (s * h) / 2, 0))
      })
      g.userData.lightOffset = new THREE.Vector3(0, y - h / 2 - 0.06, 0)
      g.userData.glow = [cloth, glass]
      return g
    },
  },

  // Kemerli boy aynası, duvara dayalı
  archMirror: {
    label: 'Kemerli boy aynası',
    icon: '🪞',
    zone: 'room',
    mountY: 0.25,
    build(M, p = {}) {
      const w = p.w ?? 0.5
      const h = p.h ?? 1.6
      const g = new THREE.Group()
      const outer = archShape(w, h, w / 2)
      const frame = mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.022, bevelEnabled: false, curveSegments: 28 }), oak())
      g.add(frame)
      g.add(at(mesh(new THREE.ShapeGeometry(archShape(w - 0.044, h - 0.044, w / 2), 28), M.mirrorRoom, false, false), 0, 0.022, 0.0235))
      return g
    },
  },
}
