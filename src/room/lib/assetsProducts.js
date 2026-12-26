// ---------------------------------------------------------------------------
// Almayı düşündüğümüz gerçek ürünler. Boyları üreticinin verdiği ölçüler.
//   url  : ürün sayfası, eşya kartında bağlantı olarak görünür
//   note : yerleştirirken bilinmesi gereken (üreticinin yazdığı)
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { B, CYL, RB, at, mesh, std } from './assetKit'

const WHITE = () => std({ color: 0xf5f5f3, roughness: 0.42 })
const LOGO = () => std({ color: 0xa9adb1, roughness: 0.4, metalness: 0.4 })

// Köşeleri yuvarlak boru: noktalardan geçer, dönüşlerde r yarıçapıyla kıvrılır
function tube(points, r, radius, mat) {
  const pts = points.map((p) => new THREE.Vector3(...p))
  const path = new THREE.CurvePath()
  let from = pts[0]
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i].clone().add(pts[i - 1].clone().sub(pts[i]).setLength(radius))
    const b = pts[i].clone().add(pts[i + 1].clone().sub(pts[i]).setLength(radius))
    path.add(new THREE.LineCurve3(from, a))
    path.add(new THREE.QuadraticBezierCurve3(a, pts[i], b))
    from = b
  }
  path.add(new THREE.LineCurve3(from, pts[pts.length - 1]))
  return mesh(new THREE.TubeGeometry(path, 90, r, 8), mat)
}

// Üstten bakınca yuvarlak köşeli dikdörtgen, h kadar yükseltilmiş. Ön +z.
function softPrism(w, h, z0, z1, rFront, rBack, mat, bevel = 0) {
  const x = w / 2 - bevel
  const a = z0 + bevel
  const b = z1 - bevel
  const s = new THREE.Shape()
  s.moveTo(-x + rBack, -a)
  s.lineTo(x - rBack, -a)
  s.quadraticCurveTo(x, -a, x, -a - rBack)
  s.lineTo(x, -b + rFront)
  s.quadraticCurveTo(x, -b, x - rFront, -b)
  s.lineTo(-x + rFront, -b)
  s.quadraticCurveTo(-x, -b, -x, -b + rFront)
  s.lineTo(-x, -a - rBack)
  s.quadraticCurveTo(-x, -a, -x + rBack, -a)
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: h - bevel * 2,
    curveSegments: 10,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, bevel, 0)
  geo.clearGroups()
  return mesh(geo, mat)
}

// Yedi parçalı gösterge rakamı: a üst, b sağ üst, c sağ alt, d alt, e sol alt, f sol üst, g orta
const SEGMENTS = { 5: 'afgcd', 0: 'abcdef' }
function digit(n, x, y, z, k, mat) {
  const g = new THREE.Group()
  const bar = (w, h, dx, dy) => g.add(at(B(w * k, h * k, 0.0008, mat, false, false), x + dx * k, y + dy * k, z))
  const S = { a: [6, 1.6, 0, 7], g: [6, 1.6, 0, 0], d: [6, 1.6, 0, -7], f: [1.6, 6, -3.6, 3.5], b: [1.6, 6, 3.6, 3.5], e: [1.6, 6, -3.6, -3.5], c: [1.6, 6, 3.6, -3.5] }
  SEGMENTS[n].split('').forEach((s) => bar(...S[s]))
  return g
}

