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
import {
  B,
  CYL,
  PILLOW,
  RB,
  at,
  drapeGeo,
  fabricPanel,
  frameBars,
  loft,
  mesh,
  ring,
  roundedBoxGeo,
  slabGeo,
  std,
} from './assetKit'
import { DESIGN_ASSETS } from './assetsDesign'
import { FITTED_ASSETS } from './assetsFitted'
import { PRODUCT_ASSETS } from './assetsProducts'
import { STORAGE_ASSETS } from './assetsStorage'

// Banyo mobilyasının kırık beyaz lakesi
const lacquerCream = () => std({ color: 0xf1ecdf, roughness: 0.32 })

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
      for (let i = 0; i < Math.floor((h - 0.3) / 0.33); i++) {
        const y = 0.22 + i * 0.33
        g.add(at(B(shelfW, 0.02, d - 0.12, M.mdfWhite, false), sx, y, -0.03))
        for (let k = 0; k < 3; k++) {
          const shoe = RB(0.1, 0.08, 0.24, 0.03, std({ color: COLORS[(i * 2 + k) % 6], roughness: 0.65 }), false)
          g.add(at(shoe, sx - shelfW / 3 + (k * shelfW) / 3, y + 0.05, -0.02))
        }
      }

      const sage = std({ color: 0x66756a, roughness: 0.28, metalness: 0.05 })
      const bandLow = 0.47
      const bandHigh = 1.16
      const leaves = w < 2.2 ? 2 : 3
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
        panel(0.04, bandLow, M.birchV)
        panel(bandLow, bandHigh, sage)
        panel(bandHigh, h - 0.04, M.birchV)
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
      const baseH = 0.38
      const headT = 0.05
      const zb = headT / 2 // başlık dahil toplam boy = l
      const bl = l - headT
      g.add(at(RB(w, baseH - 0.03, bl, 0.03, M.leatherCream), 0, baseH / 2 + 0.015, zb))
      g.add(at(B(w - 0.08, 0.03, bl - 0.08, M.blackWood), 0, 0.015, zb))
      // ayak ucundaki dikişler
      const seam = std({ color: 0xb9ab89, roughness: 0.6 })
      const n = Math.max(3, Math.round(w / 0.16))
      for (let i = 1; i < n; i++) {
        g.add(at(B(0.005, baseH - 0.1, 0.003, seam, false, false), -w / 2 + (w * i) / n, baseH / 2 + 0.02, l / 2 + 0.001))
      }
      const foot = p.foot ?? 0
      if (foot > baseH) {
        g.add(at(RB(w, foot - 0.03, 0.14, 0.035, M.leatherCream), 0, (foot + 0.03) / 2, l / 2 - 0.07))
        ;[-1, 1].forEach((s) => g.add(at(B(0.004, foot - 0.12, 0.003, seam, false, false), s * w * 0.3, foot / 2, l / 2 + 0.001)))
      }
      const hbH = p.headboard ?? 0.86
      if (hbH > 0) g.add(at(RB(w, hbH, headT, 0.012, M.blackWood), 0, hbH / 2, -l / 2 + headT / 2))
      const matH = 0.16
      const lilac = std({ color: 0xa48bb8, roughness: 0.95 })
      g.add(at(RB(w - 0.07, matH, bl - 0.08, 0.05, lilac), 0, baseH + matH / 2 - 0.012, zb - 0.02))
      // yorgan: yastıkların altından başlar, iki yandan ve ayak ucundan sarkar
      const top = baseH + matH + 0.012
      const from = -l / 2 + headT + 0.42
      const ql = l / 2 - 0.03 - from - (foot > baseH ? 0.11 : 0)
      const quilt = mesh(drapeGeo(w - 0.01, ql, { side: 0.17, foot: 0.05, puff: 0.026, seed: 2 }), M.duvet)
      g.add(at(quilt, 0, top, from + ql / 2))
      const fold = mesh(drapeGeo(w + 0.05, 0.3, { side: 0.15, foot: 0, puff: 0.014, cell: 0.15, seed: 5 }), std({ color: 0xb79fcb, roughness: 0.95, side: THREE.DoubleSide }))
      g.add(at(fold, 0, top + 0.036, from + 0.13))
      // yastıklar: tek kişilikte bir, genişte yan yana iki
      const pair = w >= 1.35
      const pw = pair ? Math.min(0.68, w / 2 - 0.06) : Math.min(0.68, w - 0.14)
      ;(pair ? [-1, 1] : [0]).forEach((k) => {
        const pil = PILLOW(pw, 0.42, 0.17, M.pillow)
        pil.rotation.x = -Math.PI / 2 + 0.16
        g.add(at(pil, k * (w / 4), top + 0.075, -l / 2 + headT + 0.23))
      })
      if (!pair) {
        const lean = PILLOW(0.42, 0.36, 0.13, std({ map: T.knit('#b9b6b0').map, roughness: 0.95 }))
        lean.rotation.set(-0.3, 0.15, 0.06)
        g.add(at(lean, w * 0.2, top + 0.21, -l / 2 + headT + 0.13))
      }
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
      const arm = 0.15
      const inner = l - arm * 2
      const seatTop = 0.44
      g.add(at(RB(l - 0.04, 0.3, d - 0.05, 0.03, M.sofa), 0, 0.2, 0))
      ;[-1, 1].forEach((s) => g.add(at(CYL(0.02, 0.02, 0.05, M.blackWood, 10), s * (l / 2 - 0.1), 0.025, d / 2 - 0.1)))
      // oturum ve sırt: dikişlerle üçe bölünmüş yumuşak paneller
      const cols = Math.max(2, Math.round(inner / 0.62))
      const cw = inner / cols
      const seatD = d - 0.26
      for (let i = 0; i < cols; i++) {
        const x = -inner / 2 + cw * (i + 0.5)
        ;[0.25, 0.75].forEach((k) =>
          g.add(at(RB(cw + 0.03, 0.17, seatD / 2 + 0.03, 0.055, M.sofa), x, seatTop - 0.085, d / 2 - seatD * k))
        )
      }
      const back = new THREE.Group()
      const bw = (l - 0.05) / cols
      for (let i = 0; i < cols; i++) {
        const x = -(l - 0.05) / 2 + bw * (i + 0.5)
        ;[
          [0.12, 0.3, 0.2],
          [0.38, 0.3, 0.19],
        ].forEach(([y, h, t]) => back.add(at(RB(bw + 0.035, h, t, 0.075, M.sofa), x, y, 0)))
      }
      back.position.set(0, seatTop - 0.04, -d / 2 + 0.175)
      back.rotation.x = -0.13
      g.add(back)
      ;[-1, 1].forEach((s) => {
        g.add(at(RB(arm, 0.54, d - 0.1, 0.045, M.sofa), s * (l / 2 - arm / 2), 0.31, 0.05))
      })
      ;[
        [-l * 0.31, 0.42, 0.25, 0.1],
        [l * 0.27, 0.42, -0.3, -0.08],
      ].forEach(([x, size, ry, rz]) => {
        const c = PILLOW(size, size, 0.15, M.cushionFloral)
        c.rotation.set(-0.32, ry, rz)
        g.add(at(c, x, seatTop + 0.17, -0.02))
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
      const mat = M.deskWood
      g.add(at(B(w, 0.03, d, mat), 0, h - 0.015, 0))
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
      const blue = std({ color: 0x9cc3d2, roughness: 0.7 })
      ;[0.075, 0.2].forEach((y, i) => {
        const pil = PILLOW(w - 0.06, d, 0.18, blue)
        pil.rotation.set(-Math.PI / 2, 0, i ? 0.05 : -0.03)
        g.add(at(pil, -0.02, h + 0.02 + y, 0))
      })
      const roll = PILLOW(0.34, 0.36, 0.2, M.pillow)
      roll.rotation.y = Math.PI / 2 - 0.2
      g.add(at(roll, w / 2 - 0.1, h + 0.19, -0.02))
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
      g.add(at(B(w, body, d, M.cherry), 0, body / 2 + 0.05, 0))
      g.add(at(B(w + 0.03, 0.035, d + 0.03, M.slate), 0, h - 0.015, 0))
      for (let i = 0; i < 2; i++) {
        const dw = w / 2 - 0.05
        const cx = (i - 0.5) * (dw + 0.05)
        g.add(at(B(dw, body - 0.12, 0.016, M.creamPanel), cx, body / 2 + 0.05, d / 2 + 0.009))
        const hx = (i ? -1 : 1) * 0.05
        g.add(at(B(0.012, 0.13, 0.016, M.alu), hx, body * 0.68, d / 2 + 0.026))
      }
      ;[-1, 1].forEach((sx) =>
        [-1, 1].forEach((sz) =>
          g.add(at(CYL(0.02, 0.02, 0.05, M.alu, 10), sx * (w / 2 - 0.06), 0.025, sz * (d / 2 - 0.06)))
        )
      )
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
      // ön ayaklar kola kadar uzar, arka ayaklar sırtı taşır
      ;[
        [-0.2, 0.15, sh + 0.24],
        [0.2, 0.15, sh + 0.24],
        [-0.15, -0.19, sh + 0.24],
        [0.15, -0.19, sh + 0.24],
      ].forEach(([x, z, h]) => g.add(at(CYL(0.013, 0.012, h, mat, 8), x, h / 2, z)))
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
        g.add(at(B(w, 0.012, d, M.darkMetal), 0, y, 0))
        ;[-1, 1].forEach((s) => {
          g.add(at(B(w, 0.04, 0.01, M.darkMetal), 0, y + 0.004, s * (d / 2 - 0.005)))
          g.add(at(B(0.01, 0.04, d, M.darkMetal), s * (w / 2 - 0.005), y + 0.004, 0))
        })
        piles[i].forEach((c, k) => {
          const pile = RB(w - 0.04, 0.06, d - 0.06, 0.025, std({ color: c, roughness: 0.95 }))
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
      const body = std({ color: 0x1d1918, roughness: 0.42, metalness: 0.2 })
      const shellMat = std({ color: 0xa3906d, roughness: 0.55, metalness: 0.15 })
      const ft = 0.07 // siyah ön yüz
      g.add(at(RB(w, h - 0.03, d - ft, 0.012, shellMat), 0, h / 2 + 0.015, -ft / 2))
      g.add(at(B(w, h - 0.05, ft, body), 0, h / 2, d / 2 - ft / 2 - 0.006))
      ;[-1, 1].forEach((s) => g.add(at(B(0.004, 0.025, 0.09, body, false, false), s * (w / 2), h * 0.86, -0.04)))
      for (let i = 0; i < 5; i++) g.add(at(CYL(0.012, 0.012, 0.012, M.alu, 12, false).rotateX(Math.PI / 2), -w * 0.26 + i * 0.045, h - 0.1, d / 2 - 0.002))
      const glowMat = std({ color: 0xcfc8bf, emissive: 0xff5a14, emissiveIntensity: 0, roughness: 0.8 })
      const pw = (w - 0.1) / 3
      for (let c = 0; c < 3; c++) {
        for (let r = 0; r < 3; r++) {
          g.add(at(B(pw - 0.012, 0.075, 0.008, glowMat, false, false), -pw + c * pw, h * 0.36 + r * 0.085, d / 2 - 0.002))
        }
      }
      // ızgara telleri
      for (let i = 0; i < 8; i++) g.add(at(B(w - 0.05, 0.004, 0.004, M.alu, false, false), 0, h * 0.27 + i * 0.045, d / 2 + 0.012))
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
        ? [[p.w ?? 0.36, p.h ?? 0.48, p.d ?? 0.34, 0]]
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
      const w = p.w ?? 1.92
      const h = p.h ?? 2.36
      const g = new THREE.Group()
      g.add(at(B(w + 0.06, 0.03, 0.05, M.mdfWhite), 0, h, 0))
      const tieY = h * 0.35
      // soldan sağa: gri (bağlı), açık cam, benekli (düz), gri (bağlı)
      const k = w / 1.92
      const panel = (mat, x0, x1, folds, anchor, tie) => {
        const pw = (x1 - x0) * k
        const o = { folds, amp: 0.028 }
        if (tie) Object.assign(o, { tie: tieY, pinch: 0.4, anchor })
        g.add(at(fabricPanel(pw, h - 0.03, mat, o), ((x0 + x1) / 2) * k, (h - 0.03) / 2 + 0.01, 0.03))
        if (!tie) return
        const edge = anchor < 0 ? x0 * k : x1 * k
        const band = RB(pw * 0.44, 0.07, 0.09, 0.02, M.curtainGrey)
        band.rotation.z = anchor * 0.12
        g.add(at(band, edge - anchor * pw * 0.2, tieY, 0.03))
      }
      panel(M.curtainGrey, -0.96, -0.46, 6, -1, true)
      panel(M.curtain, -0.06, 0.54, 7, 0, false)
      panel(M.curtainGrey, 0.42, 0.96, 6, 1, true)
      return g
    },
  },

  // Pencere köşesindeki kablo kutusu ve aşağı inen boru
  cableBox: {
    label: 'Kablo borusu',
    icon: '🔌',
    zone: 'room',
    build(M, p = {}) {
      const y = p.y ?? 1.76
      const g = new THREE.Group()
      g.add(at(B(0.075, 0.15, 0.03, M.cardboard), 0, y + 0.075, 0))
      g.add(at(CYL(0.011, 0.011, y, M.mdfWhite, 10), 0, y / 2, 0))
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
      const fw = p.fw ?? 0.03
      const wood = std({ color: p.frame || '#6b4a2c', roughness: 0.55 })
      if (p.cross) {
        // köşelerde birbirini geçen çıtalar
        ;[-1, 1].forEach((s) => {
          g.add(at(B(w + fw * 2 + p.cross * 2, fw, 0.03, wood), 0, s * (h / 2 + fw / 2), 0))
          g.add(at(B(fw, h + fw * 2 + p.cross * 2, 0.024, wood), s * (w / 2 + fw / 2), 0, 0.004))
        })
      } else frameBars(g, w, h, fw, 0.03, wood)
      const paper = p.mat ? std({ color: p.mat, roughness: 0.9 }) : M.paper
      g.add(at(B(w, h, 0.012, paper, false, true), 0, 0, -0.008))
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
      lens.scale.set(1, 0.4, 1)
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
      const basket = std({ color: 0x4a2c1c, roughness: 0.9 })
      const pts = [
        [0.001, 0],
        [0.1, 0],
        [0.135, 0.05],
        [0.145, 0.11],
        [0.125, 0.17],
        [0.112, 0.18],
      ].map(([x, y]) => new THREE.Vector2(x, y))
      g.add(mesh(new THREE.LatheGeometry(pts, 26), basket))
      for (let i = 0; i < 4; i++) {
        const hoop = mesh(new THREE.TorusGeometry([0.128, 0.143, 0.142, 0.126][i], 0.008, 6, 26), basket, false)
        hoop.rotation.x = Math.PI / 2
        g.add(at(hoop, 0, 0.035 + i * 0.042, 0))
      }
      const tones = [0xefe9ee, 0xb79cc6, 0x8c6ea6, 0xe3d3e2].map((color) => std({ color, roughness: 0.9 }))
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4
        const r = 0.15 * Math.sqrt((i + 0.5) / 46)
        const y = 0.36 - r * r * 5 + ((i * 7) % 5) * 0.008
        const bloom = mesh(new THREE.IcosahedronGeometry(0.02 + (i % 3) * 0.004, 0), tones[(i * 5) % 4], false, false)
        bloom.scale.y = 0.6
        g.add(at(bloom, Math.cos(a) * r, y, Math.sin(a) * r))
      }
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4
        const leaf = mesh(new THREE.SphereGeometry(0.055, 6, 5), M.plant, false, false)
        leaf.scale.set(0.24, 1, 0.09)
        leaf.rotation.set(Math.cos(a) * 0.7, -a, Math.sin(a) * 0.7)
        g.add(at(leaf, Math.cos(a) * 0.09, 0.23, Math.sin(a) * 0.09))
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
      const l = p.l ?? 1.5
      const d = p.d ?? 0.67
      const h = p.h ?? 0.47
      const g = new THREE.Group()
      const apron = B(l, h - 0.03, 0.02, M.wallTileBath)
      scaleUV(apron.geometry, l / 0.915, h / 0.915)
      g.add(at(apron, 0, (h - 0.03) / 2, d / 2 - 0.01))
      const inner = std({ color: 0xf4f3ee, roughness: 0.16, side: THREE.DoubleSide })
      const hx = l / 2
      const hz = d / 2
      const hole = ring(hx - 0.09, hz - 0.075, 5)
      const rim = mesh(
        slabGeo(
          [
            [-hx, -hz],
            [hx, -hz],
            [hx, hz],
            [-hx, hz],
          ],
          0.035,
          hole
        ),
        M.tubAcrylic
      )
      g.add(at(rim, 0, h, 0))
      g.add(
        loft(
          [
            { y: h - 0.01, pts: hole },
            { y: h - 0.08, pts: ring(hx - 0.1, hz - 0.085, 5) },
            { y: 0.16, pts: ring(hx - 0.19, hz - 0.14, 4.5) },
            { y: 0.1, pts: ring(hx - 0.27, hz - 0.2, 4) },
          ],
          inner
        )
      )
      // batarya, duş hortumu ve sürgü: klozet tarafındaki duvarda
      const wx = -hx + 0.03
      const tap = CYL(0.02, 0.02, 0.2, M.chrome, 12)
      tap.rotation.x = Math.PI / 2
      g.add(at(tap, wx + 0.03, h + 0.3, -0.04))
      g.add(at(CYL(0.012, 0.012, 0.1, M.chrome, 10).rotateZ(1.1), wx + 0.08, h + 0.27, -0.04))
      g.add(at(CYL(0.009, 0.009, 0.75, M.chrome, 10), wx, h + 0.86, -0.04))
      const head = CYL(0.045, 0.026, 0.03, M.chrome, 16)
      head.rotation.z = -0.9
      g.add(at(head, wx + 0.07, h + 1.2, -0.04))
      const valve = mesh(new THREE.TorusGeometry(0.026, 0.008, 8, 18), std({ color: 0xb3202a, roughness: 0.45 }))
      valve.rotation.y = Math.PI / 2
      g.add(at(valve, wx + 0.02, h + 0.86, 0.16))

      if (p.screen !== false) {
        const sh = p.screenH ?? 1.55
        const y0 = h
        const fw = 0.026
        const zf = hz - 0.035
        // fotoğraftaki dört kanat: küvet boyunun oranı olarak ek yerleri
        const cuts = [0, 0.275, 0.507, 0.74, 1]
        const bar = (w, hh, dd, x, y, z) => g.add(at(B(w, hh, dd, M.mdfWhite), x, y, z))
        bar(l, 0.035, 0.06, 0, y0 + 0.012, zf)
        bar(l, 0.04, 0.06, 0, y0 + sh - 0.02, zf)
        const decals = T.shellDecals()
        for (let i = 0; i < 4; i++) {
          // open: ortadaki iki kanat yandakilerin arkasına sürülmüş
          const off = p.open ? (i === 1 ? -0.2 : i === 2 ? 0.2 : 0) * l : 0
          const a = -hx + cuts[i] * l - (i ? 0.02 : 0) + off
          const b = -hx + cuts[i + 1] * l + off
          const lw = b - a
          const x = (a + b) / 2
          const z = zf + (i % 2 ? -0.014 : 0.014)
          const y = y0 + sh / 2
          const lh = sh - 0.07
          bar(fw, lh, 0.022, a + fw / 2, y, z)
          bar(fw, lh, 0.022, b - fw / 2, y, z)
          bar(lw, fw, 0.022, x, y - lh / 2 + fw / 2, z)
          bar(lw, fw, 0.022, x, y + lh / 2 - fw / 2, z)
          g.add(at(B(lw - fw * 2, lh - fw * 2, 0.006, M.glassFrostedWhite, false, false), x, y, z))
          const size = i === 3 ? 0.17 : 0.1
          const geo = new THREE.PlaneGeometry(size, size)
          const uv = geo.attributes.uv
          for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / 4)
          const m = std({ map: decals.map, alphaTest: 0.5, roughness: 0.7 })
          const decal = mesh(geo, m, false, false)
          g.add(at(decal, x, 1.41, z + 0.013))
        }
        // ledge tarafındaki sabit cam
        const ex = hx - 0.012
        const ed = d - 0.04
        ;[-1, 1].forEach((s) => bar(0.024, sh, fw, ex, y0 + sh / 2, (s * (d - fw)) / 2))
        bar(0.024, fw, ed, ex, y0 + 0.02, 0)
        bar(0.024, fw, ed, ex, y0 + sh - 0.015, 0)
        g.add(at(B(0.006, sh - 0.06, ed - 0.03, M.glassFrostedWhite, false, false), ex, y0 + sh / 2, 0))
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
      const lvl = (y, hx, hz, z, pow = 2.3) => ({ y, pts: ring(hx, hz, pow, 32).map(([a, b]) => [a, b + z]) })
      // gövde aşağıdan yukarı: dar ayak, öne taşan çanak
      g.add(
        loft(
          [
            lvl(0, 0.115, 0.2, -0.04, 3),
            lvl(0.06, 0.105, 0.19, -0.04, 3),
            lvl(0.18, 0.11, 0.18, -0.03),
            lvl(0.28, 0.15, 0.2, 0.0),
            lvl(0.36, 0.178, 0.225, 0.02),
            lvl(0.405, 0.182, 0.23, 0.02),
          ],
          por,
          false
        )
      )
      const inside = std({ color: 0xeceae4, roughness: 0.14, side: THREE.DoubleSide })
      g.add(loft([lvl(0.405, 0.15, 0.195, 0.02), lvl(0.33, 0.125, 0.16, 0.02), lvl(0.24, 0.06, 0.08, 0.01)], inside))
      const hole = ring(0.112, 0.155, 2.2, 32).map(([a, b]) => [a, b + 0.03])
      const oval = ring(0.187, 0.232, 2.4, 40).map(([a, b]) => [a, b + 0.015])
      g.add(at(mesh(slabGeo(oval, 0.022, hole), M.plasticWhite), 0, 0.432, 0))
      // arka kısım ve açık duran kapak
      g.add(at(RB(0.26, 0.1, 0.1, 0.03, por), 0, 0.36, -0.24))
      const lid = mesh(slabGeo(ring(0.185, 0.225, 2.4, 40), 0.022), M.plasticWhite)
      lid.rotation.x = Math.PI / 2 - 0.1
      g.add(at(lid, 0, 0.665, -0.245))
      if (p.highTank !== false) {
        const y = p.tankY ?? 1.9
        g.add(at(RB(0.42, 0.25, 0.19, 0.04, por), 0, y, -0.235))
        g.add(at(RB(0.44, 0.03, 0.2, 0.012, por), 0, y + 0.125, -0.235))
        g.add(at(CYL(0.024, 0.02, 0.09, M.plasticBlack, 12), 0.02, y - 0.17, -0.24))
        g.add(at(CYL(0.012, 0.012, 0.09, M.darkMetal, 10).rotateZ(Math.PI / 2), 0.26, y + 0.04, -0.24))
      } else {
        g.add(at(RB(0.36, 0.34, 0.17, 0.03, por), 0, 0.62, -0.25))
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
      const w = p.w ?? 0.98
      const h = p.h ?? 0.85
      const d = p.d ?? 0.64
      const g = new THREE.Group()
      // önü iki köşeden kırık: yanda sığ, ortada derin
      const outline = (k) => {
        const hw = w / 2 - k
        const back = -d / 2
        const side = back + d * 0.66 - k * 0.6
        const front = d / 2 - k
        const fx = w * 0.165
        return [
          [-hw, back],
          [hw, back],
          [hw, side],
          [fx, front],
          [-fx, front],
          [-hw, side],
        ]
      }
      const body = outline(0.03)
      const bodyMat = lacquerCream()
      g.add(at(mesh(slabGeo(body, h - 0.13), bodyMat), 0, h - 0.05, 0))
      ;[
        [-w / 2 + 0.08, -d / 2 + 0.06],
        [w / 2 - 0.08, -d / 2 + 0.06],
        [-w * 0.17, d / 2 - 0.08],
        [w * 0.17, d / 2 - 0.08],
      ].forEach(([x, z]) => g.add(at(CYL(0.016, 0.014, 0.08, M.chrome, 10), x, 0.04, z)))
      // kapaklar: önde iki güllü, kırık yüzlerde birer düz
      const doorH = h - 0.2
      const doorY = (h - 0.05 + 0.08) / 2
      const rose = std({ map: T.roseDecal().map, roughness: 0.4 })
      const seam = std({ color: 0xb9b2a2, roughness: 0.9 })
      const face = (i, j, decals) => {
        const [ax, az] = body[i]
        const [bx, bz] = body[j]
        const len = Math.hypot(bx - ax, bz - az)
        const f = new THREE.Group()
        f.position.set((ax + bx) / 2, doorY, (az + bz) / 2)
        f.rotation.y = Math.atan2(-(bz - az), bx - ax)
        const out = -1
        decals.forEach(([t, dw, rosy]) => {
          const x = (t - 0.5) * len
          f.add(at(B(dw + 0.006, doorH + 0.006, 0.004, seam, false, true), x, 0, out * 0.002))
          f.add(at(B(dw, doorH, 0.014, bodyMat, false, true), x, 0, out * 0.008))
          if (rosy) {
            const pl = mesh(new THREE.PlaneGeometry(dw - 0.02, doorH - 0.04), rose, false, true)
            pl.rotation.y = Math.PI
            f.add(at(pl, x, 0, out * 0.0155))
          }
          f.add(at(mesh(new THREE.SphereGeometry(0.009, 10, 8), M.chrome), x + dw * 0.38, doorH * 0.36, out * 0.024))
        })
        g.add(f)
      }
      const fl = Math.hypot(body[4][0] - body[3][0], body[4][1] - body[3][1])
      const cl = Math.hypot(body[3][0] - body[2][0], body[3][1] - body[2][1])
      face(3, 4, [
        [0.26, fl * 0.48, true],
        [0.74, fl * 0.48, true],
      ])
      face(2, 3, [[0.5, cl * 0.9, false]])
      face(4, 5, [[0.5, cl * 0.9, true]])
      // tezgâh + gömme çanak
      const bowl = ring(0.21, 0.15, 2.2, 36).map(([x, z]) => [x, z + 0.03])
      g.add(at(mesh(slabGeo(outline(0), 0.05, bowl), M.porcelain), 0, h, 0))
      const cz = 0.03
      const dish = loft(
        [
          { y: 0, pts: ring(0.21, 0.15, 2.2, 36) },
          { y: -0.05, pts: ring(0.185, 0.128, 2.2, 36) },
          { y: -0.11, pts: ring(0.12, 0.08, 2, 36) },
          { y: -0.125, pts: ring(0.03, 0.03, 2, 36) },
        ],
        std({ color: 0xf6f4ee, roughness: 0.14, side: THREE.DoubleSide })
      )
      g.add(at(dish, 0, h - 0.002, cz))
      g.add(at(CYL(0.018, 0.018, 0.006, M.chrome, 14), 0, h - 0.122, cz))
      g.add(at(B(w, 0.05, 0.02, M.porcelain), 0, h + 0.025, -d / 2 + 0.01))
      g.add(at(CYL(0.016, 0.021, 0.1, M.chrome, 14), 0, h + 0.055, -d / 2 + 0.14))
      const neck = CYL(0.011, 0.011, 0.13, M.chrome, 12)
      neck.rotation.x = 1.25
      g.add(at(neck, 0, h + 0.1, -d / 2 + 0.2))
      const lever = B(0.018, 0.008, 0.09, M.chrome)
      lever.rotation.x = -0.35
      g.add(at(lever, 0, h + 0.13, -d / 2 + 0.17))
      // sabun ve bardak
      g.add(at(RB(0.1, 0.02, 0.07, 0.008, M.plasticWhite), w * 0.28, h + 0.01, 0.02))
      g.add(at(CYL(0.032, 0.026, 0.08, std({ color: 0xe8743a, roughness: 0.4 }), 16), w * 0.36, h + 0.04, -0.1))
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
      const w = p.w ?? 1.01
      const h = p.h ?? 0.64
      const d = p.d ?? 0.15
      const g = new THREE.Group()
      const cream = lacquerCream()
      const side = w * 0.31
      const mid = w - side * 2
      const drop = 0.38 // aynanın dolapların altına uzanan kısmı
      g.add(at(B(w, h + drop, 0.018, cream), 0, -drop / 2, -d / 2 + 0.009))
      const mirror = mesh(new THREE.PlaneGeometry(mid - 0.02, h + drop - 0.08), M.mirror, false, false)
      g.add(at(mirror, 0, -drop / 2 - 0.02, -d / 2 + 0.021))
      const red = std({ color: 0xa8202e, roughness: 0.5 })
      ;[-1, 1].forEach((s) => {
        const x = s * (w / 2 - side / 2)
        g.add(at(B(side, h, d - 0.02, cream), x, 0, 0.01))
        g.add(at(B(side - 0.014, h - 0.014, 0.016, cream), x, 0, d / 2 + 0.008))
        g.add(at(B(side - 0.1, h - 0.12, 0.006, cream), x, 0, d / 2 + 0.019))
        const dot = mesh(new THREE.CircleGeometry(s > 0 ? 0.02 : 0.036, 18), red, false, false)
        g.add(at(dot, x, s > 0 ? 0.02 : 0.08, d / 2 + 0.024))
        g.add(at(mesh(new THREE.SphereGeometry(0.011, 10, 8), M.chrome), x - s * (side / 2 - 0.04), -h / 2 + 0.06, d / 2 + 0.028))
        // alttaki küçük raf ve üzerindekiler
        g.add(at(B(side - 0.02, 0.016, 0.13, cream), x, -h / 2 - 0.18, 0.0))
        g.add(at(CYL(0.034, 0.034, 0.05, std({ color: s > 0 ? 0x2e3a40 : 0x26262a, roughness: 0.4 }), 16), x + 0.04, -h / 2 - 0.147, 0))
        g.add(at(CYL(0.026, 0.022, 0.07, std({ color: 0xd98a86, roughness: 0.5 }), 14), x - 0.06, -h / 2 - 0.137, 0))
      })
      g.add(at(B(w + 0.03, 0.035, d + 0.09, cream), 0, h / 2 + 0.017, 0.045))
      const glowMat = std({ color: 0xfdfdf8, emissive: 0xfff0d6, emissiveIntensity: 0, roughness: 0.4 })
      ;[-0.09, 0.09].forEach((x) => {
        const spot = mesh(new THREE.CircleGeometry(0.03, 18), glowMat, false, false)
        spot.rotation.x = Math.PI / 2
        g.add(at(spot, x, h / 2 - 0.002, 0.05))
      })
      g.userData.lightOffset = new THREE.Vector3(0, h / 2 - 0.05, 0.2)
      g.userData.glow = [glowMat]
      return g
    },
  },

  paperHolder: {
    label: 'Tuvalet kâğıdı',
    icon: '🧻',
    zone: 'bath',
    build(M) {
      const g = new THREE.Group()
      g.add(at(RB(0.13, 0.11, 0.05, 0.015, M.plasticWhite), 0, 0.05, 0.025))
      const roll = CYL(0.045, 0.045, 0.1, M.paper, 20)
      roll.rotation.z = Math.PI / 2
      g.add(at(roll, 0, 0.0, 0.06))
      return g
    },
  },

  pedalBin: {
    label: 'Kapaklı çöp kovası',
    icon: '🗑️',
    zone: 'bath',
    build(M, p = {}) {
      const r = p.r ?? 0.105
      const h = p.h ?? 0.27
      const g = new THREE.Group()
      g.add(at(CYL(r * 0.96, r * 0.86, h, M.plasticWhite, 24), 0, h / 2, 0))
      g.add(at(CYL(r * 0.965, r * 0.93, h * 0.3, std({ color: 0xb9675f, roughness: 0.6 }), 24), 0, h * 0.5, 0))
      const lid = mesh(new THREE.SphereGeometry(r * 1.02, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.plasticWhite)
      lid.scale.y = 0.4
      g.add(at(lid, 0, h, 0))
      return g
    },
  },

  ventLouver: {
    label: 'Menfez / panjur',
    icon: '▤',
    zone: 'bath',
    build(M, p = {}) {
      const w = p.w ?? 0.5
      const h = p.h ?? 0.45
      const g = new THREE.Group()
      frameBars(g, w - 0.04, h - 0.04, 0.02, 0.024, M.alu)
      const n = Math.round((h - 0.04) / 0.045)
      for (let i = 0; i < n; i++) {
        const s = B(w - 0.04, 0.04, 0.004, M.alu)
        s.rotation.x = -0.55
        g.add(at(s, 0, -h / 2 + 0.045 + i * 0.045, 0))
      }
      return g
    },
  },

  smallWindow: {
    label: 'Küçük pencere',
    icon: '🪟',
    zone: 'bath',
    build(M, p = {}) {
      const w = p.w ?? 0.36
      const h = p.h ?? 0.5
      const g = new THREE.Group()
      frameBars(g, w - 0.09, h - 0.09, 0.045, 0.025, M.warmWood)
      g.add(at(B(w - 0.08, h - 0.08, 0.006, M.glassFrosted, false, false), 0, 0, -0.004))
      return g
    },
  },

  // Küvet kenarındaki iç içe kovalar ve temizlik şişeleri
  ledgeBuckets: {
    label: 'Kovalar ve şişeler',
    icon: '🪣',
    zone: 'bath',
    build(M) {
      const g = new THREE.Group()
      const grey = std({ color: 0x3d4243, roughness: 0.6, side: THREE.DoubleSide })
      const dark = std({ color: 0x5c1f2c, roughness: 0.7 })
      const bucket = (r, h, x, y, z) => {
        g.add(at(mesh(new THREE.CylinderGeometry(r, r * 0.76, h, 26, 1, true), grey), x, y + h / 2, z))
        g.add(at(CYL(r * 0.76, r * 0.76, 0.006, grey, 26), x, y + 0.004, z))
        const lip = mesh(new THREE.TorusGeometry(r, 0.007, 8, 26), grey)
        lip.rotation.x = Math.PI / 2
        g.add(at(lip, x, y + h, z))
      }
      bucket(0.17, 0.2, -0.1, 0, -0.08)
      bucket(0.15, 0.24, -0.11, 0.17, -0.08)
      g.add(at(RB(0.2, 0.12, 0.12, 0.05, dark), 0.1, 0.06, 0.15))
      const bottle = (x, z, h, r, c, cap) => {
        g.add(at(CYL(r, r, h * 0.72, std({ color: c, roughness: 0.35 }), 16), x, h * 0.36, z))
        g.add(at(CYL(r * 0.45, r, h * 0.16, std({ color: c, roughness: 0.35 }), 16), x, h * 0.8, z))
        g.add(at(CYL(r * 0.42, r * 0.42, h * 0.12, std({ color: cap, roughness: 0.4 }), 12), x, h * 0.94, z))
      }
      bottle(-0.2, 0.22, 0.28, 0.045, 0xe9eef2, 0x2f7fc4)
      bottle(-0.1, 0.25, 0.22, 0.034, 0xb52330, 0xe9e4da)
      bottle(-0.22, 0.1, 0.24, 0.036, 0x2d6fb0, 0xf2f2ee)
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
      g.add(at(B(w - 0.08, h - 0.1, 0.016, std({ color: 0xc9ced0, roughness: 0.35 })), 0, h / 2, d / 2 + 0.008))
      g.add(at(B(w + 0.02, 0.02, d + 0.02, M.creamWood), 0, h + 0.01, 0))
      g.add(at(B(0.012, 0.12, 0.014, M.chrome), -w / 2 + 0.09, h * 0.8, d / 2 + 0.022))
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

Object.assign(ASSETS, DESIGN_ASSETS, STORAGE_ASSETS, FITTED_ASSETS, PRODUCT_ASSETS)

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
