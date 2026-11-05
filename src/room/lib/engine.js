// ---------------------------------------------------------------------------
// Sahne motoru. React'tan bağımsız çalışır; RoomPage.jsx sadece bu sınıfı
// oluşturup setPlan / setItems / setSettings çağırıyor.
//
// Hız kuralları:
//  - Bir şey değişmiyorsa çizme: kamera durunca kare hızı düşer.
//  - Tam ekran efekt yok; MSAA doğrudan tarayıcının çerçevesinde.
//  - Cihaz yetişemezse çözünürlük kademeli iner, yetişince geri çıkar.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

import { applyFinish, disposeMaterials, makeMaterials } from './materials'
import { buildShell, derive } from './shell'
import { buildAsset } from './assets'
import { createLighting } from './lighting'

const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const EYE = 1.62

const ACTIVE_MS = 450 // son değişiklikten sonra tam hızda kalma süresi
const IDLE_DUST_MS = 66 // toz süzülürken duran kamerada ~15 kare
const IDLE_MS = 400 // hiçbir şey yoksa sadece nabız

// Odanın görüntüsünü yansıtan eşyalar (makyaj aynası, dolap aynası)
const MIRROR_TYPES = new Set(['makeupVanity', 'customWardrobe'])

const MIN_SCALE = 0.625
const SLOW_MS = 30 // bundan yavaşsa çözünürlük iner (~33 fps altı)
const FAST_MS = 19 // bundan hızlıysa geri çıkabilir

