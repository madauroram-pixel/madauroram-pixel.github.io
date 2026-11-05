// ---------------------------------------------------------------------------
// Procedural textures. Everything is drawn on a <canvas> at runtime, so the
// repo stays tiny (no texture files to download) and GitHub Pages stays happy.
// Each generator is cached by key so materials share the same GPU upload.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { imageUrl } from './assetStore'

const cache = new Map()
const memo = (key, make) => {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}

export function disposeTextureCache() {
  cache.forEach((entry) => {
    const list = entry?.isTexture ? [entry] : Object.values(entry || {})
    list.forEach((t) => t?.isTexture && t.dispose())
  })
  cache.clear()
}

// --- tiny deterministic rng so every reload draws the same wood grain -------
function rng(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}

function canvas(size = 512, h = size) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = h
  return { c, ctx: c.getContext('2d') }
}

function tex(c, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat[0], repeat[1])
  t.anisotropy = aniso
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}

function grain(ctx, w, h, amount, seed = 7) {
  const rand = rng(seed)
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount
    d[i] += n
    d[i + 1] += n
    d[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
}

function softBlobs(ctx, w, h, { count = 40, seed = 3, color = '#000', alpha = 0.04, r = 90 }) {
  const rand = rng(seed)
  ctx.save()
  ctx.globalAlpha = alpha
  for (let i = 0; i < count; i++) {
    const x = rand() * w
    const y = rand() * h
    const rr = r * (0.3 + rand())
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, rr, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

// --------------------------------------------------------------- wall paint
// Matte emulsion: barely-there mottling plus a bump map, so grazing light
// catches the surface instead of reading as flat plastic.
export function paint(hex, opts = {}) {
  const repeat = opts.repeat || [2, 2]
  const key = 'paint:' + hex + ':' + repeat.join(',')
  return memo(key, () => {
    const { c, ctx } = canvas(256)
    ctx.fillStyle = hex
    ctx.fillRect(0, 0, 256, 256)
    softBlobs(ctx, 256, 256, { count: 26, seed: 11, color: '#000000', alpha: 0.025, r: 70 })
    softBlobs(ctx, 256, 256, { count: 20, seed: 29, color: '#ffffff', alpha: 0.03, r: 60 })
    grain(ctx, 256, 256, 7, 5)

    const b = canvas(256)
    b.ctx.fillStyle = '#808080'
    b.ctx.fillRect(0, 0, 256, 256)
    grain(b.ctx, 256, 256, 26, 5)
    return {
      map: tex(c, { repeat }),
      bumpMap: tex(b.c, { repeat, srgb: false }),
    }
  })
}

// ------------------------------------------------------------- ceramic tile
// Corridor = warm 33x33 cream tiles. Bathroom = small white glossy tiles.
export function tileFloor(opts = {}) {
  const {
    cells = 4,
    base = '#e9e2d4',
    grout = '#cfc6b6',
    groutW = 0.035,
    veining = 1,
    gloss = 0.55,
    seed = 17,
    repeat = [1, 1],
  } = opts
  const key = ['tile', cells, base, grout, groutW, veining, gloss, seed, repeat.join(',')].join(':')
  return memo(key, () => {
    const S = 1024
    const { c, ctx } = canvas(S)
    const b = canvas(S)
    const r = canvas(S)
    const cell = S / cells
    const gw = Math.max(2, cell * groutW)
    const rand = rng(seed)

    ctx.fillStyle = grout
    ctx.fillRect(0, 0, S, S)
    b.ctx.fillStyle = '#2a2a2a'
    b.ctx.fillRect(0, 0, S, S)
    r.ctx.fillStyle = '#b4b4b4'
    r.ctx.fillRect(0, 0, S, S)

    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const px = x * cell + gw / 2
        const py = y * cell + gw / 2
        const w = cell - gw
        const shade = (rand() - 0.5) * 0.06
        ctx.save()
        ctx.beginPath()
        ctx.rect(px, py, w, w)
        ctx.clip()
        ctx.fillStyle = base
        ctx.fillRect(px, py, w, w)
        ctx.fillStyle = shade > 0 ? '#ffffff' : '#000000'
        ctx.globalAlpha = Math.abs(shade) * 2.2
        ctx.fillRect(px, py, w, w)
        ctx.globalAlpha = 1
        // faint marbling inside each tile
        for (let v = 0; v < 7 * veining; v++) {
          ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(120,110,95,0.16)'
          ctx.lineWidth = 1 + rand() * 3
          ctx.beginPath()
          let vx = px + rand() * w
          let vy = py + rand() * w
          ctx.moveTo(vx, vy)
          for (let k = 0; k < 5; k++) {
            vx += (rand() - 0.5) * w * 0.5
            vy += (rand() - 0.5) * w * 0.5
            ctx.lineTo(vx, vy)
          }
          ctx.stroke()
        }
        ctx.restore()

        b.ctx.fillStyle = '#e8e8e8'
        b.ctx.fillRect(px, py, w, w)
        r.ctx.fillStyle = 'rgba(0,0,0,' + gloss + ')'
        r.ctx.fillRect(px, py, w, w)
      }
    }
    grain(ctx, S, S, 8, seed + 1)
    return {
      map: tex(c, { repeat }),
      bumpMap: tex(b.c, { repeat, srgb: false }),
      roughnessMap: tex(r.c, { repeat, srgb: false }),
    }
  })
}

// ------------------------------------------------------------ laminate wood
export function laminate(opts = {}) {
  const {
    base = '#d6ad74',
    dark = '#a67c49',
    light = '#e9c999',
    planks = 7,
    seed = 23,
    repeat = [1, 1],
  } = opts
  const key = ['lam', base, dark, light, planks, seed, repeat.join(',')].join(':')
  return memo(key, () => {
    const S = 1024
    const { c, ctx } = canvas(S)
    const b = canvas(S)
    const rand = rng(seed)
    const h = S / planks
    ctx.fillStyle = base
    ctx.fillRect(0, 0, S, S)
    b.ctx.fillStyle = '#d0d0d0'
    b.ctx.fillRect(0, 0, S, S)

    for (let p = 0; p < planks; p++) {
      const y0 = p * h
      const tone = (rand() - 0.5) * 0.14
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, y0, S, h)
      ctx.clip()
      ctx.fillStyle = base
      ctx.fillRect(0, y0, S, h)
      ctx.globalAlpha = Math.abs(tone)
      ctx.fillStyle = tone > 0 ? light : dark
      ctx.fillRect(0, y0, S, h)
      ctx.globalAlpha = 1
      for (let g = 0; g < 46; g++) {
        const yy = y0 + rand() * h
        ctx.strokeStyle =
          rand() > 0.45
            ? 'rgba(110,72,40,' + (0.05 + rand() * 0.14) + ')'
            : 'rgba(255,228,190,' + (0.04 + rand() * 0.1) + ')'
        ctx.lineWidth = 0.8 + rand() * 2.6
        ctx.beginPath()
        let cy = yy
        ctx.moveTo(-10, cy)
        for (let x = 0; x <= S; x += 64) {
          cy += (rand() - 0.5) * 5
          ctx.lineTo(x, cy)
        }
        ctx.stroke()
      }
      if (rand() > 0.55) {
        const kx = rand() * S
        const ky = y0 + h * (0.3 + rand() * 0.4)
        for (let k = 0; k < 5; k++) {
          ctx.strokeStyle = 'rgba(96,60,30,' + (0.16 - k * 0.025) + ')'
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.ellipse(kx, ky, 6 + k * 7, 3 + k * 3.4, 0.4, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
      ctx.restore()
      ctx.strokeStyle = 'rgba(70,45,24,0.4)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, y0)
      ctx.lineTo(S, y0)
      ctx.stroke()
      b.ctx.fillStyle = '#303030'
      b.ctx.fillRect(0, y0 - 1.5, S, 3)
      const jx = (0.15 + rand() * 0.7) * S
      ctx.beginPath()
      ctx.moveTo(jx, y0)
      ctx.lineTo(jx, y0 + h)
      ctx.stroke()
      b.ctx.fillRect(jx - 1.5, y0, 3, h)
    }
    grain(ctx, S, S, 9, seed + 3)
    return {
      map: tex(c, { repeat }),
      bumpMap: tex(b.c, { repeat, srgb: false }),
    }
  })
}

// ------------------------------------------------------------- stained wood
export function wood(opts = {}) {
  const { base = '#5b2f1d', streak = '#3a1c0f', seed = 31, repeat = [1, 1] } = opts
  const key = ['wood', base, streak, seed, repeat.join(',')].join(':')
  return memo(key, () => {
    const S = 512
    const { c, ctx } = canvas(S)
    const rand = rng(seed)
    ctx.fillStyle = base
    ctx.fillRect(0, 0, S, S)
    for (let g = 0; g < 150; g++) {
      const y = rand() * S
      ctx.strokeStyle =
        rand() > 0.5
          ? 'rgba(0,0,0,' + (0.04 + rand() * 0.1) + ')'
          : 'rgba(255,220,180,' + (0.03 + rand() * 0.07) + ')'
      ctx.lineWidth = 0.6 + rand() * 2.4
      ctx.beginPath()
      let cy = y
      ctx.moveTo(-5, cy)
      for (let x = 0; x <= S + 48; x += 48) {
        cy += (rand() - 0.5) * 4
        ctx.lineTo(x, cy)
      }
      ctx.stroke()
    }
    softBlobs(ctx, S, S, { count: 14, seed: seed + 9, color: streak, alpha: 0.08, r: 110 })
    grain(ctx, S, S, 10, seed + 5)
    return { map: tex(c, { repeat }) }
  })
}

// ------------------------------------------------------------------- fabric
export function fabric(opts = {}) {
  const { base = '#8a8a72', seed = 41, weave = 3, repeat = [1, 1] } = opts
  const key = ['fab', base, seed, weave, repeat.join(',')].join(':')
  return memo(key, () => {
    const S = 256
    const { c, ctx } = canvas(S)
    ctx.fillStyle = base
    ctx.fillRect(0, 0, S, S)
    ctx.globalAlpha = 0.07
    for (let i = 0; i < S; i += weave) {
      ctx.fillStyle = i % (weave * 2) === 0 ? '#ffffff' : '#000000'
      ctx.fillRect(i, 0, weave * 0.6, S)
      ctx.fillRect(0, i, S, weave * 0.6)
    }
    ctx.globalAlpha = 1
    grain(ctx, S, S, 16, seed)
    const b = canvas(S)
    b.ctx.fillStyle = '#808080'
    b.ctx.fillRect(0, 0, S, S)
    grain(b.ctx, S, S, 40, seed)
    return { map: tex(c, { repeat }), bumpMap: tex(b.c, { repeat, srgb: false }) }
  })
}

// -------------------------------------------------------------- duvet cover
export function duvet() {
  return memo('duvet', () => {
    const S = 512
    const { c, ctx } = canvas(S)
    ctx.fillStyle = '#f7f2f6'
    ctx.fillRect(0, 0, S, S)
    const rand = rng(77)
    const g = ctx.createLinearGradient(0, 0, 0, S)
    g.addColorStop(0, 'rgba(197,170,214,0.55)')
    g.addColorStop(0.45, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < 34; i++) {
      const x = rand() * S
      const y = rand() * S
      const r = 7 + rand() * 9
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rand() * Math.PI)
      for (let p = 0; p < 5; p++) {
        ctx.fillStyle = 'rgba(214,196,226,' + (0.35 + rand() * 0.25) + ')'
        ctx.beginPath()
        ctx.ellipse(
          Math.cos((p / 5) * 6.28) * r,
          Math.sin((p / 5) * 6.28) * r,
          r * 0.6,
          r * 0.34,
          (p / 5) * 6.28,
          0,
          6.3
        )
        ctx.fill()
      }
      ctx.fillStyle = 'rgba(236,214,160,0.6)'
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.26, 0, 6.3)
      ctx.fill()
      ctx.restore()
    }
    grain(ctx, S, S, 10, 91)
    return { map: tex(c, { repeat: [1.4, 1.4] }) }
  })
}

// ----------------------------------------------------------------- curtains
// Krem zemin üzerine kahve halkalı benekler (ortadaki perde)
export function curtainPolka() {
  return memo('curtainPolka', () => {
    const S = 512
    const { c, ctx } = canvas(S)
    const rand = rng(53)
    ctx.fillStyle = '#e7e0d0'
    ctx.fillRect(0, 0, S, S)
    for (let x = 0; x < S; x += 14) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.03 + rand() * 0.06) + ')'
      ctx.fillRect(x, 0, 7, S)
    }
    const step = 128
    for (let y = 0; y < S; y += step) {
      for (let x = 0; x < S; x += step) {
        const cx = x + step / 2 + ((y / step) % 2 ? step / 2 : 0)
        const cy = y + step / 2
        const r = 22 + rand() * 12
        const tone = rand()
        ctx.fillStyle = tone > 0.5 ? 'rgba(112,84,58,0.9)' : 'rgba(150,128,102,0.85)'
        ctx.beginPath()
        ctx.arc(cx % S, cy, r, 0, 6.3)
        ctx.fill()
        ctx.fillStyle = 'rgba(231,224,208,0.85)'
        ctx.beginPath()
        ctx.arc(cx % S, cy, r * 0.55, 0, 6.3)
        ctx.fill()
      }
    }
    grain(ctx, S, S, 10, 59)
    return { map: tex(c, { repeat: [1, 2] }) }
  })
}

