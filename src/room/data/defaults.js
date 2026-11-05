// ---------------------------------------------------------------------------
// ODAMIZ - kat planı + eşya yerleşimi. Hepsi metre cinsinden.
//
// Koordinat sistemi (giriş kapısından içeri +z yönünde yürüyorsun):
//   +z -> girişten banyoya doğru
//   -x -> yürürken SAĞ taraf  (oda bu tarafta)
//   +x -> yürürken SOL taraf  (gömme dolap bu tarafta, banyo bu yöne taşar)
//   y  -> yukarı
// Orijin (0,0,0) = giriş kapısının tam ortası, zemin seviyesi.
//
// Oda fotoğraflara göre:
//   kapı duvarı (x1)   -> kapı + krem dolap + siyah raf (kapı yatak tarafına yakın)
//   pencere duvarı (x0)-> pencere + yatağın başı
//   z0 duvarı          -> yatak, metal raf, masa, alışveriş arabası
//   z1 duvarı          -> kanepe, soba, sandalyeler, tablolar, merdiven
// ---------------------------------------------------------------------------

export const DEFAULT_PLAN = {
  wallT: 0.12,
  ceilH: 2.75,

  corridor: { w: 1.2, l: 4.0 },
  // pilaster: z1 duvarındaki kolon; x = kapı duvarından uzaklığı
  room: { w: 5.0, d: 3.4, z0: 2.6, pilaster: { x: 2.45, w: 0.3, d: 0.1 } },
  // notch: klozetin durduğu, koridora doğru uzanan girinti. ceil: asma tavan
  bath: { w: 2.7, d: 1.9, notch: 0.62, ceil: 2.35 },

  entryDoor: { w: 0.92, h: 2.12 },
  roomDoor: { w: 0.86, h: 2.08, z: 3.4 },
  bathDoor: { w: 0.82, h: 2.04, x: -0.1 },

  window: { w: 1.3, h: 1.45, sill: 0.92, z: 4.64 },

  // gömme dolap: mimarinin parçası, duvardaki nişin içinde
  wardrobe: { z0: 0.35, len: 2.95, depth: 0.58, h: 2.42, open: false },

  trim: { base: 0.09, crown: 0.11 },

  // Renkler. accentSide: 'none' | 'z1' (kanepe/yatak başı) | 'z0' | 'window' | 'door'
  // roomDoor boşsa oda kapısı ahşap kalır.
  finish: { roomWall: '#d3ece5', accentWall: '#8f9d8b', accentSide: 'none', roomDoor: '' },
}

export const PALETTE = {
  roomWall: '#d3ece5', // odanın açık mint/su yeşili
  corridorWall: '#ece4d0', // koridorun krem bej tonu
  bathWall: '#f2f1ed',
  doorWood: '#8a4426', // kapıların kızıl kahve ahşabı
  darkWood: '#54301c',
  tileFloor: '#ece4d4',
  tileGrout: '#cdc3b2',
  bathTile: '#f4f4f2',
  bathGrout: '#d7d7d2',
  sofa: '#8f8c70',
}

// Eşyalar. type -> src/room/lib/assets.js içindeki üretici.
// rot: derece, y ekseni etrafında. 0 = +z yönüne bakıyor.
const H = DEFAULT_PLAN.ceilH
const R = { x0: -5.72, x1: -0.72, z0: 2.6, z1: 6.0 } // oda iç köşeleri
const B = { x0: -0.6, x1: 2.1, z0: 4.12, z1: 6.02, notchZ: 3.5 } // banyo iç köşeleri

const item = (id, type, name, zone, pos, rot = 0, extra = {}) => ({
  id,
  type,
  name,
  zone,
  pos,
  rot,
  scale: 1,
  ...extra,
})

