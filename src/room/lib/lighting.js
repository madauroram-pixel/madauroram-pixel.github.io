// ---------------------------------------------------------------------------
// Işık düzeni: saate bağlı güneş + pencereden gelen gök ışığı + lambalar.
//
// Pencerenin hangi yöne baktığını bilmediğimiz için güneş "sunHour" ayarıyla
// konumlanıyor: o saatte güneş pencerenin tam karşısında durur. Duvarlar gerçek
// gölge attığı için direkt ışık odaya yalnızca pencereden girer.
//
// Hız notları:
//  - Her ışığın gölgesi ayrı ayrı ve sadece gerektiğinde yenilenir. Saat kaydırıcı
//    yalnızca güneşi, eşya taşımak hepsini günceller.
//  - Işık SAYISI asla değişmez: söndürmek parlaklığı 0 yapmaktır. Sayı değişirse
//    three.js tüm gölgelendiricileri yeniden derler; Windows + Intel grafikte bu
//    ilk gün batımında 3 saniye, tek lamba açıp kapamada 1.5 saniye donma demekti.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import * as T from './textures'

let rectInit = false

const C = (hex) => new THREE.Color(hex)

// sky / sun colour ramp through the day: saat, gök, güneş, gündüz oranı
const SKY_KEYS = [
  [0, '#070b1a', '#0a1430', 0.0],
  [5, '#1a2240', '#2b3358', 0.05],
  [6.4, '#6b5a7a', '#e9a079', 0.25],
  [7.6, '#b9cde0', '#ffd9a8', 0.75],
  [10, '#cfe2f2', '#fff4df', 1.0],
  [14, '#d6e7f5', '#fff8ec', 1.0],
  [17.4, '#e5d5c8', '#ffcf9a', 0.8],
  [18.8, '#9a7e84', '#f0894f', 0.3],
  [20, '#2a2c48', '#3a3558', 0.06],
  [24, '#070b1a', '#0a1430', 0.0],
]

const SUNRISE = 5.8
const SUNSET = 19.6

// Sabit ışık havuzu: yeni lamba eklemek havuzdan ışık almak demek, sayı değişmez.
const POOL_SHADOW = 3
const POOL_PLAIN = 5

function rampAt(t) {
  const x = ((t % 24) + 24) % 24
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    const a = SKY_KEYS[i]
    const b = SKY_KEYS[i + 1]
    if (x >= a[0] && x <= b[0]) {
      const f = (x - a[0]) / (b[0] - a[0] || 1)
      return {
        sky: C(a[1]).lerp(C(b[1]), f),
        sun: C(a[2]).lerp(C(b[2]), f),
        day: a[3] + (b[3] - a[3]) * f,
      }
    }
  }
  return { sky: C('#0a1430'), sun: C('#0a1430'), day: 0 }
}

