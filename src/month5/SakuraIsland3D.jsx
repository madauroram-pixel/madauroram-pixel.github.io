import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { motion, AnimatePresence } from 'framer-motion'
import { sound } from '../lib/sound'

// 6 Chronological Stops along the Great Journey
const JOURNEY_STOPS = [
  {
    id: 0,
    title: 'Başlangıç: 4 Arkadaş & Bir Kahve',
    kanji: '出逢い',
    dateTag: 'Aralık 2024 · Tanışma',
    badge: 'İlk Tanışma',
    pos: [-16.0, 0, 46.0],
    color: 0xffb703,
    lightColor: '#ffb703',
    guideHint: '1. Durak: Kahve Bahçesi',
    quote:
      'Her şey 4 arkadaş bir kahve masasında başladı... Kalabalık sohbetin içinde gözlerimin seni bulduğu ve kalbimin o gün sessizce seni seçtiği o büyülü an.',
    icon: '☕',
  },
  {
    id: 1,
    title: '1. Ay: Ankara Akşamı & İlk Kadehler',
    kanji: '乾杯',
    dateTag: '02.05.2026 · Ankara',
    badge: '1. Ayımız · Ankara',
    pos: [-44.0, 0, 24.0],
    color: 0xff9ebb,
    lightColor: '#ff9ebb',
    guideHint: '2. Durak: Ankara Kadeh Verandası',
    quote:
      'Ankara’da baş başa yediğimiz o ilk güzel akşam yemeği, birbirimize bakıp tokuşturduğumuz kadehler... Yanındayken Ankara’nın ayazı bile içimi ısıtan bir bahara dönüştü.',
    icon: '🍶',
  },
  {
    id: 2,
    title: '2. Ay: Kimbap Molası & En Tatlı Gülüşün',
    kanji: '笑顔',
    dateTag: '02.06.2026 · Kimbap Tarihi',
    badge: '2. Ayımız · Kimbap',
    pos: [-26.0, 0, -14.0],
    color: 0x70d6ff,
    lightColor: '#70d6ff',
    guideHint: '3. Durak: Kimbap Gölü & Köprü',
    quote:
      'Birlikte kimbap yediğimiz o gün, paylaştığımız lokmalar ve gözlerinin içiyle bana gülüşün... En basit bir yemek bile seninle dünyanın en güzel şöleni oldu.',
    icon: '🍙',
  },
  {
    id: 3,
    title: '3. Ay: Adnan Menderes Sahili & Ev Sıcaklığı',
    kanji: '湖畔',
    dateTag: '02.07.2026 · Adana',
    badge: '3. Ayımız · Adana',
    pos: [-52.0, 0, -46.0],
    color: 0xffd166,
    lightColor: '#ffd166',
    guideHint: '4. Durak: Adana Sahil İskelesi',
    quote:
      'Memleketim Adana’da, evimizin o tatlı huzuru ve Adnan Menderes sahilinde seninle el ele yürüdüğümüz o akşam rüzgarı... Yanımda olduğun her an evimdeyim.',
    icon: '🌊',
  },
  {
    id: 4,
    title: '4. Ay: Mesafeleri Aşan Kalpler',
    kanji: '絆',
    dateTag: 'Ağustos 2026 · Mesafe',
    badge: '4. Ayımız · Uzaklar',
    pos: [36.0, 0, 28.0],
    color: 0xff85a2,
    lightColor: '#ff85a2',
    guideHint: '5. Durak: Büyük Sakura Dağı & Fenerler',
    quote:
      'Aramızdaki mesafeler sadece harita çizgileri. Sesini duyduğum her an, gözlerimi kapattığımda kalbimin senin yanında attığını biliyorum. Özlemimiz sevgimizin en büyük gücü.',
    icon: '💌',
  },
  {
    id: 5,
    title: '5. Ay & Geleceğimiz: Bizim Bahçeli Evimiz',
    kanji: '永遠',
    dateTag: 'Eylül 2026 & Sonsuzluk',
    badge: '5. Ayımız · Bizim Evimiz',
    pos: [48.0, 0, -42.0],
    color: 0xff4d6d,
    lightColor: '#ff4d6d',
    guideHint: 'Zirve: Bizim Bahçeli Asya Evimiz',
    quote:
      'Ve işte 5. ayımız bir tanem! İleride o bahçesinde domatesler olan güzel evimizde, sana sabah taze topladığım sebzelerle yemek yapacağım günlerin hayaliyle... Seni sonsuza dek çok seveceğim Ayşen.',
    icon: '🏡',
  },
]

// -------------------------------------------------------------
// UNIFIED ORGANIC TERRAIN HEIGHT FUNCTION (No harsh cylinder blocks!)
// -------------------------------------------------------------
export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z)
  if (dist > 76.0) return -12.0

  // Base gentle rolling meadow waves
  let h =
    Math.sin(x * 0.045) * 0.75 +
    Math.cos(z * 0.045) * 0.75 +
    Math.sin(x * 0.09 + z * 0.08) * 0.45

  // 1. Entrance Gate Plateau (South: [0, 60])
  const dEntrance = Math.hypot(x - 0, z - 60)
  if (dEntrance < 16) {
    h += Math.cos((dEntrance / 16) * (Math.PI / 2)) * 0.9
  }

  // 2. Coffee Garden ([-16, 46])
  const dCoffee = Math.hypot(x - (-16), z - 46)
  if (dCoffee < 16) {
    h += Math.cos((dCoffee / 16) * (Math.PI / 2)) * 1.3
  }

  // 3. Ankara Veranda Hill ([-44, 24]) - smooth elevated terrace
  const dAnkara = Math.hypot(x - (-44), z - 24)
  if (dAnkara < 22) {
    h += Math.cos((dAnkara / 22) * (Math.PI / 2)) * 2.8
  }

  // 4. Kimbap Lake Basin ([-26, -14]) - smooth dip for the lotus pond
  const dLake = Math.hypot(x - (-26), z - (-14))
  if (dLake < 15) {
    h -= Math.cos((dLake / 15) * (Math.PI / 2)) * 1.4
  }

  // 5. Adana Lakeside Promenade ([-52, -46]) - scenic coastal slope
  const dAdana = Math.hypot(x - (-52), z - (-46))
  if (dAdana < 20) {
    h += Math.cos((dAdana / 20) * (Math.PI / 2)) * 2.2
  }

  // 6. Grand Sakura Mountain ([36, 28]) - majestic high peak
  const dSakura = Math.hypot(x - 36, z - 28)
  if (dSakura < 25) {
    h += Math.cos((dSakura / 25) * (Math.PI / 2)) * 4.6
  }

  // 7. Asian Dream House Hill ([48, -42]) - elevated tea garden plateau
  const dHouse = Math.hypot(x - 48, z - (-42))
  if (dHouse < 26) {
    h += Math.cos((dHouse / 26) * (Math.PI / 2)) * 4.2
  }

  // Smooth island cliff rim drop
  if (dist > 58.0) {
    const rim = (dist - 58.0) / 18.0
    h -= rim * rim * 3.5
  }

  return h
}

