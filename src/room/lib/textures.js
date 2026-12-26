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
        for (let v = 0; v < 6 * veining; v++) {
          const vx = px + rand() * w
          const vy = py + rand() * w
          const vr = w * (0.18 + rand() * 0.34)
          const light = rand() > 0.5
          const a = light ? 0.2 : 0.1
          const rgb = light ? '255,255,255' : '120,100,70'
          const cloud = ctx.createRadialGradient(vx, vy, 0, vx, vy, vr)
          cloud.addColorStop(0, 'rgba(' + rgb + ',' + a + ')')
          cloud.addColorStop(1, 'rgba(' + rgb + ',0)')
          ctx.fillStyle = cloud
          ctx.fillRect(px, py, w, w)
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

// Banyo duvarı: 15 cm beyaz parlak fayans. Yer yer dört fayansa yayılan kabartma
// baklava deseni var; ışık vurunca belli belirsiz görünüyor.
export function wallTiles() {
  return memo('wallTiles', () => {
    const S = 1024
    const cells = 6
    const cell = S / cells
    const gw = 3
    const { c, ctx } = canvas(S)
    const b = canvas(S)
    const r = canvas(S)
    const rand = rng(67)
    ctx.fillStyle = '#c3baa8'
    ctx.fillRect(0, 0, S, S)
    b.ctx.fillStyle = '#303030'
    b.ctx.fillRect(0, 0, S, S)
    r.ctx.fillStyle = '#c8c8c8'
    r.ctx.fillRect(0, 0, S, S)
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const px = x * cell + gw / 2
        const py = y * cell + gw / 2
        const w = cell - gw
        const v = Math.round((rand() - 0.5) * 7)
        ctx.fillStyle = 'rgb(' + (243 + v) + ',' + (241 + v) + ',' + (235 + v) + ')'
        ctx.fillRect(px, py, w, w)
        b.ctx.fillStyle = '#e0e0e0'
        b.ctx.fillRect(px, py, w, w)
        r.ctx.fillStyle = '#3a3a3a'
        r.ctx.fillRect(px, py, w, w)
      }
    }
    // kabartma baklava: 2x2 fayansın ortasında iç içe kareler
    const cx = cell * 3
    const cy = cell * 3
    for (let k = 0; k < 4; k++) {
      const R = cell * (0.96 - k * 0.17)
      const path = (g) => {
        g.beginPath()
        g.moveTo(cx, cy - R)
        g.lineTo(cx + R, cy)
        g.lineTo(cx, cy + R)
        g.lineTo(cx - R, cy)
        g.closePath()
        g.stroke()
      }
      ctx.strokeStyle = 'rgba(150,140,122,0.2)'
      ctx.lineWidth = 3
      path(ctx)
      b.ctx.strokeStyle = '#8c8c8c'
      b.ctx.lineWidth = 6
      path(b.ctx)
    }
    grain(ctx, S, S, 5, 68)
    return {
      map: tex(c),
      bumpMap: tex(b.c, { srgb: false }),
      roughnessMap: tex(r.c, { srgb: false }),
    }
  })
}

