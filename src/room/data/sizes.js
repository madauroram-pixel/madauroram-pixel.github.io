// ---------------------------------------------------------------------------
// Hangi eşyanın hangi ölçüsü değişebilir? Eşyalar sekmesindeki "Ölçü" bölümü
// buradan kurulur. Alan: [parametre, etiket, en az, en çok, üreticideki varsayılan]
// (metre). presets: mağazalarda satılan hazır boylar.
// ---------------------------------------------------------------------------
const W = (min, max, def, label = 'Genişlik') => ['w', label, min, max, def]
const D = (min, max, def, label = 'Derinlik') => ['d', label, min, max, def]
const H = (min, max, def, label = 'Yükseklik') => ['h', label, min, max, def]

const box = (w, h, d) => [
  W(Math.max(0.1, w * 0.4), Math.max(w * 2, w + 0.6), w),
  D(Math.max(0.08, d * 0.5), Math.max(d * 2, d + 0.3), d),
  H(Math.max(0.1, h * 0.4), Math.min(2.45, Math.max(h * 1.8, h + 0.3)), h),
]

const MATTRESSES = [
  [90, 190],
  [90, 200],
  [100, 200],
  [120, 200],
  [140, 200],
  [160, 200],
  [180, 200],
].map(([w, l]) => [w + ' × ' + l, { w: w / 100, l: l / 100 }])

const wide = (...cms) => cms.map((v) => [v + ' cm', { w: v / 100 }])
const inches = (...list) => list.map((v) => [v + '"', { inches: v }])