// Gümüş gri, üzerinde minik parıltılar olan yan perdeler
export function curtainGrey() {
  return memo('curtainGrey', () => {
    const S = 512
    const { c, ctx } = canvas(S)
    const rand = rng(61)
    ctx.fillStyle = '#a7adb0'
    ctx.fillRect(0, 0, S, S)
    for (let x = 0; x < S; x += 10) {
      ctx.fillStyle = 'rgba(0,0,0,' + rand() * 0.05 + ')'
      ctx.fillRect(x, 0, 5, S)
    }
    ctx.fillStyle = 'rgba(245,247,250,0.8)'
    for (let y = 0; y < S; y += 22) {
      for (let x = (y / 22) % 2 ? 11 : 0; x < S; x += 22) {
        ctx.beginPath()
        ctx.arc(x + rand() * 2, y + rand() * 2, 2.1, 0, 6.3)
        ctx.fill()
      }
    }
    grain(ctx, S, S, 10, 67)
    return { map: tex(c, { repeat: [1, 2] }) }
  })
}

// Kırlent: krem kumaş üzerine kahve çiçekler
export function floralCushion() {
  return memo('floralCushion', () => {
    const S = 256
    const { c, ctx } = canvas(S)
    const rand = rng(71)
    ctx.fillStyle = '#ece5da'
    ctx.fillRect(0, 0, S, S)
    for (let f = 0; f < 5; f++) {
      const x = 40 + rand() * 176
      const y = 40 + rand() * 176
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rand() * 6.3)
      for (let p = 0; p < 6; p++) {
        ctx.rotate(1.047)
        ctx.fillStyle = p % 2 ? 'rgba(92,62,50,0.9)' : 'rgba(140,100,84,0.9)'
        ctx.beginPath()
        ctx.ellipse(0, 22, 8, 22, 0, 0, 6.3)
        ctx.fill()
      }
      ctx.restore()
    }
    grain(ctx, S, S, 10, 73)
    // yuvarlak kutuların UV'si metre cinsinden, deseni kırlent boyutuna getir
    return { map: tex(c, { repeat: [2.6, 2.6] }) }
  })
}