// ------------------------------------------------------------ laminate wood
export function laminate(opts = {}) {
  const { planks = 7, seed = 23 } = opts
  return memo('lam:' + planks + ':' + seed, () => {
    // 2,8 m x 1,4 m'lik parça: ton farkı olan meşe tahtalar, uzun damarlar
    const W = 2048
    const H = 1024
    const { c, ctx } = canvas(W, H)
    const b = canvas(W, H)
    const rand = rng(seed)
    const h = H / planks
    const tones = ['#b68d60', '#b2895c', '#ba9165', '#ae8559', '#b88f63', '#b48b5f', '#bd956a']
    b.ctx.fillStyle = '#d0d0d0'
    b.ctx.fillRect(0, 0, W, H)
    const board = (x0, x1, y0, tone) => {
      ctx.save()
      ctx.beginPath()
      ctx.rect(x0, y0, x1 - x0, h)
      ctx.clip()
      ctx.fillStyle = tone
      ctx.fillRect(x0, y0, x1 - x0, h)
      for (let g = 0; g < 70; g++) {
        const light = rand() > 0.62
        ctx.strokeStyle = light
          ? 'rgba(236,208,168,' + (0.05 + rand() * 0.1) + ')'
          : 'rgba(92,58,30,' + (0.03 + rand() * 0.1) + ')'
        ctx.lineWidth = 0.7 + rand() * 1.9
        ctx.beginPath()
        let y = y0 + rand() * h
        ctx.moveTo(x0, y)
        for (let x = x0; x <= x1 + 90; x += 90) {
          y += (rand() - 0.5) * 4
          ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      // meşenin alev deseni: iç içe uzun kemerler
      if (rand() > 0.35) {
        const cx = x0 + rand() * (x1 - x0)
        const cy = y0 + h * (0.35 + rand() * 0.3)
        const n = 6 + Math.floor(rand() * 5)
        for (let k = 0; k < n; k++) {
          ctx.strokeStyle = 'rgba(96,60,32,' + (0.2 - k * 0.013) + ')'
          ctx.lineWidth = 1.2 + rand() * 1.4
          ctx.beginPath()
          ctx.ellipse(cx, cy, 40 + k * 46, 4 + k * 6.4, (rand() - 0.5) * 0.015, 0, 6.3)
          ctx.stroke()
        }
        if (rand() > 0.55) {
          ctx.fillStyle = 'rgba(74,44,22,0.4)'
          ctx.beginPath()
          ctx.ellipse(cx, cy, 9, 4, 0, 0, 6.3)
          ctx.fill()
        }
      }
      ctx.restore()
      ctx.fillStyle = 'rgba(72,46,24,0.3)'
      ctx.fillRect(x0 - 1, y0, 2, h)
      b.ctx.fillStyle = '#303030'
      b.ctx.fillRect(x0 - 1.5, y0, 3, h)
    }
    for (let p = 0; p < planks; p++) {
      const y0 = p * h
      const off = (0.1 + rand() * 0.8) * W * 0.5
      const t = () => tones[Math.floor(rand() * tones.length)]
      const edge = t()
      board(0, off, y0, edge)
      board(off, off + W / 2, y0, t())
      board(off + W / 2, W, y0, edge)
      ctx.fillStyle = 'rgba(72,46,24,0.32)'
      ctx.fillRect(0, y0 - 1, W, 2)
      b.ctx.fillStyle = '#303030'
      b.ctx.fillRect(0, y0 - 1.5, W, 3)
    }
    grain(ctx, W, H, 9, seed + 3)
    return { map: tex(c), bumpMap: tex(b.c, { srgb: false }) }
  })
}

// ------------------------------------------------------------- stained wood
export function wood(opts = {}) {
  const { base = '#5b2f1d', streak = '#3a1c0f', seed = 31, vertical = false, repeat = [1, 1] } = opts
  const key = ['wood', base, streak, seed, vertical, repeat.join(',')].join(':')
  return memo(key, () => {
    const S = 512
    const { c, ctx } = canvas(S)
    const rand = rng(seed)
    if (vertical) {
      ctx.translate(S, 0)
      ctx.rotate(Math.PI / 2)
    }
    ctx.fillStyle = base
    ctx.fillRect(0, 0, S, S)
    for (let g = 0; g < 190; g++) {
      const y = rand() * S
      ctx.strokeStyle =
        rand() > 0.42
          ? 'rgba(20,6,0,' + (0.03 + rand() * 0.07) + ')'
          : 'rgba(255,205,160,' + (0.015 + rand() * 0.04) + ')'
      ctx.lineWidth = 0.6 + rand() * 1.8
      ctx.beginPath()
      let cy = y
      ctx.moveTo(-5, cy)
      for (let x = 0; x <= S + 48; x += 48) {
        cy += (rand() - 0.5) * 3
        ctx.lineTo(x, cy)
      }
      ctx.stroke()
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    softBlobs(ctx, S, S, { count: 12, seed: seed + 9, color: streak, alpha: 0.1, r: 150 })
    grain(ctx, S, S, 8, seed + 5)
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
    // 1 m x 1 m: beyaz-lila zemin, yeşil yapraklı soluk lila çiçekler
    const S = 1024
    const { c, ctx } = canvas(S)
    const rand = rng(77)
    ctx.fillStyle = '#efe8ee'
    ctx.fillRect(0, 0, S, S)
    softBlobs(ctx, S, S, { count: 26, seed: 78, color: '#c9b2d6', alpha: 0.22, r: 170 })
    for (let i = 0; i < 26; i++) {
      const x = 60 + rand() * (S - 120)
      const y = 60 + rand() * (S - 120)
      const r = 11 + rand() * 13
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rand() * 6.3)
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = 'rgba(150,172,132,' + (0.3 + rand() * 0.2) + ')'
        ctx.beginPath()
        ctx.ellipse(r * 1.5, (k - 1) * r * 0.7, r * 0.9, r * 0.24, (k - 1) * 0.5, 0, 6.3)
        ctx.fill()
      }
      for (let p = 0; p < 6; p++) {
        ctx.fillStyle = 'rgba(' + (176 + rand() * 24) + ',' + (146 + rand() * 24) + ',198,0.5)'
        ctx.beginPath()
        ctx.ellipse(Math.cos(p * 1.047) * r * 0.7, Math.sin(p * 1.047) * r * 0.7, r * 0.56, r * 0.32, p * 1.047, 0, 6.3)
        ctx.fill()
      }
      ctx.fillStyle = 'rgba(238,220,168,0.8)'
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.24, 0, 6.3)
      ctx.fill()
      ctx.restore()
    }
    grain(ctx, S, S, 8, 91)
    return { map: tex(c) }
  })
}

