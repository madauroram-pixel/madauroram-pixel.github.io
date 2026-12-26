// ---------------------------------------------------------------------------
// "Bizim Yatak Odamız" tasarımının eşyaları: gerçekçi yatak, ölçüye yapılmış
// dolap, 50" TV, klima, çalışma masası, makyaj masası ve ufak dokunuşlar.
// Hepsi "Eşya ekle" listesinde de görünür.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import * as T from './textures'
import { B, CYL, RB, at, fabricPanel, frameBars, mesh, std } from './assetKit'

// Dokulu materyalleri paylaş ki her eşya kendi kopyasını yaratmasın
const cache = new Map()
export const shared = (key, make) => {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}
export const linen = (hex, roughness = 0.95) =>
  shared('linen' + hex, () =>
    std({ ...T.fabric({ base: hex, seed: 113, weave: 2, repeat: [3, 3] }), roughness, bumpScale: 0.003 })
  )
const softLinen = (hex) =>
  shared('softLinen' + hex, () =>
    std({
      ...T.fabric({ base: hex, seed: 113, weave: 2, repeat: [3, 3] }),
      roughness: 0.95,
      bumpScale: 0.003,
      side: THREE.DoubleSide,
    })
  )
export const knit = (hex) =>
  shared('knit' + hex, () =>
    std({ ...T.knit(hex), roughness: 1, bumpScale: 0.012, side: THREE.DoubleSide })
  )
export const oak = () =>
  shared('oak', () => std({ ...T.wood({ base: '#c7a073', streak: '#9a7648', seed: 91 }), roughness: 0.5 }))
// Dikey levhalar için: damar boyuna gitsin
export const oakV = () =>
  shared('oakV', () => {
    const m = oak().clone()
    m.map = m.map.clone()
    m.map.center.set(0.5, 0.5)
    m.map.rotation = Math.PI / 2
    m.map.needsUpdate = true
    return m
  })
export const lacquer = (hex) => shared('lacquer' + hex, () => std({ color: hex, roughness: 0.38 }))
export const steel = () => shared('steel', () => std({ color: 0x1f1e1d, roughness: 0.42, metalness: 0.5 }))
export const brass = () => shared('brass', () => std({ color: 0xc9a25a, roughness: 0.28, metalness: 0.95 }))
const rattanMat = () =>
  shared('rattan', () => {
    const t = T.rattan()
    return std({
      map: t.map,
      alphaMap: t.alphaMap,
      alphaTest: 0.35,
      roughness: 0.8,
      side: THREE.DoubleSide,
      emissive: 0xffb873,
      emissiveIntensity: 0,
    })
  })

// Yumuşak yastık: kenarları ince, ortası dolgun
function pillowGeo(w, h, d) {
  const g = new THREE.SphereGeometry(1, 30, 18)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const r = Math.hypot(x, z)
    if (r < 1e-5) {
      p.setXYZ(i, 0, (y * h) / 2, 0)
      continue
    }
    const nx = x / r
    const nz = z / r
    const sq = 1 / Math.pow(Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(nz), 4), 0.25)
    p.setXYZ(i, nx * r * sq * (w / 2), (y * h) / 2, nz * r * sq * (d / 2))
  }
  g.computeVertexNormals()
  return g
}
export const pillow = (w, h, d, m) => mesh(pillowGeo(w, h, d), m)

// Bir kutunun üstüne serilmiş kumaş: üstte hafif kırışık, kenarlarda dökülme.
// Baş ucu açık kalır. Yerel başlangıç üst yüzeyin ortası.
export function drapedCover(w, l, m, o = {}) {
  // shift: alttaki kumaşın kırışıklarını izlemek için uzunluk yönünde kaydırma
  const { dropSide = 0.26, dropFoot = 0.26, r = 0.04, wrinkle = 0.007, seed = 3, nu = 46, nv = 58, shift = 0 } = o
  const half = w / 2
  const flat = half - r
  const arc = (Math.PI / 2) * r
  const Su = flat + arc + dropSide
  // ayak ucundan sarkmıyorsa kenarı kumaş kalınlığı kadar kıvrılır, alttakine batmaz
  const rv = dropFoot ? r : 0.016
  const flatV = l - rv
  const Sv = flatV + (Math.PI / 2) * rv + dropFoot
  const profile = (s, end, r) => {
    const arc = (Math.PI / 2) * r
    const a = Math.abs(s)
    const sign = s < 0 ? -1 : 1
    if (a <= end) return [s, 0]
    if (a <= end + arc) {
      const t = (a - end) / r
      return [sign * (end + Math.sin(t) * r), -(1 - Math.cos(t)) * r]
    }
    return [sign * (end + r), -r - (a - end - arc)]
  }
  const pos = []
  const uv = []
  const idx = []
  for (let j = 0; j <= nv; j++) {
    const sv = (Sv * j) / nv
    const [pz, yb] = profile(sv, flatV, rv)
    for (let i = 0; i <= nu; i++) {
      const su = -Su + (2 * Su * i) / nu
      const [px, ya] = profile(su, flat, r)
      let y = Math.min(ya, yb)
      const onTop = ya === 0 && yb === 0
      const q = pz + shift
      const n = Math.sin(px * 6.5 + seed) * Math.sin(q * 5.1 + seed * 1.7) + 0.5 * Math.sin(px * 13 + q * 9 + seed)
      y += n * wrinkle * (onTop ? 1 : 0.5)
      const side = Math.min(1, -ya / (dropSide || 1))
      const foot = Math.min(1, -yb / (dropFoot || 1))
      const x = px + (su < 0 ? -1 : 1) * side * (0.012 + 0.011 * Math.sin(q * 15 + seed))
      const z = pz + foot * (0.012 + 0.011 * Math.sin(px * 14 + seed))
      pos.push(x, y, z - l / 2)
      uv.push(su, sv)
    }
  }
  const row = nu + 1
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * row + i
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return mesh(g, m)
}