// --------------------------------------------------- frosted / reeded glass
export function frosted(opts = {}) {
  const { tint = '#dfe6e0' } = opts
  return memo('frost:' + tint, () => {
    const S = 256
    const { c, ctx } = canvas(S)
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, S, S)
    softBlobs(ctx, S, S, { count: 70, seed: 13, color: '#ffffff', alpha: 0.12, r: 26 })
    grain(ctx, S, S, 30, 19)
    const b = canvas(S)
    b.ctx.fillStyle = '#808080'
    b.ctx.fillRect(0, 0, S, S)
    grain(b.ctx, S, S, 70, 19)
    return { map: tex(c), bumpMap: tex(b.c, { srgb: false }) }
  })
}

// --------------------------------------------------------------- framed art
export function skylineArt() {
  return memo('skyline', () => {
    const W = 512
    const H = 360
    const { c, ctx } = canvas(W, H)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#0b1733')
    g.addColorStop(0.55, '#20406e')
    g.addColorStop(1, '#4a2d4a')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    const rand = rng(101)
    ctx.fillStyle = 'rgba(255,245,200,0.9)'
    for (let i = 0; i < 60; i++) ctx.fillRect(rand() * W, rand() * H * 0.45, 1.6, 1.6)
    ctx.beginPath()
    ctx.arc(W * 0.76, H * 0.18, 22, 0, 6.3)
    ctx.fillStyle = 'rgba(255,250,215,0.95)'
    ctx.fill()
    const tones = ['#0d1b30', '#13243f', '#1b3050']
    for (let layer = 0; layer < 3; layer++) {
      const base = H * (0.62 + layer * 0.1)
      let x = 0
      while (x < W) {
        const w = 18 + rand() * 46
        const h = (40 + rand() * 150) * (1 - layer * 0.22)
        ctx.fillStyle = tones[layer]
        ctx.fillRect(x, base - h, w, h + 40)
        if (layer < 2) {
          ctx.fillStyle = 'rgba(255,214,140,0.55)'
          for (let wy = base - h + 8; wy < base; wy += 12) {
            for (let wx = x + 4; wx < x + w - 4; wx += 10) {
              if (rand() > 0.55) ctx.fillRect(wx, wy, 3.4, 5)
            }
          }
        }
        x += w + 4 + rand() * 8
      }
    }
    ctx.fillStyle = 'rgba(10,14,28,0.9)'
    ctx.fillRect(0, H * 0.9, W, H)
    return { map: tex(c, { repeat: [1, 1] }) }
  })
}