// ----------------------------------------------------------------- curtains
// Krem zemin üzerine kahve halkalı benekler (ortadaki perde)
export function curtainPolka() {
  return memo('curtainPolka', () => {
    // 36 cm'lik parça; dört sütun, kahve / bej / gri benekler
    const S = 512
    const { c, ctx } = canvas(S)
    const rand = rng(53)
    ctx.fillStyle = '#e6e1d5'
    ctx.fillRect(0, 0, S, S)
    for (let x = 0; x < S; x += 6) {
      ctx.fillStyle = 'rgba(120,110,92,' + rand() * 0.05 + ')'
      ctx.fillRect(x, 0, 3, S)
    }
    const tones = ['#6d5441', '#a8967c', '#8d8c88', '#5b4a3e', '#b9ab94']
    const step = 128
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const cx = i * step + step / 2
        const cy = j * step + (i % 2 ? step * 0.75 : step * 0.25)
        const r = 27 + rand() * 9
        const tone = tones[Math.floor(rand() * tones.length)]
        ctx.fillStyle = tone
        ctx.globalAlpha = 0.9
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, 6.3)
        ctx.fill()
        ctx.globalAlpha = 1
        if (rand() > 0.6) {
          ctx.strokeStyle = 'rgba(230,225,213,0.8)'
          ctx.lineWidth = 5
          ctx.beginPath()
          ctx.arc(cx, cy, r * 0.62, 0, 6.3)
          ctx.stroke()
        }
      }
    }
    grain(ctx, S, S, 9, 59)
    return { map: tex(c, { repeat: [1.7, 6.5] }) }
  })
}

