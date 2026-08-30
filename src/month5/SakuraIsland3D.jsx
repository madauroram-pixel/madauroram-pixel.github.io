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
      'Her şey dördümüzün beraber oturduğu bir kahve masası ile başladı, o zamandan etkilenmiştim daha',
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
      'Ankara’da baş başa yediğimiz yemek, birbirimize bakıp tokuşturduğumuz kadehler, seninle geçen hergün ışıl ışıl ve dolu dolu',
    icon: '🍶',
  },
  {
    id: 2,
    title: '2. Ay: Kimbap Molası',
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
      'İlk uzak mesafede geçen ay dönümümüz, gözlerimi kapattığımda kalbimin senin yanında attığını biliyorum',
    icon: '💌',
  },
  {
    id: 5,
    title: '5. Ay & Geleceğimiz: Geleceğimize dilek',
    kanji: '永遠',
    dateTag: 'Eylül 2026 & Sonsuzluk',
    badge: '5. Ayımız · Bizim Evimize dilek',
    pos: [48.0, 0, -42.0],
    color: 0xff4d6d,
    lightColor: '#ff4d6d',
    guideHint: 'Zirve: Bizim Bahçeli Evimiz',
    quote:
      '5. ayımız birtanem!! İnşallah ileride kendi evimizde bu mesafeler olmadan beraber kalkar, beraber kahvaltı yaparız. Belki bahçeli evimiz olur, sana domates salatalık toplar, yemek yaparım haha. Eylül’e geldik, Ekim az kaldı, yakında seni göreceğim için çok mutluyum, seni seviyorum. ',
    icon: '🏡',
  },
]

const RIVER_CONTROL = [
  [15, -65],
  [5, -45],
  [-10, -30],
  [-26, -14],
  [-8, -2],
  [-5, 20],
  [12, 35],
  [25, 60],
]

const riverCurveStatic = new THREE.CatmullRomCurve3(
  RIVER_CONTROL.map(([x, z]) => new THREE.Vector3(x, 0, z))
)
const RIVER_SAMPLES = riverCurveStatic.getPoints(90)

const distToRiver = (x, z) => {
  let min = Infinity
  for (let i = 0; i < RIVER_SAMPLES.length; i++) {
    const p = RIVER_SAMPLES[i]
    const dx = x - p.x
    const dz = z - p.z
    const d = dx * dx + dz * dz
    if (d < min) min = d
  }
  return Math.sqrt(min)
}

const smooth01 = (t) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

// -------------------------------------------------------------
// UNIFIED ORGANIC TERRAIN HEIGHT FUNCTION (No harsh cylinder blocks!)
// -------------------------------------------------------------
export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z)
  if (dist > 76.0) return -12.0

  const dR = distToRiver(x, z)
  const dLake = Math.hypot(x + 26, z + 14)

  // Calm the meadow waves near water so shorelines read cleanly
  const calm = Math.min(smooth01(dR / 7), 0.1 + 0.9 * smooth01((dLake - 6) / 14))
  let h =
    (Math.sin(x * 0.045) * 0.75 +
      Math.cos(z * 0.045) * 0.75 +
      Math.sin(x * 0.09 + z * 0.08) * 0.45) *
    (0.15 + 0.85 * calm)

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

  // 4. Adana Lakeside Promenade ([-52, -46]) - scenic coastal slope
  const dAdana = Math.hypot(x - (-52), z - (-46))
  if (dAdana < 20) {
    h += Math.cos((dAdana / 20) * (Math.PI / 2)) * 2.2
  }

  // 5. Grand Sakura Mountain ([36, 28]) - majestic high peak
  const dSakura = Math.hypot(x - 36, z - 28)
  if (dSakura < 25) {
    h += Math.cos((dSakura / 25) * (Math.PI / 2)) * 4.6
  }

  // 6. Asian Dream House Hill ([48, -42]) - elevated tea garden plateau
  const dHouse = Math.hypot(x - 48, z - (-42))
  if (dHouse < 26) {
    h += Math.cos((dHouse / 26) * (Math.PI / 2)) * 4.2
  }

  // Carved river channel
  h -= (1 - smooth01(dR / 5.5)) * 1.0

  // Lotus lake bowl + raised dry shore ring
  h -= (1 - smooth01(dLake / 16)) * 1.2
  if (dLake > 13 && dLake < 21) {
    h += Math.sin(((dLake - 13) / 8) * Math.PI) * 0.55
  }

  // Smooth island cliff rim drop
  if (dist > 58.0) {
    const rim = (dist - 58.0) / 18.0
    h -= rim * rim * 3.5
  }

  return h
}

const MIN_CAMERA_RADIUS = 12
const MAX_CAMERA_RADIUS = 68
const DEFAULT_RADIUS_MOBILE = 32
const DEFAULT_RADIUS_DESKTOP = 38
const DEFAULT_THETA = Math.PI * 0.05
const DEFAULT_PHI = Math.PI * 0.24

