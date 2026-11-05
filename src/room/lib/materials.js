// ---------------------------------------------------------------------------
// Shared material set. Built once per scene and handed to the shell + assets
// so everything stays physically consistent (and so we upload each texture
// to the GPU only once).
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import * as T from './textures'
import { PALETTE } from '../data/defaults'

const std = (opts) => new THREE.MeshStandardMaterial(opts)

export function makeMaterials(plan) {
  // Ölçek UV'ye işlendiği için dokular 1:1 kalır (bkz. merge.js).
  // Oda boyası beyaz doku + renk: renk her düzende değişebilsin diye.
  const paintRoom = T.paint('#ffffff', { repeat: [1, 1] })
  const paintCor = T.paint(PALETTE.corridorWall, { repeat: [1, 1] })
  const paintBath = T.paint(PALETTE.bathWall, { repeat: [1, 1] })
  const corTile = T.tileFloor({
    cells: 4,
    base: PALETTE.tileFloor,
    grout: PALETTE.tileGrout,
    gloss: 0.5,
  })
  const bathTileFloor = T.tileFloor({
    cells: 6,
    base: PALETTE.bathTile,
    grout: PALETTE.bathGrout,
    groutW: 0.05,
    gloss: 0.72,
    seed: 61,
  })
  const bathTileWall = T.tileFloor({
    cells: 5,
    base: '#f6f6f4',
    grout: '#dedede',
    groutW: 0.045,
    gloss: 0.8,
    veining: 0,
    seed: 67,
  })
  const floorWood = T.laminate()
  const doorWood = T.wood({ base: PALETTE.doorWood, streak: '#3f1f12', repeat: [1, 2] })
  const darkWood = T.wood({ base: PALETTE.darkWood, streak: '#2a140a', seed: 37, repeat: [1, 1] })
  const warmWood = T.wood({ base: '#9a6b44', streak: '#6b4426', seed: 43, repeat: [1, 1] })
  const creamWood = T.wood({ base: '#e3d6b8', streak: '#c0ab85', seed: 47, repeat: [1, 1] })
  const frost = T.frosted({ tint: '#e4ece6' })
  const frostWhite = T.frosted({ tint: '#eef0ee' })

  const M = {
    // --- shell ---
    wallRoom: std({ ...paintRoom, roughness: 0.95, bumpScale: 0.004 }),
    wallAccent: std({ ...paintRoom, roughness: 0.92, bumpScale: 0.004 }),
    doorPainted: std({ color: 0xf1ece3, roughness: 0.42 }),
    wallCorridor: std({ ...paintCor, roughness: 0.95, bumpScale: 0.004 }),
    wallBath: std({ ...paintBath, roughness: 0.8, bumpScale: 0.003 }),
    wallTileBath: std({ ...bathTileWall, roughness: 0.25, metalness: 0.0, bumpScale: 0.01 }),
    wallOuter: std({ color: 0xd8d2c8, roughness: 1 }),
    wallCut: std({ color: 0x3f3a36, roughness: 1 }),
    ceiling: std({ color: 0xf8f6f1, roughness: 1 }),
    trim: std({ color: 0xfcfaf5, roughness: 0.6 }),
    floorTile: std({ ...corTile, roughness: 0.5, metalness: 0.02, bumpScale: 0.012 }),
    floorBath: std({ ...bathTileFloor, roughness: 0.35, metalness: 0.02, bumpScale: 0.01 }),
    floorWood: std({ ...floorWood, roughness: 0.42, metalness: 0.0, bumpScale: 0.008 }),

    // --- joinery ---
    doorWood: std({ ...doorWood, roughness: 0.52, metalness: 0.02 }),
    darkWood: std({ ...darkWood, roughness: 0.55 }),
    warmWood: std({ ...warmWood, roughness: 0.6 }),
    creamWood: std({ ...creamWood, roughness: 0.65 }),
    blackWood: std({ color: 0x24201f, roughness: 0.55 }),
    mdfWhite: std({ color: 0xf0ece3, roughness: 0.7 }),

    // --- metal / glass ---
    alu: std({ color: 0xb9bdc0, roughness: 0.32, metalness: 0.85 }),
    chrome: std({ color: 0xe8ecef, roughness: 0.12, metalness: 1 }),
    brass: std({ color: 0xc9a24a, roughness: 0.3, metalness: 0.9 }),
    darkMetal: std({ color: 0x3a3d40, roughness: 0.45, metalness: 0.6 }),
    // Düz pencere camı için "transmission" gereksiz: sahneyi kare başına iki kez
    // çizdiriyordu. Yarı saydam yüzey aynı görünür.
    glass: std({
      color: 0xdff0ff,
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
    glassFrosted: std({
      ...frost,
      roughness: 0.85,
      transparent: true,
      opacity: 0.82,
      bumpScale: 0.006,
    }),
    glassFrostedWhite: std({
      ...frostWhite,
      roughness: 0.8,
      transparent: true,
      opacity: 0.86,
      bumpScale: 0.006,
    }),
    mirror: std({ color: 0xe6eef2, roughness: 0.03, metalness: 1 }),
    // odanın gerçek görüntüsünü yansıtan ayna; envMap'i motor doldurur
    mirrorRoom: new THREE.MeshBasicMaterial({ color: 0xf0f3f4 }),

    // --- soft goods ---
    sofa: std({ ...T.fabric({ base: PALETTE.sofa, repeat: [6, 6] }), roughness: 0.92, bumpScale: 0.004 }),
    cushion: std({ ...T.fabric({ base: '#ded3c4', seed: 83, repeat: [6, 6] }), roughness: 0.95 }),
    duvet: std({ ...T.duvet(), roughness: 0.92, bumpScale: 0.003 }),
    pillow: std({ color: 0xf6f3ee, roughness: 0.95 }),
    mattress: std({ color: 0xe9e3d6, roughness: 0.95 }),
    curtain: std({ ...T.curtainPolka(), roughness: 0.9, side: THREE.DoubleSide }),
    curtainGrey: std({ ...T.curtainGrey(), roughness: 0.62, metalness: 0.12, side: THREE.DoubleSide }),
    cushionFloral: std({ ...T.floralCushion(), roughness: 0.95 }),
    leatherCream: std({ color: 0xe8dcc0, roughness: 0.42 }),
    slate: std({ color: 0x4a4a4e, roughness: 0.6 }),
    rug: std({ ...T.fabric({ base: '#9d8f7d', seed: 97, weave: 5, repeat: [3, 3] }), roughness: 1 }),

    // --- sanitary ---
    porcelain: std({ color: 0xfbfbf8, roughness: 0.12, metalness: 0.02 }),
    tubAcrylic: std({ color: 0xfdfdfb, roughness: 0.08, metalness: 0.03 }),

    // --- misc ---
    cardboard: std({ color: 0xbda278, roughness: 0.95 }),
    plasticBlack: std({ color: 0x1c1c1e, roughness: 0.42 }),
    plasticWhite: std({ color: 0xeceae4, roughness: 0.5 }),
    paper: std({ color: 0xf2ece0, roughness: 0.9 }),
    plant: std({ color: 0x4e7a46, roughness: 0.85, side: THREE.DoubleSide }),

    // --- light fixtures (emissive strength is driven at runtime) ---
    shade: std({
      color: 0xfff6e4,
      emissive: 0xffd9a0,
      emissiveIntensity: 0,
      roughness: 0.45,
      transparent: true,
      opacity: 0.92,
    }),
    shadeCool: std({
      color: 0xf4f7ff,
      emissive: 0xdfe9ff,
      emissiveIntensity: 0,
      roughness: 0.4,
      transparent: true,
      opacity: 0.94,
    }),
    screenOff: std({ ...T.screen({ on: false }), roughness: 0.25, emissive: 0x6fb0ff, emissiveIntensity: 0 }),
    bulb: std({ color: 0xfff2d8, emissive: 0xffe0b0, emissiveIntensity: 1 }),
  }

  // Materials that react to the lamp switches get collected here.
  M._emissive = [M.shade, M.shadeCool, M.screenOff, M.bulb]
  return M
}

// Düzenin renklerini materyallere uygula (kabuk kurulmadan önce çağrılır)
export function applyFinish(M, plan) {
  const f = plan.finish
  M.wallRoom.color.set(f.roomWall)
  M.wallAccent.color.set(f.accentWall)
  if (f.roomDoor) M.doorPainted.color.set(f.roomDoor)
}

export function disposeMaterials(M) {
  Object.values(M || {}).forEach((m) => {
    if (m && m.isMaterial) {
      Object.values(m).forEach((v) => v?.isTexture && v.dispose())
      m.dispose()
    }
  })
}