// Gümüş gri, üzerinde minik parıltılar olan yan perdeler
export function curtainGrey() {
  return memo('curtainGrey', () => {
    const S = 512
    const { c, ctx } = canvas(S)
    const rand = rng(61)
    ctx.fillStyle = '#8f969a'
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
    const S = 512
    const { c, ctx } = canvas(S)
    const rand = rng(71)
    ctx.fillStyle = '#e4dcd0'
    ctx.fillRect(0, 0, S, S)
    const flower = (x, y, r) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rand() * 6.3)
      for (let p = 0; p < 8; p++) {
        ctx.rotate(0.785)
        ctx.fillStyle = p % 2 ? 'rgba(70,46,38,0.88)' : 'rgba(128,96,80,0.82)'
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(r * 0.3, r * 0.5, 0, r)
        ctx.quadraticCurveTo(-r * 0.3, r * 0.5, 0, 0)
        ctx.fill()
      }
      ctx.fillStyle = '#d9cbb6'
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.13, 0, 6.3)
      ctx.fill()
      ctx.restore()
    }
    ;[
      [140, 150],
      [350, 110],
      [250, 290],
      [110, 380],
      [400, 350],
      [270, 455],
      [455, 215],
      [40, 250],
    ].forEach(([x, y], i) => {
      ctx.strokeStyle = 'rgba(88,64,50,0.7)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 40 - rand() * 80, y + 60, x + 60 - rand() * 120, y + 110)
      ctx.stroke()
      flower(x, y, (i % 3 ? 44 : 60) + rand() * 14)
    })
    grain(ctx, S, S, 12, 73)
    return { map: tex(c) }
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
    // Suya yansıyan mavi-turkuaz şehir silüeti
    const W = 768
    const H = 540
    const { c, ctx } = canvas(W, H)
    const rand = rng(101)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#3f7f9f')
    g.addColorStop(0.4, '#86b8c0')
    g.addColorStop(0.62, '#b7b7a4')
    g.addColorStop(0.7, '#3d5a6c')
    g.addColorStop(1, '#1c3547')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    softBlobs(ctx, W, H * 0.6, { count: 22, seed: 104, color: '#e6ecdf', alpha: 0.16, r: 120 })
    ctx.fillStyle = 'rgba(252,248,226,0.95)'
    ctx.beginPath()
    ctx.arc(W * 0.6, H * 0.13, 17, 0, 6.3)
    ctx.fill()
    const water = H * 0.7
    const tones = ['#7397a6', '#4d7084', '#304f63']
    tones.forEach((tone, layer) => {
      let x = -10
      while (x < W) {
        const w = 18 + rand() * 40
        const peak = Math.exp(-Math.pow((x / W - 0.42) / 0.33, 2))
        const h = (50 + rand() * 130 + peak * 130) * (1 - layer * 0.24)
        ctx.fillStyle = tone
        ctx.fillRect(x, water - h, w, h)
        if (rand() > 0.6) ctx.fillRect(x + w * 0.42, water - h - 26, w * 0.14, 26)
        // sudaki yansıma
        ctx.globalAlpha = 0.35
        ctx.fillRect(x, water, w, h * 0.42)
        ctx.globalAlpha = 1
        for (let wy = water - h + 7; wy < water - 5; wy += 9) {
          for (let wx = x + 3; wx < x + w - 4; wx += 7) {
            if (rand() > 0.66) {
              ctx.fillStyle = rand() > 0.3 ? 'rgba(255,226,160,0.72)' : 'rgba(214,240,246,0.6)'
              ctx.fillRect(wx, wy, 3, 4)
            }
          }
        }
        x += w + rand() * 7
      }
    })
    for (let i = 0; i < 240; i++) {
      const y = water + 6 + rand() * (H - water - 10)
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,214,140,0.3)' : 'rgba(170,214,224,0.28)'
      ctx.fillRect(rand() * W, y, 8 + rand() * 30, 1.8)
    }
    grain(ctx, W, H, 14, 105)
    return { map: tex(c) }
  })
}