const triggerHaptic = (pattern = 15) => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(pattern)
    } catch { }
  }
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
  const [expandedLogId, setExpandedLogId] = useState(0)
  const [showVictory, setShowVictory] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isMuted, setIsMuted] = useState(() => sound.muted)
  const [zoomPercent, setZoomPercent] = useState(100)
  const [showZoomToast, setShowZoomToast] = useState(false)
  const [radarPos, setRadarPos] = useState({ x: 0, z: 60, angle: 0 })
  const [showRadar, setShowRadar] = useState(true)
  const zoomToastTimerRef = useRef(null)

  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && (window.innerWidth <= 768 || 'ontouchstart' in window)
  )
  const [currentDestination, setCurrentDestination] = useState(JOURNEY_STOPS[0].guideHint)
  const nextStop = JOURNEY_STOPS.find((s) => !collectedCrystals.includes(s.id))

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

  // Camera Orbit & Zoom state with smooth damping targets
  const cameraOrbitRef = useRef({
    theta: DEFAULT_THETA,
    phi: DEFAULT_PHI,
    radius: typeof window !== 'undefined' && (window.innerWidth <= 768 || 'ontouchstart' in window) ? DEFAULT_RADIUS_MOBILE : DEFAULT_RADIUS_DESKTOP,
    targetTheta: DEFAULT_THETA,
    targetPhi: DEFAULT_PHI,
    targetRadius: typeof window !== 'undefined' && (window.innerWidth <= 768 || 'ontouchstart' in window) ? DEFAULT_RADIUS_MOBILE : DEFAULT_RADIUS_DESKTOP,
    isDragging: false,
    dragStart: { x: 0, y: 0 },
    startTheta: DEFAULT_THETA,
    startPhi: DEFAULT_PHI,
    isPinching: false,
    pinchStartDist: 0,
    startRadius: typeof window !== 'undefined' && (window.innerWidth <= 768 || 'ontouchstart' in window) ? DEFAULT_RADIUS_MOBILE : DEFAULT_RADIUS_DESKTOP,
    lastTapTime: 0,
    wasDragging: false,
  })

  // Fullscreen toggle handler
  const toggleFullscreen = () => {
    sound.playChime()
    triggerHaptic(20)
    const nextState = !isFullscreen
    setIsFullscreen(nextState)

    if (nextState) {
      const el = containerRef.current || document.documentElement
      if (el.requestFullscreen) {
        el.requestFullscreen().catch(() => { })
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen().catch(() => { })
      }
    } else {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => { })
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen().catch(() => { })
        }
      }
    }
  }

  // Handle ESC and fullscreenchange listeners
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showLogbook) setShowLogbook(false)
        else if (activeMemory) setActiveMemory(null)
        else if (isFullscreen) setIsFullscreen(false)
      }
    }
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !document.webkitFullscreenElement && isFullscreen) {
        setIsFullscreen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
    }
  }, [isFullscreen, showLogbook, activeMemory])

  // Trigger resize event after entering or leaving fullscreen
  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'))
    }, 60)
    return () => clearTimeout(timer)
  }, [isFullscreen])

  // Zoom feedback trigger
  const triggerZoomIndicator = (radiusVal) => {
    const defaultR = isMobile ? DEFAULT_RADIUS_MOBILE : DEFAULT_RADIUS_DESKTOP
    const pct = Math.round((defaultR / radiusVal) * 100)
    setZoomPercent(pct)
    setShowZoomToast(true)
    clearTimeout(zoomToastTimerRef.current)
    zoomToastTimerRef.current = setTimeout(() => setShowZoomToast(false), 1400)
  }

  // Zoom In button handler
  const handleZoomIn = () => {
    sound.playStepChime()
    triggerHaptic(12)
    const next = Math.max(MIN_CAMERA_RADIUS, cameraOrbitRef.current.targetRadius - 5.5)
    cameraOrbitRef.current.targetRadius = next
    triggerZoomIndicator(next)
  }

  // Zoom Out button handler
  const handleZoomOut = () => {
    sound.playStepChime()
    triggerHaptic(12)
    const next = Math.min(MAX_CAMERA_RADIUS, cameraOrbitRef.current.targetRadius + 5.5)
    cameraOrbitRef.current.targetRadius = next
    triggerZoomIndicator(next)
  }

  // Recenter camera handler
  const handleRecenterCamera = () => {
    sound.playChime()
    triggerHaptic([15, 30])
    const defR = isMobile ? DEFAULT_RADIUS_MOBILE : DEFAULT_RADIUS_DESKTOP
    cameraOrbitRef.current.targetTheta = DEFAULT_THETA
    cameraOrbitRef.current.targetPhi = DEFAULT_PHI
    cameraOrbitRef.current.targetRadius = defR
    triggerZoomIndicator(defR)
  }

  // Sound toggle handler
  const handleToggleSound = () => {
    const next = sound.toggleMute()
    setIsMuted(next)
    triggerHaptic(15)
    if (!next) sound.playChime()
  }

  // Toggle logbook accordion item
  const handleToggleLogItem = (id) => {
    sound.playStepChime()
    triggerHaptic(12)
    setExpandedLogId((prev) => (prev === id ? null : id))
  }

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
      side: THREE.DoubleSide,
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
    const dummy = new THREE.Object3D()

    const makePlaqueTexture = (kanji, label) => {
      const cv = document.createElement('canvas')
      cv.width = 256
      cv.height = 160
      const ctx = cv.getContext('2d')
      ctx.fillStyle = '#f7ead2'
      ctx.fillRect(0, 0, 256, 160)
      ctx.strokeStyle = '#7a4a2b'
      ctx.lineWidth = 12
      ctx.strokeRect(6, 6, 244, 148)
      ctx.fillStyle = '#40271a'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '76px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'
      ctx.fillText(kanji, 128, 62)
      ctx.fillStyle = '#8a5a3a'
      ctx.font = '26px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'
      ctx.fillText(label, 128, 126)
      return new THREE.CanvasTexture(cv)
    }

    // -------------------------------------------------------------
    // 4. UNIFIED FULLY-SUBDIVIDED RADIAL TERRAIN (No flat discs or folded spikes!)
    // -------------------------------------------------------------
    const R_MAX = 76.0
    const RINGS = 60
    const SECTORS = 128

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
      new THREE.Vector3(-8, getTerrainHeight(-8, -2) + 0.02, -2),
      new THREE.Vector3(-5, getTerrainHeight(-5, 20) + 0.02, 20),
      new THREE.Vector3(12, getTerrainHeight(12, 35) + 0.02, 35),
      new THREE.Vector3(25, getTerrainHeight(25, 60) + 0.02, 60),
    ])

    const riverPoints = riverCurve.getPoints(60)
    for (let r = 0; r < riverPoints.length - 1; r++) {
      const pA = riverPoints[r]
      const pB = riverPoints[r + 1]
      const dist = pA.distanceTo(pB)
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5)

      const yA = getTerrainHeight(pA.x, pA.z) + 0.55
      const yB = getTerrainHeight(pB.x, pB.z) + 0.55
      const riverSegment = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, dist + 0.5), riverWaterMat)
      riverSegment.position.set(mid.x, (yA + yB) / 2, mid.z)
      riverSegment.lookAt(pB.x, yB, pB.z)
      islandGroup.add(riverSegment)

      // Riverbank stones, offset perpendicular to the flow
      if (r % 2 === 0) {
        const rStone = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.55 + Math.random() * 0.4, 0),
          mossRockMat
        )
        const side = r % 4 === 0 ? 3.1 : -3.1
        const dirX = (pB.x - pA.x) / dist
        const dirZ = (pB.z - pA.z) / dist
        const sx = mid.x - dirZ * side
        const sz = mid.z + dirX * side
        rStone.position.set(sx, getTerrainHeight(sx, sz) + 0.25, sz)
        islandGroup.add(rStone)
      }
    }

    // Waterfall where the river spills off the southern cliff
    const wfA = riverPoints[0]
    const wfB = riverPoints[1]
    const wfDir = new THREE.Vector3().subVectors(wfB, wfA).normalize()
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 7), riverWaterMat)
    wf.position.set(wfA.x - wfDir.x * 2.0, getTerrainHeight(wfA.x, wfA.z) - 3.0, wfA.z - wfDir.z * 2.0)
    wf.rotation.y = Math.atan2(-wfDir.x, -wfDir.z)
    islandGroup.add(wf)
    const foam = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xdff7ff, transparent: true, opacity: 0.5 })
    )
    foam.scale.set(1.8, 0.35, 1.0)
    foam.position.set(wf.position.x - wfDir.x * 0.8, getTerrainHeight(wfA.x, wfA.z) - 6.2, wf.position.z - wfDir.z * 0.8)
    islandGroup.add(foam)

    const bridgeZones = []

    const buildArchedBridge = ({ x, z, rotY, length, width, arch, plankMat = woodDeckMat, railMat = timberMat, lanterns = false }) => {
      const g = new THREE.Group()
      const dirX = Math.sin(rotY)
      const dirZ = Math.cos(rotY)
      const ax = x - (dirX * length) / 2
      const az = z - (dirZ * length) / 2
      const bx = x + (dirX * length) / 2
      const bz = z + (dirZ * length) / 2
      const baseY = Math.max(getTerrainHeight(ax, az), getTerrainHeight(bx, bz))
      g.position.set(x, baseY, z)
      g.rotation.y = rotY

      const half = length / 2
      const plankCount = Math.max(8, Math.round(length / 0.55))
      for (let i = 0; i < plankCount; i++) {
        const t = (i / (plankCount - 1)) * 2 - 1
        const py = Math.cos((t * Math.PI) / 2) * arch + 0.1
        const slope = (-Math.sin((t * Math.PI) / 2) * (Math.PI / 2) * arch) / half
        const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, length / plankCount + 0.06), plankMat)
        plank.position.set(0, py, t * half)
        plank.rotation.x = -Math.atan(slope)
        plank.castShadow = true
        plank.receiveShadow = true
        g.add(plank)
      }

      for (const side of [-1, 1]) {
        const postCount = Math.max(3, Math.round(length / 2.2))
        let prevTop = null
        for (let i = 0; i <= postCount; i++) {
          const t = (i / postCount) * 2 - 1
          const py = Math.cos((t * Math.PI) / 2) * arch + 0.1
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), railMat)
          post.position.set(side * (width / 2 - 0.06), py + 0.42, t * half)
          post.castShadow = true
          g.add(post)
          const top = { y: py + 0.85, z: t * half }
          if (prevTop) {
            const segLen = Math.hypot(top.z - prevTop.z, top.y - prevTop.y)
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, segLen + 0.1), railMat)
            rail.position.set(side * (width / 2 - 0.06), (top.y + prevTop.y) / 2, (top.z + prevTop.z) / 2)
            rail.rotation.x = -Math.atan2(top.y - prevTop.y, top.z - prevTop.z)
            rail.castShadow = true
            g.add(rail)
          }
          prevTop = top
        }
      }

      for (const t of [-0.45, 0, 0.45]) {
        const py = Math.cos((t * Math.PI) / 2) * arch + 0.1
        for (const side of [-1, 1]) {
          const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.6, 6), timberMat)
          pier.position.set(side * (width / 2 - 0.2), py - 1.3, t * half)
          g.add(pier)
        }
      }

      for (const t of [-1, 1]) {
        const abut = new THREE.Mesh(new THREE.BoxGeometry(width + 0.9, 1.1, 1.8), stonePathDarkMat)
        abut.position.set(0, -0.45, t * (half + 0.5))
        g.add(abut)
      }

      if (lanterns) {
        for (const t of [-0.5, 0.5]) {
          const py = Math.cos((t * Math.PI) / 2) * arch + 0.1
          for (const side of [-1, 1]) {
            const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), timberMat)
            lPost.position.set(side * (width / 2 - 0.06), py + 1.1, t * half)
            g.add(lPost)
            const lGlow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.22), lanternGlowMat)
            lGlow.position.set(side * (width / 2 - 0.06), py + 1.45, t * half)
            g.add(lGlow)
          }
        }
      }

      bridgeZones.push({ midX: x, midZ: z, dirX, dirZ, halfLen: half, halfW: width / 2 + 0.4, baseY, arch })
      islandGroup.add(g)
      return g
    }

    // Standing height: bridge decks win over raw terrain so the bunny walks ON bridges
    const getBridgeDeckY = (x, z) => {
      for (let i = 0; i < bridgeZones.length; i++) {
        const zn = bridgeZones[i]
        const relX = x - zn.midX
        const relZ = z - zn.midZ
        const along = relX * zn.dirX + relZ * zn.dirZ
        const perp = -relX * zn.dirZ + relZ * zn.dirX
        if (Math.abs(along) <= zn.halfLen + 0.8 && Math.abs(perp) <= zn.halfW) {
          const t = Math.max(-1, Math.min(1, along / zn.halfLen))
          return zn.baseY + Math.cos((t * Math.PI) / 2) * zn.arch + 0.1
        }
      }
      return null
    }

    const getGroundHeight = (x, z) => {
      const deck = getBridgeDeckY(x, z)
      const terra = getTerrainHeight(x, z)
      return deck !== null ? Math.max(deck, terra) : terra
    }

    const isInWater = (x, z) => {
      if (getBridgeDeckY(x, z) !== null) return false
      if (Math.hypot(x + 26, z + 14) < 12.5) return true
      for (let i = 0; i < RIVER_SAMPLES.length; i += 2) {
        const s = RIVER_SAMPLES[i]
        const ddx = x - s.x
        const ddz = z - s.z
        if (ddx * ddx + ddz * ddz < 2.3 * 2.3) return true
      }
      return false
    }

    const riverTangentAngle = (x, z) => {
      let best = 0
      let bestD = Infinity
      for (let i = 0; i < RIVER_SAMPLES.length; i++) {
        const d = (RIVER_SAMPLES[i].x - x) ** 2 + (RIVER_SAMPLES[i].z - z) ** 2
        if (d < bestD) {
          bestD = d
          best = i
        }
      }
      const a = RIVER_SAMPLES[Math.max(0, best - 1)]
      const b = RIVER_SAMPLES[Math.min(RIVER_SAMPLES.length - 1, best + 1)]
      return Math.atan2(b.x - a.x, b.z - a.z)
    }

    for (const [fx, fz] of [
      [-5, 20],
      [15, -60],
    ]) {
      buildArchedBridge({
        x: fx,
        z: fz,
        rotY: riverTangentAngle(fx, fz) + Math.PI / 2,
        length: 10,
        width: 2.3,
        arch: 0.7,
      })
    }

    // -------------------------------------------------------------
    // CHRONOLOGICAL STORY PROPS (Placed cleanly on terrain)
    // -------------------------------------------------------------

    // 1. Entrance Torii Gate (South: [0, 60]) - curved kasagi, black cap, plaque
    const blackCapMat = new THREE.MeshLambertMaterial({ color: 0x2b2b33, flatShading: true })
    const entranceY = getTerrainHeight(0, 60)
    const mainTorii = new THREE.Group()
    mainTorii.position.set(0, entranceY, 60.0)
    const pGeo = new THREE.CylinderGeometry(0.45, 0.55, 7.5, 10)
    const pL = new THREE.Mesh(pGeo, toriiMat)
    pL.position.set(-3.2, 3.75, 0)
    pL.rotation.z = 0.045
    pL.castShadow = true
    mainTorii.add(pL)
    const pR = pL.clone()
    pR.position.x = 3.2
    pR.rotation.z = -0.045
    mainTorii.add(pR)

    const baseL = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.7, 8), stonePathDarkMat)
    baseL.position.set(-3.2, 0.3, 0)
    mainTorii.add(baseL)
    const baseR = baseL.clone()
    baseR.position.x = 3.2
    mainTorii.add(baseR)

    const kasagiMid = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.6, 0.95), toriiMat)
    kasagiMid.position.set(0, 7.25, 0)
    kasagiMid.castShadow = true
    mainTorii.add(kasagiMid)
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.95), toriiMat)
      wing.position.set(s * 4.6, 7.45, 0)
      wing.rotation.z = s * 0.22
      wing.castShadow = true
      mainTorii.add(wing)
    }
    const shiaki = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.28, 1.05), blackCapMat)
    shiaki.position.set(0, 7.72, 0)
    shiaki.castShadow = true
    mainTorii.add(shiaki)

    const subB = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.32, 0.42), toriiMat)
    subB.position.set(0, 5.8, 0)
    mainTorii.add(subB)

    const gakuzuka = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.3, 0.16),
      new THREE.MeshBasicMaterial({ map: makePlaqueTexture('縁', 'SAKURA ADASI') })
    )
    gakuzuka.position.set(0, 6.55, 0)
    mainTorii.add(gakuzuka)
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

    // Traditional red wagasa umbrella shading the first coffee table
    const umbrellaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), timberMat)
    umbrellaPole.position.set(0, 1.6, 0)
    coffeeGroup.add(umbrellaPole)
    const umbrellaCanopy = new THREE.Mesh(
      new THREE.ConeGeometry(2.3, 0.85, 10, 1, true),
      new THREE.MeshLambertMaterial({ color: 0xd93838, flatShading: true, side: THREE.DoubleSide })
    )
    umbrellaCanopy.position.set(0, 2.85, 0)
    umbrellaCanopy.castShadow = true
    coffeeGroup.add(umbrellaCanopy)
    const umbrellaTip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), pagodaGoldMat)
    umbrellaTip.position.set(0, 3.3, 0)
    coffeeGroup.add(umbrellaTip)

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

    // Pergola with slat roof and a hanging lantern over the veranda
    const pergolaPosts = [
      [-3.6, -2.6],
      [3.6, -2.6],
      [-3.6, 2.6],
      [3.6, 2.6],
    ]
    pergolaPosts.forEach(([ox, oz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 6), timberMat)
      post.position.set(-44 + ox, ankaraY + 1.8, 24 + oz)
      post.castShadow = true
      islandGroup.add(post)
    })
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 0.35), lightWoodMat)
      slat.position.set(-44, ankaraY + 3.25, 24 - 2.6 + sIdx * 1.04)
      slat.castShadow = true
      islandGroup.add(slat)
    }
    const ankaraLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 8), lanternGlowMat)
    ankaraLantern.position.set(-44, ankaraY + 2.7, 24)
    islandGroup.add(ankaraLantern)

    // 4. STOP 2: 2. Ay (02.06.2026) · Kimbap Gölü & Kemerli Köprü ([-26, -14])
    const pondY = getTerrainHeight(-26, -14) + 0.95
    const pondGeo = new THREE.CylinderGeometry(14.0, 14.0, 0.4, 32)
    const pondMesh = new THREE.Mesh(pondGeo, waterMat)
    pondMesh.position.set(-26.0, pondY, -14.0)
    islandGroup.add(pondMesh)

    // Lotus Lilies
    for (let l = 0; l < 14; l++) {
      const angle = (l / 14) * Math.PI * 2 + 0.3
      const rad = 4.5 + (l % 4) * 2.2
      const padMesh = new THREE.Mesh(new THREE.CircleGeometry(0.85, 8), bambooMat)
      padMesh.rotation.x = -Math.PI / 2
      padMesh.position.set(-26.0 + Math.cos(angle) * rad, pondY + 0.25, -14.0 + Math.sin(angle) * rad)
      islandGroup.add(padMesh)

      const lotusMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), sakuraFoliageDeepMat)
      lotusMesh.position.set(-26.0 + Math.cos(angle) * rad, pondY + 0.45, -14.0 + Math.sin(angle) * rad)
      islandGroup.add(lotusMesh)
    }

    // Pebble shore ring + reed tufts around the pond
    for (let s = 0; s < 26; s++) {
      const ang = (s / 26) * Math.PI * 2
      const rr = 14.4 + (s % 3) * 0.35
      const sx = -26 + Math.cos(ang) * rr
      const sz = -14 + Math.sin(ang) * rr
      const shoreStone = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.35 + (s % 4) * 0.12, 0),
        s % 3 === 0 ? mossRockMat : rockMat
      )
      shoreStone.position.set(sx, getTerrainHeight(sx, sz) + 0.15, sz)
      shoreStone.rotation.y = ang * 2.3
      islandGroup.add(shoreStone)
      if (s % 5 === 0) {
        for (let rd = 0; rd < 3; rd++) {
          const reed = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.1 + rd * 0.25, 5), bambooMat)
          reed.position.set(sx + (rd - 1) * 0.2, getTerrainHeight(sx, sz) + 0.6 + rd * 0.1, sz + (rd % 2) * 0.18)
          reed.rotation.z = (rd - 1) * 0.12
          islandGroup.add(reed)
        }
      }
    }

    // A little egret resting on a stone in the pond
    const egretStone = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 0.5, 8), rockMat)
    egretStone.position.set(-32.5, pondY - 0.1, -7)
    islandGroup.add(egretStone)
    const egret = new THREE.Group()
    egret.position.set(-32.5, pondY + 0.15, -7)
    egret.rotation.y = 0.8
    const eBody = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), whiteMat)
    eBody.scale.set(0.9, 0.85, 1.25)
    eBody.position.y = 0.72
    egret.add(eBody)
    const eNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.85, 6), whiteMat)
    eNeck.position.set(0, 1.35, 0.3)
    eNeck.rotation.x = 0.35
    egret.add(eNeck)
    const eHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), whiteMat)
    eHead.position.set(0, 1.8, 0.48)
    egret.add(eHead)
    const eBeak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 6), new THREE.MeshLambertMaterial({ color: 0xf2a541 }))
    eBeak.position.set(0, 1.78, 0.82)
    eBeak.rotation.x = Math.PI / 2
    egret.add(eBeak)
    const eLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 5), new THREE.MeshLambertMaterial({ color: 0x3a3f4a }))
    eLeg.position.set(0, 0.28, 0)
    egret.add(eLeg)
    const eTail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 6), whiteMat)
    eTail.position.set(0, 0.85, -0.55)
    eTail.rotation.x = -Math.PI / 2.4
    egret.add(eTail)
    islandGroup.add(egret)

    // Koi fish circling lazily under the water surface
    const koiFishes = []
    const koiColors = [0xff8c42, 0xffffff, 0xff6b6b, 0xffd166]
    for (let k = 0; k < 4; k++) {
      const koi = new THREE.Group()
      const kBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), new THREE.MeshLambertMaterial({ color: koiColors[k] }))
      kBody.scale.set(0.6, 0.35, 1.4)
      koi.add(kBody)
      const kTail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 6), new THREE.MeshLambertMaterial({ color: koiColors[k] }))
      kTail.rotation.x = -Math.PI / 2
      kTail.position.z = -0.55
      koi.add(kTail)
      scene.add(koi)
      koiFishes.push({ mesh: koi, radius: 4.5 + k * 1.9, speed: 0.25 + (k % 2) * 0.12, phase: k * 1.7 })
    }

    // Grand vermilion taiko-bashi spanning the whole pond, aligned with the trail
    buildArchedBridge({
      x: -26,
      z: -14,
      rotY: 0.507,
      length: 33,
      width: 3.0,
      arch: 1.7,
      railMat: toriiMat,
      lanterns: true,
    })

    // Kimbap Platter - picnic on the grass by the bridge head
    const kimbapShoreY = getTerrainHeight(-17.5, -0.5)
    const kimbapGroup = new THREE.Group()
    kimbapGroup.position.set(-17.5, kimbapShoreY + 0.15, -0.5)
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

    // Warm promenade lamps with pagoda caps
    for (const lx of [-57, -47]) {
      const ly = getTerrainHeight(lx, -43)
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.6, 6), timberMat)
      pole.position.set(lx, ly + 1.5, -43)
      pole.castShadow = true
      islandGroup.add(pole)
      const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.4), lanternGlowMat)
      lampHead.position.set(lx, ly + 2.9, -43)
      islandGroup.add(lampHead)
      const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 4), pagodaRoofMat)
      lampCap.position.set(lx, ly + 3.25, -43)
      lampCap.rotation.y = Math.PI * 0.25
      islandGroup.add(lampCap)
    }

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

    const stoneFoundMat = new THREE.MeshLambertMaterial({ color: 0x8d99a6, flatShading: true })
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.9, 8.6), stoneFoundMat)
    foundation.position.y = 0.45
    foundation.receiveShadow = true
    houseGroup.add(foundation)

    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.35, 10.0), woodDeckMat)
    deckMesh.position.y = 1.05
    deckMesh.receiveShadow = true
    deckMesh.castShadow = true
    houseGroup.add(deckMesh)

    const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 1.2), stoneFoundMat)
    step1.position.set(0, 0.25, 5.5)
    houseGroup.add(step1)
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 1.0), stoneFoundMat)
    step2.position.set(0, 0.55, 5.1)
    houseGroup.add(step2)

    const columnSpots = [
      [-4.0, -3.1],
      [4.0, -3.1],
      [-4.0, 3.1],
      [4.0, 3.1],
      [-4.0, 0],
      [4.0, 0],
    ]
    columnSpots.forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 2.9, 8), timberMat)
      col.position.set(cx, 2.65, cz)
      col.castShadow = true
      houseGroup.add(col)
    })

    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.9, 6.4), shojiWallMat)
    wallMesh.position.y = 2.65
    wallMesh.castShadow = true
    wallMesh.receiveShadow = true
    houseGroup.add(wallMesh)

    // Glowing shoji windows with wooden mullions
    const shojiWindowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3da,
      emissive: 0xffca7a,
      emissiveIntensity: 0.8,
      roughness: 0.6,
    })
    const addWindow = (wx, wy, wz, rotY) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), shojiWindowMat)
      pane.position.set(wx, wy, wz)
      pane.rotation.y = rotY
      houseGroup.add(pane)
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.05), timberMat)
      mullV.position.set(wx, wy, wz)
      mullV.rotation.y = rotY
      mullV.translateZ(0.03)
      houseGroup.add(mullV)
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.05), timberMat)
      mullH.position.set(wx, wy, wz)
      mullH.rotation.y = rotY
      mullH.translateZ(0.03)
      houseGroup.add(mullH)
    }
    addWindow(-2.6, 2.8, 3.22, 0)
    addWindow(2.6, 2.8, 3.22, 0)
    addWindow(-4.12, 2.8, -1.6, -Math.PI / 2)
    addWindow(-4.12, 2.8, 1.6, -Math.PI / 2)
    addWindow(4.12, 2.8, -1.6, Math.PI / 2)
    addWindow(4.12, 2.8, 1.6, Math.PI / 2)

    // Sliding double doors in a timber frame
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.5, 0.18), timberMat)
    doorFrame.position.set(0, 2.4, 3.16)
    houseGroup.add(doorFrame)
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.3, 0.12), lightWoodMat)
    doorL.position.set(-0.62, 2.35, 3.28)
    houseGroup.add(doorL)
    const doorR = doorL.clone()
    doorR.position.x = 0.62
    doorR.position.z = 3.36
    houseGroup.add(doorR)

    // Layered hip roof with upturned corner eaves
    const roofTrimMat = new THREE.MeshLambertMaterial({ color: 0xb0483f, flatShading: true })
    const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.2, 9.2), roofTrimMat)
    eaveTrim.position.y = 4.15
    houseGroup.add(eaveTrim)
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.35, 10.6), pagodaRoofMat)
    roof1.position.y = 4.4
    roof1.castShadow = true
    houseGroup.add(roof1)
    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.45, 8.4), pagodaRoofMat)
    roof2.position.y = 4.85
    roof2.castShadow = true
    houseGroup.add(roof2)
    const roof3 = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.5, 6.2), pagodaRoofMat)
    roof3.position.y = 5.3
    roof3.castShadow = true
    houseGroup.add(roof3)
    const roof4 = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.5, 4.0), pagodaRoofMat)
    roof4.position.y = 5.72
    roof4.castShadow = true
    houseGroup.add(roof4)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.9), pagodaRoofMat)
        corner.position.set(sx * 5.9, 4.62, sz * 4.9)
        corner.rotation.y = sx * sz * 0.3
        corner.rotation.z = -sx * 0.28
        corner.rotation.x = sz * 0.28
        corner.castShadow = true
        houseGroup.add(corner)
      }
    }
    const ridge1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 1.0), pagodaRoofMat)
    ridge1.position.y = 6.05
    houseGroup.add(ridge1)
    for (const sx of [-1, 1]) {
      const ridgeBall = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), pagodaGoldMat)
      ridgeBall.position.set(sx * 2.6, 6.1, 0)
      houseGroup.add(ridgeBall)
    }

    // Cupola second tier
    const cupolaWall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 2.8), shojiWallMat)
    cupolaWall.position.y = 6.7
    houseGroup.add(cupolaWall)
    const cupolaEave = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 4.0), pagodaRoofMat)
    cupolaEave.position.y = 7.45
    houseGroup.add(cupolaEave)
    const cupolaRoof1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.4, 3.1), pagodaRoofMat)
    cupolaRoof1.position.y = 7.8
    houseGroup.add(cupolaRoof1)
    const cupolaRoof2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 1.9), pagodaRoofMat)
    cupolaRoof2.position.y = 8.15
    houseGroup.add(cupolaRoof2)
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.25, 1.6, 8), pagodaGoldMat)
    finial.position.y = 9.1
    finial.castShadow = true
    houseGroup.add(finial)
    const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), pagodaGoldMat)
    finialBall.position.y = 10.0
    houseGroup.add(finialBall)

    // Engawa railing with an opening at the steps
    const addRail = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1)
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, len), lightWoodMat)
      rail.position.set((x1 + x2) / 2, 1.95, (z1 + z2) / 2)
      rail.rotation.y = Math.atan2(x2 - x1, z2 - z1)
      houseGroup.add(rail)
      const posts = 1 + Math.round(len / 1.6)
      for (let i = 0; i <= posts; i++) {
        const t = i / posts
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6), lightWoodMat)
        post.position.set(x1 + (x2 - x1) * t, 1.6, z1 + (z2 - z1) * t)
        houseGroup.add(post)
      }
    }
    addRail(-5.7, 4.8, -1.7, 4.8)
    addRail(1.7, 4.8, 5.7, 4.8)
    addRail(-5.7, 4.8, -5.7, -4.8)
    addRail(5.7, 4.8, 5.7, -4.8)
    addRail(-5.7, -4.8, 5.7, -4.8)

    const houseLanternOffsets = [
      [-4.6, 4.0, 4.0],
      [4.6, 4.0, 4.0],
      [-4.6, 4.0, -4.0],
      [4.6, 4.0, -4.0],
    ]
    houseLanternOffsets.forEach(([lx, ly, lz]) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5), timberMat)
      cord.position.set(lx, ly, lz)
      houseGroup.add(cord)

      const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 8), lanternGlowMat)
      lanternBody.position.set(lx, ly - 0.45, lz)
      houseGroup.add(lanternBody)
    })

    // Kanji name plaque beside the door
    const namePlaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.2, 0.1),
      new THREE.MeshBasicMaterial({ map: makePlaqueTexture('永遠', 'BİZİM EV') })
    )
    namePlaque.position.set(2.0, 2.6, 3.3)
    houseGroup.add(namePlaque)

    // Stone water basin (tsukubai) by the steps
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.6, 8), stoneFoundMat)
    basin.position.set(-2.6, 1.5, 4.3)
    houseGroup.add(basin)
    const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 8), riverWaterMat)
    basinWater.position.set(-2.6, 1.82, 4.3)
    houseGroup.add(basinWater)

    // Clothesline with pastel laundry - a lived-in home touch
    const linePostGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6)
    const lp1 = new THREE.Mesh(linePostGeo, timberMat)
    lp1.position.set(4.6, 2.0, -4.2)
    houseGroup.add(lp1)
    const lp2 = new THREE.Mesh(linePostGeo, timberMat)
    lp2.position.set(4.6, 2.0, -1.6)
    houseGroup.add(lp2)
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 4), whiteMat)
    line.position.set(4.6, 2.8, -2.9)
    line.rotation.x = Math.PI / 2
    houseGroup.add(line)
    const clothMats = [0xffb3c1, 0xbde0fe, 0xfff3b0].map(
      (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })
    )
    clothMats.forEach((m, i) => {
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), m)
      cloth.position.set(4.6, 2.45, -3.6 + i * 0.7)
      cloth.rotation.y = Math.PI / 2
      cloth.rotation.x = 0.06
      houseGroup.add(cloth)
    })

    const houseLight = new THREE.PointLight(0xffbe6b, 1.8, 16)
    houseLight.position.set(0, 3.4, 4.5)
    houseGroup.add(houseLight)

    // -------------------------------------------------------------
    // 🐰💙 BOY CHARACTER (Metin waiting at home for Ayşen!)
    // -------------------------------------------------------------
    const boyGroup = new THREE.Group()
    boyGroup.position.set(0.9, 1.05, 4.35)
    boyGroup.rotation.y = 0.12

    const boyBodyMat = new THREE.MeshLambertMaterial({ color: 0xfcf9f4, flatShading: true })
    const boyScarfMat = new THREE.MeshLambertMaterial({ color: 0x3a86ff, flatShading: true })
    const boyEyeMat = new THREE.MeshBasicMaterial({ color: 0x1d2939 })
    const boyBlushMat = new THREE.MeshLambertMaterial({ color: 0xff8fa3 })
    const boyHeartMat = new THREE.MeshLambertMaterial({ color: 0xff3366, flatShading: true })

    // Body
    const boyBody = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), boyBodyMat)
    boyBody.position.y = 0.58
    boyBody.castShadow = true
    boyGroup.add(boyBody)

    // Ears with boyish charm
    const boyEarGeo = new THREE.ConeGeometry(0.22, 0.75, 6)
    const boyEarL = new THREE.Mesh(boyEarGeo, boyBodyMat)
    boyEarL.position.set(-0.3, 1.25, 0)
    boyEarL.rotation.z = 0.22
    boyEarL.castShadow = true
    boyGroup.add(boyEarL)
    const boyEarR = new THREE.Mesh(boyEarGeo, boyBodyMat)
    boyEarR.position.set(0.3, 1.25, 0)
    boyEarR.rotation.z = -0.22
    boyEarR.castShadow = true
    boyGroup.add(boyEarR)

    // Smiling eyes
    const boyEyeGeo = new THREE.SphereGeometry(0.065, 6, 6)
    const boyEyeL = new THREE.Mesh(boyEyeGeo, boyEyeMat)
    boyEyeL.position.set(-0.2, 0.65, 0.5)
    boyGroup.add(boyEyeL)
    const boyEyeR = boyEyeL.clone()
    boyEyeR.position.x = 0.2
    boyGroup.add(boyEyeR)

    // Cute blush
    const boyBlushGeo = new THREE.SphereGeometry(0.085, 6, 6)
    const boyBlushL = new THREE.Mesh(boyBlushGeo, boyBlushMat)
    boyBlushL.position.set(-0.32, 0.52, 0.46)
    boyGroup.add(boyBlushL)
    const boyBlushR = boyBlushL.clone()
    boyBlushR.position.x = 0.32
    boyGroup.add(boyBlushR)

    // Blue scarf
    const boyScarf = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.1, 6, 12), boyScarfMat)
    boyScarf.position.set(0, 0.3, 0)
    boyScarf.rotation.x = Math.PI * 0.5
    boyGroup.add(boyScarf)

    // -------------------------------------------------------------
    // 💐 BIG ROMANTIC LUXURY FLOWER BOUQUET PRESENTED TO AYŞEN (HELD TO THE SIDE)
    // -------------------------------------------------------------
    const bouquetGroup = new THREE.Group()
    bouquetGroup.position.set(-0.48, 0.32, 0.32)
    bouquetGroup.rotation.set(-0.15, 0.3, 0.28)
    bouquetGroup.scale.set(0.68, 0.68, 0.68)

    const wrapMat = new THREE.MeshLambertMaterial({ color: 0xfceee9, flatShading: true })
    const wrapInnerMat = new THREE.MeshLambertMaterial({ color: 0xffd6de, flatShading: true })
    const goldRibbonMat = new THREE.MeshStandardMaterial({ color: 0xf5c042, metalness: 0.75, roughness: 0.25 })
    const roseRedMat = new THREE.MeshLambertMaterial({ color: 0xd90429, flatShading: true })
    const roseDeepMat = new THREE.MeshLambertMaterial({ color: 0x9b111e, flatShading: true })
    const rosePinkMat = new THREE.MeshLambertMaterial({ color: 0xff7597, flatShading: true })
    const roseLightPinkMat = new THREE.MeshLambertMaterial({ color: 0xffb7c5, flatShading: true })
    const carnationWhiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
    const leafGreenMat = new THREE.MeshLambertMaterial({ color: 0x38b000, flatShading: true })

    // Flared Outer & Inner Wrapping Cones
    const coneMesh = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.88, 14, 1, true), wrapMat)
    coneMesh.position.y = -0.18
    coneMesh.rotation.x = Math.PI
    coneMesh.castShadow = true
    bouquetGroup.add(coneMesh)

    const innerWrap = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.84, 14, 1, true), wrapInnerMat)
    innerWrap.position.y = -0.17
    innerWrap.rotation.x = Math.PI
    bouquetGroup.add(innerWrap)

    // Golden Ribbon Ring & Bow Tied Around the Bouquet
    const ribbonRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 16), goldRibbonMat)
    ribbonRing.position.y = -0.32
    ribbonRing.rotation.x = Math.PI * 0.5
    bouquetGroup.add(ribbonRing)

    const bowLoopL = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 6, 12), goldRibbonMat)
    bowLoopL.position.set(-0.1, -0.32, 0.23)
    bowLoopL.rotation.y = 0.5
    const bowLoopR = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 6, 12), goldRibbonMat)
    bowLoopR.position.set(0.1, -0.32, 0.23)
    bowLoopR.rotation.y = -0.5
    const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), goldRibbonMat)
    bowCenter.position.set(0, -0.32, 0.26)
    bouquetGroup.add(bowLoopL, bowLoopR, bowCenter)

    // Dense Blooming Roses, Sakura & Carnations
    const flowerSpots = [
      { x: 0, y: 0.35, z: 0.04, scale: 0.24, mat: roseRedMat },
      { x: -0.2, y: 0.28, z: 0.16, scale: 0.22, mat: roseDeepMat },
      { x: 0.2, y: 0.28, z: 0.16, scale: 0.22, mat: roseRedMat },
      { x: -0.28, y: 0.18, z: 0.0, scale: 0.2, mat: rosePinkMat },
      { x: 0.28, y: 0.18, z: 0.0, scale: 0.2, mat: rosePinkMat },
      { x: 0, y: 0.25, z: 0.26, scale: 0.22, mat: roseLightPinkMat },
      { x: -0.15, y: 0.14, z: 0.3, scale: 0.18, mat: flowerYellowMat },
      { x: 0.15, y: 0.14, z: 0.3, scale: 0.18, mat: rosePinkMat },
      { x: 0, y: 0.36, z: -0.16, scale: 0.21, mat: carnationWhiteMat },
      { x: -0.22, y: 0.27, z: -0.15, scale: 0.19, mat: carnationWhiteMat },
      { x: 0.22, y: 0.27, z: -0.15, scale: 0.19, mat: roseRedMat },
      { x: -0.33, y: 0.1, z: 0.16, scale: 0.16, mat: flowerPurpleMat },
      { x: 0.33, y: 0.1, z: 0.16, scale: 0.16, mat: flowerPinkMat },
      { x: 0, y: 0.09, z: 0.36, scale: 0.17, mat: roseRedMat },
    ]

    flowerSpots.forEach((f) => {
      const fGroup = new THREE.Group()
      fGroup.position.set(f.x, f.y, f.z)
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(f.scale, 0), f.mat)
      core.castShadow = true
      fGroup.add(core)
      const petRing = new THREE.Mesh(new THREE.TorusGeometry(f.scale * 0.75, f.scale * 0.32, 4, 8), f.mat)
      petRing.rotation.x = Math.PI * 0.5
      fGroup.add(petRing)
      bouquetGroup.add(fGroup)
    })

    // Green Foliage Leaves jutting around the rim
    const leafAngles = [0, 0.7, 1.4, 2.1, 2.8, 3.5, 4.2, 4.9, 5.6]
    leafAngles.forEach((a) => {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 4), leafGreenMat)
      leaf.position.set(Math.cos(a) * 0.44, 0.08, Math.sin(a) * 0.44)
      leaf.rotation.z = Math.cos(a) * 0.65
      leaf.rotation.x = Math.sin(a) * 0.65
      bouquetGroup.add(leaf)
    })

    // Fresh Garden Tomato tucked sweetly inside the bouquet!
    const giftTomato = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), tomatoRedMat)
    giftTomato.position.set(-0.16, 0.32, 0.18)
    const giftStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 4), bambooMat)
    giftStem.position.set(-0.16, 0.44, 0.18)
    bouquetGroup.add(giftTomato, giftStem)

    // Little heart love note tucked into the bouquet
    const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.34, 0.02), new THREE.MeshBasicMaterial({ color: 0xffffff }))
    cardMesh.position.set(0.18, 0.38, 0.16)
    cardMesh.rotation.z = -0.22
    cardMesh.rotation.y = 0.28
    const cardHeart = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), boyHeartMat)
    cardHeart.position.set(0.18, 0.45, 0.18)
    bouquetGroup.add(cardMesh, cardHeart)

    boyGroup.add(bouquetGroup)

    // Waving Right Arm
    const boyArmGroup = new THREE.Group()
    boyArmGroup.position.set(0.48, 0.48, 0.15)
    const boyArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.42, 6), boyBodyMat)
    boyArmMesh.position.y = 0.18
    boyArmGroup.add(boyArmMesh)
    const boyHandMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), boyBodyMat)
    boyHandMesh.position.y = 0.38
    boyArmGroup.add(boyHandMesh)
    boyGroup.add(boyArmGroup)

    // Left Arm holding the bouquet lovingly by his side
    const boyLeftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.42, 6), boyBodyMat)
    boyLeftArm.position.set(-0.42, 0.36, 0.18)
    boyLeftArm.rotation.set(0.45, 0.2, 0.5)
    boyGroup.add(boyLeftArm)

    // Floating 3D Heart above head
    const heartShape = new THREE.Shape()
    heartShape.moveTo(0, 0)
    heartShape.bezierCurveTo(0, 0.25, -0.3, 0.5, -0.4, 0.75)
    heartShape.bezierCurveTo(-0.5, 1.0, -0.3, 1.25, 0, 0.9)
    heartShape.bezierCurveTo(0.3, 1.25, 0.5, 1.0, 0.4, 0.75)
    heartShape.bezierCurveTo(0.3, 0.5, 0, 0.25, 0, 0)
    const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.1, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.03, bevelThickness: 0.03 })
    heartGeo.center()
    const boyFloatingHeart = new THREE.Mesh(heartGeo, boyHeartMat)
    boyFloatingHeart.scale.set(0.38, 0.38, 0.38)
    boyFloatingHeart.position.set(0, 1.95, 0)
    boyGroup.add(boyFloatingHeart)

    // Name tag: "Metin 💙"
    const makeNameTagTexture = (text) => {
      const cv = document.createElement('canvas')
      cv.width = 256
      cv.height = 76
      const ctx = cv.getContext('2d')
      ctx.fillStyle = 'rgba(30, 12, 28, 0.88)'
      ctx.roundRect(4, 4, 248, 68, 30)
      ctx.fill()
      ctx.strokeStyle = '#ffd700'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 30px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, 128, 38)
      return new THREE.CanvasTexture(cv)
    }

    const nameTag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.38),
      new THREE.MeshBasicMaterial({ map: makeNameTagTexture('M 💙'), transparent: true, side: THREE.DoubleSide })
    )
    nameTag.position.set(0, 2.35, 0)
    boyGroup.add(nameTag)

    houseGroup.add(boyGroup)
    islandGroup.add(houseGroup)

    // Promised Vegetable & Tomato Garden - fenced, staked, watched by a scarecrow
    const gardenBedY = getTerrainHeight(40.0, -32.0)
    const gardenBedGroup = new THREE.Group()
    gardenBedGroup.position.set(40.0, gardenBedY, -32.0)
    const soilMat = new THREE.MeshLambertMaterial({ color: 0x5d4037, flatShading: true })
    for (let row = 0; row < 3; row++) {
      const soilBed = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.3, 1.3), soilMat)
      soilBed.position.set(0, 0.15, row * 1.9 - 1.9)
      gardenBedGroup.add(soilBed)

      for (let t = 0; t < 4; t++) {
        const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 5), lightWoodMat)
        stake.position.set((t - 1.5) * 1.0, 0.75, row * 1.9 - 1.9)
        gardenBedGroup.add(stake)
        const vine = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), bambooMat)
        vine.position.set((t - 1.5) * 1.0, 0.62, row * 1.9 - 1.9)
        gardenBedGroup.add(vine)

        const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), tomatoRedMat)
        tomato.position.set((t - 1.5) * 1.0 + 0.14, 0.55, row * 1.9 - 1.75)
        gardenBedGroup.add(tomato)
        const tomato2 = tomato.clone()
        tomato2.position.set((t - 1.5) * 1.0 - 0.12, 0.7, row * 1.9 - 2.05)
        gardenBedGroup.add(tomato2)
      }
    }

    const fenceRun = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1)
      const n = Math.max(2, Math.round(len / 1.2))
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 5), bambooMat)
        fp.position.set(x1 + (x2 - x1) * t, 0.45, z1 + (z2 - z1) * t)
        gardenBedGroup.add(fp)
      }
      for (const ry of [0.55, 0.8]) {
        const railF = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, len), lightWoodMat)
        railF.position.set((x1 + x2) / 2, ry, (z1 + z2) / 2)
        railF.rotation.y = Math.atan2(x2 - x1, z2 - z1)
        gardenBedGroup.add(railF)
      }
    }
    fenceRun(-3.2, -3.2, -0.6, -3.2)
    fenceRun(0.6, -3.2, 3.2, -3.2)
    fenceRun(-3.2, -3.2, -3.2, 2.6)
    fenceRun(3.2, -3.2, 3.2, 2.6)
    fenceRun(-3.2, 2.6, 3.2, 2.6)

    const scareGroup = new THREE.Group()
    scareGroup.position.set(-2.2, 0, 0.6)
    const scPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6), lightWoodMat)
    scPole.position.y = 0.95
    scareGroup.add(scPole)
    const scArms = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.08), lightWoodMat)
    scArms.position.y = 1.45
    scareGroup.add(scArms)
    const scShirt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 0.25), sakuraFoliageDeepMat)
    scShirt.position.y = 1.3
    scareGroup.add(scShirt)
    const scHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), new THREE.MeshLambertMaterial({ color: 0xf3d9a4, flatShading: true }))
    scHead.position.y = 1.85
    scareGroup.add(scHead)
    const scHat = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 8), new THREE.MeshLambertMaterial({ color: 0xd9b45b, flatShading: true }))
    scHat.position.y = 2.1
    scareGroup.add(scHat)
    gardenBedGroup.add(scareGroup)
    islandGroup.add(gardenBedGroup)

    // Stepping-stone path from the house steps to the garden gate
    for (let i = 0; i < 5; i++) {
      const t = i / 4
      const sx = 46.2 - t * 5.6
      const sz = -38 + t * 3.4
      const pathStone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.8, 0.14, 7),
        i % 2 === 0 ? stonePathMat : stonePathDarkMat
      )
      pathStone.position.set(sx, getTerrainHeight(sx, sz) + 0.07, sz)
      pathStone.rotation.y = i * 0.7
      islandGroup.add(pathStone)
    }

    // Bamboo Grove near Future House (instanced)
    const bambooInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 1, 6), bambooMat, 24)
    for (let b = 0; b < 24; b++) {
      const bx = 55.0 + (Math.random() - 0.5) * 8.0
      const bz = -38.0 + (Math.random() - 0.5) * 10.0
      const by = getTerrainHeight(bx, bz)
      const bHeight = 5.0 + Math.random() * 3.5
      dummy.position.set(bx, by + bHeight / 2, bz)
      dummy.rotation.set(0, 0, (Math.random() - 0.5) * 0.1)
      dummy.scale.set(1, bHeight, 1)
      dummy.updateMatrix()
      bambooInst.setMatrixAt(b, dummy.matrix)
    }
    bambooInst.instanceMatrix.needsUpdate = true
    bambooInst.castShadow = true
    islandGroup.add(bambooInst)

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
    const FLOWER_COUNT = 680
    const flowerMaterials = [flowerPinkMat, flowerWhiteMat, flowerYellowMat, flowerPurpleMat]
    const flowerGeo = new THREE.DodecahedronGeometry(1, 0)
    const flowerInsts = flowerMaterials.map((m) => new THREE.InstancedMesh(flowerGeo, m, Math.ceil(FLOWER_COUNT / 4) + 4))
    const flowerCounts = [0, 0, 0, 0]
    const bushInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), bushMat, Math.ceil(FLOWER_COUNT / 5) + 4)
    let bushCount = 0
    for (let f = 0; f < FLOWER_COUNT; f++) {
      const angle = Math.random() * Math.PI * 2
      const rad = 6.0 + Math.random() * 66.0
      const fx = Math.cos(angle) * rad
      const fz = Math.sin(angle) * rad

      // Don't place inside lake or in the river channel
      if (Math.hypot(fx + 26, fz + 14) < 16.0) continue
      if (distToRiver(fx, fz) < 4.0) continue

      const fy = getTerrainHeight(fx, fz)
      const fi = f % 4
      dummy.position.set(fx, fy + 0.16, fz)
      dummy.rotation.set(0, Math.random() * Math.PI, 0)
      dummy.scale.setScalar(0.25 + Math.random() * 0.16)
      dummy.updateMatrix()
      flowerInsts[fi].setMatrixAt(flowerCounts[fi]++, dummy.matrix)

      if (f % 5 === 0) {
        dummy.position.set(fx + (Math.random() - 0.5) * 2.0, fy + 0.35, fz + (Math.random() - 0.5) * 2.0)
        dummy.scale.setScalar(0.65 + Math.random() * 0.45)
        dummy.updateMatrix()
        bushInst.setMatrixAt(bushCount++, dummy.matrix)
      }
    }
    flowerInsts.forEach((inst, i) => {
      inst.count = flowerCounts[i]
      inst.instanceMatrix.needsUpdate = true
      islandGroup.add(inst)
    })
    bushInst.count = bushCount
    bushInst.instanceMatrix.needsUpdate = true
    islandGroup.add(bushInst)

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
      new THREE.Vector3(-18, 0, 0),
      new THREE.Vector3(-34, 0, -28), // Stop 2: across the taiko-bashi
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

    const roadStoneLight = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.08, 0.14, 8), stonePathMat, roadPoints.length)
    const roadStoneDark = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.08, 0.14, 8), stonePathDarkMat, roadPoints.length)
    let lightStoneCount = 0
    let darkStoneCount = 0
    roadPoints.forEach((p, idx) => {
      const scale = 1.05 + (idx % 3) * 0.12
      const offsetX = Math.sin(idx * 2) * 0.35
      const offsetZ = Math.cos(idx * 2) * 0.35
      const sx = p.x + offsetX
      const sz = p.z + offsetZ
      const sy = getTerrainHeight(sx, sz)

      dummy.position.set(sx, sy + 0.08, sz)
      dummy.rotation.set(0, idx * 0.45, 0)
      dummy.scale.set(scale, 1, scale)
      dummy.updateMatrix()
      if (idx % 2 === 0) roadStoneLight.setMatrixAt(lightStoneCount++, dummy.matrix)
      else roadStoneDark.setMatrixAt(darkStoneCount++, dummy.matrix)
    })
    roadStoneLight.count = lightStoneCount
    roadStoneDark.count = darkStoneCount
    roadStoneLight.instanceMatrix.needsUpdate = true
    roadStoneDark.instanceMatrix.needsUpdate = true
    roadStoneLight.receiveShadow = true
    roadStoneDark.receiveShadow = true
    islandGroup.add(roadStoneLight, roadStoneDark)

    // Stone Lanterns along the road (emissive glow keeps the light budget small)
    roadPoints.forEach((p, idx) => {
      if (!(idx % 11 === 0 && idx > 0 && idx < 115)) return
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

      islandGroup.add(lanternGroup)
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

    // -------------------------------------------------------------
    // 📖 STORY LAYER: chapter gates straddling the trail + kanji plaques
    // -------------------------------------------------------------
    const nearestRoadIndex = (x, z) => {
      let best = 0
      let bestD = Infinity
      roadPoints.forEach((p, i) => {
        const d = (p.x - x) ** 2 + (p.z - z) ** 2
        if (d < bestD) {
          bestD = d
          best = i
        }
      })
      return best
    }

    JOURNEY_STOPS.forEach((stop) => {
      const idx = Math.max(2, nearestRoadIndex(stop.pos[0], stop.pos[2]) - 4)
      const p = roadPoints[idx]
      const pn = roadPoints[Math.min(roadPoints.length - 1, idx + 1)]
      const pp = roadPoints[Math.max(0, idx - 1)]
      const tanA = Math.atan2(pn.x - pp.x, pn.z - pp.z)
      const gy = getTerrainHeight(p.x, p.z)

      const gate = new THREE.Group()
      gate.position.set(p.x, gy, p.z)
      gate.rotation.y = tanA
      const gpGeo = new THREE.CylinderGeometry(0.22, 0.26, 4.2, 8)
      const gL = new THREE.Mesh(gpGeo, toriiMat)
      gL.position.set(-1.9, 2.1, 0)
      gL.castShadow = true
      gate.add(gL)
      const gR = gL.clone()
      gR.position.x = 1.9
      gate.add(gR)
      const gTop = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.4, 0.6), toriiMat)
      gTop.position.y = 4.1
      gTop.castShadow = true
      gate.add(gTop)
      const gCap = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.2, 0.7), blackCapMat)
      gCap.position.y = 4.4
      gate.add(gCap)
      const gSub = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 0.3), toriiMat)
      gSub.position.y = 3.3
      gate.add(gSub)
      islandGroup.add(gate)

      const perpX = Math.cos(tanA)
      const perpZ = -Math.sin(tanA)
      const bx = p.x + perpX * 3.0
      const bz = p.z + perpZ * 3.0
      const by = getTerrainHeight(bx, bz)
      const board = new THREE.Group()
      board.position.set(bx, by, bz)
      board.rotation.y = Math.atan2(-perpX, -perpZ)
      const bPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 6), timberMat)
      bPost.position.y = 0.75
      board.add(bPost)
      const bPanel = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.1, 0.09),
        new THREE.MeshBasicMaterial({ map: makePlaqueTexture(stop.kanji, `${stop.id + 1}. DURAK`) })
      )
      bPanel.position.y = 1.75
      board.add(bPanel)
      islandGroup.add(board)
    })

    // Flowing petal-light motes streaming along the story trail
    const MOTE_COUNT = 90
    const moteGeo = new THREE.BufferGeometry()
    const motePos = new Float32Array(MOTE_COUNT * 3)
    const moteT = new Float32Array(MOTE_COUNT)
    for (let m = 0; m < MOTE_COUNT; m++) moteT[m] = Math.random()
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3))
    const moteMat = new THREE.PointsMaterial({
      size: 0.55,
      color: 0xffd9a0,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const motePoints = new THREE.Points(moteGeo, moteMat)
    scene.add(motePoints)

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

    // Vast sea disc under the floating island
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x3aa7c9,
      transparent: true,
      opacity: 0.9,
      roughness: 0.15,
      metalness: 0.1,
      side: THREE.DoubleSide,
    })
    const sea = new THREE.Mesh(new THREE.CircleGeometry(380, 48), seaMat)
    sea.rotation.x = -Math.PI / 2
    sea.position.y = -7.5
    scene.add(sea)

    // Tiny lighthouse on the nearest satellite islet
    const lh = new THREE.Group()
    lh.position.set(-85, 0.2, -40)
    const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 4.5, 8), whiteMat)
    lhBase.position.y = 2.2
    lh.add(lhBase)
    const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.2, 8), toriiMat)
    lhStripe.position.y = 3.2
    lh.add(lhStripe)
    const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.7, 8), lanternGlowMat)
    lhLamp.position.y = 4.8
    lh.add(lhLamp)
    const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.8, 8), pagodaRoofMat)
    lhRoof.position.y = 5.5
    lh.add(lhRoof)
    scene.add(lh)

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
      const cy = getGroundHeight(mc.pos[0], mc.pos[2]) + 1.4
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

    // Guiding light beacon rising above the next uncollected memory
    const beamMat = new THREE.MeshBasicMaterial({
      color: JOURNEY_STOPS[0].color,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const beaconGroup = new THREE.Group()
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.5, 26, 12, 1, true), beamMat)
    beam.position.y = 13
    beaconGroup.add(beam)
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: JOURNEY_STOPS[0].color,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const beaconRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.0, 24), beaconRingMat)
    beaconRing.rotation.x = -Math.PI / 2
    beaconRing.position.y = 0.2
    beaconGroup.add(beaconRing)
    beaconGroup.position.set(
      JOURNEY_STOPS[0].pos[0],
      getGroundHeight(JOURNEY_STOPS[0].pos[0], JOURNEY_STOPS[0].pos[2]),
      JOURNEY_STOPS[0].pos[2]
    )
    scene.add(beaconGroup)

    const moveBeaconToNext = () => {
      const next = JOURNEY_STOPS.find((s) => {
        const cm = crystalMeshes.find((c) => c.id === s.id)
        return cm && !cm.collected
      })
      if (!next) {
        beaconGroup.visible = false
        return
      }
      beamMat.color.set(next.color)
      beaconRingMat.color.set(next.color)
      beaconGroup.position.set(next.pos[0], getGroundHeight(next.pos[0], next.pos[2]), next.pos[2])
    }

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

    // Touch Handlers for Pinch Zoom & Camera Dragging
    const onTouchStart = (e) => {
      if (e.target !== canvas && e.target !== container) return
      if (e.touches.length === 2) {
        if (e.cancelable) e.preventDefault()
        cameraOrbitRef.current.isPinching = true
        cameraOrbitRef.current.isDragging = false
        cameraOrbitRef.current.wasDragging = true
        cameraOrbitRef.current.pinchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        )
        cameraOrbitRef.current.startRadius = cameraOrbitRef.current.targetRadius
      } else if (e.touches.length === 1) {
        const now = Date.now()
        if (now - cameraOrbitRef.current.lastTapTime < 320) {
          handleRecenterCamera()
        }
        cameraOrbitRef.current.lastTapTime = now

        cameraOrbitRef.current.isDragging = true
        cameraOrbitRef.current.wasDragging = false
        cameraOrbitRef.current.dragStart = { x: e.touches[0].clientX, y: e.touches[0].clientY }
        cameraOrbitRef.current.startTheta = cameraOrbitRef.current.targetTheta
        cameraOrbitRef.current.startPhi = cameraOrbitRef.current.targetPhi
      }
    }

    const onTouchMove = (e) => {
      if (e.touches.length === 2 && cameraOrbitRef.current.isPinching) {
        if (e.cancelable) e.preventDefault()
        const currentDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        )
        if (cameraOrbitRef.current.pinchStartDist > 0) {
          const scale = cameraOrbitRef.current.pinchStartDist / Math.max(currentDist, 1)
          const nextRadius = Math.max(
            MIN_CAMERA_RADIUS,
            Math.min(MAX_CAMERA_RADIUS, cameraOrbitRef.current.startRadius * scale)
          )
          cameraOrbitRef.current.targetRadius = nextRadius
          triggerZoomIndicator(nextRadius)
        }
      } else if (e.touches.length === 1 && cameraOrbitRef.current.isDragging) {
        const dx = e.touches[0].clientX - cameraOrbitRef.current.dragStart.x
        const dy = e.touches[0].clientY - cameraOrbitRef.current.dragStart.y
        if (Math.hypot(dx, dy) > 8) {
          cameraOrbitRef.current.wasDragging = true
        }
        cameraOrbitRef.current.targetTheta = cameraOrbitRef.current.startTheta - dx * 0.0055
        cameraOrbitRef.current.targetPhi = Math.max(
          0.08,
          Math.min(Math.PI * 0.42, cameraOrbitRef.current.startPhi + dy * 0.0045)
        )
      }
    }

    const onTouchEnd = (e) => {
      if (e.touches.length < 2) {
        cameraOrbitRef.current.isPinching = false
      }
      if (e.touches.length === 0) {
        cameraOrbitRef.current.isDragging = false
      }
    }

    // Pointer Drag handlers for Mouse
    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') return
      if (e.target !== canvas && e.target !== container) return
      cameraOrbitRef.current.isDragging = true
      cameraOrbitRef.current.wasDragging = false
      cameraOrbitRef.current.dragStart = { x: e.clientX, y: e.clientY }
      cameraOrbitRef.current.startTheta = cameraOrbitRef.current.targetTheta
      cameraOrbitRef.current.startPhi = cameraOrbitRef.current.targetPhi
    }

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return
      if (!cameraOrbitRef.current.isDragging) return
      const dx = e.clientX - cameraOrbitRef.current.dragStart.x
      const dy = e.clientY - cameraOrbitRef.current.dragStart.y

      if (Math.hypot(dx, dy) > 6) {
        cameraOrbitRef.current.wasDragging = true
      }

      cameraOrbitRef.current.targetTheta = cameraOrbitRef.current.startTheta - dx * 0.0055
      cameraOrbitRef.current.targetPhi = Math.max(
        0.08,
        Math.min(Math.PI * 0.42, cameraOrbitRef.current.startPhi + dy * 0.0045)
      )
    }

    const onPointerUp = (e) => {
      if (e.pointerType === 'touch') return
      cameraOrbitRef.current.isDragging = false
    }

    // Mouse Wheel Zoom
    const onWheel = (e) => {
      if (e.target !== canvas && e.target !== container) return
      e.preventDefault()
      const zoomDelta = e.deltaY * 0.035
      const nextRadius = Math.max(
        MIN_CAMERA_RADIUS,
        Math.min(MAX_CAMERA_RADIUS, cameraOrbitRef.current.targetRadius + zoomDelta)
      )
      cameraOrbitRef.current.targetRadius = nextRadius
      triggerZoomIndicator(nextRadius)
    }

    canvas.addEventListener('click', handleCanvasClick)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    container.addEventListener('touchstart', onTouchStart, { passive: false })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('touchcancel', onTouchEnd)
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

      // Koi fish circle under the pond surface
      koiFishes.forEach(({ mesh, radius, speed, phase }) => {
        const a = phase + elapsedTime * speed
        mesh.position.set(-26 + Math.cos(a) * radius, pondY + 0.05, -14 + Math.sin(a) * radius)
        mesh.rotation.y = -a
      })

      // Trail motes drift along the story road
      const mArr = moteGeo.attributes.position.array
      for (let m = 0; m < MOTE_COUNT; m++) {
        moteT[m] = (moteT[m] + delta * 0.012) % 1
        const si = Math.floor(moteT[m] * (roadPoints.length - 1))
        const sp = roadPoints[si]
        mArr[m * 3] = sp.x + Math.sin(elapsedTime * 2 + m) * 0.4
        mArr[m * 3 + 1] = getTerrainHeight(sp.x, sp.z) + 0.7 + Math.sin(elapsedTime * 3 + m * 1.7) * 0.25
        mArr[m * 3 + 2] = sp.z + Math.cos(elapsedTime * 2 + m) * 0.4
      }
      moteGeo.attributes.position.needsUpdate = true

      // Beacon pulse
      if (beaconGroup.visible) {
        beamMat.opacity = 0.24 + Math.sin(elapsedTime * 2.4) * 0.08
        const rp = (elapsedTime * 0.7) % 1
        beaconRing.scale.setScalar(1 + rp * 1.1)
        beaconRingMat.opacity = 0.55 * (1 - rp)
      }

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

      // Metin (Boy Character) idle waving & floating heart animation at Stop 5
      if (boyGroup && boyArmGroup && boyFloatingHeart && bouquetGroup) {
        boyGroup.position.y = 1.05 + Math.sin(elapsedTime * 2.5) * 0.03
        boyArmGroup.rotation.z = -0.3 + Math.sin(elapsedTime * 4.5) * 0.45
        bouquetGroup.rotation.z = 0.28 + Math.sin(elapsedTime * 2.5) * 0.03
        bouquetGroup.position.y = 0.32 + Math.sin(elapsedTime * 2.5) * 0.02
        boyFloatingHeart.rotation.y = elapsedTime * 1.8
        boyFloatingHeart.position.y = 1.95 + Math.sin(elapsedTime * 3.0) * 0.08
      }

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
            moveBeaconToNext()
            createBurst(cm.group.position, JOURNEY_STOPS.find((s) => s.id === cm.id)?.color)
            sound.playCrystalShimmer(cm.id)
            triggerHaptic([25, 40, 30])

            setCollectedCrystals((prev) => {
              const next = [...new Set([...prev, cm.id])]
              if (next.length === JOURNEY_STOPS.length) {
                setTimeout(() => {
                  sound.playFanfare()
                  triggerHaptic([40, 60, 40, 60, 80])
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
        const inWaterNow = isInWater(playerState.pos.x, playerState.pos.z)
        if (inWaterNow || !isInWater(nextX, nextZ)) {
          playerState.pos.x = nextX
          playerState.pos.z = nextZ
        } else {
          // Slide along the bank instead of stepping into water
          if (!isInWater(nextX, playerState.pos.z)) playerState.pos.x = nextX
          else if (!isInWater(playerState.pos.x, nextZ)) playerState.pos.z = nextZ
        }
      }

      // Exact Surface Elevation (terrain or bridge deck)
      const groundY = getGroundHeight(playerState.pos.x, playerState.pos.z)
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

      // Smooth Follow Camera Orbit with damping
      cameraTarget.lerp(new THREE.Vector3(playerState.pos.x, playerState.pos.y + 1.2, playerState.pos.z), 0.08)

      cameraOrbitRef.current.theta += (cameraOrbitRef.current.targetTheta - cameraOrbitRef.current.theta) * 0.18
      cameraOrbitRef.current.phi += (cameraOrbitRef.current.targetPhi - cameraOrbitRef.current.phi) * 0.18
      cameraOrbitRef.current.radius += (cameraOrbitRef.current.targetRadius - cameraOrbitRef.current.radius) * 0.18

      const orbitTheta = cameraOrbitRef.current.theta
      const orbitPhi = cameraOrbitRef.current.phi
      const orbitRadius = cameraOrbitRef.current.radius

      camera.position.x = cameraTarget.x + orbitRadius * Math.sin(orbitTheta) * Math.cos(orbitPhi)
      camera.position.y = cameraTarget.y + orbitRadius * Math.sin(orbitPhi) + 3.8
      camera.position.z = cameraTarget.z + orbitRadius * Math.cos(orbitTheta) * Math.cos(orbitPhi)

      camera.lookAt(cameraTarget)

      // Periodic Radar Position State Sync (~12 fps)
      if (elapsedTime - lastRadarUpdate > 0.08) {
        lastRadarUpdate = elapsedTime
        setRadarPos({
          x: playerState.pos.x,
          z: playerState.pos.z,
          angle: playerState.facingAngle,
        })
      }

      // Render
      renderer.render(scene, camera)
    }

    let lastRadarUpdate = 0
    animate()

    // Cleanup
    return () => {
      cancelAnimationFrame(animationFrameId)
      resizeObserver.disconnect()
      canvas.removeEventListener('click', handleCanvasClick)
      canvas.removeEventListener('wheel', onWheel)
      container.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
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

  return (
    <div className={`sakura-island-3d-wrapper ${isFullscreen ? 'is-fullscreen' : ''}`} ref={containerRef}>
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

      {/* Top HUD: Milestone Tracker & Controls Toolbar */}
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

          <div
            className="next-dest-pill"
            style={
              nextStop
                ? { borderColor: nextStop.lightColor, boxShadow: `0 0 14px ${nextStop.lightColor}55` }
                : undefined
            }
          >
            <span className="dest-icon">📍</span>
            <span className="dest-text">{currentDestination}</span>
          </div>
        </div>

        {/* Right HUD Toolbar */}
        <div className="hud-actions-right">
          {/* Zoom Buttons Group */}
          <div className="hud-zoom-pill-group" title="Kamera Yakınlaştırma">
            <button
              className="hud-action-btn hud-zoom-btn"
              onClick={handleZoomIn}
              title="Yakınlaş (+)"
              aria-label="Yakınlaş"
            >
              ➕
            </button>
            <button
              className="hud-action-btn hud-zoom-btn"
              onClick={handleZoomOut}
              title="Uzaklaş (-)"
              aria-label="Uzaklaş"
            >
              ➖
            </button>
          </div>

          {/* Recenter Camera */}
          <button
            className="hud-action-btn"
            onClick={handleRecenterCamera}
            title="Kamerayı Sıfırla"
            aria-label="Kamerayı Sıfırla"
          >
            🎥 Sıfırla
          </button>

          {/* Sound Mute / Unmute */}
          <button
            className={`hud-action-btn ${isMuted ? 'muted' : ''}`}
            onClick={handleToggleSound}
            title={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
            aria-label={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
          >
            {isMuted ? '🔇' : '🔊'}
          </button>

          {/* Hatıra Günlüğü */}
          <button
            className="hud-action-btn hud-logbook-btn"
            onClick={() => {
              sound.playKoto(2)
              triggerHaptic(15)
              setShowLogbook(true)
            }}
            title="Hatıra Günlüğü"
          >
            📖 Günlük
          </button>

          {/* Fullscreen / Immersive View Toggle */}
          <button
            className={`hud-action-btn hud-fullscreen-btn ${isFullscreen ? 'active' : ''}`}
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Küçült (Esc)' : 'Tam Ekran Odak Modu'}
            aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
          >
            {isFullscreen ? '🗕 Küçült' : '⛶ Tam Ekran'}
          </button>
        </div>
      </div>

      {/* Floating Zoom Toast Badge */}
      <AnimatePresence>
        {showZoomToast && (
          <motion.div
            className="zoom-toast-badge"
            initial={{ opacity: 0, scale: 0.85, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            🔍 Yakınlaşma: %{zoomPercent}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Aesthetic Island Mini-Radar (Ada Radarı) */}
      <div className={`island-mini-radar-wrap ${showRadar ? '' : 'minimized'}`} title="Sakura Adası Mini Haritası">
        <div className="mini-radar-disk">
          <span className="radar-north-tag">K</span>

          {/* Island outline & river path */}
          <svg className="radar-svg-layer" viewBox="0 0 88 88">
            <circle cx="44" cy="44" r="37" className="radar-island-rim" />
            <path
              d="M 51.5 11.5 Q 46.5 21.5 39 29 Q 31 37 31 43 Q 31 51 40 54 Q 50 61.5 56.5 74"
              className="radar-river-path"
            />
          </svg>

          {/* Journey Stop blips on Radar */}
          {JOURNEY_STOPS.map((s) => {
            const sx = 44 + s.pos[0] * 0.47
            const sy = 44 + s.pos[2] * 0.47
            const isCollected = collectedCrystals.includes(s.id)
            const isNext = nextStop?.id === s.id
            return (
              <div
                key={s.id}
                className={`radar-stop-blip ${isCollected ? 'collected' : ''} ${isNext ? 'next-target' : ''}`}
                style={{
                  left: `${sx}px`,
                  top: `${sy}px`,
                  '--blip-color': s.lightColor,
                }}
                title={s.guideHint}
              >
                {isCollected ? (
                  <span className="radar-blip-heart">💖</span>
                ) : (
                  <span className="radar-blip-dot" />
                )}
                {isNext && <span className="radar-ping-ring" />}
              </div>
            )
          })}

          {/* Player Bunny Blip with Heading Arrow */}
          <div
            className="radar-player-blip"
            style={{
              left: `${44 + radarPos.x * 0.47}px`,
              top: `${44 + radarPos.z * 0.47}px`,
            }}
          >
            <div
              className="radar-player-pointer"
              style={{
                transform: `rotate(${-(radarPos.angle * 180) / Math.PI}deg)`,
              }}
            >
              <div className="radar-pointer-cone" />
            </div>
            <div className="radar-bunny-dot">🐰</div>
          </div>
        </div>
      </div>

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

      {/* Hatıra Günlüğü (Redesigned Memory Journal Modal) */}
      <AnimatePresence>
        {showLogbook && (
          <div className="memory-modal-backdrop" onClick={() => setShowLogbook(false)}>
            <motion.div
              className="logbook-modal-card"
              initial={{ opacity: 0, scale: 0.92, y: 25 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="logbook-header">
                <div className="logbook-header-left">
                  <div className="logbook-title-wrap">
                    <span className="logbook-icon">📖</span>
                    <h3>Bizim Hatıra Günlüğümüz</h3>
                  </div>
                  <div className="logbook-progress-wrap">
                    <div className="logbook-progress-bar">
                      <div
                        className="logbook-progress-fill"
                        style={{ width: `${(collectedCrystals.length / JOURNEY_STOPS.length) * 100}%` }}
                      />
                    </div>
                    <span className="logbook-progress-text">
                      💖 {collectedCrystals.length} / {JOURNEY_STOPS.length} Hatıra Keşfedildi
                    </span>
                  </div>
                </div>
                <button className="logbook-close-btn" onClick={() => setShowLogbook(false)} aria-label="Kapat">
                  ✕
                </button>
              </div>

              <div className="logbook-scroll-area">
                {JOURNEY_STOPS.map((mc) => {
                  const isUnlocked = collectedCrystals.includes(mc.id)
                  const isExpanded = expandedLogId === mc.id
                  return (
                    <div
                      key={mc.id}
                      className={`logbook-accordion-item ${isUnlocked ? 'unlocked' : 'locked'} ${mc.id === 0 ? 'origin-item' : ''} ${isExpanded ? 'is-expanded' : ''}`}
                    >
                      {/* Clickable Header Row */}
                      <button
                        type="button"
                        className="logbook-accordion-header"
                        onClick={() => handleToggleLogItem(mc.id)}
                        aria-expanded={isExpanded}
                      >
                        <div className="logbook-item-left">
                          <span className="logbook-icon-badge">{mc.icon}</span>
                          <div className="logbook-item-titles">
                            <div className="logbook-tag-row">
                              <span className="logbook-date-tag">{mc.dateTag}</span>
                              <span className={`logbook-status-tag ${isUnlocked ? 'status-unlocked' : 'status-locked'}`}>
                                {isUnlocked ? '✨ Keşfedildi' : '🔒 Kilitli'}
                              </span>
                            </div>
                            <h4 className="logbook-item-name">{mc.title}</h4>
                          </div>
                        </div>

                        <div className="logbook-chevron-wrap">
                          <motion.span
                            className="logbook-chevron"
                            animate={{ rotate: isExpanded ? 180 : 0 }}
                            transition={{ duration: 0.25 }}
                          >
                            ▾
                          </motion.span>
                        </div>
                      </button>

                      {/* Collapsible Story Drawer */}
                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            className="logbook-accordion-drawer"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.28, ease: [0.04, 0.62, 0.23, 0.98] }}
                          >
                            <div className="logbook-drawer-inner">
                              {/* Japanese Kanji Watermark */}
                              <div className="logbook-card-watermark">{mc.kanji}</div>

                              {isUnlocked ? (
                                <blockquote className="logbook-quote">
                                  “{mc.quote}”
                                </blockquote>
                              ) : (
                                <div className="logbook-locked-hint">
                                  <span className="hint-lock-icon">🗝️</span>
                                  <span className="hint-text">
                                    Adada bu hatıra taşını keşfettiğinde sana özel anısı burada açılacak...
                                  </span>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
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