// ------------------------------------------------------------------- YATAK
const BEDDING = {
  // sage: ilk tasarımların adaçayı + kiremit takımı
  sage: { frame: '#c9bda9', duvet: '#f3eee4', cuff: '#e9e1d3', throw: '#7f8f7c', back: '#d6cbb9', lumbar: '#d9a48c', a: '#7f8f7c', b: '#b9745a' },
  olive: { frame: '#cdbfab', duvet: '#eadfce', cuff: '#e3d6c2', throw: '#74785a', back: '#ddd0bc', lumbar: '#d9c7ab', a: '#6f7355', b: '#6f7355', fringe: true },
}

function designBed(M, p, defW) {
  const tone = BEDDING[p.tone] || BEDDING.sage
  const w = p.w ?? defW
  const l = p.l ?? 2.0
  const g = new THREE.Group()
  const frame = linen(tone.frame)
  const legH = 0.1
  const railH = 0.24
  g.add(at(RB(w + 0.06, railH, l + 0.05, 0.035, frame), 0, legH + railH / 2, 0))
  ;[-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => {
      const leg = CYL(0.03, 0.02, legH, oak(), 12)
      g.add(at(leg, sx * (w / 2 - 0.08), legH / 2, sz * (l / 2 - 0.08)))
    })
  )
  if (p.drawers) {
    // baza altı çekmeceler: iki yanda ikişer tane
    ;[-1, 1].forEach((s) => {
      ;[-1, 1].forEach((n) => {
        const z = (n * l) / 4
        const x = s * (w / 2 + 0.07)
        g.add(at(B(0.012, 0.2, l / 2 - 0.1, oak()), x, 0.215, z))
        g.add(at(B(0.01, 0.012, 0.18, brass()), x + s * 0.01, 0.275, z))
      })
    })
  }
  const mattressY = legH + railH
  const mattressH = 0.26
  g.add(at(RB(w, mattressH, l, 0.06, lacquer('#f4f1ea')), 0, mattressY + mattressH / 2, 0))
  const top = mattressY + mattressH

  if (p.headboard !== false) {
    // bağımsız kullanım için kanal dikişli başlık
    const hH = p.headboardH ?? 1.15
    g.add(at(B(w + 0.08, hH, 0.06, frame), 0, hH / 2, -l / 2 - 0.05))
    const n = Math.round((w + 0.08) / 0.15)
    const step = (w + 0.08) / n
    for (let i = 0; i < n; i++) {
      const c = CYL(step / 2, step / 2, hH - 0.02, frame, 12)
      c.scale.z = 0.5
      g.add(at(c, -(w + 0.08) / 2 + step * (i + 0.5), hH / 2, -l / 2 - 0.02))
    }
  }

  // yorgan: başta üçte bir açık, kenarlardan dökülüyor
  const duvetL = l * 0.8
  const duvet = drapedCover(w + 0.03, duvetL, softLinen(tone.duvet), {
    dropSide: 0.3,
    dropFoot: 0.3,
    r: 0.05,
    wrinkle: 0.009,
    seed: 2,
  })
  g.add(at(duvet, 0, top + 0.05, l / 2 - duvetL / 2 + 0.03))
  // yorganın baş tarafı dışa katlanmış: ayrı parça değil, aynı kumaş gibi dökülür
  const cuff = drapedCover(w + 0.05, 0.34, softLinen(tone.cuff), {
    dropSide: 0.29,
    dropFoot: 0,
    r: 0.05,
    wrinkle: 0.009,
    seed: 2,
    shift: -0.03,
    nu: 42,
    nv: 16,
  })
  g.add(at(cuff, 0, top + 0.066, -l / 2 + l * 0.2 + 0.17))
  // ayak ucunda örgü battaniye
  const throwL = 0.72
  const blanket = drapedCover(w + 0.15, throwL, knit(tone.throw), {
    dropSide: 0.25,
    dropFoot: 0,
    r: 0.05,
    wrinkle: 0.009,
    seed: 2,
    shift: duvetL - throwL - 0.15,
    nu: 42,
    nv: 26,
  })
  g.add(at(blanket, 0, top + 0.072, l / 2 - throwL / 2 - 0.12))
  if (tone.fringe) {
    const wool = lacquer(tone.throw)
    ;[-1, 1].forEach((s) => {
      for (let i = 0; i < 24; i++) {
        const z = l / 2 - 0.12 - throwL + (throwL * (i + 0.5)) / 24
        const tassel = CYL(0.007, 0.004, 0.07, wool, 6)
        tassel.rotation.x = Math.sin(i * 2.3) * 0.12
        g.add(at(tassel, s * (w / 2 + 0.09), top + 0.072 - 0.05 - 0.25 - 0.03, z))
      }
    })
  }

  // yastıklar: arkada iki kare, önde uyku yastıkları, ortada küçük kırlent
  const half = w / 2
  const backW = Math.min(0.8, (w - 0.08) / 2)
  ;[-1, 1].forEach((s) => {
    const euro = pillow(backW, 0.17, 0.56, linen(tone.back))
    euro.rotation.x = 1.3
    g.add(at(euro, s * (half / 2), top + 0.28, -l / 2 + 0.09))
    const sleep = pillow(backW - 0.04, 0.17, 0.5, linen('#f6f2ea'))
    sleep.rotation.x = 0.82
    g.add(at(sleep, s * (half / 2), top + 0.24, -l / 2 + 0.3))
  })
  const lumbar = pillow(0.62, 0.16, 0.32, linen(tone.lumbar))
  lumbar.rotation.x = 0.86
  g.add(at(lumbar, 0, top + 0.2, -l / 2 + 0.44))
  ;[-1, 1].forEach((s) => {
    const c = pillow(0.4, 0.15, 0.4, linen(s < 0 ? tone.a : tone.b))
    c.rotation.set(0.86, s * 0.14, 0)
    g.add(at(c, s * (half / 2 + 0.04), top + 0.22, -l / 2 + 0.47))
  })
  return g
}