export const PRODUCT_ASSETS = {
  // Gövde 74 × 43 cm; üstündeki çamaşır askısı ve ayaklarla 78 × 52,6 × 21,6
  panelHeater: {
    label: 'Xiaomi ısıtıcı (Space Heater S)',
    icon: '♨️',
    zone: 'bath',
    url: 'https://www.hepsiburada.com/xiaomi-mi-smart-space-heater-s-akilli-elektrikli-isitici-pm-HB000017BYAV',
    note: 'Yerde durur, duvara asılmaz. Üstü ve önü kapanmasın.',
    build(M) {
      const g = new THREE.Group()
      const white = WHITE()
      const dark = std({ color: 0x6f7376, roughness: 0.7 })
      const foot = std({ color: 0xd9dbdb, roughness: 0.5 })
      const [w, h, d] = [0.739, 0.43, 0.096]
      const y0 = 0.053
      const top = y0 + h
      g.add(at(RB(w, h, d, 0.014, white), 0, y0 + h / 2, 0))
      // önde ve arkada ızgara, üstte hava çıkışı
      const gh = 0.112
      const gy = top - 0.014 - gh / 2
      ;[1, -1].forEach((s) => {
        g.add(at(B(w - 0.03, gh, 0.002, dark, false, true), 0, gy, s * (d / 2 + 0.0004)))
        for (let i = 0; i <= 6; i++) g.add(at(B(w - 0.028, 0.0085, 0.006, white, false, true), 0, gy - gh / 2 + (i * gh) / 6, s * (d / 2 + 0.002)))
        for (let i = 0; i <= 4; i++) g.add(at(B(0.004, gh, 0.005, white, false, true), (i / 4 - 0.5) * (w - 0.032), gy, s * (d / 2 + 0.002)))
      })
      g.add(at(B(w - 0.06, 0.002, d * 0.5, dark, false, true), 0, top + 0.0006, 0))
      for (let i = 0; i <= 14; i++) g.add(at(B(0.006, 0.003, d * 0.52, white, false, false), (i / 14 - 0.5) * (w - 0.066), top + 0.0012, 0))
      // askı: gövdenin yanından çıkıp üstünden dolanır
      const rx = 0.386
      g.add(
        tube(
          [
            [-w / 2 + 0.01, top - 0.11, 0],
            [-rx, top - 0.11, 0],
            [-rx, 0.522, 0],
            [rx, 0.522, 0],
            [rx, top - 0.11, 0],
            [w / 2 - 0.01, top - 0.11, 0],
          ],
          0.004,
          0.014,
          white
        )
      )
      // ayaklar
      ;[-1, 1].forEach((s) => {
        g.add(at(B(0.032, 0.046, 0.05, foot), s * 0.276, 0.036, 0))
        g.add(at(RB(0.043, 0.014, 0.216, 0.006, foot), s * 0.276, 0.007, 0))
      })
      // sağ yandaki düğmeler ve logo
      g.add(at(RB(0.004, 0.142, 0.03, 0.0018, std({ color: 0xc3c7c9, roughness: 0.5 })), w / 2 + 0.001, y0 + 0.16, 0.012))
      for (let i = 0; i < 4; i++) g.add(at(CYL(0.008, 0.008, 0.002, white, 14, false).rotateZ(Math.PI / 2), w / 2 + 0.0036, y0 + 0.205 - i * 0.03, 0.012))
      g.add(at(B(0.022, 0.014, 0.001, LOGO(), false, false), 0, y0 + 0.11, d / 2 + 0.0005))
      return g
    },
  },

  // Duvar tipi. d duvardan en öne kadar; 50 ve 80 litrelikte yalnızca boy değişir
  waterHeater: {
    label: 'DemirDöküm termosifon (DT4 65 L)',
    icon: '🚿',
    zone: 'bath',
    mountY: 1.32,
    url: 'https://www.hepsiburada.com/demirdokum-dt4-titanium-dijital-duvar-tipi-termosifon-65-lt-enerji-tasarruflu-turbo-isitma-ve-titanyum-emaye-kaplama-pm-evdemdokdt4diji65',
    note: 'Dolu hali 85 kg, duvar taşımalı. Altında en az 50 cm boşluk ister.',
    build(M, p = {}) {
      const h = p.h ?? 0.68
      const [w, d] = [0.439, 0.457]
      const g = new THREE.Group()
      const white = WHITE()
      const black = std({ color: 0x1d2024, roughness: 0.22, metalness: 0.1 })
      const back = -d / 2
      const front = d / 2 - 0.008 // düğme dahil tam d
      const con = 0.108 // alttaki kumanda bandı
      // duvar askısı
      ;[h * 0.82, h * 0.1].forEach((y) => g.add(at(B(w * 0.86, 0.045, 0.014, M.alu, false, true), 0, y, back + 0.007)))
      g.add(at(softPrism(w - 0.008, h - 0.026 - 0.02, back + 0.014, front - 0.012, 0.075, 0.03, white), 0, 0.02, 0))
      g.add(at(softPrism(w, 0.027, back + 0.012, front - 0.007, 0.078, 0.032, white, 0.006), 0, h - 0.027, 0))
      g.add(at(softPrism(w - 0.004, 0.02, back + 0.013, front - 0.01, 0.077, 0.03, black), 0, 0, 0))
      g.add(at(softPrism(w, con, front - 0.13, front, 0.08, 0.01, black, 0.005), 0, 0, 0))
      // ekran, ayar düğmesi, logo
      const face = front + 0.0006
      const y = con * 0.54
      g.add(at(B(0.05, 0.026, 0.001, std({ color: 0x07101c, roughness: 0.15 }), false, false), -0.004, y, face))
      const lcd = std({ color: 0x4f9dff, roughness: 0.4 })
      g.add(digit(5, -0.011, y, face + 0.0008, 0.0011, lcd), digit(5, 0.002, y, face + 0.0008, 0.0011, lcd))
      g.add(at(CYL(0.021, 0.021, 0.008, M.chrome, 28, false).rotateX(Math.PI / 2), 0.066, y, front + 0.001))
      g.add(at(CYL(0.0175, 0.0185, 0.012, black, 28, false).rotateX(Math.PI / 2), 0.066, y, front + 0.002))
      g.add(at(B(0.032, 0.008, 0.001, LOGO(), false, false), -0.09, y + 0.004, face))
      const emblem = front - 0.0118
      g.add(at(B(0.034, 0.022, 0.0012, LOGO(), false, false), 0, h * 0.79, emblem))
      g.add(at(B(0.012, 0.013, 0.0016, white, false, false), -0.008, h * 0.79, emblem), at(B(0.012, 0.013, 0.0016, white, false, false), 0.008, h * 0.79, emblem))
      return g
    },
  },

  // Önden yüklemeli makine. d kapağın bombesi dahil; arkasına hortum payı bırak
  washingMachine: {
    label: 'Çamaşır makinesi',
    icon: '🧺',
    zone: 'bath',
    note: 'Arkasında hortum için 5 cm kalsın.',
    build(M, p = {}) {
      const w = p.w ?? 0.6
      const h = p.h ?? 0.85
      const d = p.d ?? 0.6
      const g = new THREE.Group()
      const white = WHITE()
      const dark = std({ color: 0x23272b, roughness: 0.3 })
      const seam = std({ color: 0xb9bdbf, roughness: 0.6 })
      const glass = std({ color: 0x11161a, roughness: 0.08, metalness: 0.2 })
      const bulge = 0.03
      const face = d / 2 - bulge
      const depth = d - bulge
      const mid = -bulge / 2
      g.add(at(RB(w, h - 0.018, depth, 0.012, white), 0, (h + 0.018) / 2, mid))
      ;[-1, 1].forEach((x) => [-1, 1].forEach((z) => g.add(at(CYL(0.02, 0.024, 0.02, dark, 12), x * (w / 2 - 0.06), 0.01, mid + z * (depth / 2 - 0.06)))))
      // üst bant: deterjan gözü, program düğmesi, ekran
      const by = h - 0.075
      g.add(at(B(w - 0.004, 0.0025, 0.001, seam, false), 0, h - 0.135, face + 0.0004))
      g.add(at(RB(0.17, 0.09, 0.006, 0.003, white), -w / 2 + 0.105, by, face + 0.002))
      g.add(at(B(0.1, 0.012, 0.002, seam, false), -w / 2 + 0.105, by - 0.03, face + 0.0055))
      g.add(at(CYL(0.031, 0.034, 0.022, white, 30, false).rotateX(Math.PI / 2), 0.02, by, face + 0.011))
      g.add(at(CYL(0.036, 0.036, 0.004, seam, 30, false).rotateX(Math.PI / 2), 0.02, by, face + 0.002))
      g.add(at(RB(0.15, 0.05, 0.003, 0.001, glass), w / 2 - 0.115, by, face + 0.0015))
      ;[0, 1, 2].forEach((i) => g.add(at(B(0.012, 0.004, 0.001, LOGO(), false, false), w / 2 - 0.15 + i * 0.035, by, face + 0.0035)))
      // kapak
      const r = Math.min(w * 0.29, (h - 0.2) * 0.32)
      const cy = (h - 0.135) * 0.54 + 0.02
      const disc = (rt, rb, t, m, z) => g.add(at(CYL(rt, rb, t, m, 44, false).rotateX(Math.PI / 2), 0, cy, z))
      disc(r + 0.006, r + 0.006, 0.003, seam, face + 0.0015)
      disc(r - 0.012, r, 0.022, white, face + 0.013)
      const ring = mesh(new THREE.TorusGeometry(r * 0.76, 0.011, 12, 48), M.chrome, false)
      g.add(at(ring, 0, cy, face + 0.0225))
      const bowl = mesh(new THREE.SphereGeometry(r * 0.75, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), glass, false)
      bowl.scale.z = 0.05
      g.add(at(bowl, 0, cy, face + 0.0235))
      g.add(at(RB(0.016, 0.085, 0.006, 0.003, dark), r * 0.885, cy, face + 0.024))
      // alttaki süzgeç kapağı
      g.add(at(B(0.11, 0.075, 0.001, seam, false), w / 2 - 0.085, 0.08, face + 0.0003))
      g.add(at(B(0.106, 0.071, 0.0016, white, false), w / 2 - 0.085, 0.08, face + 0.0006))
      return g
    },
  },

  // Termosifonu saklayan kapaklı dolap: altı açık, arkası yok, duvara asılır.
  // Cihazı duvar taşır. open: 1 ise kapaklar açık görünür.
  heaterCabinet: {
    label: 'Termosifon dolabı',
    icon: '🚪',
    zone: 'bath',
    mountY: 1.22,
    note: 'Altı açık kalsın: emniyet ventili damlatır, bakım alttan yapılır. Termosifonu bu dolap değil duvar taşır.',
    build(M, p = {}) {
      const w = p.w ?? 0.71
      const h = p.h ?? 0.83
      const d = p.d ?? 0.5
      const g = new THREE.Group()
      const body = std({ color: p.color || 0xefede6, roughness: 0.5 })
      const line = std({ color: 0xb7b2a6, roughness: 0.8 })
      const slot = std({ color: 0x5d5a53, roughness: 0.9 })
      const t = 0.018
      const leaf = 0.02
      const deep = d - leaf - 0.002
      const mid = -(leaf + 0.002) / 2
      ;[-1, 1].forEach((s) => g.add(at(B(t, h, deep, body), s * (w / 2 - t / 2), h / 2, mid)))
      g.add(at(B(w - t * 2, t, deep, body), 0, h - t / 2, mid))
      g.add(at(B(w - t * 2, 0.06, t, body), 0, 0.03, -d / 2 + t / 2)) // duvara vidalanan kuşak
      const dw = w / 2 - 0.003
      const dh = h - 0.004
      ;[-1, 1].forEach((s) => {
        const door = new THREE.Group()
        const x = -s * (dw / 2) // menteşe dış kenarda
        door.add(at(B(dw, dh, leaf, body), x, h / 2, leaf / 2))
        const [iw, ih] = [dw - 0.1, dh - 0.24]
        const iy = h / 2 + 0.05
        door.add(at(B(iw, ih, 0.001, line, false), x, iy, leaf + 0.0003))
        door.add(at(B(iw - 0.007, ih - 0.007, 0.0016, body, false), x, iy, leaf + 0.0005))
        // hava delikleri: sıcak ve nemli hava içeride kalmasın
        for (let i = 0; i < 4; i++) door.add(at(B(iw, 0.007, 0.001, slot, false, false), x, 0.05 + i * 0.02, leaf + 0.0004))
        door.add(at(B(0.012, 0.13, 0.016, M.creamWood), -s * (dw - 0.028), 0.23, leaf + 0.008))
        door.position.set(s * (w / 2 - 0.001), 0, d / 2 - leaf)
        if (p.open) {
          door.rotation.y = s * 1.75
          door.traverse((o) => (o.userData.noBox = true)) // açık kapak yer kaplıyor sayılmasın
        }
        g.add(door)
      })
      return g
    },
  },
}