export function flowerArt() {
  return memo('flowerArt', () => {
    const W = 360
    const H = 300
    const { c, ctx } = canvas(W, H)
    ctx.fillStyle = '#f3ece0'
    ctx.fillRect(0, 0, W, H)
    const rand = rng(131)
    ctx.strokeStyle = '#4e6b43'
    ctx.lineWidth = 3
    for (let s = 0; s < 6; s++) {
      const x = W * (0.3 + rand() * 0.4)
      ctx.beginPath()
      ctx.moveTo(x, H * 0.95)
      ctx.quadraticCurveTo(
        x + (rand() - 0.5) * 70,
        H * 0.6,
        x + (rand() - 0.5) * 90,
        H * (0.25 + rand() * 0.2)
      )
      ctx.stroke()
    }
    for (let f = 0; f < 9; f++) {
      const x = W * (0.22 + rand() * 0.56)
      const y = H * (0.2 + rand() * 0.42)
      const r = 14 + rand() * 12
      for (let p = 0; p < 6; p++) {
        ctx.fillStyle =
          'rgba(' + (210 + rand() * 40) + ',' + (70 + rand() * 60) + ',' + (90 + rand() * 50) + ',0.9)'
        ctx.beginPath()
        ctx.ellipse(
          x + Math.cos((p / 6) * 6.3) * r * 0.7,
          y + Math.sin((p / 6) * 6.3) * r * 0.7,
          r * 0.52,
          r * 0.3,
          (p / 6) * 6.3,
          0,
          6.3
        )
        ctx.fill()
      }
    }
    grain(ctx, W, H, 14, 137)
    return { map: tex(c, { repeat: [1, 1] }) }
  })
}

export function mountainArt() {
  return memo('mountainArt', () => {
    const W = 420
    const H = 300
    const { c, ctx } = canvas(W, H)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#cfd9df')
    g.addColorStop(1, '#f0e6d2')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    const rand = rng(211)
    const tones = ['rgba(90,110,120,0.55)', 'rgba(70,95,80,0.6)', 'rgba(52,70,55,0.75)']
    for (let l = 0; l < 3; l++) {
      ctx.fillStyle = tones[l]
      ctx.beginPath()
      ctx.moveTo(0, H)
      let y = H * (0.5 + l * 0.12)
      ctx.lineTo(0, y)
      for (let x = 0; x <= W; x += 30) {
        y += (rand() - 0.5) * 40
        ctx.lineTo(x, Math.max(H * 0.3, Math.min(H * 0.85, y)))
      }
      ctx.lineTo(W, H)
      ctx.fill()
    }
    grain(ctx, W, H, 12, 223)
    return { map: tex(c, { repeat: [1, 1] }) }
  })
}