export const DESIGN_ASSETS = {
  bedQueen: {
    label: 'Yatak Queen (160×200)',
    icon: '🛏️',
    zone: 'room',
    build: (M, p = {}) => designBed(M, p, 1.6),
  },
  bedKing: {
    label: 'Yatak King (180×200)',
    icon: '🛏️',
    zone: 'room',
    build: (M, p = {}) => designBed(M, p, 1.8),
  },

  // Duvardan duvara kanal dikişli başlık paneli. Komodinleri de içine alır,
  // arkasındaki kolonu saklar. MDF + sünger + kumaşla ucuza yapılır.
  headboardPanel: {
    label: 'Başlık paneli',
    icon: '🧵',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 3.0
      const h = p.h ?? 1.28
      const d = p.d ?? 0.12
      const g = new THREE.Group()
      const m = linen(p.color || '#c9bda9')
      g.add(at(B(w, h, d - 0.04, m), 0, h / 2, -0.02))
      const n = Math.round(w / 0.15)
      const step = w / n
      for (let i = 0; i < n; i++) {
        const c = CYL(step / 2, step / 2, h - 0.03, m, 12)
        c.scale.z = 0.5
        g.add(at(c, -w / 2 + step * (i + 0.5), h / 2, d / 2 - 0.045))
      }
      // returns: kolonu içine alan yan kapaklar, duvara kadar uzanır
      const back = p.returns ?? 0
      if (back) {
        ;[-1, 1].forEach((s) => g.add(at(B(0.02, h, back, m), s * (w / 2 - 0.01), h / 2, -d / 2 - back / 2)))
      }
      g.add(at(B(w + 0.02, 0.022, d + 0.02 + back, oak()), 0, h + 0.011, -back / 2))
      return g
    },
  },

  nightstandOak: {
    label: 'Komodin (meşe)',
    icon: '🪵',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.48
      const d = p.d ?? 0.42
      const h = p.h ?? 0.54
      const g = new THREE.Group()
      const bodyH = 0.3
      const y = h - bodyH / 2
      g.add(at(RB(w, bodyH, d, 0.02, oak()), 0, y, 0))
      g.add(at(B(w - 0.05, bodyH - 0.06, 0.012, lacquer('#efe8dc')), 0, y, d / 2 + 0.002))
      g.add(at(mesh(new THREE.SphereGeometry(0.014, 12, 8), brass()), 0, y, d / 2 + 0.018))
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) => {
          const leg = CYL(0.016, 0.01, h - bodyH, steel(), 10)
          leg.rotation.set(sz * 0.08, 0, -sx * 0.08)
          g.add(at(leg, sx * (w / 2 - 0.05), (h - bodyH) / 2, sz * (d / 2 - 0.05)))
        })
      )
      // üstünde kitap ve küçük mum
      ;['#b9745a', '#e6dccb'].forEach((c, i) => {
        g.add(at(B(0.2, 0.022, 0.14, lacquer(c)), -0.1, h + 0.012 + i * 0.023, 0.03))
      })
      g.add(at(CYL(0.03, 0.03, 0.07, lacquer('#efe6d6'), 16), 0.13, h + 0.035, 0.05))
      return g
    },
  },

  // Tavandan sarkan opal küre: komodin üstünü boşaltır, otel hissi verir
  pendantGlobe: {
    label: 'Sarkıt küre lamba',
    icon: '💡',
    zone: 'room',
    light: true,
    glowOnly: false,
    build(M, p = {}) {
      const drop = p.drop ?? 1.25
      const r = p.r ?? 0.095
      const g = new THREE.Group()
      g.add(at(CYL(0.035, 0.035, 0.02, brass(), 16), 0, -0.01, 0))
      g.add(at(CYL(0.0035, 0.0035, drop, steel(), 6, false), 0, -drop / 2, 0))
      g.add(at(CYL(0.018, 0.03, 0.05, brass(), 14, false), 0, -drop - 0.012, 0))
      const shadeMat = M.shade.clone()
      shadeMat.opacity = 1
      shadeMat.transparent = false
      g.add(at(mesh(new THREE.SphereGeometry(r, 24, 18), shadeMat, false, false), 0, -drop - 0.03 - r, 0))
      g.userData.lightOffset = new THREE.Vector3(0, -drop - 0.03 - r, 0)
      g.userData.glow = [shadeMat]
      return g
    },
  },

  // Hasır sarkıt: oda ışığını yumuşatır ve tavana desen düşürür
  rattanPendant: {
    label: 'Hasır avize',
    icon: '🏮',
    zone: 'room',
    light: true,
    build(M, p = {}) {
      const r = p.r ?? 0.3
      const drop = p.drop ?? 0.32
      const g = new THREE.Group()
      g.add(at(CYL(0.05, 0.05, 0.02, brass(), 18), 0, -0.04, 0))
      g.add(at(CYL(0.004, 0.004, drop, steel(), 6, false), 0, -0.04 - drop / 2, 0))
      const m = rattanMat().clone()
      m.userData.glowGain = 0.55
      const dome = mesh(
        new THREE.SphereGeometry(r, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
        m,
        false,
        false
      )
      dome.scale.y = 0.82
      g.add(at(dome, 0, -0.04 - drop - r * 0.82, 0))
      const bulbMat = M.bulb.clone()
      g.add(at(mesh(new THREE.SphereGeometry(0.05, 14, 12), bulbMat, false, false), 0, -drop - r * 0.72, 0))
      g.userData.lightOffset = new THREE.Vector3(0, -drop - r * 1.0, 0)
      g.userData.glow = [m, bulbMat]
      return g
    },
  },

  // Başlığın arkasından duvara vuran şerit LED görüntüsü
  ledHalo: {
    label: 'Şerit LED ışıltısı',
    icon: '✨',
    zone: 'room',
    light: true,
    build(M, p = {}) {
      const w = p.w ?? 3.1
      const h = p.h ?? 0.7
      const g = new THREE.Group()
      const m = new THREE.MeshBasicMaterial({
        map: T.haloStrip().map,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      m.userData.glowOpacity = p.strength ?? 0.8
      const plane = mesh(new THREE.PlaneGeometry(w, h), m, false, false)
      plane.userData.noRay = true
      if (p.flip) plane.rotation.z = Math.PI
      g.add(at(plane, 0, p.flip ? -h / 2 : h / 2, 0))
      g.userData.lightOffset = new THREE.Vector3(0, 0.1, 0.1)
      g.userData.glow = [m]
      return g
    },
  },

  // Tavana kadar, duvara tam oturan sürgülü dolap. Ortadaki kapı boy aynası:
  // pencereden gelen ışığı odaya geri yansıtır, odayı büyük gösterir.
  customWardrobe: {
    label: 'Ölçüye dolap',
    icon: '🚪',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 1.92
      const h = p.h ?? 2.36
      const d = p.d ?? 0.6
      const doors = p.doors ?? 3
      const mirrorDoor = p.mirrorDoor ?? 1
      const g = new THREE.Group()
      const body = lacquer(p.color || '#ece5d9')
      g.add(at(B(w, h, 0.02, body, false, true), 0, h / 2, -d / 2 + 0.01))
      g.add(at(B(0.025, h, d, body), -w / 2 + 0.012, h / 2, 0))
      g.add(at(B(0.025, h, d, body), w / 2 - 0.012, h / 2, 0))
      g.add(at(B(w, 0.03, d, body), 0, h - 0.015, 0))
      g.add(at(B(w, 0.09, d, oak()), 0, 0.045, 0))
      const dw = (w - 0.05) / doors
      const dh = h - 0.14
      for (let i = 0; i < doors; i++) {
        const leaf = new THREE.Group()
        const front = i % 2 === 0
        leaf.add(at(B(dw + 0.03, dh, 0.022, body), 0, 0, 0))
        if (i === mirrorDoor) {
          leaf.add(at(mesh(new THREE.PlaneGeometry(dw - 0.08, dh - 0.1), M.mirrorRoom, false, false), 0, 0, 0.0125))
          frameBars(leaf, dw - 0.08, dh - 0.1, 0.018, 0.03, brass())
        } else {
          // shaker kapak: çerçeve ve içe gömülü panel
          const fw = 0.075
          const bars = [
            [dw + 0.03, fw, 0, dh / 2 - fw / 2],
            [dw + 0.03, fw, 0, -dh / 2 + fw / 2],
            [fw, dh, -dw / 2 + fw / 2 - 0.015, 0],
            [fw, dh, dw / 2 - fw / 2 + 0.015, 0],
          ]
          bars.forEach(([bw, bh, bx, by]) => leaf.add(at(B(bw, bh, 0.012, body), bx, by, 0.015)))
          leaf.add(at(B(dw - 0.14, 0.012, 0.012, body), 0, -dh * 0.12, 0.015))
          const pull = i < mirrorDoor ? 1 : -1
          leaf.add(at(CYL(0.006, 0.006, 0.34, brass(), 8), (pull * dw) / 2 - pull * 0.05, 0.02, 0.04))
        }
        leaf.position.set(-w / 2 + 0.025 + dw * (i + 0.5), 0.09 + 0.02 + dh / 2, d / 2 - (front ? 0.02 : 0.05))
        g.add(leaf)
      }
      return g
    },
  },

  // 50 inç duvar tipi TV
  tvWall: {
    label: 'Duvar TV',
    icon: '📺',
    zone: 'room',
    light: true,
    mountY: 1.18,
    build(M, p = {}) {
      const inch = p.inches ?? 50
      const diag = inch * 0.0254
      const w = diag * 0.8716
      const h = diag * 0.4903
      const g = new THREE.Group()
      g.add(at(RB(w + 0.012, h + 0.012, 0.035, 0.006, M.plasticBlack), 0, 0, 0.018))
      g.add(at(B(0.42, 0.28, 0.024, M.darkMetal), 0, 0, 0))
      const on = T.screen({ on: true })
      const off = T.screen({ on: false })
      const scr = std({
        map: off.map,
        roughness: 0.16,
        emissive: 0xffffff,
        emissiveMap: on.map,
        emissiveIntensity: 0,
      })
      scr.userData.glowGain = 0.65
      g.add(at(mesh(new THREE.PlaneGeometry(w, h), scr, false, false), 0, 0, 0.0365))
      g.userData.lightOffset = new THREE.Vector3(0, 0, 0.55)
      g.userData.glow = [scr]
      return g
    },
  },

  // Duvara asılı meşe TV ünitesi + soundbar
  mediaConsole: {
    label: 'TV ünitesi',
    icon: '🗄️',
    zone: 'room',
    mountY: 0.24,
    build(M, p = {}) {
      const w = p.w ?? 1.6
      const d = p.d ?? 0.36
      const h = p.h ?? 0.3
      const g = new THREE.Group()
      g.add(at(RB(w, h, d, 0.012, oak()), 0, h / 2, 0))
      const n = 3
      const fw = (w - 0.06) / n
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + 0.03 + fw * (i + 0.5)
        g.add(at(B(fw - 0.012, h - 0.05, 0.012, lacquer('#7f8f7c')), x, h / 2, d / 2 + 0.003))
        g.add(at(mesh(new THREE.SphereGeometry(0.011, 12, 8), brass()), x, h * 0.54, d / 2 + 0.016))
      }
      if (p.soundbar !== false) g.add(at(RB(0.72, 0.06, 0.09, 0.022, M.plasticBlack), 0, h + 0.03, -0.05))
      return g
    },
  },

  // Duvar tipi split klima iç ünitesi
  acUnit: {
    label: 'Klima',
    icon: '❄️',
    zone: 'room',
    mountY: 2.15,
    build(M, p = {}) {
      const w = p.w ?? 0.86
      const h = p.h ?? 0.29
      const d = p.d ?? 0.21
      const g = new THREE.Group()
      const white = lacquer('#f4f2ec')
      g.add(at(RB(w, h, d, 0.04, white), 0, 0, d / 2))
      for (let i = 0; i < 12; i++) {
        g.add(at(B(w - 0.08, 0.004, 0.012, lacquer('#d8d4cb'), false, false), 0, h / 2 + 0.001, 0.04 + i * 0.0125))
      }
      g.add(at(B(w - 0.1, 0.03, 0.006, lacquer('#2e2c2a'), false, false), 0, -h / 2 + 0.03, d + 0.001))
      g.add(at(B(w - 0.09, 0.042, 0.012, white, false, false), 0, -h / 2 + 0.018, d + 0.006))
      const led = std({ color: 0x223322, emissive: 0x58e08a, emissiveIntensity: 1.2 })
      g.add(at(B(0.022, 0.008, 0.004, led, false, false), w / 2 - 0.09, -h / 2 + 0.08, d + 0.002))
      return g
    },
  },

  // Meşe tabla + ince siyah metal ayak
  workDesk: {
    label: 'Çalışma masası (meşe)',
    icon: '💻',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 1.3
      const d = p.d ?? 0.6
      const h = p.h ?? 0.74
      const g = new THREE.Group()
      g.add(at(RB(w, 0.03, d, 0.012, oak()), 0, h - 0.015, 0))
      const bar = (bw, bh, bd, x, y, z) => g.add(at(B(bw, bh, bd, steel()), x, y, z))
      ;[-1, 1].forEach((s) => {
        const x = s * (w / 2 - 0.09)
        bar(0.024, h - 0.03, 0.024, x, (h - 0.03) / 2, d / 2 - 0.06)
        bar(0.024, h - 0.03, 0.024, x, (h - 0.03) / 2, -d / 2 + 0.06)
        bar(0.024, 0.024, d - 0.12, x, 0.012, 0)
        bar(0.024, 0.024, d - 0.12, x, h - 0.042, 0)
      })
      bar(w - 0.18, 0.024, 0.024, 0, h - 0.13, -d / 2 + 0.06)
      if (p.setup === 'duo') {
        // iki kişilik düzen: solda ekran + klavye, sağda dizüstü
        const lx = p.lx ?? -w / 4
        const rx = p.rx ?? w / 4
        const top = h + 0.012
        if (p.inbox !== false) {
          // evrak rafı: iki katlı tepsi
          const ix = -w / 2 + 0.2
          ;[0, 0.075].forEach((o) => {
            g.add(at(B(0.25, 0.008, 0.33, oak()), ix, top + 0.01 + o, 0.08))
            g.add(at(B(0.22, 0.012, 0.3, lacquer('#efe6d6')), ix, top + 0.022 + o, 0.08))
          })
          ;[-1, 1].forEach((s) => g.add(at(B(0.006, 0.09, 0.3, oak()), ix + s * 0.122, top + 0.05, 0.08)))
        }
        g.add(at(B(0.62, 0.003, 0.32, lacquer('#3f4a47'), false, true), lx, top + 0.0015, 0.1))
        g.add(at(RB(0.56, 0.32, 0.03, 0.01, lacquer('#232323')), lx, top + 0.27, -0.17))
        g.add(at(B(0.05, 0.11, 0.03, steel()), lx, top + 0.055, -0.19))
        g.add(at(RB(0.2, 0.012, 0.15, 0.005, steel()), lx, top + 0.011, -0.18))
        g.add(at(RB(0.38, 0.016, 0.12, 0.006, lacquer('#e6dccb')), lx, top + 0.018, 0.11))
        g.add(at(B(0.62, 0.003, 0.32, lacquer('#c9bda9'), false, true), rx, top + 0.0015, 0.1))
        g.add(at(RB(0.33, 0.012, 0.23, 0.006, lacquer('#b9bcc0')), rx, top + 0.016, 0.09))
        const lidA = RB(0.33, 0.21, 0.008, 0.006, lacquer('#b9bcc0'))
        lidA.rotation.x = -0.28
        g.add(at(lidA, rx, top + 0.125, -0.05))
        g.add(at(CYL(0.038, 0.034, 0.09, lacquer('#d9a48c'), 16), rx + 0.27, top + 0.048, 0.18))
        g.add(at(CYL(0.038, 0.034, 0.09, lacquer('#7f8f7c'), 16), lx + 0.33, top + 0.048, 0.18))
      } else if (p.setup !== false) {
        // masaüstü: dizüstü, not defteri, kupa
        g.add(at(RB(0.33, 0.012, 0.23, 0.006, lacquer('#b9bcc0')), 0.02, h + 0.008, 0.04))
        const lid = RB(0.33, 0.21, 0.008, 0.006, lacquer('#b9bcc0'))
        lid.rotation.x = -0.28
        g.add(at(lid, 0.02, h + 0.112, -0.1))
        g.add(at(B(0.15, 0.012, 0.21, lacquer('#7f8f7c')), 0.37, h + 0.007, 0.08))
        g.add(at(CYL(0.038, 0.034, 0.09, lacquer('#d9a48c'), 16), -0.3, h + 0.046, 0.12))
      }
      return g
    },
  },

  deskChair: {
    label: 'Çalışma sandalyesi',
    icon: '🪑',
    zone: 'room',
    build(M, p = {}) {
      const g = new THREE.Group()
      const sh = 0.46
      const seat = linen(p.color || '#d9cdbb')
      g.add(at(RB(0.46, 0.06, 0.44, 0.03, seat), 0, sh, 0.01))
      const back = RB(0.42, 0.3, 0.05, 0.024, seat)
      back.rotation.x = -0.16
      g.add(at(back, 0, sh + 0.28, -0.2))
      ;[
        [-0.17, 0.17],
        [0.17, 0.17],
        [-0.17, -0.17],
        [0.17, -0.17],
      ].forEach(([x, z]) => {
        const leg = CYL(0.018, 0.012, sh, oak(), 10)
        leg.rotation.set(z * 0.5, 0, -x * 0.5)
        g.add(at(leg, x * 1.06, sh / 2 - 0.02, z * 1.06))
      })
      return g
    },
  },

  deskLamp: {
    label: 'Masa lambası',
    icon: '🔦',
    zone: 'room',
    light: true,
    glowOnly: true,
    build(M) {
      const g = new THREE.Group()
      g.add(at(CYL(0.075, 0.08, 0.016, steel(), 22), 0, 0.008, 0))
      const arm = CYL(0.006, 0.006, 0.36, brass(), 8)
      arm.rotation.z = 0.12
      g.add(at(arm, 0.02, 0.19, 0))
      const shadeMat = M.shade.clone()
      shadeMat.opacity = 1
      shadeMat.transparent = false
      const shade = mesh(new THREE.SphereGeometry(0.068, 20, 14), shadeMat, false, false)
      g.add(at(shade, 0.05, 0.4, 0))
      g.userData.lightOffset = new THREE.Vector3(0.05, 0.4, 0)
      g.userData.glow = [shadeMat]
      return g
    },
  },

  floatingShelf: {
    label: 'Duvar rafı',
    icon: '📚',
    zone: 'room',
    mountY: 1.5,
    build(M, p = {}) {
      const w = p.w ?? 1.1
      const d = p.d ?? 0.2
      const g = new THREE.Group()
      g.add(at(RB(w, 0.028, d, 0.008, oak()), 0, 0, 0))
      ;[-1, 1].forEach((s) => g.add(at(B(0.018, 0.09, d - 0.04, steel()), s * (w / 2 - 0.12), -0.055, -0.01)))
      const colors = ['#7f8f7c', '#e6dccb', '#b9745a', '#3f4a47', '#d9a48c', '#efe6d6']
      colors.forEach((c, i) => {
        const bh = 0.17 + (i % 3) * 0.022
        g.add(at(B(0.032, bh, 0.13, lacquer(c)), -w / 2 + 0.2 + i * 0.036, 0.014 + bh / 2, 0))
      })
      const pot = lacquer('#ece5d9')
      g.add(at(CYL(0.055, 0.042, 0.09, pot, 16), w / 2 - 0.2, 0.06, 0))
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7
        const leaf = mesh(new THREE.SphereGeometry(0.03, 8, 6), M.plant, false, false)
        leaf.scale.set(0.5, 1, 0.14)
        leaf.rotation.set(0.3, -a, Math.sin(a) * 0.5)
        g.add(at(leaf, w / 2 - 0.2 + Math.cos(a) * 0.05, 0.13 + (i % 3) * 0.022, Math.sin(a) * 0.05))
      }
      return g
    },
  },

  // Makyaj ve takı masası: yuvarlak aydınlatmalı ayna duvara asılı
  makeupVanity: {
    label: 'Makyaj ve takı masası',
    icon: '💄',
    zone: 'room',
    light: true,
    build(M, p = {}) {
      const w = p.w ?? 0.95
      const d = p.d ?? 0.44
      const h = p.h ?? 0.75
      const g = new THREE.Group()
      const body = lacquer('#efe8dc')
      const boxH = 0.15
      g.add(at(RB(w, 0.025, d, 0.01, oak()), 0, h - 0.012, 0))
      g.add(at(B(w - 0.04, boxH, d - 0.04, body), 0, h - 0.025 - boxH / 2, 0))
      for (let i = 0; i < 3; i++) {
        const dw = (w - 0.08) / 3
        const x = -w / 2 + 0.04 + dw * (i + 0.5)
        g.add(at(B(dw - 0.012, boxH - 0.03, 0.012, body), x, h - 0.025 - boxH / 2, d / 2 - 0.014))
        g.add(at(mesh(new THREE.SphereGeometry(0.011, 12, 8), brass()), x, h - 0.025 - boxH / 2, d / 2 - 0.002))
      }
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) => {
          const leg = CYL(0.018, 0.011, h - boxH - 0.025, oak(), 10)
          leg.rotation.set(sz * 0.07, 0, -sx * 0.07)
          g.add(at(leg, sx * (w / 2 - 0.08), (h - boxH - 0.025) / 2, sz * (d / 2 - 0.07)))
        })
      )

      // duvardaki ayna + LED halka
      const mr = p.mirrorR ?? 0.33
      const my = h + 0.56
      const mz = -d / 2 + 0.02
      const mirror = mesh(new THREE.CircleGeometry(mr, 44), M.mirrorRoom, false, false)
      g.add(at(mirror, 0, my, mz + 0.012))
      const ringMat = std({ color: 0xfff6e6, emissive: 0xffdfb2, emissiveIntensity: 0, roughness: 0.3 })
      const ring = mesh(new THREE.TorusGeometry(mr + 0.006, 0.012, 10, 56), ringMat, false, false)
      g.add(at(ring, 0, my, mz + 0.014))

      // takılar: iki katlı stand, kutu, parfümler, fırçalar, çiçek
      const top = h
      const tx = -w / 2 + 0.2
      g.add(at(CYL(0.09, 0.09, 0.008, brass(), 26), tx, top + 0.006, 0.02))
      g.add(at(CYL(0.006, 0.006, 0.17, brass(), 8), tx, top + 0.09, 0.02))
      g.add(at(CYL(0.06, 0.06, 0.006, brass(), 24), tx, top + 0.15, 0.02))
      const gold = brass()
      ;[0, 1.4, 2.8, 4.2].forEach((a) => {
        const r = mesh(new THREE.TorusGeometry(0.018, 0.0035, 6, 18), gold, false, false)
        r.rotation.x = 1.2
        g.add(at(r, tx + Math.cos(a) * 0.06, top + 0.016, 0.02 + Math.sin(a) * 0.06))
      })
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.28
        const pearl = mesh(new THREE.SphereGeometry(0.0075, 8, 6), lacquer('#f6efe6'), false, false)
        g.add(at(pearl, tx + Math.cos(a) * 0.042, top + 0.16, 0.02 + Math.sin(a) * 0.042))
      }
      g.add(at(RB(0.18, 0.07, 0.13, 0.012, linen('#d9a48c')), -0.02, top + 0.036, -0.08))
      g.add(at(B(0.05, 0.012, 0.03, brass(), false, false), -0.02, top + 0.072, -0.012))
      const glass = shared('perfume', () =>
        std({ color: 0xe8c9b4, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.72 })
      )
      ;[
        [0.15, 0.05, 0.1],
        [0.23, 0.04, 0.075],
      ].forEach(([x, r, hh]) => {
        g.add(at(B(r * 1.4, hh, r * 0.8, glass, false, false), x, top + hh / 2, -0.07))
        g.add(at(CYL(0.012, 0.012, 0.024, gold, 10, false), x, top + hh + 0.012, -0.07))
      })
      g.add(at(CYL(0.038, 0.032, 0.1, lacquer('#7f8f7c'), 16), w / 2 - 0.12, top + 0.05, 0.08))
      ;[-0.012, 0.012, 0].forEach((o, i) => {
        const b = CYL(0.005, 0.005, 0.17, oak(), 6, false)
        b.rotation.z = o * 7
        g.add(at(b, w / 2 - 0.12 + o, top + 0.15 + i * 0.006, 0.08 + o * 0.5))
      })
      g.userData.lightOffset = new THREE.Vector3(0, my, mz + 0.22)
      g.userData.glow = [ringMat]
      return g
    },
  },

  vanityStool: {
    label: 'Tabure',
    icon: '🪑',
    zone: 'room',
    build(M, p = {}) {
      const r = p.r ?? 0.2
      const h = p.h ?? 0.46
      const g = new THREE.Group()
      const seat = pillow(r * 2, 0.13, r * 2, linen(p.color || '#d9a48c'))
      g.add(at(seat, 0, h - 0.05, 0))
      ;[0, 1, 2, 3].forEach((i) => {
        const a = i * 1.57 + 0.78
        const leg = CYL(0.012, 0.008, h - 0.1, brass(), 8)
        leg.rotation.set(Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14)
        g.add(at(leg, Math.cos(a) * r * 0.72, (h - 0.1) / 2, Math.sin(a) * r * 0.72))
      })
      g.add(at(mesh(new THREE.TorusGeometry(r * 0.72, 0.006, 8, 34), brass()).rotateX(Math.PI / 2), 0, 0.14, 0))
      return g
    },
  },

  // Tavandan yere tül + keten fon: pencereyi daha büyük ve yüksek gösterir
  linenCurtains: {
    label: 'Keten fon perde',
    icon: '🪟',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 2.0
      const h = p.h ?? 2.36
      const g = new THREE.Group()
      g.add(at(B(w + 0.08, 0.025, 0.07, lacquer('#ece5d9')), 0, h, 0))
      const sheer = shared('sheer', () =>
        std({ color: 0xf6f2e9, roughness: 1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
      )
      g.add(at(fabricPanel(w - 0.02, h - 0.03, sheer, { folds: 16, amp: 0.018 }), 0, (h - 0.03) / 2 + 0.01, -0.01))
      const panelW = w * 0.24
      const heavy = shared('curtainLinen', () =>
        std({ color: p.color || '#c9b9a2', roughness: 0.96, side: THREE.DoubleSide })
      )
      ;[-1, 1].forEach((s) => {
        const c = fabricPanel(panelW, h - 0.03, heavy, { folds: 5, amp: 0.05 })
        g.add(at(c, s * (w / 2 - panelW / 2), (h - 0.03) / 2 + 0.01, 0.04))
      })
      return g
    },
  },

  rugBerber: {
    label: 'Berber halı',
    icon: '🧶',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 2.9
      const d = p.d ?? 2.0
      const g = new THREE.Group()
      const m = shared('berber', () => std({ ...T.rugBerber(), roughness: 1, bumpScale: 0.01 }))
      const top = mesh(new THREE.PlaneGeometry(w, d), m, false, true)
      top.rotation.x = -Math.PI / 2
      g.add(at(top, 0, 0.012, 0))
      g.add(at(B(w + 0.004, 0.011, d + 0.004, lacquer('#d8cfc0'), false, true), 0, 0.0055, 0))
      const n = Math.round(d / 0.035)
      ;[-1, 1].forEach((s) => {
        for (let i = 0; i < n; i++) {
          g.add(at(B(0.05, 0.004, 0.012, lacquer('#e6decf'), false, true), s * (w / 2 + 0.024), 0.004, -d / 2 + (i + 0.5) * (d / n)))
        }
      })
      return g
    },
  },

  // Hasır sepette büyük bitki: köşeyi canlandırmanın en ucuz yolu
  floorPlant: {
    label: 'Büyük bitki',
    icon: '🌿',
    zone: 'room',
    build(M, p = {}) {
      const g = new THREE.Group()
      const h = p.h ?? 1.55
      const basket = shared('basket', () => {
        const t = T.rattan()
        return std({ map: t.map, roughness: 0.85 })
      })
      g.add(at(CYL(0.21, 0.17, 0.34, basket, 26), 0, 0.17, 0))
      g.add(at(CYL(0.195, 0.195, 0.02, lacquer('#3a2f26'), 22), 0, 0.33, 0))
      const trunk = CYL(0.016, 0.022, h - 0.3, shared('trunk', () => std({ color: 0x5b4632, roughness: 0.9 })), 8)
      g.add(at(trunk, 0, 0.34 + (h - 0.3) / 2, 0))
      const leafGeo = () => {
        const geo = new THREE.SphereGeometry(1, 10, 8)
        geo.scale(0.07, 0.145, 0.014)
        return geo
      }
      const n = 46
      const leafA = shared('leafA', () => std({ color: 0x3f6b45, roughness: 0.55 }))
      const leafB = shared('leafB', () => std({ color: 0x4f7f50, roughness: 0.55 }))
      for (let i = 0; i < n; i++) {
        const t = i / n
        const a = i * 2.399
        const y = 0.72 + t * (h - 0.72)
        const spread = 0.34 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.12)) + 0.08
        const leaf = mesh(leafGeo(), i % 3 ? leafA : leafB)
        leaf.rotation.set(Math.sin(a) * 0.9, -a, Math.cos(a) * 0.9)
        g.add(at(leaf, Math.cos(a) * spread, y, Math.sin(a) * spread))
      }
      return g
    },
  },

  pouf: {
    label: 'Örgü puf',
    icon: '🧶',
    zone: 'room',
    build(M, p = {}) {
      const r = p.r ?? 0.24
      const g = new THREE.Group()
      const body = pillow(r * 2, 0.36, r * 2, knit(p.color || '#d9a48c'))
      g.add(at(body, 0, 0.17, 0))
      return g
    },
  },

  decorTray: {
    label: 'Dekor tepsisi',
    icon: '🕯️',
    zone: 'room',
    build() {
      const g = new THREE.Group()
      g.add(at(RB(0.32, 0.018, 0.2, 0.008, oak()), 0, 0.009, 0))
      g.add(at(B(0.2, 0.022, 0.14, lacquer('#7f8f7c')), -0.04, 0.03, 0))
      g.add(at(B(0.18, 0.022, 0.13, lacquer('#e6dccb')), -0.04, 0.052, 0.002))
      g.add(at(CYL(0.032, 0.032, 0.09, lacquer('#efe6d6'), 16), 0.1, 0.064, 0.02))
      const vase = CYL(0.03, 0.05, 0.16, lacquer('#b9745a'), 18)
      g.add(at(vase, -0.05, 0.145, 0))
      for (let i = 0; i < 5; i++) {
        const stem = CYL(0.0025, 0.0025, 0.22, shared('dried', () => std({ color: 0xb8a27e, roughness: 0.9 })), 5, false)
        stem.rotation.set(Math.sin(i * 2) * 0.25, 0, Math.cos(i * 2) * 0.25)
        g.add(at(stem, -0.05 - Math.cos(i * 2) * 0.03, 0.31, Math.sin(i * 2) * 0.03))
      }
      return g
    },
  },

  bigCanvas: {
    label: 'Büyük tablo',
    icon: '🖼️',
    zone: 'room',
    mountY: 1.6,
    build(M, p = {}) {
      const w = p.w ?? 1.1
      const h = p.h ?? 0.75
      const g = new THREE.Group()
      const tex = (p.art === 'sun' ? T.artSun : p.art === 'line' ? T.artLine : T.artArches)()
      frameBars(g, w, h, 0.018, 0.03, oak())
      g.add(at(mesh(new THREE.PlaneGeometry(w, h), std({ map: tex.map, roughness: 0.85 }), false, true), 0, 0, 0.006))
      g.add(at(B(w, h, 0.01, lacquer('#efe6d6'), false, true), 0, 0, -0.004))
      return g
    },
  },
}