export const SIZES = {
  bed: {
    fields: [W(0.7, 2.0, 1.0), ['l', 'Uzunluk', 1.6, 2.2, 2.0], ['headboard', 'Başlık yüksekliği', 0.4, 1.4, 0.86]],
    presets: MATTRESSES,
  },
  bedQueen: { fields: [W(0.9, 2.0, 1.6), ['l', 'Uzunluk', 1.8, 2.2, 2.0]], presets: MATTRESSES },
  bedKing: { fields: [W(0.9, 2.0, 1.8), ['l', 'Uzunluk', 1.8, 2.2, 2.0]], presets: MATTRESSES },
  sofa: {
    fields: [['l', 'Uzunluk', 1.2, 2.9, 2.1], D(0.6, 1.1, 0.9)],
    presets: [
      ['İkili 150', { l: 1.5 }],
      ['Üçlü 200', { l: 2.0 }],
      ['Üçlü 220', { l: 2.2 }],
    ],
  },
  desk: { fields: box(1.3, 0.76, 0.56), presets: wide(80, 100, 120, 140) },
  workDesk: { fields: box(1.3, 0.74, 0.6), presets: wide(100, 120, 140, 160) },
  makeupVanity: { fields: box(0.95, 0.75, 0.44), presets: wide(70, 80, 100) },
  photoTable: { fields: box(1.2, 0.75, 0.6), presets: wide(80, 120, 160) },
  customWardrobe: {
    fields: [W(0.8, 3.0, 1.92), D(0.35, 0.7, 0.6), H(1.8, 2.48, 2.36), ['doors', 'Kapak sayısı', 2, 5, 3]],
    presets: wide(100, 150, 180, 200, 250),
  },
  archWardrobe: {
    fields: [W(0.35, 1.6, 0.64), D(0.35, 0.7, 0.6), H(1.6, 2.48, 2.36), ['doors', 'Kapak sayısı', 1, 4, 1], ['drawers', 'Çekmece sayısı', 0, 4, 2]],
    presets: wide(50, 60, 80, 100),
  },
  archUpper: {
    fields: [W(0.3, 2.6, 1.8), D(0.25, 0.6, 0.34), H(0.4, 1.2, 0.86), ['niche', 'Alttaki açık raf', 0, 0.35, 0.24], ['doors', 'Kapak sayısı', 1, 6, 4]],
  },
  drawerNightstand: { fields: [W(0.3, 0.8, 0.4), D(0.3, 0.6, 0.45), H(0.4, 0.8, 0.56), ['drawers', 'Çekmece sayısı', 1, 4, 2]] },
  flutedPanel: { fields: [W(0.8, 3.0, 1.8), H(0.8, 2.2, 1.5)] },
  fittedDesk: { fields: box(1.28, 0.75, 0.58), presets: wide(100, 120, 140) },
  archMirror: { fields: [W(0.35, 0.9, 0.5), H(1.0, 2.0, 1.6)] },
  drumLamp: { fields: [['r', 'Yarıçap', 0.15, 0.4, 0.24]] },
  shelfUnit: { fields: box(0.92, 1.86, 0.44), presets: wide(60, 80, 100) },
  cabinet: { fields: box(1.02, 0.86, 0.5), presets: wide(80, 100, 120) },
  smallCabinet: { fields: box(0.5, 0.62, 0.35) },
  nightstand: { fields: [W(0.25, 0.7, 0.38), H(0.3, 0.8, 0.5)] },
  nightstandOak: { fields: box(0.48, 0.54, 0.42), presets: wide(40, 50, 60) },
  floatingNightstand: { fields: box(0.42, 0.14, 0.32) },
  mediaConsole: { fields: box(1.6, 0.3, 0.36), presets: wide(120, 160, 180) },
  tvWall: { fields: [['inches', 'Ekran', 24, 85, 50]], presets: inches(32, 43, 50, 55, 65) },
  tvMonitor: { fields: [W(0.3, 1.0, 0.42), H(0.2, 0.7, 0.34)] },
  cart: { fields: box(0.44, 1.02, 0.36) },
  shoeRack: { fields: box(0.7, 1.0, 0.3) },
  gasHeater: { fields: box(0.46, 0.56, 0.3) },
  chair: { fields: [W(0.35, 0.6, 0.42), D(0.35, 0.6, 0.44)] },
  washingMachine: { fields: box(0.6, 0.85, 0.6) },
  clothesRail: { fields: box(0.76, 1.62, 0.42), presets: wide(80, 100, 120) },
  rollingDrawers: { fields: box(0.36, 0.56, 0.44) },
  cubeShelf: {
    fields: [
      ['cols', 'Sütun', 1, 5, 4],
      ['rows', 'Sıra', 1, 5, 4],
      ['cell', 'Göz genişliği', 0.28, 0.42, 0.37],
      D(0.25, 0.4, 0.3),
    ],
    presets: [
      ['2 × 2', { cols: 2, rows: 2 }],
      ['2 × 4', { cols: 2, rows: 4 }],
      ['4 × 2', { cols: 4, rows: 2 }],
      ['4 × 4', { cols: 4, rows: 4 }],
    ],
  },
  wallShelfRun: { fields: [W(0.4, 3.0, 1.5), D(0.15, 0.35, 0.24)], presets: wide(80, 120, 180) },
  floatingShelf: { fields: [W(0.4, 2.0, 1.1), D(0.12, 0.35, 0.2)], presets: wide(60, 80, 120) },
  headboardPanel: { fields: [W(0.8, 3.0, 3.0), H(0.6, 2.0, 1.28), D(0.06, 0.2, 0.12)] },
  pegboard: { fields: [W(0.4, 1.8, 1.0), H(0.4, 1.2, 0.6)] },
  planBoard: { fields: [W(0.4, 1.5, 0.8), H(0.3, 1.2, 0.6)] },
  pegRail: { fields: [W(0.3, 1.5, 0.66)] },
  rug: {
    fields: [W(0.5, 3.0, 1.6), D(0.4, 3.0, 1.1)],
    presets: [
      ['80 × 150', { w: 1.5, d: 0.8 }],
      ['120 × 180', { w: 1.8, d: 1.2 }],
      ['160 × 230', { w: 2.3, d: 1.6 }],
    ],
  },
  rugBerber: {
    fields: [W(0.8, 3.4, 2.9), D(0.6, 2.9, 2.0)],
    presets: [
      ['120 × 180', { w: 1.8, d: 1.2 }],
      ['160 × 230', { w: 2.3, d: 1.6 }],
      ['200 × 290', { w: 2.9, d: 2.0 }],
    ],
  },
  curtains: { fields: [W(1.0, 2.9, 1.92), H(1.6, 2.4, 2.36)] },
  linenCurtains: { fields: [W(1.0, 2.9, 2.0), H(1.6, 2.4, 2.36)] },
  framedArt: { fields: [W(0.15, 1.6, 0.6), H(0.15, 1.4, 0.45)] },
  bigCanvas: { fields: [W(0.4, 2.0, 1.1), H(0.3, 1.4, 0.75)] },
  photoPanel: { fields: [W(0.15, 2.0, 0.7), H(0.15, 1.6, 0.5)] },
  photoBox: { fields: box(0.8, 0.8, 0.5) },
  photoSoft: { fields: box(1.2, 0.6, 0.7) },
  floorPlant: { fields: [H(0.6, 2.2, 1.55)] },
  readingLamp: { fields: [H(1.0, 1.9, 1.5)] },
  acUnit: { fields: [W(0.7, 1.1, 0.86)] },
  bathtub: {
    fields: [['l', 'Uzunluk', 1.2, 1.8, 1.5], D(0.6, 0.9, 0.67)],
  },
  vanitySink: { fields: box(0.98, 0.85, 0.64), presets: wide(60, 80, 100) },
  mirrorCabinet: { fields: [W(0.4, 1.3, 1.01), H(0.4, 0.9, 0.64)] },
  waterHeater: {
    fields: [H(0.5, 0.9, 0.68)],
    presets: [
      ['50 L', { h: 0.555 }],
      ['65 L', { h: 0.68 }],
      ['80 L', { h: 0.805 }],
    ],
  },
  heaterCabinet: {
    fields: box(0.71, 0.83, 0.5),
    presets: [
      ['Kapaklar kapalı', { open: 0 }],
      ['Kapaklar açık', { open: 1 }],
    ],
  },
  towelRadiator: { fields: [W(0.3, 0.8, 0.5), H(0.5, 1.6, 0.9)] },
}

// Sayıyla gösterilen ama santim olmayan alanlar
export const PLAIN_FIELDS = { doors: 1, drawers: 1, cols: 1, rows: 1, inches: 1 }