export function flowerArt() {
  return memo('flowerArt', () => {
    // Gri-yeşil fonda kırmızı-turuncu gelincikler
    const W = 480
    const H = 320
    const { c, ctx } = canvas(W, H)
    const rand = rng(131)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#c2cab8')
    g.addColorStop(1, '#8c9a80')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    softBlobs(ctx, W, H, { count: 30, seed: 132, color: '#5f7355', alpha: 0.14, r: 80 })
    for (let i = 0; i < 90; i++) {
      const x = rand() * W
      ctx.strokeStyle = 'rgba(66,88,54,' + (0.2 + rand() * 0.4) + ')'
      ctx.lineWidth = 1 + rand() * 2
      ctx.beginPath()
      ctx.moveTo(x, H)
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 30, H * 0.8, x + (rand() - 0.5) * 70, H * (0.5 + rand() * 0.35))
      ctx.stroke()
    }
    const poppies = Array.from({ length: 11 }, () => [W * (0.12 + rand() * 0.76), H * (0.24 + rand() * 0.44)])
    poppies.forEach(([x, y]) => {
      ctx.strokeStyle = 'rgba(58,82,48,0.85)'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 30, (y + H) / 2, x + (rand() - 0.5) * 50, H)
      ctx.stroke()
      const r = 15 + rand() * 15
      for (let p = 0; p < 5; p++) {
        ctx.fillStyle = 'rgba(' + (188 + rand() * 40) + ',' + (54 + rand() * 60) + ',' + (30 + rand() * 30) + ',0.86)'
        ctx.beginPath()
        ctx.ellipse(x + Math.cos(p * 1.26) * r * 0.45, y + Math.sin(p * 1.26) * r * 0.34, r * 0.66, r * 0.48, p * 1.26, 0, 6.3)
        ctx.fill()
      }
      ctx.fillStyle = 'rgba(40,24,22,0.85)'
      ctx.beginPath()
      ctx.arc(x, y, r * 0.2, 0, 6.3)
      ctx.fill()
    })
    grain(ctx, W, H, 16, 137)
    return { map: tex(c) }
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
    // Karşı apartman: pembemsi sıva, beyaz çerçeveli demirli pencereler
    const W = 1536
    const H = 960
    const { c, ctx } = canvas(W, H)
    const rand = rng(night ? 303 : 302)
    ctx.fillStyle = night ? '#1b1a26' : '#d9c3c6'
    ctx.fillRect(0, 0, W, H)
    softBlobs(ctx, W, H, { count: 40, seed: 304, color: night ? '#000000' : '#9a8286', alpha: 0.1, r: 220 })
    const fh = 240 // kat yüksekliği
    for (let y = -40, f = 0; y < H; y += fh, f++) {
      ctx.fillStyle = night ? '#26242f' : '#ece4e0'
      ctx.fillRect(0, y + fh - 34, W, 34)
      ctx.fillStyle = 'rgba(0,0,0,0.16)'
      ctx.fillRect(0, y + fh, W, 5)
      for (let x = 60, k = 0; x < W; x += 250, k++) {
        const balcony = (k + f) % 4 === 1
        const w = balcony ? 190 : 124
        const h = 128
        const wy = y + 48
        ctx.fillStyle = night ? '#34323e' : '#f3f0ec'
        ctx.fillRect(x - 9, wy - 9, w + 18, h + 18)
        const lit = night && rand() > 0.55
        const g = ctx.createLinearGradient(0, wy, 0, wy + h)
        if (night) {
          g.addColorStop(0, lit ? '#ffd58c' : '#10131c')
          g.addColorStop(1, lit ? '#d99a4e' : '#0b0d14')
        } else {
          g.addColorStop(0, '#6f8291')
          g.addColorStop(1, '#36424d')
        }
        ctx.fillStyle = g
        ctx.fillRect(x, wy, w, h)
        // tül perde
        if (!night || lit) {
          ctx.fillStyle = night ? 'rgba(255,240,214,0.35)' : 'rgba(232,236,238,0.5)'
          ctx.fillRect(x, wy, w * (0.25 + rand() * 0.4), h)
        }
        ctx.fillStyle = night ? '#34323e' : '#f3f0ec'
        for (let m = 1; m < (balcony ? 3 : 2); m++) ctx.fillRect(x + (w * m) / (balcony ? 3 : 2) - 4, wy, 8, h)
        ctx.strokeStyle = night ? 'rgba(10,10,14,0.8)' : 'rgba(250,250,250,0.75)'
        ctx.lineWidth = 2.4
        for (let b = 0; b <= w; b += 15) {
          ctx.beginPath()
          ctx.moveTo(x + b, wy + h * 0.52)
          ctx.lineTo(x + b, wy + h + 4)
          ctx.stroke()
        }
        ctx.strokeRect(x, wy + h * 0.52, w, h * 0.48 + 4)
        ctx.fillStyle = 'rgba(0,0,0,0.13)'
        ctx.fillRect(x - 12, wy + h + 9, w + 24, 7)
      }
    }
    grain(ctx, W, H, 12, 305)
    return { map: tex(c) }
  })
}

