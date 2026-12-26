// ---------------------------------------------------------------------------
// ODAMIZ - kat planı + eşya yerleşimi. Hepsi metre cinsinden.
//
// Ölçüler 25-26 Aralık 2026'da metreyle alındı. Ölçülmeyen birkaç değer (koridor,
// kapı boyları, denizlik) fotoğrafların perspektifinden hesaplandı; hangileri
// olduğu lib/plan.js içindeki PHOTO_BASED listesinde.
//
// Koordinat sistemi (giriş kapısından içeri +z yönünde yürüyorsun):
//   +z -> girişten banyoya doğru
//   -x -> yürürken SAĞ taraf  (oda bu tarafta)
//   +x -> yürürken SOL taraf  (gömme dolap bu tarafta, banyo bu yöne taşar)
//   y  -> yukarı
// Orijin (0,0,0) = koridorun giriş ucunun ortası, zemin seviyesi.
//
// Odanın duvarları:
//   kapı duvarı (x1)    -> kapı + anahtar + krem dolap + siyah raf (rafın arkası çıkıntılı)
//   pencere duvarı (x0) -> pencere + yatağın başı
//   yatak duvarı (z0)   -> yatak, metal raf, masa, alışveriş arabası
//   kanepe duvarı (z1)  -> kolon, kanepe, soba, sandalyeler, tablolar
// ---------------------------------------------------------------------------
import { derive } from '../lib/plan'

export const DEFAULT_PLAN = {
  rev: 2,
  wallT: 0.12,
  ceilH: 2.5,

  // jog: girişten başlayıp tablonun olduğu yerde duvarı kalınlaştıran çıkıntı
  corridor: { w: 1.11, l: 2.55, jogD: 0.07, jogL: 1.45 },

  room: {
    w: 5.25, // kapıdan pencereye
    d: 3.0, // yatak duvarından kanepe duvarına
    z0: 1.52,
    // kanepe duvarındaki kolon; from = pencere duvarından uzaklığı
    column: { from: 1.3, w: 1.02, d: 0.08 },
    // kapı duvarında, siyah rafın arkasındaki çıkıntı (kanepe duvarı köşesinden başlar)
    corner: { w: 0.875, d: 0.07 },
  },

  bath: {
    w: 2.1, // kapı duvarı boyunca: 1,23 + 0,87
    d: 1.855, // kapı duvarından lavabo duvarına: 1,30 + 0,555 (kapı yüzünden 1,80)
    ceil: 2.07, // asma tavan
    column: { w: 0.23, l: 0.555 },
    niche: { w: 0.87, d: 0.73 }, // klozetin durduğu girinti
    // back: küvetin kapı duvarı hizasından geriye taşan kısmı
    tub: { l: 1.5, d: 0.67, back: 0.245, h: 0.47 },
  },

  // x: koridor eksenine göre; off: kapı boşluğunun yanındaki duvara uzaklığı
  entryDoor: { w: 0.76, h: 1.97, x: 0.085 },
  roomDoor: { w: 0.8, h: 1.97, off: 0.115 },
  bathDoor: { w: 0.73, h: 1.95, off: 0.09 },

  // off: kanepe duvarından uzaklığı
  window: { w: 1.6, h: 1.5, sill: 0.7, off: 0.7 },

  // gömme dolap: mimarinin parçası, duvardaki nişin içinde
  wardrobe: { z0: 0.05, len: 1.75, depth: 0.58, h: 2.08, open: false },

  // pelmet: pencere duvarında kartonpiyerin öne çıkması; perdeler arkasından iner
  trim: { base: 0.07, crown: 0.115, pelmet: 0.2 },

  // Renkler. accentSide: 'none' | 'z1' (kanepe) | 'z0' (yatak) | 'window' | 'door'
  // roomDoor boşsa oda kapısı ahşap kalır.
  // ceiling, crown: yatak odasının tavanı ve kartonpiyeri (ortadaki göbek dahil)
  finish: {
    roomWall: '#bcd9d4',
    accentWall: '#8f9d8b',
    accentSide: 'none',
    roomDoor: '',
    ceiling: '#f8f6f1',
    crown: '#f6f3ec',
  },
}

export const PALETTE = {
  roomWall: '#bcd9d4', // odanın su yeşili
  corridorWall: '#e6dabf', // koridorun krem bej tonu
  bathWall: '#f2f1ed',
  doorWood: '#6b3420', // kapıların kızıl kahve ahşabı
  darkWood: '#54301c',
  tileFloor: '#e6dac4',
  tileGrout: '#b3a487',
  bathTile: '#f1efe9',
  bathGrout: '#bdb8ae',
  sofa: '#77715a',
}

