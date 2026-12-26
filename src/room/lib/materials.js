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
    groutW: 0.013,
    veining: 0.5,
    gloss: 0.5,
  })
  const bathTileFloor = T.tileFloor({
    cells: 6,
    base: PALETTE.bathTile,
    grout: PALETTE.bathGrout,
    groutW: 0.022,
    veining: 0.3,
    gloss: 0.72,
    seed: 61,
  })
  const bathTileWall = T.wallTiles()
  const floorWood = T.laminate()
  const doorWood = T.wood({ base: PALETTE.doorWood, streak: '#4a1d10', vertical: true, repeat: [1, 1] })
  const deskWood = T.wood({ base: '#5e2a1a', streak: '#260e07', seed: 33, repeat: [1, 1] })
  const darkWood = T.wood({ base: PALETTE.darkWood, streak: '#2a140a', seed: 37, repeat: [1, 1] })
  const warmWood = T.wood({ base: '#9a6b44', streak: '#6b4426', seed: 43, repeat: [1, 1] })
  // gömme dolabın kapakları: dikey damarlı huş rengi
  const birchV = T.wood({ base: '#dcc6a2', streak: '#bfa57a', seed: 53, vertical: true, repeat: [1, 1] })
  const creamWood = T.wood({ base: '#e3d6b8', streak: '#c0ab85', seed: 47, repeat: [1, 1] })

  const M = {
    // --- shell ---
    wallRoom: std({ ...paintRoom, roughness: 0.95, bumpScale: 0.004 }),
    wallAccent: std({ ...paintRoom, roughness: 0.92, bumpScale: 0.004 }),
    doorPainted: std({ color: 0xf1ece3, roughness: 0.42 }),
    wallCorridor: std({ ...paintCor, roughness: 0.95, bumpScale: 0.004 }),
    wallBath: std({ ...paintBath, roughness: 0.8, bumpScale: 0.003 }),
    wallTileBath: std({ ...bathTileWall, roughness: 0.3, metalness: 0.0, bumpScale: 0.012 }),
    wallOuter: std({ color: 0xd8d2c8, roughness: 1 }),
    wallCut: std({ color: 0x3f3a36, roughness: 1 }),
    ceiling: std({ color: 0xf8f6f1, roughness: 1 }),
    ceilingBath: std({ color: 0xf3efe6, roughness: 1 }),
    trim: std({ color: 0xf6f3ec, roughness: 0.75 }),
    ceilingRoom: std({ color: 0xf8f6f1, roughness: 1 }),
    crownRoom: std({ color: 0xf6f3ec, roughness: 0.75 }),
    skirtWood: std({ color: 0xb98a5c, roughness: 0.5 }),
    skirtHall: std({ color: 0xe9dfca, roughness: 0.45 }),
    floorTile: std({ ...corTile, color: 0xffeed4, roughness: 0.5, metalness: 0.02, bumpScale: 0.012 }),
    floorBath: std({ ...bathTileFloor, roughness: 0.35, metalness: 0.02, bumpScale: 0.01 }),
    floorWood: std({ ...floorWood, color: 0xffeed2, roughness: 0.46, metalness: 0.0, bumpScale: 0.008 }),

    // --- joinery ---
    doorWood: std({ ...doorWood, roughness: 0.52, metalness: 0.02 }),
    doorGroove: std({ color: 0x3a170c, roughness: 0.7 }),
    deskWood: std({ ...deskWood, roughness: 0.38, metalness: 0.02 }),
    cherry: std({ color: 0x86451f, roughness: 0.42 }),
    creamPanel: std({ color: 0xd9cc9c, roughness: 0.32 }),
    darkWood: std({ ...darkWood, roughness: 0.55 }),
    warmWood: std({ ...warmWood, roughness: 0.6 }),
    birchV: std({ ...birchV, roughness: 0.5 }),
    creamWood: std({ ...creamWood, roughness: 0.65 }),
    blackWood: std({ color: 0x24201f, roughness: 0.55 }),
    mdfWhite: std({ color: 0xf0ece3, roughness: 0.7 }),

    // --- metal / glass ---
    alu: std({ color: 0xc4c8ca, roughness: 0.38, metalness: 0.6 }),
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
    glassFrosted: std({ color: 0xd8cfb0, roughness: 0.62, transparent: true, opacity: 0.9 }),
    // banyo kapısının mavimsi camı
    glassBlue: std({ color: 0x9cc4dc, roughness: 0.6, transparent: true, opacity: 0.88 }),
    // duşakabin: gri buzlu cam
    glassFrostedWhite: std({ color: 0x938f86, roughness: 0.42, transparent: true, opacity: 0.86, depthWrite: false }),
    mirror: std({ color: 0xe6eef2, roughness: 0.03, metalness: 1 }),
    // odanın gerçek görüntüsünü yansıtan ayna; envMap'i motor doldurur
    mirrorRoom: new THREE.MeshBasicMaterial({ color: 0xf0f3f4 }),

    // --- soft goods ---
    sofa: std({ ...T.fabric({ base: PALETTE.sofa, repeat: [6, 6] }), roughness: 0.92, bumpScale: 0.004 }),
    cushion: std({ ...T.fabric({ base: '#ded3c4', seed: 83, repeat: [6, 6] }), roughness: 0.95 }),
    duvet: std({ ...T.duvet(), roughness: 0.92, bumpScale: 0.003 }),
    pillow: std({ color: 0xeae5dc, roughness: 0.95 }),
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
  M.ceilingRoom.color.set(f.ceiling)
  M.crownRoom.color.set(f.crown)
}

export function disposeMaterials(M) {
  Object.values(M || {}).forEach((m) => {
    if (m && m.isMaterial) {
      Object.values(m).forEach((v) => v?.isTexture && v.dispose())
      m.dispose()
    }
  })
}