// ---------------------------------------------------------------- tv screen
export function screen(opts = {}) {
  const { on = true } = opts
  return memo('screen:' + on, () => {
    const W = 512
    const H = 300
    const { c, ctx } = canvas(W, H)
    if (!on) {
      ctx.fillStyle = '#14171c'
      ctx.fillRect(0, 0, W, H)
      const g = ctx.createLinearGradient(0, 0, W, H)
      g.addColorStop(0, 'rgba(255,255,255,0.08)')
      g.addColorStop(0.5, 'rgba(255,255,255,0.01)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
    } else {
      const g = ctx.createLinearGradient(0, 0, W, H)
      g.addColorStop(0, '#20344f')
      g.addColorStop(0.5, '#3c6a8f')
      g.addColorStop(1, '#8e5f7d')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      softBlobs(ctx, W, H, { count: 12, seed: 5, color: '#ffd9a8', alpha: 0.2, r: 90 })
    }
    return { map: tex(c, { repeat: [1, 1] }) }
  })
}

// ----------------------------------------------------------- outdoor view
// What you see through the window: the neighbouring block, like in the photos.
export function cityView(night = false) {
  return memo('cityView:' + night, () => {
    const W = 1024
    const H = 512
    const { c, ctx } = canvas(W, H)
    const rand = rng(307)
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    if (night) {
      sky.addColorStop(0, '#0a1326')
      sky.addColorStop(0.6, '#1b2340')
      sky.addColorStop(1, '#2d2a3c')
    } else {
      sky.addColorStop(0, '#9dc3e6')
      sky.addColorStop(0.65, '#cfe2f3')
      sky.addColorStop(1, '#e8edf0')
    }
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)
    if (night) {
      ctx.fillStyle = 'rgba(255,255,230,0.8)'
      for (let i = 0; i < 90; i++) ctx.fillRect(rand() * W, rand() * H * 0.5, 1.5, 1.5)
    }
    // facing apartment block (pink render, like the view in the photos)
    const bx = W * 0.05
    const bw = W * 0.9
    const by = H * 0.12
    ctx.fillStyle = night ? '#4a3a44' : '#e7c9ce'
    ctx.fillRect(bx, by, bw, H - by)
    ctx.fillStyle = night ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)'
    for (let f = 0; f < 6; f++) ctx.fillRect(bx, by + f * ((H - by) / 6), bw, 6)
    for (let f = 0; f < 6; f++) {
      for (let w = 0; w < 7; w++) {
        const wx = bx + 40 + w * (bw / 7)
        const wy = by + 26 + f * ((H - by) / 6)
        const ww = bw / 7 - 46
        const wh = (H - by) / 6 - 52
        const lit = night && rand() > 0.55
        ctx.fillStyle = lit ? 'rgba(255,208,140,0.95)' : night ? '#1b2232' : '#6e8597'
        ctx.fillRect(wx, wy, ww, wh)
        ctx.strokeStyle = night ? '#2a2230' : '#f3e4e6'
        ctx.lineWidth = 5
        ctx.strokeRect(wx, wy, ww, wh)
        // balcony rail
        ctx.strokeStyle = night ? 'rgba(220,220,220,0.25)' : 'rgba(120,120,120,0.5)'
        ctx.lineWidth = 2
        for (let b = 0; b < 8; b++) {
          ctx.beginPath()
          ctx.moveTo(wx + (b * ww) / 8, wy + wh * 0.45)
          ctx.lineTo(wx + (b * ww) / 8, wy + wh)
          ctx.stroke()
        }
      }
    }
    grain(ctx, W, H, 10, 311)
    return { map: tex(c, { repeat: [1, 1] }) }
  })
}