// Koridordaki koyu sepya fotoğraf: kemerli geçit ve ışık çizgileri
export function sepiaArt() {
  return memo('sepiaArt', () => {
    const W = 300
    const H = 460
    const { c, ctx } = canvas(W, H)
    const poly = (fill, ...pts) => {
      ctx.fillStyle = fill
      ctx.beginPath()
      pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * W, y * H))
      ctx.fill()
    }
    // kaçış noktası (.42,.5): tavan, iki duvar, zemin
    ctx.fillStyle = '#14101a'
    ctx.fillRect(0, 0, W, H)
    const sky = ctx.createLinearGradient(0, 0, W * 0.4, H * 0.45)
    sky.addColorStop(0, '#3f2f3a')
    sky.addColorStop(1, '#a5806f')
    poly(sky, [0, 0], [1, 0], [0.5, 0.42], [0.34, 0.42], [0, 0.2])
    poly('#3b2b33', [0, 0.2], [0.34, 0.42], [0.34, 0.6], [0, 0.82])
    poly('#4a3636', [1, 0], [0.5, 0.42], [0.5, 0.6], [1, 0.72])
    poly('#0d0a11', [0.34, 0.42], [0.5, 0.42], [0.5, 0.6], [0.34, 0.6])
    for (let i = 0; i < 7; i++) {
      const t = i / 7
      const x = 0.52 + 0.46 * t * t
      poly('rgba(16,11,15,0.75)', [x, 0.42 - 0.4 * t * t], [x + 0.02 + 0.04 * t, 0.4 - 0.4 * t * t], [x + 0.02 + 0.04 * t, 0.62 + 0.1 * t], [x, 0.61 + 0.1 * t])
    }
    // sütun aralarından yere düşen ışık
    for (let i = 0; i < 6; i++) {
      const y = 0.6 + i * 0.028 + i * i * 0.004
      const k = 1 + i * 0.35
      poly('rgba(238,214,190,0.86)', [0.3 - i * 0.03, y + 0.012 * k], [0.62 + i * 0.05, y - 0.012 * k], [0.72 + i * 0.05, y - 0.004 * k], [0.36 - i * 0.03, y + 0.022 * k])
    }
    poly('rgba(238,214,190,0.5)', [0.25, 0.97], [0.8, 0.9], [1, 0.93], [0.5, 1])
    ctx.fillStyle = '#0a070c'
    ctx.beginPath()
    ctx.ellipse(W * 0.47, H * 0.57, 9, 24, 0, 0, 6.3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(226,206,196,0.7)'
    ctx.lineWidth = 3
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3)
    grain(ctx, W, H, 16, 241)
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
    const W = 256
    const H = 768
    const { c, ctx } = canvas(W, H)
    const rand = rng(409)
    ctx.fillStyle = '#f1ecdf'
    ctx.fillRect(0, 0, W, H)
    const stem = (pts) => {
      ctx.strokeStyle = '#3f4a35'
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(...pts[0])
      ctx.bezierCurveTo(...pts[1], ...pts[2], ...pts[3])
      ctx.stroke()
    }
    const leaf = (x, y, a, r) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(a)
      ctx.fillStyle = rand() > 0.5 ? '#44503a' : '#5b684b'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(r * 0.5, -r * 0.45, r, 0)
      ctx.quadraticCurveTo(r * 0.5, r * 0.45, 0, 0)
      ctx.fill()
      ctx.restore()
    }
    const rose = (x, y, r) => {
      for (let ring = 0; ring < 4; ring++) {
        const n = 7 - ring
        const rr = r * (1 - ring * 0.24)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + ring * 0.6
          const v = 118 + ring * 16 + rand() * 34
          ctx.fillStyle = 'rgb(' + v + ',' + (18 + ring * 5 + rand() * 14) + ',' + (30 + rand() * 12) + ')'
          ctx.beginPath()
          ctx.ellipse(x + Math.cos(a) * rr * 0.52, y + Math.sin(a) * rr * 0.46, rr * 0.54, rr * 0.4, a, 0, 6.3)
          ctx.fill()
        }
      }
      ctx.strokeStyle = 'rgba(66,6,14,0.7)'
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let t = 0; t < 11; t += 0.3) ctx.lineTo(x + Math.cos(t) * t * r * 0.03, y + Math.sin(t) * t * r * 0.027)
      ctx.stroke()
    }
    stem([[118, 700], [96, 560], [150, 420], [140, 250]])
    stem([[116, 600], [130, 540], [180, 520], [196, 450]])
    ;[
      [112, 640, 2.6, 58],
      [106, 590, -0.4, 60],
      [118, 500, 3.5, 64],
      [128, 440, -0.7, 58],
      [138, 360, 3.0, 54],
      [172, 520, 0.5, 46],
      [142, 310, -0.3, 44],
    ].forEach((l) => leaf(...l))
    rose(140, 220, 56)
    rose(198, 430, 34)
    return { map: tex(c) }
  })
}