export const DEFAULT_ITEMS = [
  // ----------------------------------------------------------- KORİDOR
  item('corridor-lamp', 'pendantLamp', 'Koridor avizesi', 'corridor', [0, H, 2.48], 0, {
    light: { color: '#ffd9a0', intensity: 6.5, distance: 7, on: true, shadow: true },
  }),
  item('corridor-art', 'framedArt', 'Koridor tablosu', 'corridor', [-0.575, 1.62, 1.62], 90, {
    params: { art: 'sepia', w: 0.44, h: 0.62, frame: '#17171a', mount: 0.06 },
  }),
  item('door-cabinet', 'upperCabinet', 'Kapı üstü dolabı', 'corridor', [-0.05, 2.1, 3.83], 180, {
    params: { w: 1.1, h: 0.56, d: 0.34 },
  }),

  // --------------------------------------------------------------- ODA
  // z0 duvarı: yatak -> metal raf -> masa -> alışveriş arabası
  item('bed', 'bed', 'Yatak', 'room', [R.x0 + 1.03, 0, R.z0 + 0.51], 90, {
    params: { w: 1.0, l: 2.0 },
  }),
  item('side-table', 'nightstand', 'Yan sehpa', 'room', [R.x0 + 0.24, 0, R.z0 + 1.24]),
  item('rack', 'cart', 'Metal raf', 'room', [R.x0 + 2.31, 0, R.z0 + 0.22]),
  item('desk', 'desk', 'Masa', 'room', [R.x0 + 3.3, 0, R.z0 + 0.29], 0, {
    params: { w: 1.3, d: 0.56, h: 0.76 },
  }),
  item('keyboard', 'keyboardPiano', 'Org', 'room', [R.x0 + 3.4, 0.78, R.z0 + 0.34], -4),
  item('monitor', 'tvMonitor', 'Ekran', 'room', [R.x0 + 2.92, 0.78, R.z0 + 0.13], 6, {
    light: { color: '#8fc6ff', intensity: 1.6, distance: 2.6, on: false },
  }),
  item('box', 'boxStack', 'Koli', 'room', [R.x0 + 2.88, 0, R.z0 + 0.3], 6, {
    params: { single: true },
  }),
  item('pc', 'pcTower', 'Eski kasa', 'room', [R.x0 + 3.34, 0, R.z0 + 0.3], 0),
  item('bin', 'bin', 'Kova', 'room', [R.x0 + 3.76, 0, R.z0 + 0.66]),
  item('trolley', 'shoppingCart', 'Alışveriş arabası', 'room', [R.x0 + 4.16, 0, R.z0 + 0.22], 8),

  // kapı duvarı: kapı -> anahtar -> krem dolap -> siyah raf
  item('switch', 'lightSwitch', 'Işık anahtarı', 'room', [R.x1 - 0.012, 1.18, 3.99], -90),
  item('cabinet', 'cabinet', 'Krem dolap', 'room', [R.x1 - 0.26, 0, 4.58], -90),
  item('shelf', 'shelfUnit', 'Siyah raf', 'room', [R.x1 - 0.24, 0, 5.52], -90),

  // z1 duvarı: merdiven -> koltuk -> sandalye -> soba -> kanepe
  item('ladder', 'stepLadder', 'Merdiven', 'room', [R.x1 - 0.62, 0, R.z1 - 0.1], 180),
  item('armchair', 'armChair', 'Koltuk sandalye', 'room', [-2.08, 0, 5.62], 200),
  item('chair', 'chair', 'Sandalye', 'room', [-2.66, 0, 5.74], 186),
  item('heater', 'gasHeater', 'Soba', 'room', [-3.2, 0, 5.73], 180, {
    light: { color: '#ff7a2a', intensity: 1.4, distance: 2.4, on: false },
  }),
  item('sofa', 'sofa', 'Çekyat kanepe', 'room', [R.x0 + 1.17, 0, R.z1 - 0.46], 180, {
    params: { l: 2.1 },
  }),
  item('city-art', 'framedArt', 'Şehir tablosu', 'room', [-2.25, 1.74, R.z1 - 0.03], 180, {
    params: { art: 'skyline', w: 0.74, h: 0.56, frame: '#8a6a44', mount: 0.05 },
  }),
  item('flower-art', 'framedArt', 'Çiçek tablosu', 'room', [-3.95, 1.72, R.z1 - 0.03], 180, {
    params: { art: 'flower', w: 0.22, h: 0.28, frame: '#2b2118', mount: 0.02, fw: 0.02 },
  }),

  // pencere + tavan
  item('curtains', 'curtains', 'Perde', 'room', [R.x0 + 0.05, 0, 4.64], 90, {
    params: { w: 2.1, h: 2.56 },
  }),
  item('room-lamp', 'stemLamp', 'Oda lambası', 'room', [-3.22, H, 4.3], 0, {
    light: { color: '#fff0d4', intensity: 11, distance: 9, on: true, shadow: true },
  }),

  // ------------------------------------------------------------- BANYO
  item('tub', 'bathtub', 'Küvet', 'bath', [B.x1 - 0.375, 0, B.z1 - 0.81], -90, {
    params: { l: 1.6, d: 0.75 },
  }),
  item('toilet', 'toilet', 'Klozet', 'bath', [1.42, 0, B.notchZ + 0.36], 0),
  item('vanity', 'vanitySink', 'Lavabo', 'bath', [0.57, 0, B.z1 - 0.26], 180),
  item('mirror', 'mirrorCabinet', 'Ayna dolabı', 'bath', [0.57, 1.52, B.z1 - 0.09], 180, {
    light: { color: '#eaf2ff', intensity: 2, distance: 2.6, on: true },
  }),
  item('radiator', 'towelRadiator', 'Radyatör', 'bath', [1.19, 0.62, B.z1 - 0.05], 180, {
    params: { w: 0.3, h: 0.56, towel: false },
  }),
  item('towel', 'wallTowel', 'Havlu', 'bath', [0.0, 1.32, B.z1 - 0.03], 180),
  item('bath-cabinet', 'smallCabinet', 'Banyo dolabı', 'bath', [-0.17, 0, B.z1 - 0.2], 180, {
    params: { w: 0.55, h: 0.62, d: 0.38 },
  }),
  item('flowers', 'plant', 'Çiçek', 'bath', [-0.17, 0.62, B.z1 - 0.2]),
  item('bath-art', 'framedArt', 'Banyo tablosu', 'bath', [-0.12, 1.76, B.z1 - 0.03], 180, {
    params: { art: 'sea', w: 0.46, h: 0.3, frame: '#3b2616', mount: 0.01 },
  }),
  item('bath-lamp', 'domeLight', 'Banyo lambası', 'bath', [0.7, 2.35, 5.0], 0, {
    light: { color: '#eef3ff', intensity: 6, distance: 5, on: true, shadow: true },
    params: { r: 0.15 },
  }),
]

export const DEFAULT_SETTINGS = {
  timeOfDay: 14.2,
  autoLights: true,
  sunHour: 15, // güneşin pencereye tam karşıdan vurduğu saat
  exposure: 1.0,
  bloom: true, // lamba çevresindeki parlama
  adaptive: true, // yavaş cihazda çözünürlüğü kendiliğinden düşür
  shadows: 'high', // off | low | high
  showCeiling: false,
  cutaway: true,
  view: 'orbit', // orbit | walk
  dust: true,
  grid: false,
}

export const STORAGE_KEY = 'odamiz_layout_v3'
export const LEGACY_STORAGE_KEYS = ['odamiz_layout_v2', 'odamiz_layout_v1']