export default function SakuraIsland3D() {
  const containerRef = useRef(null)
  const canvasRef = useRef(null)

  // Loading Screen States with Percentage Tracking
  const [loadingProgress, setLoadingProgress] = useState(15)
  const [loadingStep, setLoadingStep] = useState('🌸 3D Ada Dünyası Başlatılıyor...')
  const [isSceneReady, setIsSceneReady] = useState(false)

  // React UI States
  const [collectedCrystals, setCollectedCrystals] = useState([])
  const [activeMemory, setActiveMemory] = useState(null)
  const [showLogbook, setShowLogbook] = useState(false)
  const [showVictory, setShowVictory] = useState(false)
  const [showGuide, setShowGuide] = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const [currentDestination, setCurrentDestination] = useState(JOURNEY_STOPS[0].guideHint)

  // Joystick Touch State
  const [touchActive, setTouchActive] = useState(false)
  const [touchPos, setTouchPos] = useState({ x: 0, y: 0 })
  const joystickBaseRef = useRef({ x: 0, y: 0 })
  const joystickInputRef = useRef({ x: 0, y: 0 })

  // Tap-to-move target
  const tapTargetRef = useRef(null)
  const tapMarkerMeshRef = useRef(null)

  // Key tracking
  const keysRef = useRef({ forward: false, backward: false, left: false, right: false })

  // Camera Orbit state
  const cameraOrbitRef = useRef({
    theta: Math.PI * 0.05,
    phi: Math.PI * 0.24,
    radius: 36,
    isDragging: false,
    dragStart: { x: 0, y: 0 },
    startTheta: 0,
    startPhi: 0,
  })

  // Detect mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768 || 'ontouchstart' in window)
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Staged loading progression
  useEffect(() => {
    const steps = [
      { progress: 28, text: '🏝️ Dağlar, Göller & Dere İnşa Ediliyor...' },
      { progress: 55, text: '🌺 600+ Kır Çiçeği & Sakura Ağaçları Dikiliyor...' },
      { progress: 80, text: '🛤️ Sevimli Taş Yollar & Köprüler Yerleştiriliyor...' },
      { progress: 95, text: '🏮 Fenerler Yakılıyor & Hatıralar Diziliyor...' },
      { progress: 100, text: '✨ Ada Hazır! Hoş Geldin Ayşen 🌸' },
    ]

    let current = 0
    const interval = setInterval(() => {
      if (current < steps.length) {
        setLoadingProgress(steps[current].progress)
        setLoadingStep(steps[current].text)
        current++
      } else {
        clearInterval(interval)
        setTimeout(() => {
          setIsSceneReady(true)
        }, 400)
      }
    }, 280)

    return () => clearInterval(interval)
  }, [])

  // Auto-hide guide after 9 seconds
  useEffect(() => {
    const timer = setTimeout(() => setShowGuide(false), 9000)
    return () => clearTimeout(timer)
  }, [])

  // Update current destination hint
  useEffect(() => {
    for (let i = 0; i < JOURNEY_STOPS.length; i++) {
      if (!collectedCrystals.includes(JOURNEY_STOPS[i].id)) {
        setCurrentDestination(JOURNEY_STOPS[i].guideHint)
        return
      }
    }
    setCurrentDestination('Tüm Hatıralar Keşfedildi! 🌸')
  }, [collectedCrystals])

  // 3D Scene Initializer
  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    let width = container.clientWidth || window.innerWidth
    let height = container.clientHeight || window.innerHeight

    // 1. Scene & Renderer
    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0xffedf2, 0.0055)

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 1500)
    camera.position.set(0, 26, 75)

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap

    // 2. Lights
    const ambientLight = new THREE.HemisphereLight(0xfff2f6, 0x72ad8a, 0.95)
    scene.add(ambientLight)

    const sunLight = new THREE.DirectionalLight(0xfffaea, 1.5)
    sunLight.position.set(60, 90, 50)
    sunLight.castShadow = true
    sunLight.shadow.mapSize.width = 2048
    sunLight.shadow.mapSize.height = 2048
    sunLight.shadow.camera.near = 0.5
    sunLight.shadow.camera.far = 280
    sunLight.shadow.camera.left = -90
    sunLight.shadow.camera.right = 90
    sunLight.shadow.camera.top = 90
    sunLight.shadow.camera.bottom = -90
    sunLight.shadow.bias = -0.0003
    scene.add(sunLight)

    const pinkFillLight = new THREE.DirectionalLight(0xffccd7, 0.7)
    pinkFillLight.position.set(-60, 45, -50)
    scene.add(pinkFillLight)

    // 3. Materials
    const grassMat = new THREE.MeshLambertMaterial({ color: 0x82c992, flatShading: true })
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x56606c, flatShading: true })
    const mossRockMat = new THREE.MeshLambertMaterial({ color: 0x4a6b5d, flatShading: true })
    const timberMat = new THREE.MeshLambertMaterial({ color: 0x4e2c1e, flatShading: true })
    const woodDeckMat = new THREE.MeshLambertMaterial({ color: 0x7e503e, flatShading: true })
    const lightWoodMat = new THREE.MeshLambertMaterial({ color: 0xb37d5e, flatShading: true })
    const toriiMat = new THREE.MeshLambertMaterial({ color: 0xd93838, flatShading: true })
    const shojiWallMat = new THREE.MeshStandardMaterial({
      color: 0xfff9f0,
      emissive: 0xffeed8,
      emissiveIntensity: 0.35,
      roughness: 0.5,
    })
    const pagodaRoofMat = new THREE.MeshLambertMaterial({ color: 0x273646, flatShading: true })
    const pagodaGoldMat = new THREE.MeshStandardMaterial({ color: 0xf5c042, metalness: 0.8, roughness: 0.25 })
    const stonePathMat = new THREE.MeshLambertMaterial({ color: 0xc8d0d9, flatShading: true })
    const stonePathDarkMat = new THREE.MeshLambertMaterial({ color: 0x98a4b3, flatShading: true })
    const lanternStoneMat = new THREE.MeshLambertMaterial({ color: 0x768290, flatShading: true })
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe28a })
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x4ec2e8,
      transparent: true,
      opacity: 0.85,
      roughness: 0.08,
      metalness: 0.12,
    })
    const riverWaterMat = new THREE.MeshStandardMaterial({
      color: 0x58d3f7,
      transparent: true,
      opacity: 0.88,
      roughness: 0.05,
      metalness: 0.15,
    })
    const sakuraWoodMat = new THREE.MeshLambertMaterial({ color: 0x4f3731, flatShading: true })
    const sakuraFoliageMat = new THREE.MeshLambertMaterial({ color: 0xffa8be, flatShading: true })
    const sakuraFoliageLightMat = new THREE.MeshLambertMaterial({ color: 0xffccd7, flatShading: true })
    const sakuraFoliageDeepMat = new THREE.MeshLambertMaterial({ color: 0xff85a2, flatShading: true })
    const pineGreenMat = new THREE.MeshLambertMaterial({ color: 0x2d6a4f, flatShading: true })
    const pineLightMat = new THREE.MeshLambertMaterial({ color: 0x40916c, flatShading: true })
    const bambooMat = new THREE.MeshLambertMaterial({ color: 0x6ea858, flatShading: true })
    const bushMat = new THREE.MeshLambertMaterial({ color: 0x5fa86b, flatShading: true })
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff })
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f7, roughness: 0.3 })
    const tomatoRedMat = new THREE.MeshLambertMaterial({ color: 0xeb3b5a })

    // Flower Materials
    const flowerPinkMat = new THREE.MeshLambertMaterial({ color: 0xff7597, flatShading: true })
    const flowerWhiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
    const flowerYellowMat = new THREE.MeshLambertMaterial({ color: 0xffd166, flatShading: true })
    const flowerPurpleMat = new THREE.MeshLambertMaterial({ color: 0xa084dc, flatShading: true })

    const walkableMeshes = []
    const islandGroup = new THREE.Group()
    scene.add(islandGroup)

    // -------------------------------------------------------------
    // 4. UNIFIED FULLY-SUBDIVIDED RADIAL TERRAIN (No flat discs or folded spikes!)
    // -------------------------------------------------------------
    const R_MAX = 76.0
    const RINGS = 38
    const SECTORS = 64

    // A. Top Grass Terrain Mesh (Subdivided concentric rings with single center vertex)
    const terrainPositions = []
    const terrainUvs = []
    const terrainIndices = []

    // Index 0: Island Center Peak
    terrainPositions.push(0, getTerrainHeight(0, 0), 0)
    terrainUvs.push(0.5, 0.5)

    // Concentric rings from ring 1 to RINGS
    for (let ring = 1; ring <= RINGS; ring++) {
      const rFrac = ring / RINGS
      const r = rFrac * R_MAX

      for (let s = 0; s < SECTORS; s++) {
        const theta = (s / SECTORS) * Math.PI * 2
        const x = Math.cos(theta) * r
        const z = Math.sin(theta) * r
        const y = getTerrainHeight(x, z)

        terrainPositions.push(x, y, z)
        terrainUvs.push(0.5 + x / (2 * R_MAX), 0.5 + z / (2 * R_MAX))
      }
    }

    // Center fan triangles (Ring 0 to Ring 1)
    for (let s = 0; s < SECTORS; s++) {
      const nextS = (s + 1) % SECTORS
      const i0 = 0
      const i1 = 1 + s
      const i2 = 1 + nextS
      // CCW winding viewed from above (+Y normal)
      terrainIndices.push(i0, i1, i2)
    }

    // Intermediate quad rings (Ring 1 to RINGS)
    for (let ring = 1; ring < RINGS; ring++) {
      const innerOffset = 1 + (ring - 1) * SECTORS
      const outerOffset = 1 + ring * SECTORS

      for (let s = 0; s < SECTORS; s++) {
        const nextS = (s + 1) % SECTORS

        const i0 = innerOffset + s
        const i1 = innerOffset + nextS
        const i2 = outerOffset + s
        const i3 = outerOffset + nextS

        // CCW winding viewed from above (+Y normal)
        terrainIndices.push(i0, i1, i3)
        terrainIndices.push(i0, i3, i2)
      }
    }

    const terrainGeo = new THREE.BufferGeometry()
    terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(terrainPositions, 3))
    terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(terrainUvs, 2))
    terrainGeo.setIndex(terrainIndices)
    terrainGeo.computeVertexNormals()

    const terrainMesh = new THREE.Mesh(terrainGeo, grassMat)
    terrainMesh.receiveShadow = true
    terrainMesh.castShadow = true
    islandGroup.add(terrainMesh)
    walkableMeshes.push(terrainMesh)

    // B. Clean Cliff Skirt (Perimeter drop connecting grass rim to rock underbelly)
    const skirtPositions = []
    const skirtIndices = []
    for (let s = 0; s < SECTORS; s++) {
      const theta = (s / SECTORS) * Math.PI * 2
      const x = Math.cos(theta) * R_MAX
      const z = Math.sin(theta) * R_MAX
      const topY = getTerrainHeight(x, z)
      const botY = topY - 4.5

      skirtPositions.push(x, topY, z) // top (2*s)
      skirtPositions.push(x, botY, z) // bottom (2*s + 1)
    }

    for (let s = 0; s < SECTORS; s++) {
      const nextS = (s + 1) % SECTORS
      const t0 = s * 2
      const b0 = s * 2 + 1
      const t1 = nextS * 2
      const b1 = nextS * 2 + 1

      // Outward-facing normals around perimeter
      skirtIndices.push(t0, b0, b1)
      skirtIndices.push(t0, b1, t1)
    }

    const skirtGeo = new THREE.BufferGeometry()
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3))
    skirtGeo.setIndex(skirtIndices)
    skirtGeo.computeVertexNormals()

    const skirtMesh = new THREE.Mesh(skirtGeo, rockMat)
    skirtMesh.receiveShadow = true
    skirtMesh.castShadow = true
    islandGroup.add(skirtMesh)

    // C. Rocky Underbelly Mountain (Multi-tiered floating island hull pointing down)
    const underPositions = []
    const underIndices = []

    // Tier 0: Outer rim (attaches to bottom of skirt)
    for (let s = 0; s < SECTORS; s++) {
      const theta = (s / SECTORS) * Math.PI * 2
      const rNoise = R_MAX * (0.98 + Math.sin(s * 5) * 0.02)
      const x = Math.cos(theta) * rNoise
      const z = Math.sin(theta) * rNoise
      const botY = getTerrainHeight(x, z) - 4.5
      underPositions.push(x, botY, z)
    }

    // Tier 1: Mid hull
    const R_MID = R_MAX * 0.62
    for (let s = 0; s < SECTORS; s++) {
      const theta = (s / SECTORS) * Math.PI * 2
      const rNoise = R_MID * (0.95 + Math.sin(s * 4 + 1.2) * 0.05)
      const x = Math.cos(theta) * rNoise
      const z = Math.sin(theta) * rNoise
      const midY = -18.0 + Math.sin(s * 3) * 2.5
      underPositions.push(x, midY, z)
    }

    // Tier 2: Lower hull
    const R_LOW = R_MAX * 0.28
    for (let s = 0; s < SECTORS; s++) {
      const theta = (s / SECTORS) * Math.PI * 2
      const rNoise = R_LOW * (0.92 + Math.sin(s * 3 + 2.4) * 0.08)
      const x = Math.cos(theta) * rNoise
      const z = Math.sin(theta) * rNoise
      const lowY = -30.0 + Math.cos(s * 2) * 2.0
      underPositions.push(x, lowY, z)
    }

    // Tier 3: Bottom apex vertex
    const apexIndex = underPositions.length / 3
    underPositions.push(0, -42.0, 0)

    // Quads between Tier 0 and Tier 1 (outward facing from below)
    for (let s = 0; s < SECTORS; s++) {
      const nextS = (s + 1) % SECTORS
      const i0 = s
      const i1 = nextS
      const i2 = SECTORS + s
      const i3 = SECTORS + nextS

      underIndices.push(i0, i2, i1)
      underIndices.push(i1, i2, i3)
    }

    // Quads between Tier 1 and Tier 2 (outward facing from below)
    for (let s = 0; s < SECTORS; s++) {
      const nextS = (s + 1) % SECTORS
      const i0 = SECTORS + s
      const i1 = SECTORS + nextS
      const i2 = SECTORS * 2 + s
      const i3 = SECTORS * 2 + nextS

      underIndices.push(i0, i2, i1)
      underIndices.push(i1, i2, i3)
    }

    // Fan from Tier 2 to Apex
    for (let s = 0; s < SECTORS; s++) {
      const nextS = (s + 1) % SECTORS
      const i0 = SECTORS * 2 + s
      const i1 = SECTORS * 2 + nextS

      underIndices.push(i0, apexIndex, i1)
    }

    const underGeo = new THREE.BufferGeometry()
    underGeo.setAttribute('position', new THREE.Float32BufferAttribute(underPositions, 3))
    underGeo.setIndex(underIndices)
    underGeo.computeVertexNormals()

    const underMesh = new THREE.Mesh(underGeo, rockMat)
    underMesh.castShadow = true
    islandGroup.add(underMesh)

    // -------------------------------------------------------------
    // 🌊 SPARKLING MEANDERING RIVER FLOWING THROUGH THE ISLAND
    // -------------------------------------------------------------
    const riverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(15, getTerrainHeight(15, -65) + 0.02, -65),
      new THREE.Vector3(5, getTerrainHeight(5, -45) + 0.02, -45),
      new THREE.Vector3(-10, getTerrainHeight(-10, -30) + 0.02, -30),
      new THREE.Vector3(-26, getTerrainHeight(-26, -14) + 0.02, -14), // feeds Lotus Lake
      new THREE.Vector3(-15, getTerrainHeight(-15, 5) + 0.02, 5),
      new THREE.Vector3(-5, getTerrainHeight(-5, 20) + 0.02, 20),
      new THREE.Vector3(12, getTerrainHeight(12, 35) + 0.02, 35),
      new THREE.Vector3(25, getTerrainHeight(25, 60) + 0.02, 60),
    ])

    const riverPoints = riverCurve.getPoints(50)
    for (let r = 0; r < riverPoints.length - 1; r++) {
      const pA = riverPoints[r]
      const pB = riverPoints[r + 1]
      const dist = pA.distanceTo(pB)
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5)

      const riverSegment = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.15, dist + 0.4), riverWaterMat)
      riverSegment.position.copy(mid)
      riverSegment.lookAt(pB)
      islandGroup.add(riverSegment)

      // Riverbank stones
      if (r % 2 === 0) {
        const rStone = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.55 + Math.random() * 0.4, 0),
          mossRockMat
        )
        const side = r % 4 === 0 ? 2.8 : -2.8
        const sx = mid.x + side
        const sz = mid.z
        rStone.position.set(sx, getTerrainHeight(sx, sz) + 0.25, sz)
        islandGroup.add(rStone)
      }
    }

    // Small Wooden Footbridges Crossing the River
    const footbridgeSpots = [
      { x: -5, z: 20, rot: Math.PI * 0.3 },
      { x: 15, z: -60, rot: Math.PI * 0.4 },
    ]
    footbridgeSpots.forEach(({ x, z, rot }) => {
      const fy = getTerrainHeight(x, z)
      const fBridge = new THREE.Group()
      fBridge.position.set(x, fy + 0.15, z)
      fBridge.rotation.y = rot
      for (let b = -4; b <= 4; b++) {
        const bPlank = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.4), woodDeckMat)
        bPlank.position.set(0, Math.cos((b / 4) * (Math.PI / 2.5)) * 0.25, b * 0.42)
        fBridge.add(bPlank)
      }
      const bRailL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 3.8), timberMat)
      bRailL.position.set(-1.1, 0.45, 0)
      fBridge.add(bRailL)
      const bRailR = bRailL.clone()
      bRailR.position.x = 1.1
      fBridge.add(bRailR)
      islandGroup.add(fBridge)
    })

    // -------------------------------------------------------------
    // CHRONOLOGICAL STORY PROPS (Placed cleanly on terrain)
    // -------------------------------------------------------------

    // 1. Entrance Torii Gate (South: [0, 60])
    const entranceY = getTerrainHeight(0, 60)
    const mainTorii = new THREE.Group()
    mainTorii.position.set(0, entranceY, 60.0)
    const pGeo = new THREE.CylinderGeometry(0.45, 0.52, 7.5, 8)
    const pL = new THREE.Mesh(pGeo, toriiMat)
    pL.position.set(-3.2, 3.75, 0)
    pL.castShadow = true
    mainTorii.add(pL)
    const pR = pL.clone()
    pR.position.x = 3.2
    mainTorii.add(pR)

    const topB = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.65, 0.8), toriiMat)
    topB.position.set(0, 7.2, 0)
    topB.castShadow = true
    mainTorii.add(topB)

    const upB = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.35, 0.9), timberMat)
    upB.position.set(0, 7.7, 0)
    upB.castShadow = true
    mainTorii.add(upB)

    const subB = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.3, 0.4), toriiMat)
    subB.position.set(0, 5.8, 0)
    mainTorii.add(subB)
    islandGroup.add(mainTorii)

    // 2. STOP 0: Aralık 2024 · Kahve Masası ([-16, 46])
    const coffeeY = getTerrainHeight(-16, 46)
    const coffeeGroup = new THREE.Group()
    coffeeGroup.position.set(-16.0, coffeeY, 46.0)

    const coffeeTable = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.65, 10), timberMat)
    coffeeTable.position.y = 0.32
    coffeeTable.castShadow = true
    coffeeGroup.add(coffeeTable)

    const cushionAngles = [0, Math.PI / 2, Math.PI, Math.PI * 1.5]
    cushionAngles.forEach((ang) => {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.9), sakuraFoliageDeepMat)
      cushion.position.set(Math.cos(ang) * 2.3, 0.08, Math.sin(ang) * 2.3)
      cushion.rotation.y = ang
      coffeeGroup.add(cushion)
    })

    const cup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.3, 8), ceramicMat)
    cup1.position.set(-0.35, 0.75, 0.15)
    coffeeGroup.add(cup1)
    const cup2 = cup1.clone()
    cup2.position.set(0.35, 0.75, -0.15)
    coffeeGroup.add(cup2)

    // Warm Rising Steam Puffs above Coffee
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })
    const steamPuffs = []
    for (let s = 0; s < 6; s++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + (s % 3) * 0.03, 0), steamMat)
      puff.position.set(s < 3 ? -0.35 : 0.35, 1.0 + (s % 3) * 0.25, (s < 3 ? 0.15 : -0.15) + (Math.random() - 0.5) * 0.1)
      coffeeGroup.add(puff)
      steamPuffs.push({ mesh: puff, offset: s * 0.8, cupX: s < 3 ? -0.35 : 0.35, cupZ: s < 3 ? 0.15 : -0.15 })
    }

    islandGroup.add(coffeeGroup)

    // 3. STOP 1: 1. Ay (02.05.2026) · Ankara Kadeh Verandası ([-44, 24])
    const ankaraY = getTerrainHeight(-44, 24)
    const ankaraDeck = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.4, 6.0), woodDeckMat)
    ankaraDeck.position.set(-44.0, ankaraY + 0.2, 24.0)
    ankaraDeck.receiveShadow = true
    ankaraDeck.castShadow = true
    islandGroup.add(ankaraDeck)

    const ankaraTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 1.6), timberMat)
    ankaraTable.position.set(-44.0, ankaraY + 0.72, 24.0)
    islandGroup.add(ankaraTable)

    const carafe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.55, 8), ceramicMat)
    carafe.position.set(-44.0, ankaraY + 1.25, 24.0)
    islandGroup.add(carafe)

    const glass1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.3, 8), whiteMat)
    glass1.position.set(-44.5, ankaraY + 1.15, 24.2)
    islandGroup.add(glass1)
    const glass2 = glass1.clone()
    glass2.position.set(-43.5, ankaraY + 1.15, 23.8)
    islandGroup.add(glass2)

    // 4. STOP 2: 2. Ay (02.06.2026) · Kimbap Gölü & Kemerli Köprü ([-26, -14])
    const pondY = getTerrainHeight(-26, -14) + 0.08
    const pondGeo = new THREE.CylinderGeometry(14.0, 14.0, 0.4, 24)
    const pondMesh = new THREE.Mesh(pondGeo, waterMat)
    pondMesh.position.set(-26.0, pondY, -14.0)
    islandGroup.add(pondMesh)

    // Lotus Lilies
    for (let l = 0; l < 14; l++) {
      const angle = (l / 14) * Math.PI * 2 + 0.3
      const rad = 4.5 + (l % 4) * 2.2
      const padMesh = new THREE.Mesh(new THREE.CircleGeometry(0.85, 8), bambooMat)
      padMesh.rotation.x = -Math.PI / 2
      padMesh.position.set(-26.0 + Math.cos(angle) * rad, pondY + 0.05, -14.0 + Math.sin(angle) * rad)
      islandGroup.add(padMesh)

      const lotusMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), sakuraFoliageDeepMat)
      lotusMesh.position.set(-26.0 + Math.cos(angle) * rad, pondY + 0.25, -14.0 + Math.sin(angle) * rad)
      islandGroup.add(lotusMesh)
    }

    // Long Curved Wooden Bridge
    const bridgeGroup = new THREE.Group()
    bridgeGroup.position.set(-26.0, pondY + 0.15, -14.0)
    bridgeGroup.rotation.y = Math.PI * 0.32
    for (let i = -10; i <= 10; i++) {
      const plankGeo = new THREE.BoxGeometry(3.0, 0.18, 0.6)
      const plankMesh = new THREE.Mesh(plankGeo, woodDeckMat)
      const curve = Math.cos((i / 10) * (Math.PI / 2.2)) * 1.1
      plankMesh.position.set(0, curve, i * 0.6)
      plankMesh.receiveShadow = true
      plankMesh.castShadow = true
      bridgeGroup.add(plankMesh)
    }
    const bridgeRailL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 13.0), timberMat)
    bridgeRailL.position.set(-1.45, 1.2, 0)
    bridgeRailL.castShadow = true
    bridgeGroup.add(bridgeRailL)
    const bridgeRailR = bridgeRailL.clone()
    bridgeRailR.position.x = 1.45
    bridgeGroup.add(bridgeRailR)
    islandGroup.add(bridgeGroup)

    // Kimbap Platter
    const kimbapShoreY = getTerrainHeight(-25.5, -8.0)
    const kimbapGroup = new THREE.Group()
    kimbapGroup.position.set(-25.5, kimbapShoreY + 0.15, -8.0)
    const kimbapMatPlatter = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 1.4), lightWoodMat)
    kimbapGroup.add(kimbapMatPlatter)
    for (let k = 0; k < 6; k++) {
      const kimbap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 8), timberMat)
      kimbap.rotation.x = Math.PI / 2
      kimbap.position.set((k - 2.5) * 0.3, 0.12, 0)
      kimbapGroup.add(kimbap)

      const riceCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.19, 8), whiteMat)
      riceCenter.rotation.x = Math.PI / 2
      riceCenter.position.set((k - 2.5) * 0.3, 0.12, 0)
      kimbapGroup.add(riceCenter)
    }
    islandGroup.add(kimbapGroup)

    // 5. STOP 3: 3. Ay (02.07.2026) · Adana & Adnan Menderes Sahil Promenade ([-52, -46])
    const adanaY = getTerrainHeight(-52, -46)
    const adanaBoardwalk = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.4, 9.0), woodDeckMat)
    adanaBoardwalk.position.set(-52.0, adanaY + 0.2, -46.0)
    adanaBoardwalk.rotation.y = Math.PI * 0.15
    adanaBoardwalk.receiveShadow = true
    adanaBoardwalk.castShadow = true
    islandGroup.add(adanaBoardwalk)

    const adanaRail1 = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.85, 0.15), timberMat)
    adanaRail1.position.set(-52.0, adanaY + 0.8, -50.2)
    adanaRail1.rotation.y = Math.PI * 0.15
    islandGroup.add(adanaRail1)

    const adanaBench1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 1.0), timberMat)
    adanaBench1.position.set(-50.0, adanaY + 0.6, -45.0)
    adanaBench1.rotation.y = Math.PI * 0.15
    islandGroup.add(adanaBench1)

    // 6. STOP 4: 4. Ay (Ağustos 2026) · Büyük Sakura Dağı & Gökyüzü Fenerleri ([36, 28])
    const sakuraPeakY = getTerrainHeight(36, 28)
    const treeGroup = new THREE.Group()
    treeGroup.position.set(36.0, sakuraPeakY, 28.0)

    const trunkGeo = new THREE.CylinderGeometry(1.2, 2.0, 10.0, 8)
    const trunkMesh = new THREE.Mesh(trunkGeo, sakuraWoodMat)
    trunkMesh.position.y = 5.0
    trunkMesh.castShadow = true
    treeGroup.add(trunkMesh)

    const branch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 6.0, 6), sakuraWoodMat)
    branch1.position.set(2.0, 7.5, 1.4)
    branch1.rotation.set(0.4, 0.2, -0.6)
    branch1.castShadow = true
    treeGroup.add(branch1)

    const branch2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 5.5, 6), sakuraWoodMat)
    branch2.position.set(-1.8, 7.0, -1.2)
    branch2.rotation.set(-0.3, 0.5, 0.7)
    branch2.castShadow = true
    treeGroup.add(branch2)

    const foliageConfigs = [
      { geo: new THREE.DodecahedronGeometry(5.8, 1), mat: sakuraFoliageMat, pos: [0, 11.5, 0] },
      { geo: new THREE.DodecahedronGeometry(4.4, 1), mat: sakuraFoliageLightMat, pos: [3.8, 9.5, 2.6] },
      { geo: new THREE.DodecahedronGeometry(4.2, 1), mat: sakuraFoliageDeepMat, pos: [-3.6, 9.2, -2.2] },
      { geo: new THREE.DodecahedronGeometry(3.8, 1), mat: sakuraFoliageMat, pos: [-2.2, 10.5, 3.0] },
      { geo: new THREE.DodecahedronGeometry(3.9, 1), mat: sakuraFoliageLightMat, pos: [2.6, 11.0, -2.8] },
    ]

    const foliageMeshes = []
    foliageConfigs.forEach(({ geo, mat, pos }) => {
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(...pos)
      mesh.castShadow = true
      mesh.receiveShadow = true
      treeGroup.add(mesh)
      foliageMeshes.push(mesh)
    })
    islandGroup.add(treeGroup)

    // Floating Sky Lanterns
    const skyLanterns = []
    for (let sl = 0; sl < 12; sl++) {
      const lanternMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.9, 8), lanternGlowMat)
      const lx = 36.0 + (Math.random() - 0.5) * 18.0
      const lz = 28.0 + (Math.random() - 0.5) * 18.0
      const ly = sakuraPeakY + 4.0 + Math.random() * 14.0
      lanternMesh.position.set(lx, ly, lz)
      scene.add(lanternMesh)
      skyLanterns.push({ mesh: lanternMesh, baseY: ly, speed: 0.02 + Math.random() * 0.02, offset: Math.random() * 5 })
    }

    // 7. STOP 5: 5. Ay & Geleceğimiz (Eylül 2026) · Bizim Bahçeli Asya Evimiz ([48, -42])
    const houseY = getTerrainHeight(48, -42)
    const houseGroup = new THREE.Group()
    houseGroup.position.set(48.0, houseY, -42.0)
    houseGroup.rotation.y = -Math.PI * 0.35

    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.5, 9.2), woodDeckMat)
    deckMesh.position.y = 0.25
    deckMesh.receiveShadow = true
    deckMesh.castShadow = true
    houseGroup.add(deckMesh)

    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.8, 6.6), shojiWallMat)
    wallMesh.position.y = 2.4
    wallMesh.castShadow = true
    wallMesh.receiveShadow = true
    houseGroup.add(wallMesh)

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 0.22), lightWoodMat)
    doorFrame.position.set(0, 2.1, 3.32)
    doorFrame.castShadow = true
    houseGroup.add(doorFrame)

    const roof1Mesh = new THREE.Mesh(new THREE.ConeGeometry(8.2, 2.5, 4), pagodaRoofMat)
    roof1Mesh.position.y = 5.4
    roof1Mesh.rotation.y = Math.PI * 0.25
    roof1Mesh.castShadow = true
    roof1Mesh.receiveShadow = true
    houseGroup.add(roof1Mesh)

    const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.3, 8.6), timberMat)
    eaveTrim.position.y = 4.4
    eaveTrim.castShadow = true
    houseGroup.add(eaveTrim)

    const cupolaWall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.4, 3.0), shojiWallMat)
    cupolaWall.position.y = 6.4
    houseGroup.add(cupolaWall)

    const roof2Mesh = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.8, 4), pagodaRoofMat)
    roof2Mesh.position.y = 7.9
    roof2Mesh.rotation.y = Math.PI * 0.25
    roof2Mesh.castShadow = true
    houseGroup.add(roof2Mesh)

    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.25, 2.0, 8), pagodaGoldMat)
    finial.position.y = 9.5
    finial.castShadow = true
    houseGroup.add(finial)

    const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), pagodaGoldMat)
    finialBall.position.y = 10.6
    houseGroup.add(finialBall)

    const houseLanternOffsets = [
      [-4.4, 4.2, 3.8],
      [4.4, 4.2, 3.8],
      [-4.4, 4.2, -3.8],
      [4.4, 4.2, -3.8],
    ]
    houseLanternOffsets.forEach(([lx, ly, lz]) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5), timberMat)
      cord.position.set(lx, ly, lz)
      houseGroup.add(cord)

      const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 8), lanternGlowMat)
      lanternBody.position.set(lx, ly - 0.4, lz)
      houseGroup.add(lanternBody)
    })

    const houseLight = new THREE.PointLight(0xffbe6b, 1.8, 16)
    houseLight.position.set(0, 3.4, 2.5)
    houseGroup.add(houseLight)
    islandGroup.add(houseGroup)

    // Promised Vegetable & Tomato Garden Beds!
    const gardenBedY = getTerrainHeight(40.0, -32.0)
    const gardenBedGroup = new THREE.Group()
    gardenBedGroup.position.set(40.0, gardenBedY, -32.0)
    for (let row = 0; row < 3; row++) {
      const soilBed = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.25, 1.2), timberMat)
      soilBed.position.set(0, 0.1, row * 1.8)
      gardenBedGroup.add(soilBed)

      for (let t = 0; t < 4; t++) {
        const vine = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), bambooMat)
        vine.position.set((t - 1.5) * 1.0, 0.4, row * 1.8)
        gardenBedGroup.add(vine)

        const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), tomatoRedMat)
        tomato.position.set((t - 1.5) * 1.0 + 0.1, 0.45, row * 1.8 + 0.15)
        gardenBedGroup.add(tomato)
      }
    }
    islandGroup.add(gardenBedGroup)

    // Bamboo Grove near Future House
    for (let b = 0; b < 24; b++) {
      const bx = 55.0 + (Math.random() - 0.5) * 8.0
      const bz = -38.0 + (Math.random() - 0.5) * 10.0
      const by = getTerrainHeight(bx, bz)
      const bHeight = 5.0 + Math.random() * 3.5
      const bambooGeo = new THREE.CylinderGeometry(0.12, 0.16, bHeight, 6)
      const bambooMesh = new THREE.Mesh(bambooGeo, bambooMat)
      bambooMesh.position.set(bx, by + bHeight / 2, bz)
      bambooMesh.rotation.z = (Math.random() - 0.5) * 0.1
      bambooMesh.castShadow = true
      islandGroup.add(bambooMesh)
    }

    // -------------------------------------------------------------
    // 🌸 SAKURA & PINE TREES (Properly rooted on terrain)
    // -------------------------------------------------------------
    const sakuraTreePositions = [
      [-10, 52],
      [-22, 40],
      [-36, 32],
      [-52, 15],
      [-40, 0],
      [-18, -2],
      [-42, -22],
      [-58, -35],
      [-10, -32],
      [10, -25],
      [22, -10],
      [18, 18],
      [28, 38],
      [48, 18],
      [55, -15],
      [35, -55],
      [-5, 35],
      [-65, -10],
    ]

    sakuraTreePositions.forEach(([tx, tz], i) => {
      const ty = getTerrainHeight(tx, tz)
      const sTree = new THREE.Group()
      sTree.position.set(tx, ty, tz)
      const scale = 0.7 + ((i % 5) * 0.12)
      sTree.scale.set(scale, scale, scale)

      const sTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 5.0, 6), sakuraWoodMat)
      sTrunk.position.y = 2.5
      sTrunk.castShadow = true
      sTree.add(sTrunk)

      const sFoliage1 = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.6, 1),
        i % 2 === 0 ? sakuraFoliageMat : sakuraFoliageLightMat
      )
      sFoliage1.position.set(0, 5.2, 0)
      sTree.add(sFoliage1)

      const sFoliage2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), sakuraFoliageDeepMat)
      sFoliage2.position.set(1.3, 4.4, 0.7)
      sTree.add(sFoliage2)

      islandGroup.add(sTree)
      foliageMeshes.push(sFoliage1)
    })

    // Stylized Pine / Evergreen Trees on mountain slopes
    const pinePositions = [
      [-60, 30],
      [-48, 45],
      [-62, -25],
      [-40, -58],
      [-15, -55],
      [2, -50],
      [25, -45],
      [58, -50],
      [50, 35],
      [20, 52],
    ]

    pinePositions.forEach(([px, pz]) => {
      const py = getTerrainHeight(px, pz)
      const pineGroup = new THREE.Group()
      pineGroup.position.set(px, py, pz)

      const pTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 3.5, 6), timberMat)
      pTrunk.position.y = 1.75
      pineGroup.add(pTrunk)

      for (let t = 0; t < 3; t++) {
        const pCone = new THREE.Mesh(
          new THREE.ConeGeometry(2.4 - t * 0.5, 2.2, 6),
          t % 2 === 0 ? pineGreenMat : pineLightMat
        )
        pCone.position.y = 3.2 + t * 1.5
        pCone.castShadow = true
        pineGroup.add(pCone)
      }
      islandGroup.add(pineGroup)
    })

    // -------------------------------------------------------------
    // 🌺 600+ BLOOMING WILDFLOWERS & BUSHES (Planted flush on surface)
    // -------------------------------------------------------------
    const FLOWER_COUNT = 620
    const flowerMaterials = [flowerPinkMat, flowerWhiteMat, flowerYellowMat, flowerPurpleMat]
    for (let f = 0; f < FLOWER_COUNT; f++) {
      const angle = Math.random() * Math.PI * 2
      const rad = 6.0 + Math.random() * 66.0
      const fx = Math.cos(angle) * rad
      const fz = Math.sin(angle) * rad

      // Don't place inside lake
      if (Math.hypot(fx - (-26), fz - (-14)) < 15.0) continue

      const fy = getTerrainHeight(fx, fz)
      const fMat = flowerMaterials[f % flowerMaterials.length]
      const flower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25 + Math.random() * 0.16, 0), fMat)
      flower.position.set(fx, fy + 0.16, fz)
      flower.rotation.y = Math.random() * Math.PI
      islandGroup.add(flower)

      // Green Shrub / Bushes occasionally
      if (f % 5 === 0) {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + Math.random() * 0.45, 1), bushMat)
        bush.position.set(fx + (Math.random() - 0.5) * 2.0, fy + 0.35, fz + (Math.random() - 0.5) * 2.0)
        islandGroup.add(bush)
      }
    }

    // -------------------------------------------------------------
    // 🛤️ CONTINUOUS CUTE COBBLESTONE ROAD HIGHWAY
    // -------------------------------------------------------------
    const roadWaypoints = [
      new THREE.Vector3(0, 0, 60),
      new THREE.Vector3(-8, 0, 53),
      new THREE.Vector3(-16, 0, 46), // Stop 0: Coffee
      new THREE.Vector3(-28, 0, 36),
      new THREE.Vector3(-44, 0, 24), // Stop 1: Ankara
      new THREE.Vector3(-36, 0, 6),
      new THREE.Vector3(-26, 0, -8),
      new THREE.Vector3(-26, 0, -14), // Stop 2: Kimbap Bridge
      new THREE.Vector3(-36, 0, -26),
      new THREE.Vector3(-52, 0, -46), // Stop 3: Adana
      new THREE.Vector3(-32, 0, -28),
      new THREE.Vector3(-10, 0, -12),
      new THREE.Vector3(10, 0, 4),
      new THREE.Vector3(25, 0, 18),
      new THREE.Vector3(36, 0, 28), // Stop 4: Sakura Mountain
      new THREE.Vector3(38, 0, 6),
      new THREE.Vector3(42, 0, -16),
      new THREE.Vector3(48, 0, -42), // Stop 5: Asian Dream House
    ]

    const roadSpline = new THREE.CatmullRomCurve3(roadWaypoints)
    const roadPoints = roadSpline.getPoints(120)

    roadPoints.forEach((p, idx) => {
      const stoneGeo = new THREE.CylinderGeometry(1.2 + (idx % 3) * 0.15, 1.3, 0.14, 8)
      const stoneMat = idx % 2 === 0 ? stonePathMat : stonePathDarkMat
      const stone = new THREE.Mesh(stoneGeo, stoneMat)

      const offsetX = Math.sin(idx * 2) * 0.35
      const offsetZ = Math.cos(idx * 2) * 0.35
      const sx = p.x + offsetX
      const sz = p.z + offsetZ
      const sy = getTerrainHeight(sx, sz)

      stone.position.set(sx, sy + 0.08, sz)
      stone.rotation.y = idx * 0.45
      stone.receiveShadow = true
      islandGroup.add(stone)

      // Stone Lanterns along the road
      if (idx % 11 === 0 && idx > 0 && idx < 115) {
        const lx = p.x + (idx % 2 === 0 ? 2.6 : -2.6)
        const lz = p.z
        const ly = getTerrainHeight(lx, lz)

        const lanternGroup = new THREE.Group()
        lanternGroup.position.set(lx, ly, lz)

        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 0.5, 6), lanternStoneMat)
        base.position.y = 0.25
        lanternGroup.add(base)

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.1, 6), lanternStoneMat)
        post.position.y = 1.0
        lanternGroup.add(post)

        const chamber = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), lanternGlowMat)
        chamber.position.y = 1.7
        lanternGroup.add(chamber)

        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.42, 4), lanternStoneMat)
        roof.position.y = 2.15
        roof.rotation.y = Math.PI * 0.25
        lanternGroup.add(roof)

        const pLight = new THREE.PointLight(0xffdf80, 0.7, 9)
        pLight.position.set(0, 1.7, 0)
        lanternGroup.add(pLight)

        islandGroup.add(lanternGroup)
      }
    })

    // Wooden Trail Direction Signposts
    const signpostLocations = [
      { x: 0, z: 56 },
      { x: -28, z: 34 },
      { x: -28, z: 2 },
      { x: -38, z: -22 },
      { x: 12, z: 8 },
      { x: 40, z: -8 },
    ]

    signpostLocations.forEach(({ x, z }) => {
      const sy = getTerrainHeight(x, z)
      const sGroup = new THREE.Group()
      sGroup.position.set(x, sy, z)

      const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.8, 6), timberMat)
      sPost.position.y = 0.9
      sGroup.add(sPost)

      const sPlank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 0.1), lightWoodMat)
      sPlank.position.set(0.2, 1.5, 0)
      sPlank.rotation.z = -0.08
      sGroup.add(sPlank)

      islandGroup.add(sGroup)
    })

    // Floating Stardust Fireflies
    const fireflyCount = 60
    const fireflyGeo = new THREE.BufferGeometry()
    const fireflyPos = new Float32Array(fireflyCount * 3)
    for (let f = 0; f < fireflyCount; f++) {
      const fx = (Math.random() - 0.5) * 120
      const fz = (Math.random() - 0.5) * 120
      fireflyPos[f * 3 + 0] = fx
      fireflyPos[f * 3 + 1] = getTerrainHeight(fx, fz) + 1.2 + Math.random() * 3.0
      fireflyPos[f * 3 + 2] = fz
    }
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3))
    const fireflyMat = new THREE.PointsMaterial({
      size: 0.45,
      color: 0xfff07c,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    })
    const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat)
    scene.add(fireflyPoints)

    // Satellite Islands in Vast Sky
    const satelliteConfigs = [
      { pos: [-85, -4, -40], scale: 5.0 },
      { pos: [82, -5, 55], scale: 4.8 },
      { pos: [-65, -8, 75], scale: 4.2 },
      { pos: [80, -4, -70], scale: 5.2 },
      { pos: [0, -14, 95], scale: 4.0 },
    ]
    const satelliteMeshes = []
    satelliteConfigs.forEach(({ pos, scale }) => {
      const miniGeo = new THREE.DodecahedronGeometry(scale, 0)
      const miniMesh = new THREE.Mesh(miniGeo, grassMat)
      miniMesh.position.set(...pos)
      miniMesh.castShadow = true
      scene.add(miniMesh)
      satelliteMeshes.push({ mesh: miniMesh, basePos: [...pos], speed: 0.5 + Math.random() * 0.3 })
    })

    // Clouds
    const cloudsGroup = new THREE.Group()
    scene.add(cloudsGroup)
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      flatShading: true,
    })
    const cloudList = []
    for (let c = 0; c < 32; c++) {
      const cGroup = new THREE.Group()
      const partsCount = 4 + Math.floor(Math.random() * 5)
      for (let p = 0; p < partsCount; p++) {
        const sphereGeo = new THREE.SphereGeometry(2.8 + Math.random() * 2.5, 6, 5)
        const sphere = new THREE.Mesh(sphereGeo, cloudMat)
        sphere.position.set(
          (p - partsCount / 2) * 3.2,
          Math.sin(p) * 0.8,
          (Math.random() - 0.5) * 2.8
        )
        cGroup.add(sphere)
      }
      const angle = (c / 32) * Math.PI * 2
      const radius = 95 + Math.random() * 45
      const cy = -18 + Math.random() * 16
      cGroup.position.set(Math.cos(angle) * radius, cy, Math.sin(angle) * radius)
      cloudsGroup.add(cGroup)
      cloudList.push({ group: cGroup, angle, radius, cy, speed: 0.0003 + Math.random() * 0.0003 })
    }

    // Drifting Sakura Petals
    const PETAL_COUNT = 360
    const petalGeo = new THREE.BufferGeometry()
    const petalPositions = new Float32Array(PETAL_COUNT * 3)
    const petalSpeeds = new Float32Array(PETAL_COUNT)

    for (let i = 0; i < PETAL_COUNT; i++) {
      petalPositions[i * 3 + 0] = (Math.random() - 0.5) * 150
      petalPositions[i * 3 + 1] = Math.random() * 38 + 1
      petalPositions[i * 3 + 2] = (Math.random() - 0.5) * 150
      petalSpeeds[i] = 0.024 + Math.random() * 0.04
    }
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3))

    const petalCanvas = document.createElement('canvas')
    petalCanvas.width = 64
    petalCanvas.height = 64
    const pCtx = petalCanvas.getContext('2d')
    pCtx.fillStyle = '#ffaec0'
    pCtx.beginPath()
    pCtx.ellipse(32, 32, 24, 14, Math.PI / 4, 0, Math.PI * 2)
    pCtx.fill()
    const petalTexture = new THREE.CanvasTexture(petalCanvas)

    const petalMat = new THREE.PointsMaterial({
      size: 0.85,
      map: petalTexture,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
    const petalPoints = new THREE.Points(petalGeo, petalMat)
    scene.add(petalPoints)

    // 6 Milestone Memory Crystals
    const crystalMeshes = []
    JOURNEY_STOPS.forEach((mc) => {
      const cy = getTerrainHeight(mc.pos[0], mc.pos[2]) + 1.4
      const cGroup = new THREE.Group()
      cGroup.position.set(mc.pos[0], cy, mc.pos[2])

      const diamondGeo = new THREE.OctahedronGeometry(1.0, 0)
      const diamondMat = new THREE.MeshStandardMaterial({
        color: mc.color,
        emissive: mc.color,
        emissiveIntensity: 0.75,
        roughness: 0.15,
        metalness: 0.5,
        transparent: true,
        opacity: 0.95,
      })
      const diamondMesh = new THREE.Mesh(diamondGeo, diamondMat)
      diamondMesh.castShadow = true
      cGroup.add(diamondMesh)

      const ringGeo = new THREE.TorusGeometry(1.4, 0.06, 6, 16)
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })
      const ringMesh = new THREE.Mesh(ringGeo, ringMat)
      ringMesh.rotation.x = Math.PI * 0.35
      cGroup.add(ringMesh)

      const coreGeo = new THREE.SphereGeometry(0.4, 8, 8)
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
      const coreMesh = new THREE.Mesh(coreGeo, coreMat)
      cGroup.add(coreMesh)

      const cLight = new THREE.PointLight(mc.color, 1.8, 11.0)
      cLight.position.y = 0.2
      cGroup.add(cLight)

      scene.add(cGroup)
      crystalMeshes.push({
        id: mc.id,
        group: cGroup,
        diamond: diamondMesh,
        ring: ringMesh,
        light: cLight,
        baseY: cy,
        collected: false,
      })
    })

    // Player Character: Starts directly at the Grand Entrance Gate!
    const startY = getTerrainHeight(0.0, 60.0)
    const playerGroup = new THREE.Group()
    playerGroup.position.set(0.0, startY, 60.0)
    scene.add(playerGroup)

    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xfffdfa, flatShading: true })
    const blushMat = new THREE.MeshLambertMaterial({ color: 0xffa0b4 })
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2d3142 })
    const scarfMat = new THREE.MeshLambertMaterial({ color: 0xff6b8b, flatShading: true })

    const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), bodyMat)
    bodyMesh.position.y = 0.58
    bodyMesh.castShadow = true
    playerGroup.add(bodyMesh)

    const earGeo = new THREE.ConeGeometry(0.22, 0.75, 6)
    const earL = new THREE.Mesh(earGeo, bodyMat)
    earL.position.set(-0.3, 1.25, 0)
    earL.rotation.z = 0.2
    earL.castShadow = true
    playerGroup.add(earL)
    const earR = new THREE.Mesh(earGeo, bodyMat)
    earR.position.set(0.3, 1.25, 0)
    earR.rotation.z = -0.2
    earR.castShadow = true
    playerGroup.add(earR)

    const eyeGeo = new THREE.SphereGeometry(0.065, 6, 6)
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat)
    eyeL.position.set(-0.2, 0.65, 0.5)
    playerGroup.add(eyeL)
    const eyeR = eyeL.clone()
    eyeR.position.x = 0.2
    playerGroup.add(eyeR)

    const blushGeo = new THREE.SphereGeometry(0.085, 6, 6)
    const blushL = new THREE.Mesh(blushGeo, blushMat)
    blushL.position.set(-0.32, 0.52, 0.46)
    playerGroup.add(blushL)
    const blushR = blushL.clone()
    blushR.position.x = 0.32
    playerGroup.add(blushR)

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.1, 6, 12), scarfMat)
    scarf.position.set(0, 0.3, 0)
    scarf.rotation.x = Math.PI * 0.5
    playerGroup.add(scarf)

    const flowerMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), sakuraFoliageDeepMat)
    flowerMesh.position.set(0.35, 1.05, 0.26)
    playerGroup.add(flowerMesh)

    const shadowMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 12),
      new THREE.MeshBasicMaterial({ color: 0x3d4b3d, transparent: true, opacity: 0.35 })
    )
    shadowMesh.rotation.x = -Math.PI / 2
    shadowMesh.position.y = 0.04
    playerGroup.add(shadowMesh)

    // Tap Target Marker
    const tapMarkerMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.75, 16),
      new THREE.MeshBasicMaterial({ color: 0xff6b8b, transparent: true, opacity: 0, side: THREE.DoubleSide })
    )
    tapMarkerMesh.rotation.x = -Math.PI / 2
    tapMarkerMesh.position.set(0, 0.05, 0)
    scene.add(tapMarkerMesh)
    tapMarkerMeshRef.current = tapMarkerMesh

    // Particle Burst
    const burstParticles = []
    const createBurst = (pos, color) => {
      sound.playCatch()
      for (let p = 0; p < 42; p++) {
        const pMesh = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.18, 0),
          new THREE.MeshBasicMaterial({ color: color || 0xffe680 })
        )
        pMesh.position.copy(pos)
        const angle = Math.random() * Math.PI * 2
        const elev = (Math.random() - 0.2) * Math.PI
        const speed = 0.12 + Math.random() * 0.22
        const vel = new THREE.Vector3(
          Math.cos(angle) * Math.cos(elev) * speed,
          Math.sin(elev) * speed + 0.12,
          Math.sin(angle) * Math.cos(elev) * speed
        )
        scene.add(pMesh)
        burstParticles.push({ mesh: pMesh, vel, life: 1.0 })
      }
    }

    // 5. Movement variables
    const playerState = {
      pos: new THREE.Vector3(0.0, startY, 60.0),
      vel: new THREE.Vector3(0, 0, 0),
      facingAngle: Math.PI,
      targetAngle: Math.PI,
      isMoving: false,
      stepTimer: 0,
    }

    const cameraTarget = new THREE.Vector3(0.0, startY, 60.0)
    const raycaster = new THREE.Raycaster()
    const mouseVector = new THREE.Vector2()

    // Raycast Handler
    const handleTapRaycast = (clientX, clientY) => {
      const rect = container.getBoundingClientRect()
      mouseVector.x = ((clientX - rect.left) / rect.width) * 2 - 1
      mouseVector.y = -((clientY - rect.top) / rect.height) * 2 + 1

      raycaster.setFromCamera(mouseVector, camera)
      const hits = raycaster.intersectObjects(walkableMeshes, true)
      if (hits.length > 0) {
        const point = hits[0].point
        if (Math.hypot(point.x, point.z) < 73.0) {
          tapTargetRef.current = new THREE.Vector3(point.x, getTerrainHeight(point.x, point.z), point.z)
          tapMarkerMesh.position.set(point.x, tapTargetRef.current.y + 0.1, point.z)
          tapMarkerMesh.material.opacity = 0.95
          tapMarkerMesh.scale.set(1, 1, 1)
          sound.playKoto(1)
        }
      }
    }

    const handleCanvasClick = (e) => {
      if (cameraOrbitRef.current.wasDragging) return
      handleTapRaycast(e.clientX, e.clientY)
    }

    // Pointer Drag handlers
    const onPointerDown = (e) => {
      if (e.target !== canvas && e.target !== container) return
      cameraOrbitRef.current.isDragging = true
      cameraOrbitRef.current.wasDragging = false
      cameraOrbitRef.current.dragStart = { x: e.clientX, y: e.clientY }
      cameraOrbitRef.current.startTheta = cameraOrbitRef.current.theta
      cameraOrbitRef.current.startPhi = cameraOrbitRef.current.phi
    }

    const onPointerMove = (e) => {
      if (!cameraOrbitRef.current.isDragging) return
      const dx = e.clientX - cameraOrbitRef.current.dragStart.x
      const dy = e.clientY - cameraOrbitRef.current.dragStart.y

      if (Math.hypot(dx, dy) > 6) {
        cameraOrbitRef.current.wasDragging = true
      }

      cameraOrbitRef.current.theta = cameraOrbitRef.current.startTheta - dx * 0.0055
      cameraOrbitRef.current.phi = Math.max(
        0.08,
        Math.min(Math.PI * 0.42, cameraOrbitRef.current.startPhi + dy * 0.0045)
      )
    }

    const onPointerUp = () => {
      cameraOrbitRef.current.isDragging = false
    }

    canvas.addEventListener('click', handleCanvasClick)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    // Keyboard handlers
    const handleKeyDown = (e) => {
      if (['ArrowUp', 'KeyW', 'w', 'W'].includes(e.code || e.key)) keysRef.current.forward = true
      if (['ArrowDown', 'KeyS', 's', 'S'].includes(e.code || e.key)) keysRef.current.backward = true
      if (['ArrowLeft', 'KeyA', 'a', 'A'].includes(e.code || e.key)) keysRef.current.left = true
      if (['ArrowRight', 'KeyD', 'd', 'D'].includes(e.code || e.key)) keysRef.current.right = true
      if (keysRef.current.forward || keysRef.current.backward || keysRef.current.left || keysRef.current.right) {
        tapTargetRef.current = null
      }
    }

    const handleKeyUp = (e) => {
      if (['ArrowUp', 'KeyW', 'w', 'W'].includes(e.code || e.key)) keysRef.current.forward = false
      if (['ArrowDown', 'KeyS', 's', 'S'].includes(e.code || e.key)) keysRef.current.backward = false
      if (['ArrowLeft', 'KeyA', 'a', 'A'].includes(e.code || e.key)) keysRef.current.left = false
      if (['ArrowRight', 'KeyD', 'd', 'D'].includes(e.code || e.key)) keysRef.current.right = false
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    const handleResize = () => {
      if (!container) return
      width = container.clientWidth || window.innerWidth
      height = container.clientHeight || window.innerHeight
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(container)

    // 6. Main 60FPS Game Render Loop
    let animationFrameId
    let clock = new THREE.Clock()

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate)

      const delta = Math.min(clock.getDelta(), 0.1)
      const elapsedTime = clock.getElapsedTime()

      // Wind sway on Sakura foliage
      foliageMeshes.forEach((mesh, i) => {
        mesh.rotation.y = Math.sin(elapsedTime * 1.2 + i) * 0.08
        mesh.rotation.z = Math.cos(elapsedTime * 1.0 + i) * 0.06
      })

      // Rising Coffee Steam Puffs
      steamPuffs.forEach(({ mesh, offset, cupX, cupZ }) => {
        const loopT = (elapsedTime * 0.8 + offset) % 2.0
        mesh.position.y = 0.85 + loopT * 0.45
        mesh.position.x = cupX + Math.sin(elapsedTime * 2.0 + offset) * 0.04
        mesh.position.z = cupZ + Math.cos(elapsedTime * 2.0 + offset) * 0.04
        mesh.scale.setScalar(0.7 + loopT * 0.6)
        mesh.material.opacity = Math.max(0, 0.45 * (1 - loopT / 2.0))
      })

      // Sky Lanterns float & bob
      skyLanterns.forEach(({ mesh, baseY, speed, offset }) => {
        mesh.position.y = baseY + Math.sin(elapsedTime * 1.5 + offset) * 1.2
        mesh.rotation.y += 0.008
      })

      // Pond Water Shimmer
      if (pondMesh) {
        pondMesh.rotation.y = Math.sin(elapsedTime * 0.5) * 0.02
      }

      // Fireflies gentle oscillation
      const ffPos = fireflyGeo.attributes.position.array
      for (let f = 0; f < fireflyCount; f++) {
        ffPos[f * 3 + 1] += Math.sin(elapsedTime * 2.0 + f) * 0.012
      }
      fireflyGeo.attributes.position.needsUpdate = true

      // Satellite rocks float
      satelliteMeshes.forEach(({ mesh, basePos, speed }, i) => {
        mesh.position.y = basePos[1] + Math.sin(elapsedTime * speed + i) * 0.8
        mesh.rotation.y += 0.003 * speed
      })

      // Clouds orbit
      cloudList.forEach((c) => {
        c.angle += c.speed
        c.group.position.x = Math.cos(c.angle) * c.radius
        c.group.position.z = Math.sin(c.angle) * c.radius
      })

      // Falling Sakura petals
      const positions = petalGeo.attributes.position.array
      for (let i = 0; i < PETAL_COUNT; i++) {
        positions[i * 3 + 1] -= petalSpeeds[i]
        positions[i * 3 + 0] += Math.sin(elapsedTime + i) * 0.02
        positions[i * 3 + 2] += Math.cos(elapsedTime + i) * 0.02

        if (positions[i * 3 + 1] < -8) {
          positions[i * 3 + 1] = 35
          positions[i * 3 + 0] = (Math.random() - 0.5) * 140
          positions[i * 3 + 2] = (Math.random() - 0.5) * 140
        }
      }
      petalGeo.attributes.position.needsUpdate = true

      // Memory Crystals animation & pickup
      crystalMeshes.forEach((cm) => {
        if (!cm.collected) {
          cm.group.position.y = cm.baseY + Math.sin(elapsedTime * 2.2 + cm.id) * 0.28
          cm.diamond.rotation.y += 0.02
          cm.diamond.rotation.x = Math.sin(elapsedTime * 1.5 + cm.id) * 0.2
          cm.ring.rotation.z += 0.03

          const distToPlayer = playerState.pos.distanceTo(cm.group.position)
          if (distToPlayer < 2.8) {
            cm.collected = true
            cm.group.visible = false
            createBurst(cm.group.position, JOURNEY_STOPS.find((s) => s.id === cm.id)?.color)
            sound.playCrystalShimmer(cm.id)

            setCollectedCrystals((prev) => {
              const next = [...new Set([...prev, cm.id])]
              if (next.length === JOURNEY_STOPS.length) {
                setTimeout(() => {
                  sound.playFanfare()
                  setShowVictory(true)
                }, 1000)
              }
              return next
            })

            setActiveMemory(JOURNEY_STOPS.find((s) => s.id === cm.id))
          }
        }
      })

      // Burst particles
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const bp = burstParticles[i]
        bp.mesh.position.add(bp.vel)
        bp.vel.y -= 0.004
        bp.life -= 0.022
        bp.mesh.scale.setScalar(Math.max(0, bp.life))
        if (bp.life <= 0) {
          scene.remove(bp.mesh)
          burstParticles.splice(i, 1)
        }
      }

      // Tap marker
      if (tapMarkerMesh.material.opacity > 0) {
        tapMarkerMesh.scale.addScalar(0.015)
        tapMarkerMesh.material.opacity -= 0.02
      }

      // Movement Calculations (13.5 speed)
      const moveInput = new THREE.Vector2(0, 0)

      if (keysRef.current.forward) moveInput.y -= 1
      if (keysRef.current.backward) moveInput.y += 1
      if (keysRef.current.left) moveInput.x -= 1
      if (keysRef.current.right) moveInput.x += 1

      if (joystickInputRef.current.x !== 0 || joystickInputRef.current.y !== 0) {
        moveInput.x = joystickInputRef.current.x
        moveInput.y = joystickInputRef.current.y
        tapTargetRef.current = null
      }

      if (tapTargetRef.current) {
        const dx = tapTargetRef.current.x - playerState.pos.x
        const dz = tapTargetRef.current.z - playerState.pos.z
        const dist = Math.hypot(dx, dz)
        if (dist > 0.4) {
          moveInput.x = dx / dist
          moveInput.y = dz / dist
        } else {
          tapTargetRef.current = null
        }
      }

      const isInputActive = moveInput.lengthSq() > 0.01

      if (isInputActive) {
        moveInput.normalize()

        const camAngle = cameraOrbitRef.current.theta
        const worldMoveX = moveInput.x * Math.cos(camAngle) + moveInput.y * Math.sin(camAngle)
        const worldMoveZ = -moveInput.x * Math.sin(camAngle) + moveInput.y * Math.cos(camAngle)

        const speed = 13.5 * delta
        playerState.vel.x = worldMoveX * speed
        playerState.vel.z = worldMoveZ * speed

        playerState.targetAngle = Math.atan2(worldMoveX, worldMoveZ)
        playerState.isMoving = true

        playerState.stepTimer += delta
        if (playerState.stepTimer > 0.22) {
          sound.playStepChime()
          playerState.stepTimer = 0
        }
      } else {
        playerState.vel.multiplyScalar(0.72)
        playerState.isMoving = false
      }

      // Constrain position to mega island boundary (radius ~72.0)
      const nextX = playerState.pos.x + playerState.vel.x
      const nextZ = playerState.pos.z + playerState.vel.z
      const distFromCenter = Math.hypot(nextX, nextZ)

      if (distFromCenter < 72.0) {
        playerState.pos.x = nextX
        playerState.pos.z = nextZ
      }

      // Exact Terrain Surface Elevation
      const groundY = getTerrainHeight(playerState.pos.x, playerState.pos.z)
      playerState.pos.y += (groundY - playerState.pos.y) * 0.25

      // Smooth Character Rotation
      let angleDiff = playerState.targetAngle - playerState.facingAngle
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
      playerState.facingAngle += angleDiff * 0.22

      // Walking bounce
      const bounce = playerState.isMoving
        ? Math.abs(Math.sin(elapsedTime * 14)) * 0.22
        : Math.sin(elapsedTime * 2.5) * 0.03
      playerGroup.position.set(playerState.pos.x, playerState.pos.y + bounce, playerState.pos.z)
      playerGroup.rotation.y = playerState.facingAngle

      earL.rotation.z = 0.2 + (playerState.isMoving ? Math.sin(elapsedTime * 14) * 0.15 : 0)
      earR.rotation.z = -0.2 - (playerState.isMoving ? Math.sin(elapsedTime * 14) * 0.15 : 0)

      // Smooth Follow Camera Orbit
      cameraTarget.lerp(new THREE.Vector3(playerState.pos.x, playerState.pos.y + 1.2, playerState.pos.z), 0.08)

      const orbitTheta = cameraOrbitRef.current.theta
      const orbitPhi = cameraOrbitRef.current.phi
      const orbitRadius = isMobile ? 32 : 38

      camera.position.x = cameraTarget.x + orbitRadius * Math.sin(orbitTheta) * Math.cos(orbitPhi)
      camera.position.y = cameraTarget.y + orbitRadius * Math.sin(orbitPhi) + 3.8
      camera.position.z = cameraTarget.z + orbitRadius * Math.cos(orbitTheta) * Math.cos(orbitPhi)

      camera.lookAt(cameraTarget)

      // Render
      renderer.render(scene, camera)
    }

    animate()

    // Cleanup
    return () => {
      cancelAnimationFrame(animationFrameId)
      resizeObserver.disconnect()
      canvas.removeEventListener('click', handleCanvasClick)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      renderer.dispose()
    }
  }, [isMobile])

  // Mobile Virtual Joystick Touch Handlers
  const handleJoystickTouchStart = (e) => {
    e.stopPropagation()
    const touch = e.touches[0]
    joystickBaseRef.current = { x: touch.clientX, y: touch.clientY }
    setTouchActive(true)
    setTouchPos({ x: 0, y: 0 })
    joystickInputRef.current = { x: 0, y: 0 }
  }

  const handleJoystickTouchMove = (e) => {
    e.stopPropagation()
    if (!touchActive) return
    const touch = e.touches[0]
    const maxRadius = 45

    const dx = touch.clientX - joystickBaseRef.current.x
    const dy = touch.clientY - joystickBaseRef.current.y
    const dist = Math.hypot(dx, dy)
    const angle = Math.atan2(dy, dx)

    const clampedDist = Math.min(dist, maxRadius)
    const posX = Math.cos(angle) * clampedDist
    const posY = Math.sin(angle) * clampedDist

    setTouchPos({ x: posX, y: posY })

    joystickInputRef.current = {
      x: posX / maxRadius,
      y: posY / maxRadius,
    }
  }

  const handleJoystickTouchEnd = (e) => {
    e.stopPropagation()
    setTouchActive(false)
    setTouchPos({ x: 0, y: 0 })
    joystickInputRef.current = { x: 0, y: 0 }
  }

  const handleRecenterCamera = () => {
    sound.playChime()
    cameraOrbitRef.current.theta = Math.PI * 0.05
    cameraOrbitRef.current.phi = Math.PI * 0.24
  }

  return (
    <div className="sakura-island-3d-wrapper" ref={containerRef}>
      {/* 3D WebGL Canvas */}
      <canvas ref={canvasRef} className="sakura-3d-canvas" />

      {/* Aesthetic 3D Island Loading Screen with % Tracking */}
      <AnimatePresence>
        {!isSceneReady && (
          <motion.div
            className="island-loading-overlay"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.6, ease: 'easeInOut' }}
          >
            <div className="island-loading-card">
              <motion.div
                className="loading-sakura-icon"
                animate={{ rotate: 360, scale: [1, 1.12, 1] }}
                transition={{ repeat: Infinity, duration: 3.5, ease: 'linear' }}
              >
                🌸
              </motion.div>

              <span className="loading-kanji-sub">桜の島 · 5. AYIMIZ</span>
              <h3 className="loading-title">Sakura Adası Yükleniyor</h3>

              {/* Glowing Percentage Number */}
              <div className="loading-percentage-display">
                <span className="loading-pct-number">{loadingProgress}%</span>
              </div>

              {/* Progress Bar */}
              <div className="loading-progress-track">
                <motion.div
                  className="loading-progress-bar"
                  style={{ width: `${loadingProgress}%` }}
                  transition={{ ease: 'easeOut', duration: 0.3 }}
                />
              </div>

              {/* Step detail caption */}
              <motion.p
                key={loadingStep}
                className="loading-status-text"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
              >
                {loadingStep}
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top HUD: Milestone Tracker & Next Destination Guide */}
      <div className="island-hud-header">
        <div className="hud-left-group">
          <div className="crystal-tracker-pill">
            <span className="crystal-icon">💎</span>
            <span className="tracker-text">
              Hatıralarımız: <strong>{collectedCrystals.length} / {JOURNEY_STOPS.length}</strong>
            </span>
            <div className="mini-crystal-dots">
              {JOURNEY_STOPS.map((c) => (
                <span
                  key={c.id}
                  className={`crystal-dot ${collectedCrystals.includes(c.id) ? 'active' : ''}`}
                  style={{ '--dot-color': c.lightColor }}
                >
                  {collectedCrystals.includes(c.id) ? '💖' : '⚪'}
                </span>
              ))}
            </div>
          </div>

          <div className="next-dest-pill">
            <span className="dest-icon">📍</span>
            <span className="dest-text">{currentDestination}</span>
          </div>
        </div>

        <div className="hud-actions-right">
          <button
            className="hud-logbook-btn"
            onClick={() => {
              sound.playKoto(2)
              setShowLogbook(true)
            }}
            title="Hatıra Günlüğü"
          >
            📖 Günlük
          </button>

          <button
            className="hud-recenter-btn"
            onClick={handleRecenterCamera}
            title="Kamerayı Sıfırla"
            aria-label="Kamerayı Sıfırla"
          >
            🎥 Sıfırla
          </button>
        </div>
      </div>

      {/* Control Guide Pill */}
      <AnimatePresence>
        {showGuide && (
          <motion.div
            className="island-guide-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4 }}
          >
            <div className="guide-content">
              <span className="guide-icon">🌸</span>
              <div className="guide-texts">
                <strong>Büyük Hatıralar Yolculuğu:</strong>
                <p>
                  {isMobile
                    ? 'Giriş kapısından başla! Sol alttaki joystick ile taş yolları ve köprüleri takip ederek ilerle.'
                    : 'Giriş kapısından başla! WASD / Yön tuşları veya tıklayarak taş yollardan sırayla ilerle.'}
                </p>
              </div>
            </div>
            <button className="guide-close-btn" onClick={() => setShowGuide(false)}>
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Virtual Joystick */}
      <div
        className="virtual-joystick-zone"
        onTouchStart={handleJoystickTouchStart}
        onTouchMove={handleJoystickTouchMove}
        onTouchEnd={handleJoystickTouchEnd}
        onTouchCancel={handleJoystickTouchEnd}
      >
        <div className="joystick-base">
          <div
            className="joystick-thumb"
            style={{
              transform: `translate(${touchPos.x}px, ${touchPos.y}px)`,
            }}
          >
            🌸
          </div>
        </div>
        <span className="joystick-label">Yönlendir</span>
      </div>

      {/* Memory Card Modal on Stop Pickup */}
      <AnimatePresence>
        {activeMemory && (
          <div className="memory-modal-backdrop" onClick={() => setActiveMemory(null)}>
            <motion.div
              className="memory-card-modal polaroid-card"
              initial={{ opacity: 0, scale: 0.85, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85, y: 30 }}
              transition={{ type: 'spring', damping: 22, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="memory-card-kanji">{activeMemory.kanji}</div>
              <div className="memory-card-tag">
                <span>{activeMemory.icon}</span> {activeMemory.dateTag}
              </div>
              <h3 className="memory-card-title">{activeMemory.title}</h3>

              <div className="memory-quote-box">
                <p className="memory-quote-text">“{activeMemory.quote}”</p>
              </div>

              <div className="memory-modal-footer">
                <span className="memory-progress-hint">
                  🌸 {collectedCrystals.length} / {JOURNEY_STOPS.length} Hatıra Keşfedildi
                </span>
                <motion.button
                  className="memory-continue-btn"
                  onClick={() => {
                    sound.playChime()
                    setActiveMemory(null)
                  }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  Yolculuğa Devam Et 🌿✨
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Hatıra Günlüğü (Memory Logbook Modal) */}
      <AnimatePresence>
        {showLogbook && (
          <div className="memory-modal-backdrop" onClick={() => setShowLogbook(false)}>
            <motion.div
              className="logbook-modal-card"
              initial={{ opacity: 0, scale: 0.9, y: 25 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 25 }}
              transition={{ duration: 0.3 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="logbook-header">
                <div className="logbook-title-wrap">
                  <span className="logbook-icon">📖</span>
                  <h3>Bizim Hatıra Günlüğümüz</h3>
                </div>
                <button className="logbook-close-btn" onClick={() => setShowLogbook(false)}>
                  ✕
                </button>
              </div>

              <div className="logbook-scroll-area">
                {JOURNEY_STOPS.map((mc) => {
                  const isUnlocked = collectedCrystals.includes(mc.id)
                  return (
                    <div
                      key={mc.id}
                      className={`logbook-item ${isUnlocked ? 'unlocked' : 'locked'} ${mc.id === 0 ? 'origin-item' : ''}`}
                    >
                      <div className="logbook-item-stamp">
                        <span className="log-badge">{mc.dateTag}</span>
                        <span className="log-kanji">{mc.kanji}</span>
                      </div>
                      <div className="logbook-item-body">
                        <h4>
                          {mc.icon} {mc.title}
                        </h4>
                        {isUnlocked ? (
                          <p>“{mc.quote}”</p>
                        ) : (
                          <p className="locked-hint">🔒 Adada bu hatıra taşını bulunca açılacak...</p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Victory Ceremony Card when all Stops are Discovered */}
      <AnimatePresence>
        {showVictory && !activeMemory && !showLogbook && (
          <div className="victory-ceremony-backdrop">
            <motion.div
              className="victory-ceremony-card"
              initial={{ opacity: 0, scale: 0.8, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', damping: 20 }}
            >
              <div className="victory-crown-emoji">👑🌸✨</div>
              <span className="victory-badge">5. Ayımız Kutlu Olsun!</span>
              <h2 className="victory-title">Tüm Yolculuğu Tamamladın!</h2>
              <p className="victory-desc">
                İlk kahve masamızdan, Ankara akşamına, kimbap soframıza, Adana sahilinden geleceğimizdeki
                o bahçeli evimize kadar... Her anım seninle güzel Ayşen. 5. ayımız kutlu olsun bir tanem!
              </p>

              <div className="victory-actions">
                <motion.button
                  className="victory-primary-btn"
                  onClick={() => {
                    sound.playChime()
                    setShowVictory(false)
                    setShowLogbook(true)
                  }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  Hatıra Günlüğünü Aç 📖✨
                </motion.button>

                <button className="victory-stay-btn" onClick={() => setShowVictory(false)}>
                  Adada Gezinmeye Devam Et 🌿🌸
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