// Koridordaki koyu sepya fotoğraf: kemerli geçit ve ışık çizgileri
export function sepiaArt() {
  return memo('sepiaArt', () => {
    const W = 300
    const H = 420
    const { c, ctx } = canvas(W, H)
    ctx.fillStyle = '#1b1610'
    ctx.fillRect(0, 0, W, H)
    const g = ctx.createRadialGradient(W * 0.55, H * 0.55, 10, W * 0.55, H * 0.55, 220)
    g.addColorStop(0, 'rgba(226,196,150,0.75)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(12,9,6,0.92)'
    for (let i = 0; i < 5; i++) ctx.fillRect(W * (0.08 + i * 0.2), H * 0.1, 22, H * 0.72)
    ctx.fillStyle = 'rgba(240,218,178,0.5)'
    for (let i = 0; i < 9; i++) ctx.fillRect(W * 0.2, H * (0.62 + i * 0.035), W * 0.7, 5)
    ctx.fillStyle = 'rgba(10,8,6,0.95)'
    ctx.beginPath()
    ctx.ellipse(W * 0.5, H * 0.66, 12, 26, 0, 0, 6.3)
    ctx.fill()
    grain(ctx, W, H, 18, 241)
    return { map: tex(c) }
  })
}

// Banyodaki eski tip koy manzarası
export function seaArt() {
  return memo('seaArt', () => {
    const W = 420
    const H = 280
    const { c, ctx } = canvas(W, H)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#d9cdb4')
    g.addColorStop(0.5, '#b9b29a')
    g.addColorStop(1, '#6f6a58')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    const rand = rng(251)
    ctx.fillStyle = 'rgba(70,64,54,0.75)'
    ctx.beginPath()
    ctx.moveTo(0, H * 0.55)
    for (let x = 0; x <= W; x += 24) ctx.lineTo(x, H * (0.46 + rand() * 0.12))
    ctx.lineTo(W, H * 0.62)
    ctx.lineTo(0, H * 0.62)
    ctx.fill()
    ctx.fillStyle = 'rgba(40,36,30,0.8)'
    ctx.fillRect(0, H * 0.86, W, H)
    grain(ctx, W, H, 16, 257)
    return { map: tex(c) }
  })
}

// Lavabo dolabındaki gül çıkartması
export function roseDecal() {
  return memo('roseDecal', () => {
    const W = 200
    const H = 420
    const { c, ctx } = canvas(W, H)
    ctx.fillStyle = '#f4efe3'
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = '#3f4a35'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(W * 0.45, H * 0.96)
    ctx.quadraticCurveTo(W * 0.6, H * 0.6, W * 0.5, H * 0.2)
    ctx.stroke()
    ctx.fillStyle = '#44503a'
    ;[0.72, 0.56, 0.42].forEach((t, i) => {
      ctx.beginPath()
      ctx.ellipse(W * (i % 2 ? 0.72 : 0.3), H * t, 26, 11, i % 2 ? -0.5 : 0.5, 0, 6.3)
      ctx.fill()
    })
    ;[
      [0.5, 0.16, 38],
      [0.74, 0.34, 20],
    ].forEach(([x, y, r]) => {
      ctx.fillStyle = '#8c1420'
      ctx.beginPath()
      ctx.arc(W * x, H * y, r, 0, 6.3)
      ctx.fill()
      ctx.strokeStyle = '#c23a44'
      ctx.lineWidth = 3
      for (let k = 1; k < 4; k++) {
        ctx.beginPath()
        ctx.arc(W * x, H * y, r * (k / 4), k, k + 4)
        ctx.stroke()
      }
    })
    return { map: tex(c) }
  })
}

// Lamba çevresindeki yumuşak ışıma. Kare başına tam ekran bloom hesaplamak
// yerine lambanın üstüne konan tek bir saydam kare.
export function glowSprite() {
  return memo('glowSprite', () => {
    const S = 128
    const { c, ctx } = canvas(S)
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.18, 'rgba(255,255,255,0.55)')
    g.addColorStop(0.5, 'rgba(255,255,255,0.14)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, S, S)
    return { map: tex(c, { aniso: 1 }) }
  })
}

// Hasır örgü: abajur ve sepetler. alphaMap örgü aralıklarını açar.
export function rattan() {
  return memo('rattan', () => {
    const S = 512
    const { c, ctx } = canvas(S)
    const a = canvas(S)
    const rand = rng(401)
    ctx.fillStyle = '#7d5a35'
    ctx.fillRect(0, 0, S, S)
    a.ctx.fillStyle = '#000'
    a.ctx.fillRect(0, 0, S, S)
    const n = 12
    const cell = S / n
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const across = (x + y) % 2 === 0
        const px = x * cell
        const py = y * cell
        const tone = 165 + rand() * 45
        ctx.fillStyle = 'rgb(' + tone + ',' + tone * 0.76 + ',' + tone * 0.48 + ')'
        const inset = cell * 0.14
        if (across) ctx.fillRect(px, py + inset, cell, cell - inset * 2)
        else ctx.fillRect(px + inset, py, cell - inset * 2, cell)
        a.ctx.fillStyle = '#fff'
        if (across) a.ctx.fillRect(px, py + inset, cell, cell - inset * 2)
        else a.ctx.fillRect(px + inset, py, cell - inset * 2, cell)
      }
    }
    grain(ctx, S, S, 14, 403)
    return {
      map: tex(c, { repeat: [7, 4] }),
      alphaMap: tex(a.c, { repeat: [7, 4], srgb: false }),
    }
  })
}

// İri örgü: pouf ve ayak ucu battaniyesi. UV metre cinsinden.
export function knit(hex) {
  return memo('knit:' + hex, () => {
    const S = 256
    const { c, ctx } = canvas(S)
    const b = canvas(S)
    ctx.fillStyle = hex
    ctx.fillRect(0, 0, S, S)
    b.ctx.fillStyle = '#404040'
    b.ctx.fillRect(0, 0, S, S)
    const n = 6
    const cell = S / n
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const cx = (x + (y % 2 ? 0.5 : 0)) * cell
        const cy = (y + 0.5) * cell
        ;[0, S].forEach((wrap) => {
          ctx.fillStyle = 'rgba(255,255,255,0.09)'
          ctx.beginPath()
          ctx.ellipse(cx - wrap, cy, cell * 0.46, cell * 0.36, 0.5, 0, 6.3)
          ctx.fill()
          b.ctx.fillStyle = '#e0e0e0'
          b.ctx.beginPath()
          b.ctx.ellipse(cx - wrap, cy, cell * 0.44, cell * 0.34, 0.5, 0, 6.3)
          b.ctx.fill()
        })
      }
    }
    grain(ctx, S, S, 10, 409)
    return { map: tex(c, { repeat: [5, 5] }), bumpMap: tex(b.c, { repeat: [5, 5], srgb: false }) }
  })
}