export function createLighting(scene, shell, plan) {
  if (!rectInit) {
    RectAreaLightUniformsLib.init()
    rectInit = true
  }
  const d = shell.derived
  const roomCx = (d.room.x0 + d.room.x1) / 2
  const roomCz = (d.room.z0 + d.room.z1) / 2
  const win = shell.windowWorld
  const wn = win.normal // pencereden odaya bakan yön
  const outward = wn.clone().negate()
  const side = new THREE.Vector3(outward.z, 0, -outward.x)

  const hemi = new THREE.HemisphereLight(0xcfe2f2, 0x7d6c58, 0.3)
  hemi.position.set(roomCx, d.H, roomCz)
  scene.add(hemi)

  // --- sun: only the walls decide where it lands ---------------------------
  const sun = new THREE.DirectionalLight(0xfff3df, 0)
  sun.castShadow = true
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  sun.shadow.camera.near = 0.5
  sun.shadow.camera.far = 42
  const S = 8
  sun.shadow.camera.left = -S
  sun.shadow.camera.right = S
  sun.shadow.camera.top = S
  sun.shadow.camera.bottom = -S
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.025
  sun.target.position.set(roomCx, 0.6, roomCz)
  scene.add(sun)
  scene.add(sun.target)

  // soft daylight spilling through the opening
  const winLight = new THREE.RectAreaLight(0xdaeaff, 0, plan.window.w * 1.05, plan.window.h * 1.05)
  winLight.position.copy(win.pos).addScaledVector(wn, 0.03)
  winLight.lookAt(win.pos.x + wn.x, win.pos.y - 0.25, win.pos.z + wn.z)
  scene.add(winLight)

  // --- sunbeam: the window rectangle swept along the sun direction ---------
  const beamGeo = new THREE.BufferGeometry()
  const beamPos = new Float32Array(8 * 3)
  const beamCol = new Float32Array(8 * 3)
  beamCol.fill(1, 0, 12) // pencere ucu parlak, uzak uç siyah (additive = görünmez)
  beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3))
  beamGeo.setAttribute('color', new THREE.BufferAttribute(beamCol, 3))
  beamGeo.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7])
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff0d0,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const beam = new THREE.Mesh(beamGeo, beamMat)
  beam.frustumCulled = false
  beam.renderOrder = 5
  beam.userData.noRay = true
  scene.add(beam)

  const winCorners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) =>
    win.pos
      .clone()
      .addScaledVector(side, (u * plan.window.w) / 2)
      .add(new THREE.Vector3(0, (v * plan.window.h) / 2, 0))
  )

  function updateBeam(dir) {
    const reach = (win.pos.y - 0.02 + plan.window.h / 2) / Math.max(0.12, dir.y)
    const L = Math.min(reach, 5.5)
    winCorners.forEach((c, i) => {
      beamPos.set([c.x, c.y, c.z], i * 3)
      beamPos.set([c.x - dir.x * L, c.y - dir.y * L, c.z - dir.z * L], (i + 4) * 3)
    })
    beamGeo.attributes.position.needsUpdate = true
  }

  const dustCount = 240
  const dustPos = new Float32Array(dustCount * 3)
  const dustSeed = []
  for (let i = 0; i < dustCount; i++) {
    const x = d.room.x0 + Math.random() * (d.room.x1 - d.room.x0)
    const y = 0.3 + Math.random() * (d.H - 0.5)
    const z = d.room.z0 + Math.random() * (d.room.z1 - d.room.z0)
    dustPos.set([x, y, z], i * 3)
    dustSeed.push(Math.random() * 100)
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  const dustMat = new THREE.PointsMaterial({
    color: 0xfff2d8,
    size: 0.011,
    map: T.glowSprite().map, // kameraya yakın toz kare görünmesin
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  dust.userData.noRay = true
  scene.add(dust)

  // --- lamps (registered by the item manager) -----------------------------
  const lamps = []
  const glowRoot = new THREE.Group()
  scene.add(glowRoot)
  const glowTex = T.glowSprite().map
  let shadowQuality = 'high'
  let fade = 0 // hava karardıkça lambaların ortak açılma oranı

  const poolRoot = new THREE.Group()
  scene.add(poolRoot)
  const makeLight = (kind) => {
    const l = new THREE.PointLight(0xffffff, 0, 6, 2)
    l.userData.kind = kind
    poolRoot.add(l)
    return l
  }
  const shadowLights = Array.from({ length: POOL_SHADOW }, () => makeLight('shadow'))
  const pool = {
    shadow: [...shadowLights],
    plain: Array.from({ length: POOL_PLAIN }, () => makeLight('plain')),
  }

  function applyLightShadow(l) {
    const want = shadowQuality === 'high'
    l.castShadow = want
    if (want) {
      const shadow = l.shadow
      shadow.autoUpdate = false
      shadow.needsUpdate = true
      shadow.bias = -0.003
      shadow.normalBias = 0.03
      shadow.camera.near = 0.06
      shadow.camera.far = Math.max(4, l.distance || 8)
    }
  }
  shadowLights.forEach(applyLightShadow)

  function addLamp(item, group) {
    const cfg = item.light || {}
    const color = new THREE.Color(cfg.color || '#ffd9a0')
    // glowOnly: gerçek ışık yok, sadece parlayan yüzey + hale. Masa lambası gibi
    // küçük kaynaklar her pikselde hesap yükü getirmesin.
    let l
    if (cfg.glowOnly) {
      l = new THREE.Object3D()
      l.color = color.clone()
      l.userData.kind = 'fake'
    } else {
      l = (cfg.shadow && pool.shadow.pop()) || pool.plain.pop() || makeLight('plain')
      l.color.copy(color)
      l.decay = cfg.decay ?? 2
      // oda lambası bütün raflara gölge düşürüyor, kenarları kırık görünmesin
      const size = cfg.shadow && item.zone === 'room' ? 1024 : 512
      if (l.shadow.mapSize.x !== size) {
        l.shadow.mapSize.set(size, size)
        l.shadow.map?.dispose()
        l.shadow.map = null
        l.shadow.needsUpdate = true
      }
    }
    l.distance = cfg.distance || 6
    l.intensity = 0
    const off = group.userData.lightOffset || new THREE.Vector3(0, 0.2, 0)
    l.position.copy(off)
    group.add(l)

    // Parlama, lambanın etrafında duran yumuşak bir kare. Sahnede ayrı durur ki
    // eşyanın ölçü kutusunu büyütmesin.
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      color,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    const sprite = new THREE.Sprite(glowMat)
    sprite.visible = false
    sprite.raycast = () => {}
    sprite.userData.noRay = true
    glowRoot.add(sprite)

    const base = cfg.intensity ?? 8
    const lamp = {
      id: item.id,
      light: l,
      base,
      level: cfg.on !== false ? 1 : 0, // tek tek açma/kapama geçişi
      on: cfg.on !== false,
      glow: group.userData.glow || [],
      sprite,
      spriteSize: cfg.glowSize ?? 0.45 + Math.sqrt(base) * 0.3,
      group,
      name: item.name || item.type,
      windowless: item.zone === 'corridor' || item.zone === 'bath',
    }
    if (l.userData.kind === 'shadow' && l.castShadow) applyLightShadow(l)
    lamps.push(lamp)
    return lamp
  }

  function removeLamp(lamp) {
    if (!lamp) return
    lamp.light.intensity = 0
    const kind = lamp.light.userData.kind
    if (pool[kind]) {
      poolRoot.add(lamp.light)
      pool[kind].push(lamp.light)
    } else {
      lamp.light.parent?.remove(lamp.light)
    }
    glowRoot.remove(lamp.sprite)
    lamp.sprite.material.dispose()
    const i = lamps.indexOf(lamp)
    if (i >= 0) lamps.splice(i, 1)
  }

  function setShadowQuality(q) {
    shadowQuality = q
    const size = q === 'high' ? 2048 : 1024
    sun.shadow.mapSize.set(size, size)
    if (sun.shadow.map) {
      sun.shadow.map.dispose()
      sun.shadow.map = null
    }
    sun.shadow.needsUpdate = true
    shadowLights.forEach(applyLightShadow)
  }

  // Eşya ya da duvar değişti: bütün gölgeler bir kez yenilensin
  function markShadows() {
    sun.shadow.needsUpdate = true
    shadowLights.forEach((l) => {
      if (l.castShadow) l.shadow.needsUpdate = true
    })
  }

  let lastNight = null
  let lastSunKey = ''
  const sunDir = new THREE.Vector3()
  const worldPos = new THREE.Vector3()

  function update(settings, dt = 0) {
    const t = settings.timeOfDay
    const { sky, sun: sunCol, day } = rampAt(t)
    let animating = false

    // sun position relative to the window
    const dayFrac = THREE.MathUtils.clamp((t - SUNRISE) / (SUNSET - SUNRISE), 0, 1)
    const elev = Math.sin(dayFrac * Math.PI) * 1.13 + 0.04
    const a = ((t - (settings.sunHour ?? 15)) / 12) * Math.PI
    sunDir
      .copy(outward)
      .multiplyScalar(Math.cos(a))
      .addScaledVector(side, Math.sin(a))
      .multiplyScalar(Math.cos(elev))
    sunDir.y = Math.sin(elev)
    sunDir.normalize()
    sun.position.set(roomCx, 0.6, roomCz).addScaledVector(sunDir, 18)
    const up = t > SUNRISE && t < SUNSET
    sun.color.copy(sunCol)
    sun.intensity = up ? 2.7 * day : 0

    const sunKey = t.toFixed(1) + ':' + (settings.sunHour ?? 15)
    if (sunKey !== lastSunKey) {
      lastSunKey = sunKey
      sun.shadow.needsUpdate = true
      updateBeam(sunDir)
    }

    hemi.color.copy(sky)
    hemi.intensity = 0.05 + day * 0.3
    scene.environmentIntensity = 0.04 + day * 0.22

    winLight.color.copy(sky).lerp(C('#ffffff'), 0.45)
    winLight.intensity = up ? 0.4 + day * 2.7 : 0

    const night = day < 0.18
    if (night !== lastNight) {
      shell.setOutdoorNight?.(night)
      lastNight = night
    }

    // Lambalar. "autoLights" açıkken gündüz sönük, hava karardıkça açılıyor.
    const dayFactor = settings.autoLights ? THREE.MathUtils.clamp(1 - day * 1.3, 0, 1) : 1
    const k = Math.min(1, dt * 6 + 0.08)
    if (Math.abs(dayFactor - fade) > 0.003) {
      fade += (dayFactor - fade) * k
      animating = true
    } else fade = dayFactor
    const glowOn = settings.bloom !== false

    lamps.forEach((l) => {
      const target = l.on ? 1 : 0
      if (Math.abs(target - l.level) > 0.004) {
        l.level += (target - l.level) * k
        animating = true
      } else l.level = target
      // koridor ve banyoda pencere yok: orada lamba gündüz de yanar
      const f = l.level * (l.windowless ? 1 : Math.max(fade, 0.22))
      l.light.intensity = f > 0.004 ? l.base * f : 0
      l.glow.forEach((m) => {
        if (!m) return
        if (m.userData.glowOpacity !== undefined) {
          m.opacity = f * m.userData.glowOpacity
          m.visible = f > 0.01
        } else {
          // abajur gündüz de yanık görünsün
          m.emissiveIntensity = Math.max(f, l.level * 0.45) * (m.userData.glowGain ?? 2.2)
        }
      })
      const op = glowOn && l.spriteSize > 0 ? f * 0.5 : 0
      l.sprite.visible = op > 0.01
      if (l.sprite.visible) {
        l.sprite.material.opacity = op
        l.light.getWorldPosition(worldPos)
        l.sprite.position.copy(worldPos)
        l.sprite.scale.setScalar(l.spriteSize)
      }
    })

    // sunbeam only exists when the sun really is on the window side
    const inFront = Math.max(0, sunDir.dot(outward))
    const beamStrength = settings.dust && up ? inFront * day : 0
    beamMat.opacity = beamStrength * 0.03
    beam.visible = beamMat.opacity > 0.003
    dustMat.opacity = settings.dust ? 0.04 + beamStrength * 0.22 : 0
    dust.visible = dustMat.opacity > 0.01
    if (dust.visible && dt) {
      const p = dustGeo.attributes.position
      const now = performance.now() * 0.0004
      for (let i = 0; i < dustCount; i++) {
        const y = p.getY(i) + dt * (0.012 + (i % 7) * 0.002)
        p.setY(i, y > d.H - 0.2 ? 0.25 : y)
        p.setX(i, p.getX(i) + Math.sin(now + dustSeed[i]) * dt * 0.02)
      }
      p.needsUpdate = true
    }

    return { night, day, sky, animating }
  }

  function dispose() {
    ;[hemi, sun, sun.target, winLight, beam, dust, glowRoot, poolRoot].forEach((o) => o.parent?.remove(o))
    beamMat.dispose()
    beamGeo.dispose()
    dustGeo.dispose()
    dustMat.dispose()
    sun.shadow.map?.dispose()
    winLight.dispose()
    lamps.forEach((l) => l.sprite.material.dispose())
    ;[...shadowLights, ...pool.plain, ...lamps.map((l) => l.light)].forEach((l) => l.dispose?.())
  }

  return { update, addLamp, removeLamp, setShadowQuality, markShadows, lamps, sun, dispose }
}