export class RoomEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas
    this.cb = callbacks
    this.items = []
    this.entries = new Map()
    this.settings = null
    this.plan = null
    this.selectedId = null
    this.editing = true
    this.blockers = []
    this.move = { f: 0, s: 0 }
    this.flyTo = null
    this.yaw = 0
    this.pitch = 0
    this.walkPos = new THREE.Vector3(0, EYE, 0.6)
    this.activeUntil = 0
    this.lastRender = 0
    this.lastRaf = 0
    this.frameAvg = 16
    this.frameCount = 0
    this.resScale = 1
    this.prepared = false
    this.disposed = false
    this.prepareRun = 0
    this.basePixelRatio = Math.min(window.devicePixelRatio, isTouch ? 1.6 : 2)

    const w = canvas.clientWidth || 800
    const h = canvas.clientHeight || 600

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#0c1018')

    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.06, 120)
    this.camera.position.set(-2.4, 8.4, -3.8)

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isTouch,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(this.basePixelRatio)
    this.renderer.setSize(w, h, false)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1
    this.renderer.shadowMap.enabled = true
    // PCFSoftShadowMap r185'te ilk gölge çiziminde sessizce buna dönüyor; o yüzden
    // baştan bunu istiyoruz, yoksa ön derlenen gölgelendiriciler çöpe gidiyor.
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    // krom, ayna ve parlak fayanslar yansıtacak bir ortam ister
    this.pmrem = new THREE.PMREMGenerator(this.renderer)
    this.envTexture = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environment = this.envTexture

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.07
    this.controls.maxPolarAngle = Math.PI * 0.495
    this.controls.minDistance = 0.6
    this.controls.maxDistance = 24
    this.controls.target.set(-1.5, 0.6, 3.4)
    this.controls.addEventListener('change', () => this.invalidate())

    // Ayna: odanın bir anlık görüntüsü. Her karede değil, sahne durunca çekilir.
    this.cubeTarget = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType })
    this.cubeCamera = new THREE.CubeCamera(0.1, 30, this.cubeTarget)
    this.reflectionDirty = true

    this.raycaster = new THREE.Raycaster()
    this.pointer = new THREE.Vector2()
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

    this.selectionBox = new THREE.BoxHelper(new THREE.Object3D(), 0xffc857)
    this.selectionBox.visible = false
    this.selectionBox.material.depthTest = false
    this.selectionBox.material.transparent = true
    this.selectionBox.renderOrder = 9
    this.scene.add(this.selectionBox)

    this.grid = new THREE.GridHelper(16, 64, 0x6d7f8f, 0x2f3b47)
    this.grid.position.set(-1.5, 0.004, 3)
    this.grid.material.opacity = 0.35
    this.grid.material.transparent = true
    this.grid.visible = false
    this.scene.add(this.grid)

    this.M = null
    this.shell = null
    this.lighting = null
    this.itemRoot = new THREE.Group()
    this.scene.add(this.itemRoot)

    this._bind()
    this._loop = this._loop.bind(this)
    this.renderer.setAnimationLoop(this._loop)

    // geliştirirken konsoldan ulaşmak için
    if (import.meta.env?.DEV) window.__room = this
  }

  // Bir şey değişti: birkaç kare tam hızda çiz
  invalidate(ms = ACTIVE_MS) {
    this.activeUntil = Math.max(this.activeUntil, performance.now() + ms)
  }

  // Gölgelendiricileri arka planda derle, dokuları yükle, ilk kareyi hazırla.
  // Yükleme ekranı bu bitene kadar durur; sayfa donmaz. Yeni düzen yüklenirken de
  // aynı yol kullanılır, yoksa yeni malzemeler ilk karede sayfayı dondurur.
  async prepare() {
    if (!this.shell) return
    this.prepared = false
    const started = performance.now()
    const run = ++this.prepareRun
    // three'nin compileAsync'i beklerken bir materyal silinirse yakalanamayan hata
    // atıp hiç bitmiyor. Aynı beklemeyi kendimiz, silinmeye dayanıklı yapıyoruz.
    try {
      const materials = this.renderer.compile(this.scene, this.camera)
      const props = this.renderer.properties
      await new Promise((resolve) => {
        const check = () => {
          if (this.disposed || run !== this.prepareRun) return resolve()
          let waiting = false
          materials.forEach((m) => {
            const program = props.get(m).currentProgram
            if (program && !program.isReady()) waiting = true
          })
          if (waiting && performance.now() - started < 9000) setTimeout(check, 16)
          else resolve()
        }
        check()
      })
    } catch (e) {
      console.warn('[odamız] ön derleme başarısız, ilk karede derlenecek:', e)
    }
    if (this.disposed || run !== this.prepareRun) return
    this.lighting.update(this.settings, 1)
    this._captureReflection()
    const compiled = performance.now()
    const programsCompiled = this.renderer.info.programs.length
    this.lighting.update(this.settings, 0)
    this.renderer.render(this.scene, this.camera)
    this.prepared = true
    this.prepareStats = {
      compileMs: Math.round(compiled - started),
      firstFrameMs: Math.round(performance.now() - compiled),
      programsCompiled,
      programsAfterFrame: this.renderer.info.programs.length,
    }
    performance.mark('room-ready', { detail: this.prepareStats })
    this.invalidate()
  }

  _captureReflection() {
    this.reflectionDirty = false
    if (!this.items.some((i) => MIRROR_TYPES.has(i.type) && !i.hidden)) return
    const d = this.derived
    this.shell.walls.forEach((w) => (w.visible = true))
    this.shell.ceilings.forEach((c) => (c.visible = true))
    const selection = this.selectionBox.visible
    this.selectionBox.visible = false
    this.cubeCamera.position.set((d.room.x0 + d.room.x1) / 2, 1.3, (d.room.z0 + d.room.z1) / 2)
    this.cubeCamera.update(this.renderer, this.scene)
    this.selectionBox.visible = selection
    this._ceilShell = null // tavan görünürlüğü bir sonraki karede yeniden hesaplansın
  }

  // ------------------------------------------------------------- lifecycle
  setPlan(plan) {
    const same = this.plan && JSON.stringify(this.plan) === JSON.stringify(plan)
    this.plan = plan
    if (same && this.shell) return
    if (this.shell) {
      this.scene.remove(this.shell.group)
      disposeObject(this.shell.group)
    }
    if (!this.M) {
      this.M = makeMaterials(plan)
      // aynalar gündüz/gece ortam ışığına bağlı kalmasın
      this.M.mirror.envMap = this.envTexture
      this.M.mirror.envMapIntensity = 1.2
      this.M.mirrorRoom.envMap = this.cubeTarget.texture
    }
    applyFinish(this.M, plan)
    this.shell = buildShell(plan, this.M)
    this.scene.add(this.shell.group)
    // Eşyalar aynen kalır, sadece lambaları yeni ışık düzenine bağlanır. Ölçü
    // kaydırırken her adımda bütün mobilyayı yeniden kurmak gereksiz.
    this.entries.forEach((e) => {
      e.lamp?.light.parent?.remove(e.lamp.light)
      e.lamp = null
    })
    this.lighting?.dispose()
    this.lighting = createLighting(this.scene, this.shell, plan)
    this.derived = derive(plan)
    this.entries.forEach((e, id) => {
      const it = this.items.find((i) => i.id === id)
      if (it?.light) e.lamp = this.lighting.addLamp(it, e.group)
    })
    if (this.items.length) this.setItems(this.items)
    if (this.settings) {
      this.lighting.setShadowQuality(this.settings.shadows)
      this._ceilShell = null
      this._applyCeiling()
    }
    this.invalidate()
  }

  // Tavan: kamera tavanın altındaysa hep görünür, üstten bakarken ayara bağlı.
  _applyCeiling() {
    const inside = this.camera.position.y < this.plan.ceilH - 0.02
    const on = this.settings?.view === 'walk' || inside || !!this.settings?.showCeiling
    if (on === this._ceilOn && this._ceilShell === this.shell) return
    this._ceilOn = on
    this._ceilShell = this.shell
    this.shell?.ceilings.forEach((c) => (c.visible = on))
  }

  setItems(items) {
    this.items = items
    if (!this.lighting) return
    const seen = new Set()
    items.forEach((it) => {
      seen.add(it.id)
      const key = [it.type, JSON.stringify(it.params || {}), it.scale ?? 1, !!it.light].join('|')
      let e = this.entries.get(it.id)
      if (e && e.key !== key) {
        this._removeEntry(it.id, e)
        e = null
      }
      if (!e) {
        const group = buildAsset(it.type, this.M, it.params, {
          renderer: this.renderer,
          onReady: () => this._afterAsync(),
          onError: (err) => {
            console.warn('[odamız] model yüklenemedi:', it.name, err)
            this.cb.onAssetError?.(it, err)
          },
        })
        group.userData.itemId = it.id
        group.traverse((o) => {
          if (o.isMesh) o.userData.itemId = it.id
        })
        group.scale.setScalar(it.scale ?? 1)
        this.itemRoot.add(group)
        e = { key, group, lamp: null }
        this.entries.set(it.id, e)
        if (it.light) e.lamp = this.lighting.addLamp(it, group)
      }
      e.group.position.set(it.pos[0], it.pos[1] || 0, it.pos[2])
      e.group.rotation.y = THREE.MathUtils.degToRad(it.rot || 0)
      e.group.visible = it.hidden !== true
      if (e.lamp) {
        e.lamp.on = it.light?.on !== false
        e.lamp.base = it.light?.intensity ?? e.lamp.base
        if (it.light?.color) {
          e.lamp.light.color.set(it.light.color)
          e.lamp.sprite.material.color.set(it.light.color)
        }
        if (it.light?.distance) e.lamp.light.distance = it.light.distance
        if (Number.isFinite(it.light?.y)) e.lamp.light.position.y = it.light.y
      }
    })
    this.entries.forEach((e, id) => {
      if (!seen.has(id)) this._removeEntry(id, e)
    })
    this._rebuildBlockers()
    this._syncSelection()
    this.lighting.markShadows()
    this.reflectionDirty = true
    this.invalidate()
  }

  _removeEntry(id, e) {
    this.itemRoot.remove(e.group)
    if (e.lamp) this.lighting.removeLamp(e.lamp)
    // içe aktarılan modellerin geometrisi önbellekte paylaşılıyor
    if (!e.group.userData.model) disposeObject(e.group)
    this.entries.delete(id)
  }

  _afterAsync() {
    this._rebuildBlockers()
    this._syncSelection()
    this.lighting?.markShadows()
    this.invalidate()
  }

  setSettings(s) {
    const prev = this.settings
    this.settings = s
    this.renderer.toneMappingExposure = s.exposure
    this.grid.visible = !!s.grid
    if (this.lighting && (!prev || prev.shadows !== s.shadows)) {
      const enabled = s.shadows !== 'off'
      if (this.renderer.shadowMap.enabled !== enabled) {
        this.renderer.shadowMap.enabled = enabled
        this.scene.traverse((o) => {
          if (!o.material) return
          ;(Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => (m.needsUpdate = true))
        })
      }
      this.lighting.setShadowQuality(s.shadows)
    }
    if (!prev || prev.view !== s.view) this._setView(s.view)
    this.reflectionDirty = true
    if (s.adaptive === false && this.resScale !== 1) this._setResScale(1)
    this._applyCeiling()
    this.invalidate()
  }

  select(id) {
    this.selectedId = id
    this._syncSelection()
    this.cb.onSelect?.(id)
    this.invalidate()
  }

  _syncSelection() {
    const e = this.selectedId ? this.entries.get(this.selectedId) : null
    if (e && e.group.visible) {
      this.selectionBox.setFromObject(e.group)
      this.selectionBox.visible = true
    } else {
      this.selectionBox.visible = false
    }
  }

  // --------------------------------------------------------------- camera
  getCamera() {
    return {
      pos: this.camera.position.toArray().map((n) => Math.round(n * 1000) / 1000),
      target: this.controls.target.toArray().map((n) => Math.round(n * 1000) / 1000),
    }
  }

  setCamera(cam) {
    if (!cam?.pos || !cam?.target) return
    this.flyTo = null
    this.camera.position.fromArray(cam.pos)
    this.controls.target.fromArray(cam.target)
    this.controls.update()
    this.invalidate()
  }

  _setView(view) {
    if (view === 'walk') {
      this.flyTo = null
      this.controls.enabled = false
      this.yaw = 0
      this.pitch = 0
      this.walkPos.set(0, EYE, 0.6)
      this.camera.position.copy(this.walkPos)
    } else {
      this.controls.enabled = true
      this.camera.up.set(0, 1, 0)
      if (document.pointerLockElement === this.canvas) document.exitPointerLock?.()
    }
  }

  focus(preset) {
    const d = this.derived
    const rcx = (d.room.x0 + d.room.x1) / 2
    const rcz = (d.room.z0 + d.room.z1) / 2
    const bcx = (d.bath.x0 + d.bath.x1) / 2
    const bcz = (d.bath.z0 + d.bath.z1) / 2
    const P = {
      hall: [
        [0.1, 2.1, -2.6],
        [0, 1.2, 2.4],
      ],
      room: [
        [rcx + 0.4, 5.4, d.room.z0 - 3.0],
        [rcx, 0.6, rcz],
      ],
      bath: [
        [d.bath.x1 + 1.5, 3.9, d.bath.z0 - 2.1],
        [bcx + 0.1, 0.7, bcz - 0.2],
      ],
      top: [
        [-1.6, 11.4, 2.9],
        [-1.6, 0.4, 3.2],
      ],
      inside: [
        [d.room.x1 - 0.5, 1.55, d.room.z0 + 1.0],
        [d.room.x0, 1.05, this.plan.window.z],
      ],
    }
    const p = P[preset] || P.top
    this._fly(new THREE.Vector3(...p[0]), new THREE.Vector3(...p[1]))
  }

  _fly(pos, target) {
    if (this.settings?.view === 'walk') return
    this.flyTo = {
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      pos,
      target,
      t: 0,
    }
  }

  focusItem(id) {
    const e = this.entries.get(id)
    if (!e) return
    const box = new THREE.Box3().setFromObject(e.group)
    const c = box.getCenter(new THREE.Vector3())
    const r = Math.max(1.4, box.getSize(new THREE.Vector3()).length() * 1.2)
    // eşyanın odanın ortasına bakan tarafından yaklaş
    const d = this.derived
    const toCenter = new THREE.Vector3(
      (d.room.x0 + d.room.x1) / 2 - c.x,
      0,
      (d.room.z0 + d.room.z1) / 2 - c.z
    )
    if (toCenter.lengthSq() < 0.01) toCenter.set(0, 0, -1)
    toCenter.normalize().multiplyScalar(0.8).setY(0.6).normalize()
    this._fly(c.clone().addScaledVector(toCenter, r), c)
  }

  // ------------------------------------------------------------ interaction
  _walking() {
    return this.settings?.view === 'walk'
  }

  _bind() {
    const c = this.canvas
    this.onDown = (ev) => {
      this.invalidate()
      if (this._walking()) {
        this.lookDrag = { x: ev.clientX, y: ev.clientY }
        return
      }
      this.downPos = { x: ev.clientX, y: ev.clientY }
      if (!this.editing || ev.button !== 0) return
      const hit = this._pick(ev)
      if (hit?.itemId) {
        const e = this.entries.get(hit.itemId)
        if (!e) return
        this.select(hit.itemId)
        this.dragging = {
          id: hit.itemId,
          offset: new THREE.Vector3().subVectors(e.group.position, hit.point).setY(0),
          moved: false,
        }
        this.dragPlane.set(new THREE.Vector3(0, 1, 0), -hit.point.y)
        this.controls.enabled = false
      }
    }
    this.onMove = (ev) => {
      if (this._walking()) {
        if (this.pointerLocked) {
          this.yaw -= ev.movementX * 0.0022
          this.pitch = THREE.MathUtils.clamp(this.pitch - ev.movementY * 0.0022, -1.2, 1.2)
        } else if (this.lookDrag) {
          // kilitlenemeyen fare ya da dokunmatik: sürükleyerek bak
          this.yaw -= (ev.clientX - this.lookDrag.x) * 0.004
          this.pitch = THREE.MathUtils.clamp(this.pitch - (ev.clientY - this.lookDrag.y) * 0.004, -1.2, 1.2)
          this.lookDrag = { x: ev.clientX, y: ev.clientY }
        }
        return
      }
      if (!this.dragging) return
      this._toNDC(ev)
      this.raycaster.setFromCamera(this.pointer, this.camera)
      const p = new THREE.Vector3()
      if (!this.raycaster.ray.intersectPlane(this.dragPlane, p)) return
      p.add(this.dragging.offset)
      const e = this.entries.get(this.dragging.id)
      if (!e) return
      e.group.position.x = Math.round(p.x * 100) / 100
      e.group.position.z = Math.round(p.z * 100) / 100
      this.dragging.moved = true
      this.lighting.markShadows()
      this._syncSelection()
      this.invalidate()
    }
    this.onUp = (ev) => {
      this.lookDrag = null
      if (this.dragging) {
        const { id, moved } = this.dragging
        const e = this.entries.get(id)
        if (e && moved) {
          this.cb.onMoved?.(id, [e.group.position.x, e.group.position.y, e.group.position.z])
        }
        this.dragging = null
        this.controls.enabled = !this._walking()
      } else if (this.downPos && !this._walking()) {
        const moved = Math.hypot(ev.clientX - this.downPos.x, ev.clientY - this.downPos.y)
        if (moved < 4 && ev.target === c) {
          const hit = this._pick(ev)
          if (!hit?.itemId) this.select(null)
        }
      }
      this.downPos = null
    }
    this.onKey = (ev, down) => {
      if (!this._walking()) return
      const tag = ev.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const k = ev.key.toLowerCase()
      if (['w', 'arrowup'].includes(k)) this.move.f = down ? 1 : 0
      else if (['s', 'arrowdown'].includes(k)) this.move.f = down ? -1 : 0
      else if (['a', 'arrowleft'].includes(k)) this.move.s = down ? -1 : 0
      else if (['d', 'arrowright'].includes(k)) this.move.s = down ? 1 : 0
      else return
      ev.preventDefault()
    }
    this.onKeyDown = (e) => this.onKey(e, true)
    this.onKeyUp = (e) => this.onKey(e, false)
    this.onLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.canvas
      this.cb.onLockChange?.(this.pointerLocked)
    }
    this.onCanvasClick = () => {
      if (this._walking() && !isTouch && !this.pointerLocked && !this.lockFailed) {
        Promise.resolve(c.requestPointerLock?.()).catch(() => {
          // gömülü pencerelerde olmayabilir; sürükleyerek bakma devreye girer
          this.lockFailed = true
        })
      }
    }

    c.addEventListener('pointerdown', this.onDown)
    window.addEventListener('pointermove', this.onMove)
    window.addEventListener('pointerup', this.onUp)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    document.addEventListener('pointerlockchange', this.onLockChange)
    c.addEventListener('click', this.onCanvasClick)
  }

  _toNDC(ev) {
    const r = this.canvas.getBoundingClientRect()
    this.pointer.x = ((ev.clientX - r.left) / r.width) * 2 - 1
    this.pointer.y = -((ev.clientY - r.top) / r.height) * 2 + 1
  }

  _pick(ev) {
    this._toNDC(ev)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects([this.itemRoot, this.shell.group], true)
    for (const h of hits) {
      if (h.object.userData.noRay) continue
      let visible = true
      for (let o = h.object; o; o = o.parent) if (!o.visible) visible = false
      if (!visible) continue
      let o = h.object
      while (o && !o.userData.itemId && o !== this.scene) o = o.parent
      return { itemId: o?.userData?.itemId || null, point: h.point, object: h.object }
    }
    return null
  }

  _rebuildBlockers() {
    this.blockers = []
    this.entries.forEach((e, id) => {
      const item = this.items.find((i) => i.id === id)
      if (!item || item.hidden) return
      const box = new THREE.Box3().setFromObject(e.group)
      if (box.isEmpty()) return
      // sadece bele kadar yükselen ve baş hizasını kesen şeyler yolu keser
      if (box.max.y < 0.3 || box.min.y > 1.75) return
      const size = box.getSize(new THREE.Vector3())
      if (size.x < 0.08 || size.z < 0.08) return
      this.blockers.push(box.expandByScalar(-0.03))
    })
  }

  _canStand(x, z) {
    const m = 0.22
    let inside = false
    for (const r of this.shell.walkRects) {
      const pad = r.name === 'door' ? 0 : m
      if (x > r.x0 + pad && x < r.x1 - pad && z > r.z0 + pad && z < r.z1 - pad) {
        inside = true
        break
      }
    }
    if (!inside) return false
    const r = 0.16
    return !this.blockers.some(
      (b) => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r
    )
  }

  // ------------------------------------------------------------------ loop
  _stepWalk(dt) {
    const speed = 2.0 * dt
    const fx = Math.sin(this.yaw)
    const fz = Math.cos(this.yaw)
    // +z'ye bakarken sağ taraf -x
    const dir = new THREE.Vector3(fx * this.move.f - fz * this.move.s, 0, fz * this.move.f + fx * this.move.s)
    if (dir.lengthSq() > 0) {
      dir.normalize().multiplyScalar(speed)
      const nx = this.walkPos.x + dir.x
      const nz = this.walkPos.z + dir.z
      if (this._canStand(nx, this.walkPos.z)) this.walkPos.x = nx
      if (this._canStand(this.walkPos.x, nz)) this.walkPos.z = nz
    }
    this.camera.position.lerp(this.walkPos, Math.min(1, dt * 14))
    this.camera.lookAt(
      this.camera.position.x + Math.sin(this.yaw) * Math.cos(this.pitch),
      this.camera.position.y + Math.sin(this.pitch),
      this.camera.position.z + Math.cos(this.yaw) * Math.cos(this.pitch)
    )
  }

  _setResScale(scale) {
    this.resScale = scale
    this.renderer.setPixelRatio(this.basePixelRatio * scale)
    this.renderer.setSize(this.canvas.clientWidth || 800, this.canvas.clientHeight || 600, false)
    this.cb.onResolution?.(scale)
  }

  // Art arda çizilen karelerin aralığına bakar; tek takılmalara tepki vermez.
  _adaptResolution(gap) {
    if (this.settings.adaptive === false || document.hidden) return
    if (gap > 200) return // sekme arkadaydı, ölçüm sayılmaz
    this.frameAvg += (gap - this.frameAvg) * 0.08
    if (++this.frameCount < 45) return
    if (this.frameAvg > SLOW_MS && this.resScale > MIN_SCALE) {
      this._setResScale(Math.max(MIN_SCALE, this.resScale - 0.125))
      this.frameCount = 0
      this.frameAvg = 18
    } else if (this.frameCount > 240 && this.frameAvg < FAST_MS && this.resScale < 1) {
      this._setResScale(Math.min(1, this.resScale + 0.125))
      this.frameCount = 0
    }
  }

  _loop() {
    const s = this.settings
    if (!s || !this.shell || !this.lighting || !this.prepared) return
    const now = performance.now()
    const rafGap = now - this.lastRaf
    this.lastRaf = now

    const active =
      now < this.activeUntil ||
      !!this.flyTo ||
      !!this.dragging ||
      s.view === 'walk' ||
      this.lightsMoving
    const wait = active ? 0 : s.dust ? IDLE_DUST_MS : IDLE_MS
    if (now - this.lastRender < wait) return
    if (!active && this.reflectionDirty) this._captureReflection()
    const sinceRender = now - this.lastRender
    const dt = Math.min(0.1, sinceRender / 1000)
    this.lastRender = now
    if (active) this._adaptResolution(rafGap)

    if (this.flyTo) {
      const f = this.flyTo
      f.t = Math.min(1, f.t + Math.min(0.05, dt) * 1.5)
      const k = 1 - Math.pow(1 - f.t, 3)
      this.camera.position.copy(f.fromPos).lerp(f.pos, k)
      this.controls.target.copy(f.fromTarget).lerp(f.target, k)
      if (f.t >= 1) this.flyTo = null
    }

    if (s.view === 'walk') this._stepWalk(Math.min(0.05, dt))
    else this.controls.update()

    this._applyCeiling()
    const state = this.lighting.update(s, dt)
    this.lightsMoving = state.animating
    this.scene.background = state.sky.clone().multiplyScalar(0.55)

    // kesit görünümü: kamerayla oda arasında kalan dış duvarları gizle
    const cam = this.camera.position
    const cut = s.cutaway && s.view !== 'walk'
    const v = new THREE.Vector3()
    this.shell.walls.forEach((w) => {
      const n = w.userData.cutNormal
      if (!n) return
      if (!cut) {
        w.visible = true
        return
      }
      w.getWorldPosition(v)
      v.subVectors(cam, v)
      w.visible = v.dot(n) > -0.15
    })

    this.renderer.render(this.scene, this.camera)
  }

  resize() {
    const w = this.canvas.clientWidth || 800
    const h = this.canvas.clientHeight || 600
    this.camera.aspect = w / h
    // dar ekranlarda daha geniş açı, yoksa odaya çok yakın duruyor
    this.camera.fov = this.camera.aspect < 0.85 ? 66 : 52
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
    this.invalidate()
  }

  screenshot(maxWidth = 0) {
    this.renderer.render(this.scene, this.camera)
    if (!maxWidth) return this.canvas.toDataURL('image/jpeg', 0.92)
    const scale = maxWidth / this.canvas.width
    const out = document.createElement('canvas')
    out.width = maxWidth
    out.height = Math.round(this.canvas.height * scale)
    out.getContext('2d').drawImage(this.canvas, 0, 0, out.width, out.height)
    return out.toDataURL('image/jpeg', 0.7)
  }

  dispose() {
    this.disposed = true
    this.renderer.setAnimationLoop(null)
    const c = this.canvas
    c.removeEventListener('pointerdown', this.onDown)
    window.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('pointerup', this.onUp)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    document.removeEventListener('pointerlockchange', this.onLockChange)
    c.removeEventListener('click', this.onCanvasClick)
    this.controls.dispose()
    this.lighting?.dispose()
    disposeObject(this.scene)
    disposeMaterials(this.M)
    this.envTexture?.dispose()
    this.pmrem?.dispose()
    this.cubeTarget?.dispose()
    this.renderer.dispose()
  }
}

export function disposeObject(root) {
  root.traverse?.((o) => {
    if (o.isMesh || o.isPoints || o.isLine) o.geometry?.dispose?.()
  })
}
