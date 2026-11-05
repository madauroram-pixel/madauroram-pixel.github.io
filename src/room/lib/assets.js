// ---------------------------------------------------------------------------
// Eşya kütüphanesi. Her kayıt bir THREE.Group üretir.
//
// Yeni eşya eklemek için aşağıya bir giriş yaz (label + build). Sayfadaki
// "Eşya ekle" listesi bu nesneden okunuyor, başka bir yeri değiştirmen gerekmez.
//
// Işık veren eşyalar: group.userData.lightOffset (ışığın gövdeye göre yeri) ve
// group.userData.glow (yanınca parlayacak materyaller) ayarlar.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import * as T from './textures'
import { mergeGroup, scaleUV } from './merge'
import { modelInstance } from './modelLoader'
import { B, CYL, RB, at, fabricPanel, frameBars, mesh, roundedBoxGeo, std } from './assetKit'
import { DESIGN_ASSETS } from './assetsDesign'
import { STORAGE_ASSETS } from './assetsStorage'

const COLORS = ['#3a3a40', '#6b4a35', '#d8d4cc', '#8a2f3f', '#4a5d7e', '#b9a08c']

// --------------------------------------------------------------------------
// LIBRARY
// --------------------------------------------------------------------------
export const ASSETS = {
  // ======================================================= KORİDOR
  // Sürgülü gömme dolap: alt ve üst krem, ortası adaçayı yeşili buzlu cam.
  wardrobe: {
    label: 'Gömme dolap',
    icon: '🚪',
    zone: 'corridor',
    hidden: true,
    build(M, p = {}) {
      const w = p.w ?? 2.6
      const h = p.h ?? 2.42
      const d = p.d ?? 0.58
      const g = new THREE.Group()
      g.add(at(B(w, h, 0.02, M.mdfWhite, false, true), 0, h / 2, -d / 2 + 0.01))
      g.add(at(B(0.03, h, d, M.mdfWhite), -w / 2 + 0.015, h / 2, 0))
      g.add(at(B(0.03, h, d, M.mdfWhite), w / 2 - 0.015, h / 2, 0))
      g.add(at(B(w, 0.03, d, M.mdfWhite), 0, h - 0.015, 0))
      g.add(at(B(w, 0.03, d, M.mdfWhite), 0, 0.015, 0))

      // iç raflar; kapıya yakın uçta ayakkabılar duruyor
      const shelfW = Math.min(1.0, w / 2.6)
      const sx = w / 2 - shelfW / 2 - 0.03
      for (let i = 0; i < 6; i++) {
        const y = 0.22 + i * 0.33
        g.add(at(B(shelfW, 0.02, d - 0.12, M.mdfWhite, false), sx, y, -0.03))
        for (let k = 0; k < 3; k++) {
          const shoe = RB(0.1, 0.08, 0.24, 0.03, std({ color: COLORS[(i * 2 + k) % 6], roughness: 0.65 }), false)
          g.add(at(shoe, sx - shelfW / 3 + (k * shelfW) / 3, y + 0.05, -0.02))
        }
      }

      const sage = std({ color: 0x9fb09a, roughness: 0.32, metalness: 0.05 })
      const bandLow = 0.68
      const bandHigh = 1.33
      const leaves = 3
      const lw = w / leaves + 0.05
      for (let i = 0; i < leaves; i++) {
        const leaf = new THREE.Group()
        const fr = 0.024
        const bar = (bw, bh, bx, by) => leaf.add(at(B(bw, bh, 0.024, M.alu), bx, by, 0))
        bar(lw, fr, 0, h - fr / 2 - 0.02)
        bar(lw, fr, 0, fr / 2 + 0.02)
        bar(fr, h - 0.04, -lw / 2 + fr / 2, h / 2)
        bar(fr, h - 0.04, lw / 2 - fr / 2, h / 2)
        bar(lw, 0.022, 0, bandLow)
        bar(lw, 0.022, 0, bandHigh)
        const inner = lw - fr * 2
        const panel = (y0, y1, mat) =>
          leaf.add(at(B(inner, y1 - y0, 0.014, mat, false, true), 0, (y0 + y1) / 2, 0))
        panel(0.04, bandLow, M.creamWood)
        panel(bandLow, bandHigh, sage)
        panel(bandHigh, h - 0.04, M.creamWood)
        const z = i % 2 === 0 ? d / 2 - 0.03 : d / 2 - 0.07
        let x = -w / 2 + lw / 2 + i * ((w - lw) / (leaves - 1))
        // açık: son kanat ortadakinin üzerine kayar, ayakkabılar görünür
        if (p.open && i === leaves - 1) x -= (w - lw) / (leaves - 1) - 0.02
        leaf.position.set(x, 0, z)
        g.add(leaf)
      }
      return g
    },
  },

  upperCabinet: {
    label: 'Kapı üstü dolap',
    icon: '🗄️',
    zone: 'corridor',
    build(M, p = {}) {
      const w = p.w ?? 0.92
      const h = p.h ?? 0.58
      const d = p.d ?? 0.34
      const g = new THREE.Group()
      g.add(at(B(w, h, d, M.doorWood), 0, h / 2, 0))
      for (let i = 0; i < 2; i++) {
        const dw = w / 2 - 0.02
        const cx = (i - 0.5) * (dw + 0.02)
        g.add(at(B(dw, h - 0.04, 0.02, M.doorWood), cx, h / 2, d / 2 + 0.01))
        g.add(at(B(dw - 0.1, h - 0.16, 0.01, M.doorWood), cx, h / 2, d / 2 + 0.024))
        const knob = mesh(new THREE.SphereGeometry(0.011, 10, 8), M.alu)
        g.add(at(knob, (i - 0.5) * 0.12, h * 0.42, d / 2 + 0.035))
      }
      return g
    },
  },

  shoeRack: {
    label: 'Ayakkabılık',
    icon: '👟',
    zone: 'corridor',
    build(M, p = {}) {
      const w = p.w ?? 0.7
      const h = p.h ?? 1.0
      const d = p.d ?? 0.3
      const g = new THREE.Group()
      g.add(at(B(0.025, h, d, M.mdfWhite), -w / 2, h / 2, 0))
      g.add(at(B(0.025, h, d, M.mdfWhite), w / 2, h / 2, 0))
      g.add(at(B(w, 0.02, d, M.mdfWhite, false), 0, h, 0))
      for (let s = 0; s < 4; s++) {
        const y = 0.12 + s * ((h - 0.2) / 4)
        g.add(at(B(w - 0.06, 0.02, d - 0.04, M.mdfWhite), 0, y, 0))
        for (let k = 0; k < 2; k++) {
          const shoe = RB(0.1, 0.07, 0.24, 0.03, std({ color: COLORS[(s + k) % 6], roughness: 0.7 }))
          g.add(at(shoe, -w / 4 + k * (w / 2), y + 0.05, 0))
        }
      }
      return g
    },
  },

  pendantLamp: {
    label: 'Sarkıt avize',
    icon: '💡',
    zone: 'corridor',
    light: true,
    build(M, p = {}) {
      const drop = p.drop ?? 0.5
      const r = p.r ?? 0.09
      const sh = p.shadeH ?? 0.26
      const g = new THREE.Group()
      g.add(at(CYL(0.06, 0.075, 0.035, M.alu, 20), 0, -0.04, 0))
      for (let i = 0; i < 7; i++) {
        const link = mesh(new THREE.TorusGeometry(0.014, 0.004, 6, 10), M.alu)
        link.rotation.x = i % 2 ? Math.PI / 2 : 0
        g.add(at(link, 0, -0.07 - i * (drop / 8), 0))
      }
      g.add(at(CYL(r * 0.6, r, 0.03, M.alu, 24, false), 0, -drop, 0))
      // her lamba kendi materyalini kullansın ki ayrı ayrı açılıp kapansın
      const shadeMat = M.shade.clone()
      shadeMat.side = THREE.DoubleSide
      const shade = mesh(new THREE.CylinderGeometry(r, r, sh, 28, 1, true), shadeMat, false, false)
      g.add(at(shade, 0, -drop - sh / 2 - 0.02, 0))
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2
        g.add(at(CYL(0.005, 0.005, sh, M.alu, 6, false), Math.cos(a) * r, -drop - sh / 2 - 0.02, Math.sin(a) * r))
      }
      g.add(at(CYL(r, r * 0.8, 0.025, M.alu, 24, false), 0, -drop - sh - 0.03, 0))
      const bulbMat = M.bulb.clone()
      const bulb = mesh(new THREE.SphereGeometry(0.038, 14, 12), bulbMat, false, false)
      g.add(at(bulb, 0, -drop - sh * 0.45, 0))
      g.userData.lightOffset = new THREE.Vector3(0, -drop - sh * 0.5, 0)
      g.userData.glow = [shadeMat, bulbMat]
      return g
    },
  },

  // ============================================================ ODA
  // Krem suni deri baza, koyu başlık, beyaz-lila yorgan.
  bed: {
    label: 'Yatak',
    icon: '🛏️',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 1.0
      const l = p.l ?? 2.0
      const g = new THREE.Group()
      const baseH = 0.36
      g.add(at(RB(w, baseH - 0.03, l, 0.025, M.leatherCream), 0, baseH / 2 + 0.015, 0))
      g.add(at(B(w - 0.08, 0.03, l - 0.08, M.darkWood), 0, 0.015, 0))
      // ayak ucundaki dikişler
      const seam = std({ color: 0xcdbf9f, roughness: 0.6 })
      ;[-0.28, -0.14, 0, 0.14, 0.28].forEach((f) =>
        g.add(at(B(0.006, baseH - 0.08, 0.004, seam, false, false), f * w, baseH / 2 + 0.02, l / 2 + 0.002))
      )
      const hbH = p.headboard ?? 0.86
      g.add(at(B(w + 0.03, hbH, 0.05, M.darkWood), 0, hbH / 2, -l / 2 - 0.025))
      g.add(at(RB(w - 0.03, 0.17, l - 0.04, 0.04, M.mattress), 0, baseH + 0.08, 0))
      // yorgan: üstte ve iki yandan sarkıyor
      const qt = baseH + 0.2
      const ql = l * 0.84
      const qz = l * 0.08
      g.add(at(RB(w + 0.05, 0.08, ql, 0.04, M.duvet), 0, qt, qz))
      ;[-1, 1].forEach((s) => g.add(at(B(0.012, 0.2, ql, M.duvet), s * (w / 2 + 0.02), qt - 0.1, qz)))
      g.add(at(B(w + 0.05, 0.2, 0.012, M.duvet), 0, qt - 0.1, qz + ql / 2))
      // başucunda lila kıvrım
      const lilac = std({ color: 0xc6add8, roughness: 0.9 })
      g.add(at(RB(w + 0.05, 0.07, 0.3, 0.03, lilac), 0, qt + 0.035, -l / 2 + l * 0.27))
      // yastıklar
      g.add(at(RB(w * 0.72, 0.12, 0.38, 0.055, M.pillow), -0.03, baseH + 0.23, -l / 2 + 0.24))
      const stripe = std({ color: 0xcfcfca, roughness: 0.9 })
      const lean = RB(0.5, 0.3, 0.1, 0.04, stripe)
      lean.rotation.x = -0.2
      g.add(at(lean, w * 0.14, baseH + 0.32, -l / 2 + 0.07))
      return g
    },
  },

  // Haki çekyat: tek parça oturum, iki bloklu kol, çiçekli kırlentler.
  sofa: {
    label: 'Çekyat kanepe',
    icon: '🛋️',
    zone: 'room',
    build(M, p = {}) {
      const l = p.l ?? 2.1
      const d = p.d ?? 0.9
      const g = new THREE.Group()
      const seatY = 0.42
      const inner = l - 0.32
      g.add(at(RB(l, 0.28, d, 0.03, M.sofa), 0, 0.2, 0))
      g.add(at(RB(inner, 0.14, d - 0.2, 0.05, M.sofa), 0, seatY, 0.06))
      g.add(at(B(l, 0.58, 0.1, M.sofa), 0, 0.5, -d / 2 + 0.05))
      const back = RB(inner, 0.42, 0.2, 0.08, M.sofa)
      back.rotation.x = -0.14
      g.add(at(back, 0, seatY + 0.24, -d / 2 + 0.2))
      // oturum ve sırttaki dikişler
      const seam = std({ color: 0x6f6c54, roughness: 1 })
      ;[-1, 0, 1].forEach((i) => {
        const x = (i * inner) / 3
        if (i !== 0) g.add(at(B(0.01, 0.004, d - 0.26, seam, false, false), x, seatY + 0.07, 0.07))
        if (i !== 0) g.add(at(B(0.01, 0.36, 0.006, seam, false, false), x, seatY + 0.25, -d / 2 + 0.3))
      })
      ;[-1, 1].forEach((s) => {
        g.add(at(RB(0.16, 0.44, d, 0.05, M.sofa), s * (l / 2 - 0.08), 0.36, 0))
      })
      ;[
        [-0.62, 0.36, 0.3],
        [0.52, 0.4, -0.25],
      ].forEach(([x, size, ry]) => {
        const c = RB(size, size, 0.12, 0.05, M.cushionFloral)
        c.rotation.set(-0.35, ry, 0.08)
        g.add(at(c, x, seatY + 0.28, -0.08))
      })
      return g
    },
  },

  // Kızıl kahve, yan panelli sade masa.
  desk: {
    label: 'Masa',
    icon: '🪑',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 1.3
      const h = p.h ?? 0.76
      const d = p.d ?? 0.56
      const g = new THREE.Group()
      const mat = M.doorWood
      g.add(at(B(w, 0.03, d, mat), 0, h, 0))
      g.add(at(B(0.025, h - 0.015, d - 0.02, mat), -w / 2 + 0.03, (h - 0.015) / 2, 0))
      g.add(at(B(0.025, h - 0.015, d - 0.02, mat), w / 2 - 0.03, (h - 0.015) / 2, 0))
      g.add(at(B(w - 0.06, 0.34, 0.016, mat), 0, h - 0.19, -d / 2 + 0.04))
      return g
    },
  },

  keyboardPiano: {
    label: 'Org / klavye',
    icon: '🎹',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.98
      const g = new THREE.Group()
      g.add(at(B(w, 0.075, 0.3, M.plasticBlack), 0, 0.037, 0))
      g.add(at(B(w - 0.03, 0.05, 0.14, M.plasticBlack), 0, 0.085, -0.075))
      const keysW = w - 0.08
      const whites = 36
      const kw = keysW / whites
      for (let i = 0; i < whites; i++) {
        g.add(at(B(kw * 0.88, 0.016, 0.135, M.plasticWhite, false, false), -keysW / 2 + kw * (i + 0.5), 0.082, 0.072))
        const pat = i % 7
        if (pat !== 2 && pat !== 6) {
          g.add(at(B(kw * 0.55, 0.018, 0.085, M.plasticBlack, false, false), -keysW / 2 + kw * (i + 1), 0.096, 0.05))
        }
      }
      const disp = std({ color: 0x1f3a2e, emissive: 0x2e6b4f, emissiveIntensity: 0.4, roughness: 0.3 })
      g.add(at(B(0.1, 0.03, 0.01, disp, false, false), 0, 0.1, -0.13))
      return g
    },
  },

  tvMonitor: {
    label: 'Televizyon / ekran',
    icon: '📺',
    zone: 'room',
    light: true,
    build(M, p = {}) {
      const w = p.w ?? 0.42
      const h = p.h ?? 0.34
      const g = new THREE.Group()
      g.add(at(B(w, h, 0.05, M.plasticBlack), 0, h / 2 + 0.1, 0))
      const scrMat = M.screenOff.clone()
      g.add(at(mesh(new THREE.PlaneGeometry(w - 0.04, h - 0.04), scrMat, false, false), 0, h / 2 + 0.1, 0.026))
      g.add(at(B(0.07, 0.1, 0.05, M.plasticBlack), 0, 0.06, 0))
      g.add(at(RB(0.22, 0.02, 0.16, 0.008, M.plasticBlack), 0, 0.01, 0))
      g.userData.lightOffset = new THREE.Vector3(0, h / 2 + 0.1, 0.2)
      g.userData.glow = [scrMat]
      return g
    },
  },

  // Siyah dolap: alt ve üst kapılı, ortası açık raf, üstünde yastıklar.
  shelfUnit: {
    label: 'Raf ünitesi',
    icon: '🗂️',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.92
      const h = p.h ?? 1.86
      const d = p.d ?? 0.44
      const g = new THREE.Group()
      const mat = M.blackWood
      g.add(at(B(0.03, h, d, mat), -w / 2, h / 2, 0))
      g.add(at(B(0.03, h, d, mat), w / 2, h / 2, 0))
      g.add(at(B(w, 0.03, d, mat), 0, h, 0))
      g.add(at(B(w, 0.03, d, mat), 0, 0.02, 0))
      g.add(at(B(w, h, 0.016, mat, false), 0, h / 2, -d / 2))
      const loTop = 0.6
      const upBot = 1.24
      ;[loTop, 0.92, upBot].forEach((y) => g.add(at(B(w - 0.03, 0.024, d - 0.03, mat), 0, y, 0)))
      ;[
        [0.03, loTop],
        [upBot, h - 0.02],
      ].forEach(([y0, y1]) => {
        for (let i = 0; i < 2; i++) {
          const dw = w / 2 - 0.02
          const cx = (i - 0.5) * (dw + 0.02)
          g.add(at(B(dw, y1 - y0 - 0.02, 0.02, mat), cx, (y0 + y1) / 2, d / 2 - 0.005))
          const knob = mesh(new THREE.SphereGeometry(0.01, 10, 8), M.alu)
          g.add(at(knob, (i - 0.5) * 0.09, y1 < 1 ? y1 - 0.08 : y0 + 0.08, d / 2 + 0.015))
        }
      })
      // açık raftaki katlanmış kumaşlar
      ;['#7c2f3c', '#c9c0b2', '#39506e'].forEach((c, i) => {
        g.add(at(RB(0.24, 0.1, 0.26, 0.03, std({ color: c, roughness: 0.95 })), -0.28 + i * 0.28, 0.67, 0.02))
      })
      // üstteki yastıklar
      g.add(at(RB(w - 0.1, 0.26, d - 0.02, 0.1, std({ color: 0xbcd6e2, roughness: 0.8 })), -0.03, h + 0.14, 0))
      g.add(at(RB(0.3, 0.36, 0.3, 0.1, M.pillow), w / 2 - 0.16, h + 0.2, 0.02))
      return g
    },
  },

  // Kiraz çerçeve, krem kapak, koyu gri üst tabla, küçük tekerlek.
  cabinet: {
    label: 'Alt dolap',
    icon: '🗄️',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 1.02
      const h = p.h ?? 0.86
      const d = p.d ?? 0.5
      const g = new THREE.Group()
      const body = h - 0.08
      g.add(at(B(w, body, d, M.warmWood), 0, body / 2 + 0.05, 0))
      g.add(at(B(w + 0.03, 0.035, d + 0.03, M.slate), 0, h - 0.015, 0))
      for (let i = 0; i < 2; i++) {
        const dw = w / 2 - 0.05
        const cx = (i - 0.5) * (dw + 0.05)
        g.add(at(B(dw, body - 0.12, 0.016, M.creamWood), cx, body / 2 + 0.05, d / 2 + 0.009))
        const hx = (i ? -1 : 1) * 0.05
        g.add(at(B(0.012, 0.13, 0.016, M.alu), hx, body * 0.68, d / 2 + 0.026))
      }
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) =>
          g.add(at(CYL(0.02, 0.02, 0.05, M.alu, 10), sx * (w / 2 - 0.06), 0.025, sz * (d / 2 - 0.06)))
        )
      )
      // üstteki işlemeli örtü
      const mat = std({ map: T.flowerArt().map, roughness: 0.95 })
      const doily = mesh(new THREE.PlaneGeometry(0.46, 0.3), mat, false, true)
      doily.rotation.x = -Math.PI / 2
      g.add(at(doily, 0.1, h + 0.004, 0))
      return g
    },
  },

  nightstand: {
    label: 'Yan sehpa',
    icon: '🪵',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.38
      const h = p.h ?? 0.5
      const g = new THREE.Group()
      g.add(at(B(w, 0.025, w, M.darkWood), 0, h, 0))
      g.add(at(B(w - 0.06, 0.012, w - 0.06, M.darkWood), 0, h * 0.42, 0))
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) => g.add(at(B(0.024, h, 0.024, M.darkWood), sx * (w / 2 - 0.03), h / 2, sz * (w / 2 - 0.03))))
      )
      return g
    },
  },

  // Yüksek arkalıklı siyah sandalye, desenli oturum.
  chair: {
    label: 'Sandalye',
    icon: '🪑',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.42
      const d = p.d ?? 0.44
      const sh = 0.46
      const g = new THREE.Group()
      const mat = M.blackWood
      g.add(at(B(w, 0.03, d, mat), 0, sh, 0))
      const seat = std({ map: T.fabric({ base: '#a59a8a', seed: 87, weave: 6, repeat: [2, 2] }).map, roughness: 0.95 })
      g.add(at(RB(w - 0.03, 0.04, d - 0.03, 0.015, seat), 0, sh + 0.03, 0))
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) => g.add(at(B(0.028, sh, 0.028, mat), sx * (w / 2 - 0.02), sh / 2, sz * (d / 2 - 0.02))))
      )
      const backH = 0.56
      ;[-1, 1].forEach((sx) => g.add(at(B(0.028, backH, 0.028, mat), sx * (w / 2 - 0.02), sh + backH / 2, -d / 2 + 0.02)))
      g.add(at(B(w, 0.05, 0.028, mat), 0, sh + backH, -d / 2 + 0.02))
      g.add(at(B(w - 0.04, 0.03, 0.022, mat), 0, sh + 0.12, -d / 2 + 0.02))
      ;[-0.11, 0, 0.11].forEach((x) => g.add(at(B(0.05, backH - 0.14, 0.018, mat), x, sh + 0.14 + (backH - 0.14) / 2, -d / 2 + 0.02)))
      return g
    },
  },

  // Eğri kollu siyah koltuk sandalye, bordo detay.
  armChair: {
    label: 'Koltuk sandalye',
    icon: '🪑',
    zone: 'room',
    build(M) {
      const g = new THREE.Group()
      const sh = 0.45
      const r = 0.25
      const mat = M.blackWood
      const maroon = std({ color: 0x5a1a26, roughness: 0.55 })
      const seat = mesh(new THREE.CylinderGeometry(r, r * 0.92, 0.04, 28), maroon)
      g.add(at(seat, 0, sh, 0))
      const cushion = RB(0.4, 0.04, 0.4, 0.015, M.cushion)
      g.add(at(cushion, 0, sh + 0.04, 0.01))
      // sırt + kol: oturumun arkasını saran tek eğri
      const arc = mesh(new THREE.TorusGeometry(r, 0.014, 8, 28, Math.PI * 1.15), mat)
      arc.rotation.set(Math.PI / 2, 0, Math.PI * 0.925)
      g.add(at(arc, 0, sh + 0.24, 0))
      const rail = mesh(new THREE.TorusGeometry(r * 0.98, 0.018, 8, 24, Math.PI * 0.9), maroon)
      rail.rotation.set(Math.PI / 2, 0, Math.PI * 1.05)
      g.add(at(rail, 0, sh + 0.13, 0))
      ;[
        [-0.17, 0.17],
        [0.17, 0.17],
        [-0.17, -0.17],
        [0.17, -0.17],
      ].forEach(([x, z]) => {
        const leg = CYL(0.013, 0.011, sh, mat, 8)
        leg.rotation.set(z * 0.5, 0, -x * 0.5)
        g.add(at(leg, x * 1.1, sh / 2, z * 1.1))
      })
      ;[
        [-0.24, 0.02],
        [0.24, 0.02],
        [0, -0.25],
      ].forEach(([x, z]) => g.add(at(CYL(0.012, 0.012, 0.24, mat, 8), x, sh + 0.12, z)))
      return g
    },
  },

  // Metal raf: dört kat, katlanmış çamaşırlar.
  cart: {
    label: 'Metal raf',
    icon: '🧺',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 0.44
      const h = p.h ?? 1.02
      const d = p.d ?? 0.36
      const g = new THREE.Group()
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) =>
          g.add(at(B(0.02, h, 0.02, M.darkMetal), sx * (w / 2 - 0.01), h / 2, sz * (d / 2 - 0.01)))
        )
      )
      const piles = [
        ['#e6dfd7', '#d2c9c0'],
        ['#cfdbe4', '#e8dfd2'],
        ['#e4d8d2', '#b7b0b8'],
        ['#31506f', '#c7953a'],
      ]
      ;[0.08, 0.38, 0.68, h - 0.01].forEach((y, i) => {
        g.add(at(B(w, 0.016, d, M.darkMetal), 0, y, 0))
        piles[i].forEach((c, k) => {
          const pile = RB(w - 0.1, 0.06, d - 0.08, 0.025, std({ color: c, roughness: 0.95 }))
          g.add(at(pile, 0.01 * k, y + 0.04 + k * 0.055, 0.005 * k))
        })
      })
      return g
    },
  },

  // Tüplü soba: seramik petekler ve üstünde bej kapak.
  gasHeater: {
    label: 'Soba / ısıtıcı',
    icon: '🔥',
    zone: 'room',
    light: true,
    build(M, p = {}) {
      const w = p.w ?? 0.46
      const h = p.h ?? 0.56
      const d = p.d ?? 0.3
      const g = new THREE.Group()
      const body = std({ color: 0x241c1a, roughness: 0.45, metalness: 0.2 })
      g.add(at(B(w, h, d, body), 0, h / 2, 0))
      g.add(at(B(w + 0.02, 0.17, d + 0.02, M.cardboard), 0, h + 0.085, 0))
      g.add(at(B(0.1, 0.03, 0.004, body, false, false), 0, h + 0.11, d / 2 + 0.012))
      const glowMat = std({ color: 0xcfc8bf, emissive: 0xff5a14, emissiveIntensity: 0, roughness: 0.8 })
      const pw = (w - 0.1) / 3
      for (let c = 0; c < 3; c++) {
        for (let r = 0; r < 3; r++) {
          g.add(at(B(pw - 0.012, 0.1, 0.008, glowMat, false, false), -pw + c * pw, 0.13 + r * 0.115, d / 2 + 0.004))
        }
      }
      g.add(at(B(w - 0.06, 0.04, 0.012, M.alu, false, false), 0, h - 0.05, d / 2 + 0.004))
      g.userData.lightOffset = new THREE.Vector3(0, h * 0.42, d / 2 + 0.14)
      g.userData.glow = [glowMat]
      return g
    },
  },

  boxStack: {
    label: 'Koli / kutu',
    icon: '📦',
    zone: 'room',
    build(M, p = {}) {
      const g = new THREE.Group()
      const sizes = p.single
        ? [[0.36, 0.48, 0.34, 0]]
        : [
            [0.5, 0.3, 0.42, 0],
            [0.42, 0.26, 0.36, 0.18],
          ]
      let y = 0
      sizes.forEach(([w, h, d, rot]) => {
        const b = B(w, h, d, M.cardboard)
        b.rotation.y = rot
        g.add(at(b, 0, y + h / 2, 0))
        const tape = B(0.06, 0.002, d + 0.002, M.paper, false, false)
        tape.rotation.y = rot
        g.add(at(tape, 0, y + h + 0.001, 0))
        y += h
      })
      return g
    },
  },

  pcTower: {
    label: 'Bilgisayar kasası',
    icon: '🖥️',
    zone: 'room',
    build(M) {
      const g = new THREE.Group()
      const beige = std({ color: 0xd2c9b4, roughness: 0.6 })
      g.add(at(B(0.19, 0.4, 0.42, beige), 0, 0.2, 0))
      g.add(at(B(0.15, 0.1, 0.006, M.plasticBlack, false, false), 0, 0.31, 0.212))
      g.add(at(B(0.13, 0.015, 0.006, M.darkMetal, false, false), 0, 0.2, 0.212))
      g.add(at(CYL(0.015, 0.015, 0.006, M.alu, 12, false), 0, 0.1, 0.212).rotateX(Math.PI / 2))
      return g
    },
  },

  bin: {
    label: 'Kova / çöp kutusu',
    icon: '🪣',
    zone: 'room',
    build(M) {
      const g = new THREE.Group()
      const white = std({ color: 0xf0efe9, roughness: 0.5, side: THREE.DoubleSide })
      g.add(at(mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.3, 24, 1, true), white), 0, 0.15, 0))
      g.add(at(mesh(new THREE.CircleGeometry(0.12, 24), white, false, true).rotateX(-Math.PI / 2), 0, 0.01, 0))
      ;[
        ['#b22a2a', 0.2],
        ['#2d2d2f', -0.25],
        ['#7b8a96', 0.5],
      ].forEach(([c, tilt], i) => {
        const stick = CYL(0.009, 0.009, 0.42, std({ color: c, roughness: 0.5 }), 8)
        stick.rotation.z = tilt * 0.5
        g.add(at(stick, -0.04 + i * 0.04, 0.26, 0.02 * i))
      })
      return g
    },
  },

  shoppingCart: {
    label: 'Alışveriş arabası',
    icon: '🛒',
    zone: 'room',
    build(M) {
      const g = new THREE.Group()
      const bag = std({ color: 0x1f1f26, roughness: 0.75 })
      g.add(at(RB(0.34, 0.6, 0.2, 0.05, bag), 0, 0.42, 0))
      g.add(at(B(0.3, 0.01, 0.002, std({ color: 0x4a7a6a, roughness: 0.8 }), false, false), 0, 0.52, 0.101))
      ;[-1, 1].forEach((s) => {
        g.add(at(B(0.016, 1.0, 0.016, M.darkMetal), s * 0.15, 0.5, -0.12))
        const wheel = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 18), M.plasticBlack)
        wheel.rotation.z = Math.PI / 2
        g.add(at(wheel, s * 0.17, 0.075, -0.1))
      })
      const handle = mesh(new THREE.TorusGeometry(0.15, 0.012, 8, 20, Math.PI), M.darkMetal)
      g.add(at(handle, 0, 1.0, -0.12))
      return g
    },
  },

  stepLadder: {
    label: 'Merdiven',
    icon: '🪜',
    zone: 'room',
    build(M, p = {}) {
      const h = p.h ?? 1.6
      const w = p.w ?? 0.42
      const g = new THREE.Group()
      const tilt = new THREE.Group()
      ;[-1, 1].forEach((s) => tilt.add(at(B(0.03, h, 0.05, M.alu), s * (w / 2), h / 2, 0)))
      for (let i = 0; i < 4; i++) tilt.add(at(B(w, 0.02, 0.08, M.alu), 0, 0.36 + i * 0.3, 0))
      tilt.add(at(B(w + 0.05, 0.05, 0.1, std({ color: 0xb02a2a, roughness: 0.5 })), 0, h, 0))
      tilt.rotation.x = 0.05
      g.add(tilt)
      return g
    },
  },

  lightSwitch: {
    label: 'Işık anahtarı',
    icon: '🔘',
    zone: 'room',
    build(M) {
      const g = new THREE.Group()
      g.add(at(B(0.082, 0.082, 0.01, M.plasticWhite, false, true), 0, 0, 0))
      g.add(at(B(0.04, 0.05, 0.006, M.plasticWhite, false, true), 0, 0, 0.008))
      return g
    },
  },

  // Bağlı yan perdeler + benekli orta perde. Görünüm içeriden pencereye
  // bakarken: sol gri, açık cam, benekli, sağ gri.
  curtains: {
    label: 'Perde',
    icon: '🪟',
    zone: 'room',
    build(M, p = {}) {
      const w = p.w ?? 2.1
      const h = p.h ?? 2.56
      const g = new THREE.Group()
      g.add(at(B(w + 0.06, 0.03, 0.05, M.mdfWhite), 0, h, 0))
      const tieY = h * 0.42
      const panel = (mat, pw, x, anchor, folds) => {
        const m = fabricPanel(pw, h - 0.03, mat, { folds, amp: 0.035, tie: tieY, pinch: 0.42, anchor })
        return at(m, x, (h - 0.03) / 2 + 0.01, 0.03)
      }
      const greyW = 0.62
      g.add(panel(M.curtainGrey, greyW, -w / 2 + greyW / 2, -1, 6))
      g.add(panel(M.curtainGrey, greyW, w / 2 - greyW / 2, 1, 6))
      g.add(panel(M.curtain, 0.7, w / 2 - greyW * 0.72 - 0.26, 1, 7))
      return g
    },
  },

  framedArt: {
    label: 'Tablo / çerçeve',
    icon: '🖼️',
    zone: 'any',
    build(M, p = {}) {
      const w = p.w ?? 0.6
      const h = p.h ?? 0.45
      const mount = p.mount ?? 0.05
      const g = new THREE.Group()
      const art = {
        flower: T.flowerArt,
        mountain: T.mountainArt,
        sepia: T.sepiaArt,
        sea: T.seaArt,
        arches: T.artArches,
        sun: T.artSun,
        line: T.artLine,
      }[p.art]
      const tex = (art || T.skylineArt)()
      frameBars(g, w, h, p.fw ?? 0.03, 0.03, std({ color: p.frame || '#6b4a2c', roughness: 0.55 }))
      g.add(at(B(w, h, 0.012, M.paper, false, true), 0, 0, -0.008))
      const pic = mesh(
        new THREE.PlaneGeometry(w - mount * 2, h - mount * 2),
        std({ map: tex.map, roughness: 0.75 }),
        false,
        true
      )
      g.add(at(pic, 0, 0, 0.007))
      return g
    },
  },

  // Fotoğraftaki oda lambası: kısa çubuk ve yassı opal disk.
  stemLamp: {
    label: 'Çubuklu tavan lambası',
    icon: '💡',
    zone: 'any',
    light: true,
    build(M, p = {}) {
      const r = p.r ?? 0.22
      const drop = p.drop ?? 0.3
      const g = new THREE.Group()
      g.add(at(CYL(0.035, 0.05, 0.03, M.mdfWhite, 18), 0, -0.04, 0))
      g.add(at(CYL(0.006, 0.006, drop, M.alu, 8), 0, -0.04 - drop / 2, 0))
      const shadeMat = M.shade.clone()
      const lens = mesh(new THREE.SphereGeometry(r, 32, 18), shadeMat, false, false)
      lens.scale.set(1, 0.26, 1)
      g.add(at(lens, 0, -0.06 - drop, 0))
      g.userData.lightOffset = new THREE.Vector3(0, -0.12 - drop, 0)
      g.userData.glow = [shadeMat]
      return g
    },
  },

  domeLight: {
    label: 'Tavan lambası',
    icon: '🔆',
    zone: 'any',
    light: true,
    build(M, p = {}) {
      const r = p.r ?? 0.22
      const g = new THREE.Group()
      g.add(at(CYL(r * 0.45, r * 0.45, 0.03, M.trim, 24), 0, -0.015, 0))
      const shadeMat = M.shade.clone()
      const dome = mesh(
        new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
        shadeMat,
        false,
        false
      )
      dome.scale.y = 0.55
      g.add(at(dome, 0, -0.03, 0))
      g.userData.lightOffset = new THREE.Vector3(0, -r * 0.7, 0)
      g.userData.glow = [shadeMat]
      return g
    },
  },

  rug: {
    label: 'Halı',
    icon: '🧶',
    zone: 'any',
    build(M, p = {}) {
      const w = p.w ?? 1.6
      const d = p.d ?? 1.1
      const g = new THREE.Group()
      g.add(at(RB(w, 0.016, d, 0.03, M.rug, false, true), 0, 0.008, 0))
      g.add(at(RB(w - 0.16, 0.004, d - 0.16, 0.02, M.cushion, false, true), 0, 0.018, 0))
      return g
    },
  },

  plant: {
    label: 'Saksı çiçeği',
    icon: '🪴',
    zone: 'any',
    build(M) {
      const g = new THREE.Group()
      const pot = std({ color: 0x6d4526, roughness: 0.85 })
      g.add(at(CYL(0.12, 0.09, 0.17, pot, 18), 0, 0.085, 0))
      const white = std({ color: 0xf1ecde, roughness: 0.8 })
      const purple = std({ color: 0x9a7bc0, roughness: 0.8 })
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4
        const r = 0.04 + (i % 7) * 0.024
        const bloom = mesh(new THREE.SphereGeometry(0.03, 8, 6), i % 3 ? white : purple, false, false)
        bloom.scale.y = 0.6
        g.add(at(bloom, Math.cos(a) * r, 0.22 + (i % 5) * 0.035, Math.sin(a) * r))
      }
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7
        const leaf = mesh(new THREE.SphereGeometry(0.05, 8, 6), M.plant, false, false)
        leaf.scale.set(0.3, 1, 0.1)
        leaf.rotation.set(Math.cos(a) * 0.6, -a, Math.sin(a) * 0.6)
        g.add(at(leaf, Math.cos(a) * 0.11, 0.21, Math.sin(a) * 0.11))
      }
      return g
    },
  },

  // ========================================================== BANYO
  // Fayans kaplı küvet + deniz kabuklu dört kanatlı sürgülü panel.
  bathtub: {
    label: 'Küvet',
    icon: '🛁',
    zone: 'bath',
    build(M, p = {}) {
      const l = p.l ?? 1.6
      const d = p.d ?? 0.75
      const h = p.h ?? 0.55
      const g = new THREE.Group()
      const apron = B(l, h - 0.03, d, M.wallTileBath)
      scaleUV(apron.geometry, l / 1.1, h / 1.1)
      g.add(at(apron, 0, (h - 0.03) / 2, 0))
      g.add(at(RB(l, 0.05, d, 0.02, M.tubAcrylic), 0, h, 0))
      const basin = RB(l - 0.2, 0.02, d - 0.2, 0.008, std({ color: 0xe9eef0, roughness: 0.15 }), false, true)
      g.add(at(basin, 0, h + 0.02, 0))
      // batarya + duş
      g.add(at(CYL(0.022, 0.022, 0.09, M.chrome, 14), -l / 2 + 0.09, h + 0.06, 0))
      const riser = CYL(0.011, 0.011, 0.9, M.chrome, 10)
      g.add(at(riser, -l / 2 + 0.03, h + 0.5, 0))
      const head = CYL(0.05, 0.03, 0.03, M.chrome, 16)
      head.rotation.z = -0.5
      g.add(at(head, -l / 2 + 0.07, h + 0.96, 0))

      if (p.screen !== false) {
        const sh = p.screenH ?? 1.36
        const leaves = 4
        const lw = l / leaves + 0.04
        const shell = std({ color: 0xd9a878, roughness: 0.6 })
        const coral = std({ color: 0xe4d2bc, roughness: 0.7 })
        for (let i = 0; i < leaves; i++) {
          const leaf = new THREE.Group()
          frameBars(leaf, lw - 0.06, sh - 0.06, 0.03, 0.02, M.mdfWhite)
          leaf.add(at(B(lw - 0.06, sh - 0.06, 0.008, M.glassFrostedWhite, false, false), 0, 0, 0))
          const decal = mesh(new THREE.SphereGeometry(i === leaves - 1 ? 0.06 : 0.042, 10, 8), i === leaves - 1 ? coral : shell, false, false)
          decal.scale.z = 0.25
          leaf.add(at(decal, 0, 0.12, 0.012))
          leaf.position.set(-l / 2 + lw / 2 + i * ((l - lw) / (leaves - 1)), h + 0.03 + sh / 2, d / 2 - (i % 2 ? 0.05 : 0.025))
          g.add(leaf)
        }
      }
      return g
    },
  },

  // Fotoğraftaki gibi yüksek rezervuarlı klozet.
  toilet: {
    label: 'Klozet',
    icon: '🚽',
    zone: 'bath',
    build(M, p = {}) {
      const g = new THREE.Group()
      const por = M.porcelain
      const ped = CYL(0.12, 0.16, 0.38, por, 20)
      ped.scale.z = 0.85
      g.add(at(ped, 0, 0.19, 0.02))
      const bowl = mesh(new THREE.SphereGeometry(0.19, 20, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), por)
      bowl.scale.set(0.95, 0.72, 1.2)
      g.add(at(bowl, 0, 0.42, 0.05))
      const seat = mesh(new THREE.TorusGeometry(0.15, 0.03, 10, 26), M.plasticWhite)
      seat.rotation.x = Math.PI / 2
      seat.scale.set(1, 1.26, 0.7)
      g.add(at(seat, 0, 0.43, 0.05))
      const lid = RB(0.34, 0.024, 0.44, 0.1, M.plasticWhite)
      lid.rotation.x = -1.42
      g.add(at(lid, 0, 0.64, -0.2))
      if (p.highTank !== false) {
        const y = p.tankY ?? 1.9
        g.add(at(RB(0.42, 0.24, 0.18, 0.03, por), 0.04, y, -0.27))
        g.add(at(CYL(0.018, 0.018, y - 0.48, M.chrome, 10), 0.04, (y + 0.42) / 2, -0.28))
        g.add(at(B(0.07, 0.02, 0.05, M.chrome), 0.04, y - 0.3, -0.26))
      } else {
        g.add(at(RB(0.36, 0.34, 0.17, 0.02, por), 0, 0.62, -0.27))
      }
      return g
    },
  },

  // Krem dolap, güllü kapaklar, mermer görünümlü tezgah.
  vanitySink: {
    label: 'Lavabo dolabı',
    icon: '🚰',
    zone: 'bath',
    build(M, p = {}) {
      const w = p.w ?? 0.92
      const h = p.h ?? 0.84
      const d = p.d ?? 0.5
      const g = new THREE.Group()
      g.add(at(B(w, h - 0.08, d, M.mdfWhite), 0, (h - 0.08) / 2 + 0.05, 0))
      const rose = std({ map: T.roseDecal().map, roughness: 0.4 })
      for (let i = 0; i < 2; i++) {
        const dw = w / 2 - 0.03
        const cx = (i - 0.5) * (dw + 0.03)
        g.add(at(B(dw, h - 0.17, 0.016, M.mdfWhite), cx, (h - 0.08) / 2 + 0.05, d / 2 + 0.009))
        const decal = mesh(new THREE.PlaneGeometry(dw - 0.03, h - 0.21), rose, false, true)
        g.add(at(decal, cx, (h - 0.08) / 2 + 0.05, d / 2 + 0.018))
      }
      g.add(at(RB(w + 0.06, 0.05, d + 0.05, 0.02, M.porcelain), 0, h, 0))
      const basin = mesh(new THREE.SphereGeometry(0.2, 24, 12), std({ color: 0xe6e8e6, roughness: 0.2 }), false, true)
      basin.scale.set(1, 0.02, 0.72)
      g.add(at(basin, 0, h + 0.027, 0.02))
      g.add(at(CYL(0.024, 0.028, 0.09, M.chrome, 14), 0, h + 0.07, -d / 2 + 0.07))
      const neck = CYL(0.012, 0.012, 0.13, M.chrome, 12)
      neck.rotation.x = 1.1
      g.add(at(neck, 0, h + 0.135, -d / 2 + 0.13))
      return g
    },
  },

  // Ortada ayna, iki yanda krem kapak, altta raf, üstte spotlar.
  mirrorCabinet: {
    label: 'Ayna dolabı',
    icon: '🪞',
    zone: 'bath',
    light: true,
    build(M, p = {}) {
      const w = p.w ?? 0.92
      const h = p.h ?? 0.68
      const d = p.d ?? 0.15
      const g = new THREE.Group()
      g.add(at(B(w, h, d, M.mdfWhite), 0, 0, 0))
      g.add(at(mesh(new THREE.PlaneGeometry(w * 0.44, h - 0.06), M.mirror, false, false), 0, 0, d / 2 + 0.002))
      ;[-1, 1].forEach((s) => {
        const dw = w * 0.26
        g.add(at(B(dw, h - 0.02, 0.018, M.mdfWhite), s * (w / 2 - dw / 2 - 0.005), 0, d / 2 + 0.01))
        const dot = mesh(new THREE.CircleGeometry(0.03, 16), std({ color: 0xb02030, roughness: 0.5 }), false, false)
        g.add(at(dot, s * (w / 2 - dw / 2), 0.1, d / 2 + 0.021))
        g.add(at(B(dw + 0.04, 0.014, 0.12, M.mdfWhite), s * (w / 2 - dw / 2), -h / 2 + 0.2, d / 2 + 0.07))
      })
      g.add(at(B(w * 0.5, 0.05, d + 0.06, M.mdfWhite), 0, h / 2 + 0.03, 0.03))
      const glowMat = std({ color: 0xfdfdf8, emissive: 0xeaf2ff, emissiveIntensity: 0, roughness: 0.4 })
      ;[-0.1, 0.1].forEach((x) => g.add(at(mesh(new THREE.CircleGeometry(0.03, 16), glowMat, false, false).rotateX(Math.PI / 2), x, h / 2 + 0.004, 0.08)))
      g.userData.lightOffset = new THREE.Vector3(0, h / 2 - 0.05, 0.28)
      g.userData.glow = [glowMat]
      return g
    },
  },

  towelRadiator: {
    label: 'Radyatör / havluluk',
    icon: '🧻',
    zone: 'bath',
    build(M, p = {}) {
      const w = p.w ?? 0.5
      const h = p.h ?? 0.9
      const g = new THREE.Group()
      ;[-1, 1].forEach((s) => g.add(at(CYL(0.012, 0.012, h, M.chrome, 12), s * (w / 2 - 0.02), h / 2, 0)))
      const rungs = Math.round(h / 0.06)
      for (let i = 1; i < rungs; i++) {
        const r = CYL(0.008, 0.008, w - 0.04, M.chrome, 10)
        r.rotation.z = Math.PI / 2
        g.add(at(r, 0, i * (h / rungs), 0))
      }
      if (p.towel) {
        const mat = std({ color: p.towelColor || '#8a4a78', roughness: 0.98, side: THREE.DoubleSide })
        g.add(at(fabricPanel(0.26, 0.52, mat, { folds: 3, amp: 0.02 }), w * 0.2, h * 0.52, 0.03))
      }
      return g
    },
  },

  wallTowel: {
    label: 'Havlu',
    icon: '🧻',
    zone: 'bath',
    build(M, p = {}) {
      const g = new THREE.Group()
      const mat = std({ color: p.color || '#7f3f78', roughness: 0.98, side: THREE.DoubleSide })
      g.add(at(fabricPanel(0.22, 0.62, mat, { folds: 3, amp: 0.018 }), 0, -0.31, 0.015))
      g.add(at(CYL(0.008, 0.008, 0.04, M.chrome, 8).rotateX(Math.PI / 2), 0, 0.005, 0.01))
      return g
    },
  },

  smallCabinet: {
    label: 'Küçük dolap',
    icon: '🗃️',
    zone: 'bath',
    build(M, p = {}) {
      const w = p.w ?? 0.5
      const h = p.h ?? 0.62
      const d = p.d ?? 0.35
      const g = new THREE.Group()
      const grey = std({ color: 0xa9adb0, roughness: 0.45 })
      g.add(at(B(w, h, d, grey), 0, h / 2, 0))
      g.add(at(B(w - 0.08, h - 0.1, 0.016, M.mdfWhite), 0, h / 2, d / 2 + 0.008))
      g.add(at(B(w + 0.02, 0.02, d + 0.02, M.creamWood), 0, h + 0.01, 0))
      g.add(at(B(0.012, 0.09, 0.014, M.chrome), w / 2 - 0.09, h * 0.62, d / 2 + 0.022))
      return g
    },
  },

  washingMachine: {
    label: 'Çamaşır makinesi',
    icon: '🧺',
    zone: 'bath',
    build(M, p = {}) {
      const w = p.w ?? 0.6
      const h = p.h ?? 0.85
      const d = p.d ?? 0.6
      const g = new THREE.Group()
      g.add(at(B(w, h, d, M.plasticWhite), 0, h / 2, 0))
      const door = mesh(new THREE.CylinderGeometry(w * 0.3, w * 0.3, 0.04, 28), M.plasticWhite)
      door.rotation.x = Math.PI / 2
      g.add(at(door, 0, h * 0.5, d / 2 + 0.02))
      const glass = mesh(new THREE.CylinderGeometry(w * 0.22, w * 0.22, 0.03, 28), M.glass, false, false)
      glass.rotation.x = Math.PI / 2
      g.add(at(glass, 0, h * 0.5, d / 2 + 0.03))
      g.add(at(B(w - 0.06, 0.1, 0.02, M.plasticWhite), 0, h - 0.08, d / 2 + 0.005))
      return g
    },
  },

  // ======================================================== STÜDYO
  // Fotoğraftan üretilen eşyalar.
  photoBox: {
    label: 'Fotoğraflı kutu',
    icon: '🧊',
    zone: 'any',
    hidden: true,
    build(M, p = {}) {
      const w = p.w ?? 0.8
      const h = p.h ?? 0.8
      const d = p.d ?? 0.5
      const g = new THREE.Group()
      const side = std({ color: p.color || '#cfc6b6', roughness: 0.75 })
      const front = p.image ? std({ map: T.fromImage(p.image), roughness: 0.7 }) : side
      // per-face materials need a BoxGeometry; rounded only without a photo
      const box = p.image
        ? mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, front, side])
        : mesh(roundedBoxGeo(w, h, d, p.round ?? 0.012), side)
      g.add(at(box, 0, h / 2, 0))
      return g
    },
  },

  photoPanel: {
    label: 'Fotoğraf / poster',
    icon: '🖼️',
    zone: 'any',
    hidden: true,
    build(M, p = {}) {
      const w = p.w ?? 0.7
      const h = p.h ?? 0.5
      const g = new THREE.Group()
      if (p.frame !== 'none') frameBars(g, w, h, p.fw ?? 0.035, 0.03, std({ color: p.frame || '#3a2a20', roughness: 0.55 }))
      const mat = p.image ? std({ map: T.fromImage(p.image), roughness: 0.72 }) : M.paper
      g.add(at(mesh(new THREE.PlaneGeometry(w, h), mat, false, true), 0, 0, 0.004))
      g.add(at(B(w, h, 0.012, M.mdfWhite, false, true), 0, 0, -0.006))
      return g
    },
  },

  photoSoft: {
    label: 'Fotoğraflı yumuşak eşya',
    icon: '🛏️',
    zone: 'any',
    hidden: true,
    build(M, p = {}) {
      const w = p.w ?? 1.2
      const h = p.h ?? 0.6
      const d = p.d ?? 0.7
      const g = new THREE.Group()
      const mat = p.image
        ? std({ map: T.fromImage(p.image), roughness: 0.95 })
        : std({ color: p.color || '#9a9478', roughness: 0.95 })
      g.add(at(RB(w, h * 0.55, d, Math.min(0.08, h * 0.2), mat), 0, h * 0.3, 0))
      g.add(at(RB(w, h * 0.5, d * 0.3, Math.min(0.08, h * 0.2), mat), 0, h * 0.62, -d / 2 + d * 0.15))
      return g
    },
  },

  photoTable: {
    label: 'Fotoğraflı masa',
    icon: '🪑',
    zone: 'any',
    hidden: true,
    build(M, p = {}) {
      const w = p.w ?? 1.2
      const h = p.h ?? 0.75
      const d = p.d ?? 0.6
      const g = new THREE.Group()
      const mat = p.image ? std({ map: T.fromImage(p.image), roughness: 0.6 }) : M.warmWood
      g.add(at(B(w, 0.04, d, mat), 0, h, 0))
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) => g.add(at(B(0.05, h, 0.05, M.darkWood), sx * (w / 2 - 0.06), h / 2, sz * (d / 2 - 0.06))))
      )
      return g
    },
  },

  // İçe aktarılan 3B modeller. Dosya asenkron yüklendiği için önce yarı saydam
  // bir kutu görünür; yüklenemezse kutu kırmızıya döner.
  importedModel: {
    label: '3B model',
    icon: '🧩',
    zone: 'any',
    hidden: true,
    build(M, p = {}, ctx = {}) {
      const w = p.w ?? 1
      const h = p.h ?? 1
      const d = p.d ?? 1
      const g = new THREE.Group()
      const phMat = std({ color: 0x7aa2c8, transparent: true, opacity: 0.35, depthWrite: false })
      const ph = mesh(new THREE.BoxGeometry(w, h, d), phMat, false, false)
      g.add(at(ph, 0, h / 2, 0))
      g.userData.lightOffset = new THREE.Vector3(0, h * 0.8, 0)
      modelInstance(p, ctx.renderer)
        .then((obj) => {
          g.remove(ph)
          ph.geometry.dispose()
          phMat.dispose()
          g.add(obj)
          g.userData.model = obj
          ctx.onReady?.(g)
        })
        .catch((err) => {
          phMat.color.set(0xd9534f)
          g.userData.missing = true
          ctx.onError?.(err)
        })
      return g
    },
  },

  freeLight: {
    label: 'Serbest ışık',
    icon: '🕯️',
    zone: 'any',
    light: true,
    build(M, p = {}) {
      const r = p.r ?? 0.1
      const g = new THREE.Group()
      const mat = std({ color: 0xfff4e0, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.4 })
      g.add(at(mesh(new THREE.SphereGeometry(r, 20, 14), mat, false, false), 0, r, 0))
      g.userData.lightOffset = new THREE.Vector3(0, r, 0)
      g.userData.glow = [mat]
      return g
    },
  },
}

Object.assign(ASSETS, DESIGN_ASSETS, STORAGE_ASSETS)

export const ASSET_LIST = Object.entries(ASSETS)
  .filter(([, a]) => !a.hidden)
  .map(([key, a]) => ({ key, label: a.label, icon: a.icon, zone: a.zone, light: !!a.light }))
  .sort((x, y) => x.label.localeCompare(y.label, 'tr'))

export function buildAsset(type, M, params, ctx) {
  const def = ASSETS[type]
  if (!def) {
    const g = new THREE.Group()
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), M.cardboard)
    box.position.y = 0.2
    g.add(box)
    return g
  }
  const group = def.build(M, params || {}, ctx)
  return type === 'importedModel' ? group : mergeGroup(group)
}