// Berber halı: krem zemin, ince koyu baklava
export function rugBerber() {
  return memo('rugBerber', () => {
    const W = 1024
    const H = 720
    const { c, ctx } = canvas(W, H)
    const b = canvas(W, H)
    const rand = rng(419)
    ctx.fillStyle = '#e9e1d3'
    ctx.fillRect(0, 0, W, H)
    b.ctx.fillStyle = '#909090'
    b.ctx.fillRect(0, 0, W, H)
    for (let i = 0; i < 26000; i++) {
      const x = rand() * W
      const y = rand() * H
      const v = rand()
      ctx.fillStyle = v > 0.5 ? 'rgba(255,252,244,0.16)' : 'rgba(150,136,116,0.1)'
      ctx.fillRect(x, y, 2.4, 2.4)
      b.ctx.fillStyle = v > 0.5 ? '#c0c0c0' : '#606060'
      b.ctx.fillRect(x, y, 2.4, 2.4)
    }
    const stepX = W / 4
    const stepY = H / 3
    ctx.strokeStyle = 'rgba(70,60,50,0.72)'
    ctx.lineWidth = 7
    for (let y = -1; y <= 3; y++) {
      for (let x = -1; x <= 4; x++) {
        const cx = x * stepX + (y % 2 ? stepX / 2 : 0)
        const cy = y * stepY + stepY / 2
        ctx.beginPath()
        ctx.moveTo(cx, cy - stepY * 0.62)
        ctx.lineTo(cx + stepX * 0.5, cy)
        ctx.lineTo(cx, cy + stepY * 0.62)
        ctx.lineTo(cx - stepX * 0.5, cy)
        ctx.closePath()
        ctx.stroke()
      }
    }
    return { map: tex(c), bumpMap: tex(b.c, { srgb: false }) }
  })
}

// Baskı tablolar: kemerler, güneş, tek çizgi
export function artArches() {
  return memo('artArches', () => {
    const W = 640
    const H = 440
    const { c, ctx } = canvas(W, H)
    ctx.fillStyle = '#efe6d8'
    ctx.fillRect(0, 0, W, H)
    const arch = (cx, base, r, colors) => {
      colors.forEach((col, i) => {
        const rr = r - i * (r / colors.length)
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.arc(cx, base - rr, rr, Math.PI, 0)
        ctx.lineTo(cx + rr, base)
        ctx.lineTo(cx - rr, base)
        ctx.closePath()
        ctx.fill()
      })
    }
    ctx.fillStyle = '#d9a48c'
    ctx.beginPath()
    ctx.arc(W * 0.72, H * 0.27, 62, 0, 6.3)
    ctx.fill()
    arch(W * 0.34, H * 0.92, 190, ['#b9745a', '#e6c3ab', '#7f8f7c', '#efe6d8'])
    arch(W * 0.72, H * 0.92, 132, ['#7f8f7c', '#efe6d8', '#c98f77', '#e6c3ab'])
    ctx.fillStyle = '#6d7a69'
    ctx.fillRect(0, H * 0.92, W, H)
    grain(ctx, W, H, 12, 421)
    return { map: tex(c) }
  })
}

export function artSun() {
  return memo('artSun', () => {
    const W = 400
    const H = 520
    const { c, ctx } = canvas(W, H)
    ctx.fillStyle = '#f0e7da'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#c98a6e'
    ctx.beginPath()
    ctx.arc(W * 0.5, H * 0.38, 92, 0, 6.3)
    ctx.fill()
    ;['#8d9b87', '#6f7f6c', '#b9745a'].forEach((col, i) => {
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.moveTo(0, H)
      ctx.lineTo(0, H * (0.62 + i * 0.09))
      ctx.quadraticCurveTo(W * (0.3 + i * 0.16), H * (0.46 + i * 0.1), W, H * (0.66 + i * 0.08))
      ctx.lineTo(W, H)
      ctx.fill()
    })
    grain(ctx, W, H, 12, 431)
    return { map: tex(c) }
  })
}

// Tek çizgi: iç içe geçmiş iki kalp
export function artLine() {
  return memo('artLine', () => {
    const W = 400
    const H = 520
    const { c, ctx } = canvas(W, H)
    ctx.fillStyle = '#f4eee3'
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = '#2d2925'
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    const heart = (cx, cy, s) => {
      ctx.beginPath()
      ctx.moveTo(cx, cy + s)
      ctx.bezierCurveTo(cx - s * 1.5, cy + s * 0.1, cx - s * 1.1, cy - s * 1.1, cx, cy - s * 0.3)
      ctx.bezierCurveTo(cx + s * 1.1, cy - s * 1.1, cx + s * 1.5, cy + s * 0.1, cx, cy + s)
      ctx.stroke()
    }
    heart(W * 0.42, H * 0.46, 92)
    heart(W * 0.58, H * 0.54, 92)
    ctx.beginPath()
    ctx.moveTo(30, H * 0.86)
    ctx.quadraticCurveTo(W * 0.3, H * 0.76, W * 0.5, H * 0.72)
    ctx.stroke()
    return { map: tex(c) }
  })
}

// Yatak başının arkasından duvara vuran yumuşak ışık
export function haloStrip() {
  return memo('haloStrip', () => {
    const W = 512
    const H = 128
    const { c, ctx } = canvas(W, H)
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    const img = ctx.getImageData(0, 0, W, H)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const fy = 1 - y / (H - 1)
        const v = Math.pow(1 - fy, 2.4)
        const edge = Math.min(1, Math.min(x, W - 1 - x) / (W * 0.14))
        const k = v * edge * 255
        const i = (y * W + x) * 4
        img.data[i] = k
        img.data[i + 1] = k * 0.82
        img.data[i + 2] = k * 0.58
      }
    }
    ctx.putImageData(img, 0, 0)
    const map = tex(c, { aniso: 2 })
    // tekrar ederse alt kenarın parlaklığı üst kenarda ince çizgi yapıyor
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
    return { map }
  })
}