// Lamba çevresindeki yumuşak ışıma. Kare başına tam ekran bloom hesaplamak
// yerine lambanın üstüne konan tek bir saydam kare.
// Duşakabin camındaki dört süs: tarak kabuğu, iki sarmal kabuk, mercan
export function shellDecals() {
  return memo('shellDecals', () => {
    const S = 256
    const { c, ctx } = canvas(S * 4, S)
    const rand = rng(97)
    const fan = (x, y, r, spread, ribs, a, b) => {
      for (let i = 0; i < ribs; i++) {
        const t = -Math.PI / 2 - spread / 2 + (spread * i) / (ribs - 1)
        ctx.fillStyle = i % 2 ? a : b
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.ellipse(x + Math.cos(t) * r * 0.55, y + Math.sin(t) * r * 0.55, r * 0.5, r * 0.12, t, 0, 6.3)
        ctx.fill()
      }
    }
    fan(S * 0.5, S * 0.82, S * 0.68, 2.5, 13, '#c98a4e', '#e6b67c')
    ;[
      [1.5, '#c06a2e', '#f0c89a'],
      [2.5, '#b98d78', '#ead9cb'],
    ].forEach(([cx, a, b]) => {
      for (let i = 0; i < 9; i++) {
        const k = 1 - i / 9
        ctx.fillStyle = i % 2 ? a : b
        ctx.beginPath()
        ctx.ellipse(S * cx + (i - 4) * 5, S * (0.76 - i * 0.065), S * 0.2 * k + 5, S * 0.065, -0.25, 0, 6.3)
        ctx.fill()
      }
    })
    for (let i = 0; i < 46; i++) {
      const t = rand() * 6.28
      const r = S * (0.16 + rand() * 0.28)
      ctx.fillStyle = ['#f4ece0', '#e3cdb4', '#d49468', '#fbf7f0'][i % 4]
      ctx.beginPath()
      ctx.ellipse(S * 3.5 + Math.cos(t) * r * 0.6, S * 0.5 + Math.sin(t) * r * 0.6, r * 0.42, S * 0.03, t, 0, 6.3)
      ctx.fill()
    }
    return { map: tex(c) }
  })
}

// Eşyanın altındaki temas gölgesi: ortası koyu, kenarı eriyen dikdörtgen
export function contactShadow() {
  return memo('contactShadow', () => {
    const S = 128
    const { c, ctx } = canvas(S)
    const img = ctx.createImageData(S, S)
    const edge = (t) => {
      const k = Math.min(1, Math.max(0, Math.min(t, 1 - t) / 0.16))
      return k * k * (3 - 2 * k)
    }
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
        img.data[i + 3] = 255 * edge((x + 0.5) / S) * edge((y + 0.5) / S)
      }
    }
    ctx.putImageData(img, 0, 0)
    return { map: tex(c) }
  })
}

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
