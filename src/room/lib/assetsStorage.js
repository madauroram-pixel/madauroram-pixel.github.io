// ---------------------------------------------------------------------------
// "Yaşam Odamız" eşyaları: küçük odada her şeyi taşımak için depolama, duvar
// sistemleri ve oturma. Tümü "Eşya ekle" listesinde de görünür.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as T from './textures'
import { B, CYL, at, fabricPanel, frameBars, mesh, std } from './assetKit'
import { brass, lacquer, knit, linen, oak, oakV, pillow, shared, steel } from './assetsDesign'
import { scaleUV } from './merge'

// assetKit'teki RB ölçüyü büyütür; burada her parça rafa birebir oturmalı.
// Köşeleri de düzgün gölgelenir, koltuk gibi yumuşak eşyada köşeli görünmez.
const RB = (w, h, d, r, m, seg = 3) => {
  const s = Math.max(w, h, d)
  return mesh(scaleUV(new RoundedBoxGeometry(w, h, d, seg, r), s, s), m)
}

// Her yenilemede aynı dizilim çıksın
function prng(seed) {
  let s = seed * 2654435761 + 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}

const BOOKS = ['#7f8f7c', '#e6dccb', '#b9745a', '#3f4a47', '#d9a48c', '#efe6d6', '#8b6f56', '#c9bda9']

const basket = () =>
  shared('wovenBox', () => std({ map: T.rattan().map, roughness: 0.85 }))

// Rafa dizilecek parçalar. Hepsi (x, y, z) tabanının ortasına oturur ve verilen
// genişliği geçmez. depth: rafın derinliği.
const fill = {
  books(g, x, y, z, width, depth, rand) {
    let cx = x - width / 2 + 0.01
    const end = x + width / 2 - 0.01
    while (cx < end - 0.02) {
      const t = 0.022 + rand() * 0.024
      const h = Math.min(0.2 + rand() * 0.07, 0.3)
      const c = BOOKS[Math.floor(rand() * BOOKS.length)]
      g.add(at(B(t, h, depth * 0.72, lacquer(c)), cx + t / 2, y + h / 2, z))
      cx += t + 0.001
    }
  },
  stack(g, x, y, z, width, depth, rand) {
    let cy = y
    for (let i = 0; i < 4; i++) {
      const c = BOOKS[Math.floor(rand() * BOOKS.length)]
      g.add(at(B(width * (0.78 - i * 0.03), 0.03, depth * 0.72, lacquer(c)), x, cy + 0.015, z))
      cy += 0.03
    }
  },
  box(g, x, y, z, width, depth) {
    const h = Math.min(0.2, width * 0.7)
    g.add(at(RB(width * 0.92, h, depth * 0.84, 0.012, basket()), x, y + h / 2, z))
    g.add(at(B(width * 0.3, 0.012, 0.006, brass(), false, false), x, y + h * 0.66, z + depth * 0.42 + 0.002))
  },
  linenBox(g, x, y, z, width, depth) {
    const h = Math.min(0.2, width * 0.7)
    g.add(at(RB(width * 0.92, h, depth * 0.84, 0.012, linen('#c9bda9')), x, y + h / 2, z))
    g.add(at(B(width * 0.3, 0.05, 0.004, lacquer('#efe6d6'), false, false), x, y + h * 0.55, z + depth * 0.42 + 0.002))
  },
  binders(g, x, y, z, width, depth) {
    const n = Math.max(2, Math.floor(width / 0.065))
    const step = width / n
    for (let i = 0; i < n; i++) {
      const col = i % 2 ? '#7f8f7c' : '#3f4a47'
      g.add(at(B(step * 0.9, 0.27, depth * 0.76, lacquer(col)), x - width / 2 + step * (i + 0.5), y + 0.135, z))
      g.add(at(B(step * 0.5, 0.05, 0.004, lacquer('#efe6d6'), false, false), x - width / 2 + step * (i + 0.5), y + 0.2, z + depth * 0.38 + 0.002))
    }
  },
  plant(g, x, y, z, width, depth, rand, M) {
    const r = Math.min(0.065, width * 0.3)
    g.add(at(CYL(r, r * 0.76, r * 1.5, lacquer('#ece5d9'), 16), x, y + r * 0.75, z))
    for (let i = 0; i < 11; i++) {
      const a = i * 2.2
      const leaf = mesh(new THREE.SphereGeometry(0.034, 8, 6), M.plant, false, false)
      leaf.scale.set(0.5, 1, 0.14)
      leaf.rotation.set(0.5 * Math.sin(a), -a, 0.5 * Math.cos(a))
      g.add(at(leaf, x + Math.cos(a) * r * 0.9, y + r * 1.9 + (i % 4) * 0.022, z + Math.sin(a) * r * 0.9))
    }
  },
  frame(g, x, y, z, width, depth, rand) {
    const h = 0.24
    const w = Math.min(0.18, width * 0.8)
    const m = rand() > 0.5 ? steel() : oak()
    const f = new THREE.Group()
    frameBars(f, w, h, 0.012, 0.012, m)
    const art = rand() > 0.5 ? T.artSun() : T.artLine()
    f.add(at(mesh(new THREE.PlaneGeometry(w, h), std({ map: art.map, roughness: 0.8 }), false, false), 0, 0, 0.002))
    f.rotation.x = -0.1
    f.position.set(x, y + h / 2 + 0.012, z - depth * 0.1)
    g.add(f)
  },
  vase(g, x, y, z) {
    g.add(at(CYL(0.03, 0.055, 0.17, lacquer('#b9745a'), 16), x, y + 0.085, z))
    g.add(at(CYL(0.018, 0.03, 0.05, lacquer('#b9745a'), 14), x, y + 0.195, z))
  },
  jars(g, x, y, z, width) {
    ;[-0.3, 0.02, 0.32].forEach((f, i) => {
      const r = 0.038
      const h = 0.1 + (i % 2) * 0.03
      g.add(at(CYL(r, r, h, lacquer(['#e6dccb', '#8b6f56', '#efe6d6'][i]), 14), x + f * width, y + h / 2, z))
      g.add(at(CYL(r + 0.002, r + 0.002, 0.016, oak(), 14), x + f * width, y + h + 0.008, z))
    })
  },
}