// Delikli pano yüzeyi
export function pegHoles(hex) {
  return memo('pegHoles:' + hex, () => {
    const S = 512
    const { c, ctx } = canvas(S)
    ctx.fillStyle = hex
    ctx.fillRect(0, 0, S, S)
    ctx.fillStyle = 'rgba(30,34,30,0.55)'
    const step = 26
    for (let y = step / 2; y < S; y += step) {
      for (let x = step / 2; x < S; x += step) {
        ctx.beginPath()
        ctx.arc(x, y, 3.6, 0, 6.3)
        ctx.fill()
      }
    }
    grain(ctx, S, S, 8, 503)
    return { map: tex(c, { repeat: [1, 1] }) }
  })
}

// Mantar pano: haftalık plan, yapışkan notlar, fotoğraflar
export function planBoard() {
  return memo('planBoard', () => {
    const W = 800
    const H = 600
    const { c, ctx } = canvas(W, H)
    const rand = rng(509)
    ctx.fillStyle = '#b48b5b'
    ctx.fillRect(0, 0, W, H)
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(90,60,30,0.28)' : 'rgba(230,196,150,0.26)'
      ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 3, 1 + rand() * 3)
    }
    // haftalık plan
    ctx.fillStyle = '#f6f1e6'
    ctx.fillRect(34, 34, 400, 300)
    ctx.fillStyle = '#7f8f7c'
    ctx.fillRect(34, 34, 400, 42)
    ctx.strokeStyle = 'rgba(70,64,56,0.4)'
    ctx.lineWidth = 2
    for (let i = 1; i < 7; i++) {
      ctx.beginPath()
      ctx.moveTo(34 + (i * 400) / 7, 76)
      ctx.lineTo(34 + (i * 400) / 7, 334)
      ctx.stroke()
    }
    for (let i = 1; i < 5; i++) {
      ctx.beginPath()
      ctx.moveTo(34, 76 + (i * 258) / 5)
      ctx.lineTo(434, 76 + (i * 258) / 5)
      ctx.stroke()
    }
    for (let i = 0; i < 16; i++) {
      const cx = Math.floor(rand() * 7)
      const cy = Math.floor(rand() * 5)
      ctx.fillStyle = ['#d9a48c', '#b9c8b4', '#e7c98f'][i % 3]
      ctx.fillRect(38 + (cx * 400) / 7, 80 + (cy * 258) / 5, 48, 18)
    }
    // yapışkan notlar
    const note = (x, y, col, r) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(r)
      ctx.fillStyle = 'rgba(40,30,20,0.25)'
      ctx.fillRect(5, 6, 120, 120)
      ctx.fillStyle = col
      ctx.fillRect(0, 0, 120, 120)
      ctx.fillStyle = 'rgba(50,44,38,0.6)'
      for (let i = 0; i < 5; i++) ctx.fillRect(14, 22 + i * 18, 60 + rand() * 34, 3)
      ctx.restore()
    }
    note(476, 46, '#f0dd8f', -0.05)
    note(624, 70, '#efc2ae', 0.06)
    note(60, 378, '#bfd0b8', 0.04)
    // fotoğraflar
    const photo = (x, y, r, a, b) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(r)
      ctx.fillStyle = 'rgba(40,30,20,0.25)'
      ctx.fillRect(5, 6, 132, 158)
      ctx.fillStyle = '#fbf7ee'
      ctx.fillRect(0, 0, 132, 158)
      const g = ctx.createLinearGradient(0, 8, 0, 124)
      g.addColorStop(0, a)
      g.addColorStop(1, b)
      ctx.fillStyle = g
      ctx.fillRect(8, 8, 116, 116)
      ctx.fillStyle = 'rgba(255,245,230,0.8)'
      ctx.beginPath()
      ctx.arc(52, 74, 16, 0, 6.3)
      ctx.arc(82, 74, 16, 0, 6.3)
      ctx.fill()
      ctx.restore()
    }
    photo(226, 372, -0.05, '#e9b89c', '#7f8f7c')
    photo(392, 356, 0.05, '#c9d6de', '#b9745a')
    photo(570, 330, -0.03, '#f0d9a8', '#8b6f56')
    // raptiyeler
    ;[
      [536, 52],
      [684, 76],
      [120, 384],
      [292, 376],
      [458, 360],
      [636, 334],
      [234, 40],
    ].forEach(([x, y], i) => {
      ctx.fillStyle = ['#b9745a', '#3f4a47', '#c9a25a'][i % 3]
      ctx.beginPath()
      ctx.arc(x, y, 8, 0, 6.3)
      ctx.fill()
    })
    return { map: tex(c) }
  })
}

// ---------------------------------------------------------------- photo map
// Stüdyodaki fotoğraflar. `ref` düz bir url ya da kayıtlı dosya için "asset:<id>".
export function fromImage(ref, opts = {}) {
  const { repeat = [1, 1] } = opts
  const t = new THREE.Texture()
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat[0], repeat[1])
  t.anisotropy = 8
  const url = String(ref || '').startsWith('asset:') ? imageUrl(ref.slice(6)) : Promise.resolve(ref)
  url
    .then((u) => {
      if (!u) return
      new THREE.ImageLoader().load(u, (img) => {
        t.image = img
        t.needsUpdate = true
      })
    })
    .catch((e) => console.warn('[odamız] görsel yüklenemedi:', ref, e))
  return t
}