// Eşyalar. type -> src/room/lib/assets.js içindeki üretici.
// rot: derece, y ekseni etrafında. 0 = +z yönüne bakıyor.
const D = derive(DEFAULT_PLAN)
const H = DEFAULT_PLAN.ceilH
const r3 = (v) => Math.round(v * 1000) / 1000

// Odada konum: u = pencere duvarından kapıya doğru, v = kanepe duvarından yatağa
// doğru uzaklık. Metreyle duvardan ölçtüğün gibi yaz.
export const inRoom = (u, v, y = 0) => [r3(D.room.x0 + u), y, r3(D.room.z1 - v)]
// Banyoda konum: a = desenli duvardan küvete doğru, c = kapı duvarından lavaboya doğru
export const inBath = (a, c, y = 0) => [r3(D.bath.x0 + a), y, r3(D.bath.z0 + c)]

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
  item('corridor-lamp', 'pendantLamp', 'Koridor avizesi', 'corridor', [0.02, H, 1.15], 0, {
    params: { drop: 0.4, r: 0.075, shadeH: 0.3 },
    light: { color: '#ffe9c8', intensity: 3.2, distance: 6, on: true, shadow: true },
  }),
  item('corridor-art', 'framedArt', 'Koridor tablosu', 'corridor', [r3(D.jog.x1 + 0.017), 1.55, 1.08], 90, {
    params: { art: 'sepia', w: 0.44, h: 0.62, frame: '#17171a', mat: '#1a2030', mount: 0.065 },
  }),
  item('door-cabinet', 'upperCabinet', 'Kapı üstü dolabı', 'corridor', [r3(D.bathDoor.x), 2.03, r3(D.corridor.z1 - 0.03)], 180, {
    params: { w: 0.89, h: 0.35, d: 0.06 },
  }),

  // --------------------------------------------------------------- ODA
  // yatak duvarı: yatak -> metal raf -> masa -> alışveriş arabası
  item('bed', 'bed', 'Yatak', 'room', inRoom(1.29, 2.525), 90, {
    params: { w: 0.86, l: 2.2, headboard: 0.87, foot: 0.55 },
  }),
  item('side-table', 'nightstand', 'Yan sehpa', 'room', inRoom(0.37, 1.81), 0, { params: { w: 0.36, h: 0.48 } }),
  item('rack', 'cart', 'Metal raf', 'room', inRoom(2.57, 2.66), 0, { params: { w: 0.22, d: 0.45, h: 0.94 } }),
  item('desk', 'desk', 'Masa', 'room', inRoom(3.285, 2.615), 0, {
    params: { w: 1.18, d: 0.6, h: 0.71 },
  }),
  item('keyboard', 'keyboardPiano', 'Org', 'room', inRoom(3.36, 2.52, 0.712), 176),
  item('monitor', 'tvMonitor', 'Ekran', 'room', inRoom(3.08, 2.8, 0.712), 6, {
    params: { w: 0.54, h: 0.4 },
    light: { color: '#8fc6ff', intensity: 1.6, distance: 2.6, on: false },
  }),
  item('box', 'boxStack', 'Koli', 'room', inRoom(2.9, 2.47), 0, {
    params: { single: true, w: 0.23, d: 0.36, h: 0.42 },
  }),
  item('pc', 'pcTower', 'Eski kasa', 'room', inRoom(3.13, 2.52), 0),
  item('bin', 'bin', 'Kova', 'room', inRoom(3.63, 2.22)),
  item('trolley', 'shoppingCart', 'Alışveriş arabası', 'room', inRoom(4.12, 2.76), 8),

  // kapı duvarı: kapı -> anahtar -> krem dolap -> siyah raf
  item('switch', 'lightSwitch', 'Işık anahtarı', 'room', inRoom(5.244, 1.82, 1.27), -90),
  item('cabinet', 'cabinet', 'Krem dolap', 'room', inRoom(4.93, 1.43), -90, {
    params: { w: 0.94, h: 0.81, d: 0.6 },
  }),
  item('shelf', 'shelfUnit', 'Siyah raf', 'room', inRoom(4.97, 0.549), -90, {
    params: { w: 0.76, h: 1.77, d: 0.4 },
  }),

  // kanepe duvarı: merdiven -> koltuk -> sandalye -> soba -> kanepe
  item('ladder', 'stepLadder', 'Merdiven', 'room', inRoom(4.52, 0.075), 180, { params: { h: 1.6, w: 0.38 } }),
  item('armchair', 'armChair', 'Koltuk sandalye', 'room', inRoom(3.64, 0.3), 180),
  item('chair', 'chair', 'Sandalye', 'room', inRoom(3.145, 0.26), 176, { params: { w: 0.38, d: 0.42 } }),
  item('heater', 'gasHeater', 'Soba', 'room', inRoom(2.72, 0.24), 180, {
    params: { w: 0.41, h: 0.7, d: 0.34 },
    light: { color: '#ff7a2a', intensity: 1.4, distance: 2.4, on: false },
  }),
  item('sofa', 'sofa', 'Çekyat kanepe', 'room', inRoom(1.39, 0.46), 180, {
    params: { l: 2.21, d: 0.78 },
  }),
  item('city-art', 'framedArt', 'Şehir tablosu', 'room', inRoom(3.6, 0.018, 1.805), 180, {
    params: { art: 'skyline', w: 0.78, h: 0.55, frame: '#7a4526', mount: 0.07 },
  }),
  item('flower-art', 'framedArt', 'Çiçek tablosu', 'room', inRoom(0.8, 0.018, 1.96), 180, {
    params: { art: 'flower', w: 0.61, h: 0.4, frame: '#2b2118', mount: 0.015, fw: 0.018 },
  }),
  item('cable-box', 'cableBox', 'Kablo borusu', 'room', inRoom(0.06, 0.014), 180),

  // pencere + tavan
  item('curtains', 'curtains', 'Perde', 'room', inRoom(0.05, 1.39), 90, {
    params: { w: 1.92, h: 2.47 },
  }),
  item('room-lamp', 'stemLamp', 'Oda lambası', 'room', inRoom(2.625, 1.5, H), 0, {
    params: { r: 0.17, drop: 0.24 },
    light: { color: '#fff6e8', intensity: 9, distance: 9, on: true, shadow: true },
  }),

  // ------------------------------------------------------------- BANYO
  item('tub', 'bathtub', 'Küvet', 'bath', [r3((D.tub.x0 + D.tub.x1) / 2), 0, r3((D.tub.z0 + D.tub.z1) / 2)], -90, {
    params: { l: 1.5, d: 0.67, h: 0.47, screenH: 1.55 },
  }),
  item('toilet', 'toilet', 'Klozet', 'bath', inBath(1.665, -0.395), 0, { params: { tankY: 1.87 } }),
  item('paper', 'paperHolder', 'Tuvalet kâğıdı', 'bath', inBath(2.098, -0.42, 0.78), -90),
  item('bath-bin', 'pedalBin', 'Banyo çöp kovası', 'bath', inBath(1.35, -0.115)),
  item('vanity', 'vanitySink', 'Lavabo', 'bath', inBath(1.425, 1.53), 180, {
    // sol kenarından kolona metreyle 167
    params: { w: 0.95, h: 0.85, d: 0.65 },
  }),
  item('mirror', 'mirrorCabinet', 'Ayna dolabı', 'bath', inBath(1.5, 1.78, 1.65), 180, {
    params: { w: 1.01, h: 0.64 },
    light: { color: '#ffeed6', intensity: 0.7, distance: 2.4, on: true },
  }),
  item('towel', 'wallTowel', 'Havlu', 'bath', inBath(0.83, 1.84, 1.375), 180, { params: { color: '#7d4a6c' } }),
  item('bath-cabinet', 'smallCabinet', 'Banyo dolabı', 'bath', inBath(0.485, 1.65), 180, {
    params: { w: 0.45, h: 0.78, d: 0.38 },
  }),
  item('flowers', 'plant', 'Çiçek', 'bath', inBath(0.42, 1.64, 0.8)),
  item('bath-art', 'framedArt', 'Banyo tablosu', 'bath', inBath(0.65, 1.835, 1.66), 180, {
    params: { art: 'sea', w: 0.46, h: 0.3, frame: '#21150f', mount: 0.004, fw: 0.045, cross: 0.05 },
  }),
  item('bath-vent', 'ventLouver', 'Menfez', 'bath', inBath(2.758, 1.56, 0.76), -90, { params: { w: 0.52, h: 0.45 } }),
  item('bath-window', 'smallWindow', 'Banyo penceresi', 'bath', inBath(2.56, -0.238, 1.8), 0, { params: { w: 0.36, h: 0.5 } }),
  item('bath-buckets', 'ledgeBuckets', 'Kovalar ve şişeler', 'bath', inBath(2.44, 1.55, 0.47), -90),
  item('bath-lamp', 'domeLight', 'Banyo lambası', 'bath', inBath(1.05, 0.85, DEFAULT_PLAN.bath.ceil), 0, {
    light: { color: '#fff3e2', intensity: 1.5, distance: 5, on: true, shadow: true },
    params: { r: 0.13 },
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
  doors: { entryDoor: false, roomDoor: true, bathDoor: true }, // açık mı?
  dust: true,
  grid: false,
  dims: true, // ölçü çizgileri
  snap: true, // taşırken duvara ve eşyaya yapış
}

export const STORAGE_KEY = 'odamiz_layout_v5'
export const LEGACY_STORAGE_KEYS = ['odamiz_layout_v4', 'odamiz_layout_v3', 'odamiz_layout_v2', 'odamiz_layout_v1']