const defaultRun = 'books,box,plant,books,frame,linenBox'

// Koltuk kolunun üstünden iki yana dökülen ince örtü
function armThrow(width) {
  const R = 0.073
  const inner = 0.08
  const arc = Math.PI * R
  const outer = 0.3
  const total = inner + arc + outer
  const geo = new THREE.PlaneGeometry(width, total, 12, 44)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i)
    const s = p.getY(i) + total / 2
    let x = R
    let y = s - inner
    if (s >= inner + arc) {
      x = -R
      y = -(s - inner - arc)
    } else if (s >= inner) {
      const a = (s - inner) / R
      x = R * Math.cos(a)
      y = R * Math.sin(a)
    } else {
      y = -(inner - s)
    }
    const fold = 0.006 * Math.sin(u * 34 + s * 4) * Math.min(1, Math.abs(y) * 8)
    p.setXYZ(i, x + Math.sign(x) * fold, y, u)
  }
  geo.computeVertexNormals()
  scaleUV(geo, width * 2.4, total * 2.4)
  const m = shared('throwKnit', () => {
    const c = knit('#7f8f7c').clone()
    c.side = THREE.DoubleSide
    return c
  })
  return mesh(geo, m)
}

export const STORAGE_ASSETS = {
  // Uzun duvar rafı: raf üstüne sırayla kitap, kutu, bitki... dizilir
  wallShelfRun: {
    label: 'Uzun duvar rafı',
    icon: '📚',
    zone: 'room',
    mountY: 1.9,
    build(M, p = {}) {
      const w = p.w ?? 1.5
      const d = p.d ?? 0.24
      const g = new THREE.Group()
      g.add(at(B(w, 0.026, d, oak()), 0, 0, 0))
      const brackets = Math.max(2, Math.round(w / 0.9) + 1)
      for (let i = 0; i < brackets; i++) {
        const x = -w / 2 + 0.1 + (i * (w - 0.2)) / (brackets - 1)
        g.add(at(B(0.012, 0.08, 0.012, steel()), x, -0.05, -d / 2 + 0.01))
        g.add(at(B(0.012, 0.012, d - 0.04, steel()), x, -0.019, -0.01))
      }
      const parts = (p.fill || defaultRun).split(',')
      const seg = w / parts.length
      const rand = prng(p.seed ?? 3)
      parts.forEach((name, i) => {
        const fn = fill[name.trim()]
        if (fn) fn(g, -w / 2 + seg * (i + 0.5), 0.013, 0, seg - 0.02, d, rand, M)
      })
      return g
    },
  },

  // İki yönden kullanılan açık küp raf: odayı ikiye böler, depo olur
  cubeShelf: {
    label: 'Küp raf (oda bölücü)',
    icon: '🧱',
    zone: 'room',
    build(M, p = {}) {
      const cols = p.cols ?? 4
      const rows = p.rows ?? 4
      const cell = p.cell ?? 0.37
      const d = p.d ?? 0.3
      const t = 0.022
      const w = cols * cell
      const h = rows * cell
      const g = new THREE.Group()
      const wood = oak()
      const upright = oakV()
      for (let c = 0; c <= cols; c++) g.add(at(B(t, h + t, d, upright), -w / 2 + c * cell, (h + t) / 2 + 0.04, 0))
      for (let r = 0; r <= rows; r++) g.add(at(B(w + t, t, d, wood), 0, 0.04 + t / 2 + r * cell, 0))
      ;[-1, 1].forEach((s) => g.add(at(B(0.05, 0.04, d - 0.06, steel()), s * (w / 2 - 0.08), 0.02, 0)))
      const plan = (
        p.cells ||
        'box,books,linenBox,books,books,plant,stack,box,linenBox,books,box,jars,box,binders,books,linenBox'
      ).split(',')
      const rand = prng(p.seed ?? 7)
      const inner = cell - t - 0.012
      plan.forEach((name, i) => {
        const c = i % cols
        const r = Math.floor(i / cols)
        if (r >= rows) return
        const fn = fill[name.trim()]
        if (!fn) return
        // yarısı ön, yarısı arka yüzden kullanılır
        const side = (c + r) % 2 ? 1 : -1
        const x = -w / 2 + cell * (c + 0.5) + t / 2
        const y = 0.04 + t + r * cell
        fn(g, x, y, side * d * 0.1, inner, d * 0.72, rand, M)
      })
      return g
    },
  },

  // Görünür kıyafet askısı: günün kıyafetleri, ayakkabı, şapka
  clothesRail: {
    label: 'Açık kıyafet askısı',
    icon: '👗',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.76
      const d = p.d ?? 0.42
      const h = p.h ?? 1.62
      const g = new THREE.Group()
      const wood = oak()
      g.add(at(B(w, 0.024, d, wood), 0, 0.14, 0))
      g.add(at(B(w, 0.024, d, wood), 0, h + 0.09, 0))
      ;[-1, 1].forEach((s) => {
        const x = s * (w / 2 - 0.03)
        g.add(at(CYL(0.012, 0.012, h + 0.09, steel(), 10), x, (h + 0.09) / 2, 0))
        g.add(at(B(0.03, 0.02, d, steel()), x, 0.01, 0))
      })
      const rail = CYL(0.009, 0.009, w, steel(), 10)
      rail.rotation.z = Math.PI / 2
      g.add(at(rail, 0, h, 0))

      const shape = (len) => {
        const s = new THREE.Shape()
        s.moveTo(-0.045, 0)
        s.lineTo(-0.2, -0.055)
        s.lineTo(-0.215, -0.13)
        s.lineTo(-0.185, -0.17)
        s.lineTo(-0.19, -len)
        s.lineTo(0.19, -len)
        s.lineTo(0.185, -0.17)
        s.lineTo(0.215, -0.13)
        s.lineTo(0.2, -0.055)
        s.lineTo(0.045, 0)
        s.lineTo(-0.045, 0)
        const geo = new THREE.ExtrudeGeometry(s, {
          depth: 0.03,
          bevelEnabled: true,
          bevelSize: 0.012,
          bevelThickness: 0.012,
          bevelSegments: 2,
          curveSegments: 2,
        })
        geo.center()
        geo.translate(0, -len / 2, 0)
        return geo
      }
      const clothes = p.clothes || [
        ['#efe6d6', 0.72],
        ['#7f8f7c', 0.95],
        ['#3f4a47', 0.78],
        ['#d9a48c', 1.05],
        ['#c9bda9', 0.74],
        ['#8b6f56', 0.9],
        ['#efe6d6', 0.68],
      ]
      const step = (w - 0.14) / clothes.length
      clothes.forEach(([color, len], i) => {
        const x = -w / 2 + 0.07 + step * (i + 0.5)
        const m = mesh(shape(len), linen(color))
        m.rotation.y = Math.PI / 2 + ((i * 5) % 3 - 1) * 0.06
        g.add(at(m, x, h - 0.07, 0))
        const hanger = mesh(new THREE.TorusGeometry(0.2, 0.004, 5, 18, Math.PI * 0.46), brass(), false, false)
        hanger.rotation.set(0, Math.PI / 2, 1.09)
        g.add(at(hanger, x, h - 0.26, 0))
        g.add(at(CYL(0.003, 0.003, 0.05, brass(), 5, false), x, h - 0.03, 0))
      })
      // alt raf: ayakkabılar ve sepet
      const shoe = (x, col) => {
        const m = lacquer(col)
        g.add(at(RB(0.09, 0.016, 0.26, 0.007, lacquer('#efe6d6')), x, 0.16, 0))
        g.add(at(RB(0.082, 0.05, 0.24, 0.022, m), x, 0.189, 0.004))
        g.add(at(RB(0.08, 0.085, 0.12, 0.03, m), x, 0.212, -0.058))
      }
      ;[
        [-0.25, '#6b4a35'],
        [-0.06, '#e8e2d6'],
      ].forEach(([x, col]) => {
        shoe(x - 0.048, col)
        shoe(x + 0.048, col)
      })
      g.add(at(RB(0.24, 0.17, 0.26, 0.015, basket()), 0.2, 0.237, 0))
      // üstte şapka ve kutu
      g.add(at(RB(0.3, 0.14, 0.24, 0.015, basket()), -0.17, h + 0.172, 0))
      const hat = lacquer('#c9b48c')
      g.add(at(CYL(0.165, 0.165, 0.008, hat, 26), 0.17, h + 0.108, 0))
      g.add(at(CYL(0.082, 0.09, 0.085, hat, 22), 0.17, h + 0.15, 0))
      return g
    },
  },

  // Duvar askısı: çanta, şapka, atkı için ahşap mandal sırası
  pegRail: {
    label: 'Mandallı askı',
    icon: '🧥',
    zone: 'room',
    mountY: 1.68,
    build(M, p = {}) {
      const w = p.w ?? 0.66
      const g = new THREE.Group()
      g.add(at(B(w, 0.07, 0.016, oak()), 0, 0, 0.008))
      const n = p.pegs ?? 4
      const step = w / n
      const xs = []
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + step * (i + 0.5)
        xs.push(x)
        const peg = CYL(0.009, 0.009, 0.075, oak(), 10)
        peg.rotation.x = Math.PI / 2 - 0.2
        g.add(at(peg, x, 0.004, 0.05))
      }
      // bez çanta
      const tote = linen('#d9cdbb')
      const bag = pillow(0.27, 0.06, 0.34, tote)
      bag.rotation.x = Math.PI / 2 - 0.06
      g.add(at(bag, xs[0], -0.34, 0.052))
      ;[-1, 1].forEach((s) => {
        const strap = B(0.016, 0.2, 0.004, tote, false, false)
        strap.rotation.z = s * 0.28
        g.add(at(strap, xs[0] + s * 0.03, -0.08, 0.05))
      })
      // atkı
      if (xs[1] !== undefined) {
        const scarf = shared('scarf', () => std({ color: '#b9745a', roughness: 0.98, side: THREE.DoubleSide }))
        g.add(at(fabricPanel(0.13, 0.66, scarf, { folds: 3, amp: 0.012 }), xs[1], -0.34, 0.055))
      }
      // hasır şapka
      if (xs[2] !== undefined) {
        const hat = lacquer('#c9b48c')
        const brim = CYL(0.15, 0.15, 0.008, hat, 24)
        brim.rotation.x = Math.PI / 2
        g.add(at(brim, xs[2], -0.05, 0.05))
        const crown = CYL(0.08, 0.085, 0.07, hat, 20)
        crown.rotation.x = Math.PI / 2
        g.add(at(crown, xs[2], -0.05, 0.09))
      }
      // kulaklık
      if (xs[3] !== undefined) {
        const band = mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 18, Math.PI), steel(), false, false)
        g.add(at(band, xs[3], -0.09, 0.055))
        ;[-1, 1].forEach((s) => {
          const cup = CYL(0.04, 0.04, 0.03, steel(), 16)
          cup.rotation.z = Math.PI / 2
          g.add(at(cup, xs[3] + s * 0.08, -0.1, 0.055))
        })
      }
      return g
    },
  },

  // Delikli pano: kalem, makas, cetvel, not defteri, küçük raf
  pegboard: {
    label: 'Delikli pano',
    icon: '🖊️',
    zone: 'room',
    mountY: 1.36,
    build(M, p = {}) {
      const w = p.w ?? 1.0
      const h = p.h ?? 0.6
      const g = new THREE.Group()
      const board = shared('pegboard', () => std({ map: T.pegHoles('#7f8f7c').map, roughness: 0.65 }))
      g.add(at(B(w, h, 0.012, oak(), false, true), 0, 0, 0.006))
      g.add(at(mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), board, false, true), 0, 0, 0.0125))
      const shelf = (x, y, sw) => {
        g.add(at(B(sw, 0.012, 0.09, oak()), x, y, 0.055))
        ;[-1, 1].forEach((s) => g.add(at(B(0.006, 0.05, 0.08, steel()), x + (s * sw) / 2 - s * 0.03, y - 0.03, 0.05)))
      }
      const cup = (x, y, r, col) => {
        g.add(at(CYL(r, r * 0.92, 0.09, lacquer(col), 14), x, y + 0.045, 0.055))
        ;[
          [-0.012, '#b9745a'],
          [0.012, '#3f4a47'],
          [0, '#efe6d6'],
          [0.018, '#c9a25a'],
        ].forEach(([o, c], i) => {
          const pen = CYL(0.0035, 0.0035, 0.13, lacquer(c), 6, false)
          pen.rotation.z = o * 7
          g.add(at(pen, x + o, y + 0.1 + i * 0.004, 0.055 + o * 0.5))
        })
      }
      shelf(-w * 0.28, -0.06, w * 0.34)
      cup(-w * 0.36, -0.054, 0.034, '#efe6d6')
      cup(-w * 0.27, -0.054, 0.03, '#b9745a')
      g.add(at(B(0.08, 0.1, 0.05, lacquer('#3f4a47')), -w * 0.17, -0.004, 0.06))
      shelf(w * 0.22, 0.1, w * 0.4)
      ;['#e6dccb', '#7f8f7c', '#b9745a'].forEach((c, i) =>
        g.add(at(B(0.13 - i * 0.012, 0.02, 0.07, lacquer(c)), w * 0.14, 0.116 + i * 0.02, 0.055))
      )
      g.add(at(CYL(0.038, 0.03, 0.07, lacquer('#ece5d9'), 14), w * 0.32, 0.141, 0.055))
      for (let i = 0; i < 7; i++) {
        const a = i * 1.8
        const leaf = mesh(new THREE.SphereGeometry(0.024, 8, 6), M.plant, false, false)
        leaf.scale.set(0.5, 1, 0.14)
        leaf.rotation.set(0.3, -a, 0.4 * Math.sin(a))
        g.add(at(leaf, w * 0.32 + Math.cos(a) * 0.03, 0.2 + (i % 3) * 0.012, 0.055 + Math.sin(a) * 0.03))
      }
      // asılı aletler
      g.add(at(B(0.03, 0.32, 0.004, lacquer('#d9cdbb')), -w * 0.44, 0.08, 0.019)) // cetvel
      const tape = mesh(new THREE.TorusGeometry(0.035, 0.016, 8, 18), lacquer('#b9745a'))
      g.add(at(tape, w * 0.05, -0.17, 0.03))
      const shears = lacquer('#2e2c2a')
      ;[-1, 1].forEach((s) => {
        const blade = B(0.006, 0.12, 0.003, M.chrome, false, false)
        blade.rotation.z = s * 0.08
        g.add(at(blade, w * 0.2 + s * 0.006, -0.12, 0.022))
        const ring = mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 14), shears, false, false)
        g.add(at(ring, w * 0.2 + s * 0.018, -0.2, 0.022))
      })
      g.add(at(B(0.15, 0.2, 0.012, lacquer('#efe6d6')), w * 0.37, -0.13, 0.022)) // pano
      g.add(at(B(0.05, 0.016, 0.014, brass()), w * 0.37, -0.03, 0.03))
      return g
    },
  },

  // Mantar pano: haftalık plan, notlar, fotoğraflar
  planBoard: {
    label: 'Plan panosu',
    icon: '🗓️',
    zone: 'room',
    mountY: 1.36,
    build(M, p = {}) {
      const w = p.w ?? 0.8
      const h = p.h ?? 0.6
      const g = new THREE.Group()
      frameBars(g, w, h, 0.016, 0.02, oak())
      g.add(at(mesh(new THREE.PlaneGeometry(w, h), std({ map: T.planBoard().map, roughness: 0.92 }), false, true), 0, 0, 0.004))
      g.add(at(B(w, h, 0.008, lacquer('#8b6f56'), false, true), 0, 0, -0.002))
      return g
    },
  },

  // Rahat koltuk: yuvarlak hatlı, ince meşe ayaklı
  loungeChair: {
    label: 'Rahat koltuk',
    icon: '🛋️',
    zone: 'room',
    build(M, p = {}) {
      const g = new THREE.Group()
      const uph = linen(p.color || '#d4c6b1')
      ;[
        [-0.27, 0.25],
        [0.27, 0.25],
        [-0.27, -0.25],
        [0.27, -0.25],
      ].forEach(([x, z]) => {
        const leg = CYL(0.022, 0.012, 0.19, oak(), 10)
        leg.rotation.set(z * 0.3, 0, -x * 0.3)
        g.add(at(leg, x, 0.095, z))
      })
      g.add(at(RB(0.72, 0.14, 0.72, 0.045, uph, 5), 0, 0.25, 0))
      g.add(at(pillow(0.47, 0.15, 0.58, uph), 0, 0.375, 0.05))
      ;[-1, 1].forEach((s) => g.add(at(RB(0.13, 0.4, 0.72, 0.06, uph, 5), s * 0.295, 0.38, 0)))
      const back = RB(0.72, 0.66, 0.14, 0.065, uph, 5)
      back.rotation.x = -0.17
      g.add(at(back, 0, 0.56, -0.31))
      const rest = pillow(0.46, 0.15, 0.44, uph)
      rest.rotation.x = 1.36
      g.add(at(rest, 0, 0.64, -0.2))
      const accent = pillow(0.33, 0.12, 0.33, linen('#b9745a'))
      accent.rotation.set(1.2, 0.2, 0)
      g.add(at(accent, 0.09, 0.59, -0.1))
      g.add(at(armThrow(0.38), -0.295, 0.515, 0.08))
      return g
    },
  },

  // Okuma lambası: ince siyah ayak, keten abajur
  readingLamp: {
    label: 'Okuma lambası',
    icon: '🛋️',
    zone: 'room',
    light: true,
    build(M, p = {}) {
      const h = p.h ?? 1.5
      const g = new THREE.Group()
      g.add(at(CYL(0.13, 0.14, 0.018, steel(), 26), 0, 0.009, 0))
      g.add(at(CYL(0.009, 0.009, h, steel(), 8), 0, h / 2, 0))
      const m = std({
        color: 0xf0e6d6,
        emissive: 0xffc98f,
        emissiveIntensity: 0,
        roughness: 0.9,
        side: THREE.DoubleSide,
      })
      m.userData.glowGain = 0.7
      g.add(at(mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.24, 28, 1, true), m, false, false), 0, h + 0.03, 0))
      g.userData.lightOffset = new THREE.Vector3(0, h + 0.02, 0)
      g.userData.glow = [m]
      return g
    },
  },

  // Masa altı tekerlekli çekmece
  rollingDrawers: {
    label: 'Tekerlekli çekmece',
    icon: '🗄️',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.36
      const d = p.d ?? 0.44
      const h = p.h ?? 0.56
      const g = new THREE.Group()
      const body = lacquer('#efe8dc')
      g.add(at(B(w, h, d, body), 0, 0.05 + h / 2, 0))
      g.add(at(B(w + 0.012, 0.02, d + 0.012, oak()), 0, 0.05 + h + 0.01, 0))
      const n = p.drawers ?? 3
      const dh = (h - 0.03) / n
      for (let i = 0; i < n; i++) {
        const y = 0.05 + 0.015 + dh * (i + 0.5)
        g.add(at(B(w - 0.02, dh - 0.012, 0.012, body), 0, y, d / 2 + 0.005))
        g.add(at(B(0.09, 0.008, 0.01, brass()), 0, y, d / 2 + 0.016))
      }
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) =>
          g.add(at(mesh(new THREE.SphereGeometry(0.022, 10, 8), steel()), sx * (w / 2 - 0.04), 0.022, sz * (d / 2 - 0.04)))
        )
      )
      return g
    },
  },

  // Kirli çamaşır sepeti: kapı arkasındaki boşluğa
  hamper: {
    label: 'Çamaşır sepeti',
    icon: '🧺',
    zone: 'room',
    build(M, p = {}) {
      const r = p.r ?? 0.2
      const h = p.h ?? 0.62
      const g = new THREE.Group()
      g.add(at(CYL(r, r * 0.86, h, basket(), 26), 0, h / 2, 0))
      g.add(at(CYL(r + 0.006, r + 0.006, 0.026, oak(), 26), 0, h + 0.013, 0))
      g.add(at(mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14), brass()), 0, h + 0.03, 0))
      return g
    },
  },

  // Takılar için küçük duvar panosu
  jewelryBoard: {
    label: 'Takı panosu',
    icon: '💍',
    zone: 'room',
    mountY: 1.4,
    build(M, p = {}) {
      const w = p.w ?? 0.34
      const h = p.h ?? 0.46
      const g = new THREE.Group()
      frameBars(g, w, h, 0.014, 0.018, oak())
      g.add(at(B(w, h, 0.012, linen('#d9cdbb'), false, true), 0, 0, 0))
      const gold = brass()
      const silver = M.chrome
      ;[
        [-0.1, 0.14, 0.07, gold],
        [0.02, 0.14, 0.095, silver],
        [0.11, 0.14, 0.06, gold],
      ].forEach(([x, y, r, m]) => {
        g.add(at(CYL(0.004, 0.004, 0.02, gold, 6, false).rotateX(Math.PI / 2), x, y + 0.01, 0.014))
        const chain = mesh(new THREE.TorusGeometry(r, 0.0022, 5, 26, Math.PI), m, false, false)
        chain.rotation.z = Math.PI
        g.add(at(chain, x, y, 0.009))
        g.add(at(mesh(new THREE.SphereGeometry(0.012, 10, 8), lacquer('#d9a48c'), false, false), x, y - r, 0.01))
      })
      ;[-0.11, -0.05, 0.03, 0.09].forEach((x) => {
        const hoop = mesh(new THREE.TorusGeometry(0.022, 0.003, 6, 16), gold, false, false)
        g.add(at(hoop, x, -0.14, 0.01))
      })
      return g
    },
  },

  // Duvara asılı komodin: yerde yer kaplamaz
  floatingNightstand: {
    label: 'Asılı komodin',
    icon: '🪵',
    zone: 'room',
    mountY: 0.42,
    build(M, p = {}) {
      const w = p.w ?? 0.42
      const d = p.d ?? 0.32
      const h = p.h ?? 0.14
      const g = new THREE.Group()
      g.add(at(RB(w, h, d, 0.012, oak()), 0, h / 2, 0))
      g.add(at(B(w - 0.03, h - 0.03, 0.01, lacquer('#efe8dc')), 0, h / 2, d / 2 + 0.003))
      g.add(at(mesh(new THREE.SphereGeometry(0.01, 10, 8), brass()), 0, h / 2, d / 2 + 0.014))
      g.add(at(B(0.18, 0.02, 0.13, lacquer('#7f8f7c')), -0.08, h + 0.011, 0.02))
      g.add(at(CYL(0.03, 0.03, 0.07, lacquer('#efe6d6'), 16), 0.12, h + 0.035, 0.02))
      return g
    },
  },

  // Raf üstü küçük bitki
  shelfPlant: {
    label: 'Küçük bitki',
    icon: '🌱',
    zone: 'any',
    build(M) {
      const g = new THREE.Group()
      fill.plant(g, 0, 0, 0, 0.22, 0.22, prng(5), M)
      return g
    },
  },

  // Tavandan sarkan bitki: yerde hiç yer kaplamaz
  hangingPlant: {
    label: 'Asılı bitki',
    icon: '🌿',
    zone: 'room',
    build(M, p = {}) {
      const drop = p.drop ?? 0.72
      const g = new THREE.Group()
      const cord = lacquer('#d9cdbb')
      ;[0, 2.09, 4.19].forEach((a) => {
        const r = CYL(0.0025, 0.0025, drop + 0.02, cord, 5, false)
        r.rotation.set(Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1)
        g.add(at(r, Math.cos(a) * 0.04, -drop / 2, Math.sin(a) * 0.04))
      })
      g.add(at(CYL(0.095, 0.07, 0.13, lacquer('#ece5d9'), 18), 0, -drop - 0.06, 0))
      const rand = prng(11)
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4
        const r = 0.05 + rand() * 0.08
        const down = rand() * 0.34
        const leaf = mesh(new THREE.SphereGeometry(0.036, 8, 6), M.plant, false, false)
        leaf.scale.set(0.55, 1, 0.14)
        leaf.rotation.set(0.5 * Math.sin(a), -a, 0.5 * Math.cos(a))
        g.add(at(leaf, Math.cos(a) * r, -drop + 0.02 - down, Math.sin(a) * r))
      }
      return g
    },
  },
}
