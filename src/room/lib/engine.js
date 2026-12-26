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
import { SOFT, anchorShift, clearances, conflicts, constrain, doorNotes, findSpot, footprint, restsOn } from './fit'
import { DOOR_MIN, doorClear, doorLimit, isLimited, leafBox } from './doors'
import { boxDistance } from './obb'
import { zoneAt } from './plan'
import { passages, widthText } from './passage'
import { createOverlay } from './overlay'
import { contactShadow } from './textures'
import { buildAsset } from './assets'
import { createLighting } from './lighting'

const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const EYE = 1.62
const TAP_MS = 500 // bundan uzun basış dokunma sayılmaz (parmağın kendi zamanı: kare gecikse de değişmez)
const tapSlop = (ev) => (ev.pointerType === 'mouse' ? 4 : 10) // titreyen parmak payı (piksel)

const DOOR_REACH = 2.6 // yürürken kapıya bu kadar yakından dokunulur
const BODY = 0.16 // yürüyenin yarıçapı

const ACTIVE_MS = 450 // son değişiklikten sonra tam hızda kalma süresi
const IDLE_DUST_MS = 66 // toz süzülürken duran kamerada ~15 kare
const IDLE_MS = 400 // hiçbir şey yoksa sadece nabız

// Odanın görüntüsünü yansıtan eşyalar (makyaj aynası, dolap aynası)
const MIRROR_TYPES = new Set(['makeupVanity', 'customWardrobe', 'archMirror'])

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
    // Kilitliyken eşya yerinden oynamaz: sürüklemek sadece kamerayı çevirir
    this.editing = false
    this.touches = new Set()
    this.blockers = []
    this.doors = []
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
    this.grid.position.y = 0.006
    this.grid.material.opacity = 0.35
    this.grid.material.transparent = true
    this.grid.visible = false
    this.scene.add(this.grid)

    this.M = null
    this.shell = null
    this.lighting = null
    this.itemRoot = new THREE.Group()
    this.scene.add(this.itemRoot)

    // Eşyaların zemine değdiği yerdeki yumuşak kararma
    this.contactRoot = new THREE.Group()
    this.scene.add(this.contactRoot)
    this.contactGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactShadow().map,
      color: 0x15120f,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
    // [tam oturan eşya, ayaklı eşya]: masanın altı dolabın altı kadar kararmaz
    this.contactMats = [contactMat, contactMat.clone()]
    this.contactMats[1].opacity = 0.26
    this.overlay = createOverlay(this.scene)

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
    this.overlay.hide(true)
    this.cubeCamera.position.set((d.room.x0 + d.room.x1) / 2, 1.3, (d.room.z0 + d.room.z1) / 2)
    this.cubeCamera.update(this.renderer, this.scene)
    this.selectionBox.visible = selection
    this.overlay.hide(false)
    this._ceilShell = null // tavan görünürlüğü bir sonraki karede yeniden hesaplansın
  }

  // ------------------------------------------------------------- lifecycle
  // Boya dışında aynı mı? Öyleyse duvarlar yeniden kurulmaz, renk sürüklerken akar.
  sameShape(plan) {
    const shape = (p) => JSON.stringify({ ...p, finish: [p.finish.accentSide, !!p.finish.roomDoor] })
    return !!this.shell && shape(this.plan) === shape(plan)
  }

  setPlan(plan) {
    const same = this.sameShape(plan)
    this.plan = plan
    if (same) {
      applyFinish(this.M, plan)
      this.reflectionDirty = true
      this.invalidate()
      return
    }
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
    const r = this.derived.room
    this.grid.position.x = (r.x0 + r.x1) / 2
    this.grid.position.z = (r.z0 + r.z1) / 2
    this.overlay.setPlan(plan, this.derived)
    this._hangDoors()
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
        e = { key, group, lamp: null, local: null, contact: null }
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
    this.entries.forEach((e) => this._syncContact(e))
    this._rebuildBlockers()
    this._limitDoors()
    this._syncSelection()
    this.lighting.markShadows()
    this.reflectionDirty = true
    this.invalidate()
  }

  // --------------------------------------------------------------- kapılar
  // Kanatlar duvarlarla birlikte yeniden kurulur; açıları olduğu gibi kalır.
  _hangDoors() {
    const was = new Map(this.doors.map((d) => [d.id, d.deg]))
    this.doors = this.shell.doors.map((leaf) => {
      const id = leaf.userData.door
      const spec = this.derived.swings.find((s) => s.id === id)
      return { id, leaf, spec, deg: was.get(id) ?? null, vel: 0, limit: spec.max, by: null }
    })
    this._limitDoors()
  }

  // Eşyalar kapıya ne kadar yer bırakıyor? Açık kapıya itilen eşya kanadı da iter.
  _limitDoors() {
    if (!this.doors.length) return
    const things = this._others(null).filter((o) => !SOFT.has(o.type))
    this.doors.forEach((d) => {
      const { deg, by } = doorLimit(d.spec, things)
      d.limit = deg
      d.by = by
      if (d.deg === null && this.settings) d.deg = this._doorTarget(d)
      if (d.deg > deg) {
        d.deg = deg
        d.vel = 0
      }
      this._poseDoor(d)
    })
    const key = this.doors.map((d) => [d.id, d.limit.toFixed(1), d.by?.name, d.spec.x, d.spec.z, d.spec.r].join()).join('|')
    if (key === this._doorKey) return
    this._doorKey = key
    this.overlay.setDoors(this.doors)
    this.cb.onDoors?.(this.doorStates())
  }

  doorStates() {
    return this.doors.map((d) => ({
      id: d.id,
      label: d.spec.label,
      limit: d.limit,
      clear: doorClear(d.spec, d.limit),
      by: isLimited(d.spec, d.limit) ? d.by : null,
    }))
  }

  _doorTarget(d) {
    return this.settings?.doors?.[d.id] ? d.limit : 0
  }

  _poseDoor(d) {
    d.leaf.rotation.y = THREE.MathUtils.degToRad(d.deg) * d.leaf.userData.turn
  }

  // Hafif bir yay: açılır, dayanınca ufacık geri teper. Yürüyenin içinden geçmez.
  _stepDoors(dt) {
    let moving = false
    this.doors.forEach((d) => {
      const target = this._doorTarget(d)
      if (Math.abs(target - d.deg) < 0.05 && Math.abs(d.vel) < 1) {
        if (d.deg !== target || d.vel) {
          d.deg = target
          d.vel = 0
          this._poseDoor(d)
          this.reflectionDirty = true
        }
        return
      }
      moving = true
      const n = Math.ceil(dt / 0.016)
      for (let i = 0; i < n; i++) {
        d.vel += ((target - d.deg) * 34 - d.vel * 9.5) * (dt / n)
        let next = d.deg + (d.vel * dt) / n
        if (next > d.limit || next < 0) {
          next = Math.min(d.limit, Math.max(0, next))
          d.vel *= -0.22
        }
        if (this._walking() && this._doorGap(d, next) < BODY && this._doorGap(d, next) < this._doorGap(d, d.deg)) {
          d.vel = 0
          break
        }
        d.deg = next
      }
      this._poseDoor(d)
    })
    if (moving) {
      this.lighting.markShadows()
      this.invalidate()
    }
  }

  _doorGap(d, deg, x = this.walkPos.x, z = this.walkPos.z) {
    return boxDistance(leafBox(d.spec, deg), x, z)
  }

  // Dokunulan yerde kapı varsa aç / kapat
  _tapDoor(hit) {
    if (!hit?.doorId || (this._walking() && hit.point.distanceTo(this.camera.position) > DOOR_REACH)) return false
    this.cb.onDoor?.(hit.doorId)
    return true
  }

  // ------------------------------------------------------- ayak izi, boşluk
  // Eşyanın dönmemiş haldeki kutusu; ölçek dahil, bir kez hesaplanır.
  _local(e) {
    if (e.local) return e.local
    const box = new THREE.Box3()
    const rel = new THREE.Matrix4()
    const part = new THREE.Box3()
    e.group.updateWorldMatrix(true, true)
    const inv = new THREE.Matrix4().compose(
      e.group.position,
      e.group.quaternion,
      new THREE.Vector3(1, 1, 1)
    ).invert()
    e.group.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.userData.noBox) return // noBox: sarkan yaprak gibi yer kaplamayan parça
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
      rel.multiplyMatrices(inv, o.matrixWorld)
      box.union(part.copy(o.geometry.boundingBox).applyMatrix4(rel))
    })
    if (box.isEmpty()) box.set(new THREE.Vector3(-0.05, 0, -0.05), new THREE.Vector3(0.05, 0.1, 0.05))
    e.local = box
    return box
  }

  footprint(id) {
    const e = this.entries.get(id)
    const it = this.items.find((i) => i.id === id)
    if (!e || !it) return null
    return footprint(this._local(e), e.group.position.toArray(), THREE.MathUtils.radToDeg(e.group.rotation.y))
  }

  _others(id) {
    const list = []
    this.items.forEach((it) => {
      if (it.id === id || it.hidden) return
      const f = this.footprint(it.id)
      if (f) list.push({ id: it.id, name: it.name || it.type, type: it.type, f })
    })
    return list
  }

  // Üstünde duranlar (masadaki ekran, dolabın üstündeki çiçek): eşyayla birlikte taşınır
  riders(id) {
    const f = this.footprint(id)
    if (!f) return []
    return this._others(id)
      .filter((o) => restsOn(o, { f }))
      .map((o) => o.id)
  }

  // Arayüzün gösterdiği her şey: kapladığı yer, dört yandaki boşluk, sorunlar
  info(id, others = this._others(id)) {
    const it = this.items.find((i) => i.id === id)
    const f = this.footprint(id)
    if (!it || !f) return null
    const c = clearances(f, this.derived, others)
    return {
      id,
      size: { w: f.hx * 2, d: f.hz * 2, h: f.y1 - f.y0 },
      zone: c.zone,
      sides: c.sides,
      conflicts: conflicts({ f, type: it.type }, this.derived, others),
      doors: doorNotes({ f, type: it.type }, this.derived).filter((n) => n.clear >= DOOR_MIN),
    }
  }

  // Bütün yerleşimdeki çakışmalar (konsoldan ve "yerleşimi denetle"den)
  audit() {
    const seen = new Set()
    const out = []
    this.items.forEach((it) => {
      if (it.hidden) return
      this.info(it.id)?.conflicts.forEach((c) => {
        const key = c.id ? [it.id, c.id].sort().join('|') : it.id + '|' + c.to
        if (seen.has(key)) return
        seen.add(key)
        out.push({ itemId: it.id, name: it.name, ...c })
      })
    })
    return out
  }

  // Kapıdan nereye, kaç santimlik yerden geçerek gidiliyor?
  report() {
    return this.derived ? passages(this.derived, this._others(null)) : null
  }

  showRoute(row) {
    this.overlay.setRoute(row ? { ...row, text: widthText(row.width) } : null)
    this.invalidate()
  }

  // Boyut / dönüş değişmeden önceki hâl; settle() ile birlikte kullanılır
  anchor(id) {
    const f = this.footprint(id)
    const info = f && this.info(id)
    return info ? { f, sides: info.sides } : null
  }

  // Eşyayı duvarların içinde ve dayandığı yere dayalı tut. Yeni konum ya da null.
  settle(id, before = null) {
    const e = this.entries.get(id)
    const f = this.footprint(id)
    if (!e || !f) return null
    const [dx, dz] = anchorShift(before, f)
    const moved = { ...f, x0: f.x0 + dx, x1: f.x1 + dx, z0: f.z0 + dz, z1: f.z1 + dz, cx: f.cx + dx, cz: f.cz + dz }
    const type = this.items.find((i) => i.id === id)?.type
    const fix = constrain(moved, this.derived, [], { snap: false, type })
    const p = e.group.position
    const over = f.y1 - this.derived.H
    const y = over > 0.001 && p.y > 0.05 && p.y < this.derived.H - 0.01 ? Math.max(0, p.y - over) : p.y
    const next = [p.x + dx + fix.dx, y, p.z + dz + fix.dz].map((v) => Math.round(v * 1000) / 1000)
    return next.some((v, i) => Math.abs(v - p.getComponent(i)) > 0.0006) ? next : null
  }

  // Yeni eklenen eşya için boş yer; oda doluysa null (olduğu yerde kalır)
  freeSpot(id) {
    const e = this.entries.get(id)
    const type = this.items.find((i) => i.id === id)?.type
    if (!e || !type) return null
    const local = this._local(e)
    const p = e.group.position
    const spot = findSpot((rot) => footprint(local, [0, p.y, 0], rot), type, [p.x, p.z], this.derived, this._others(id))
    return spot && { pos: [spot.x, p.y, spot.z].map((v) => Math.round(v * 1000) / 1000), rot: spot.rot }
  }

  zoneOf(id) {
    const f = this.footprint(id)
    return f ? zoneAt(this.derived, f.cx, f.cz).name : 'any'
  }

  // Ok tuşları: ekranda hangi yöne basıldıysa odanın o yöndeki eksenine
  nudge(sx, sy, step) {
    const id = this.selectedId
    const e = this.entries.get(id)
    if (!e || !this.editing) return
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).setY(0)
    if (right.lengthSq() < 1e-6) return
    right.normalize()
    const fwd = new THREE.Vector3(right.z, 0, -right.x)
    const dir = right.multiplyScalar(sx).addScaledVector(fwd, sy)
    const alongX = Math.abs(dir.x) > Math.abs(dir.z)
    const dx = alongX ? Math.sign(dir.x) * step : 0
    const dz = alongX ? 0 : Math.sign(dir.z) * step
    const p = e.group.position
    const want = footprint(this._local(e), [p.x + dx, p.y, p.z + dz], THREE.MathUtils.radToDeg(e.group.rotation.y))
    const fix = constrain(want, this.derived, [], { snap: false, type: this.items.find((i) => i.id === id)?.type })
    this.cb.onMoved?.(id, [p.x + dx + fix.dx, p.y, p.z + dz + fix.dz].map((v) => Math.round(v * 1000) / 1000))
  }

  _emitInfo(id = this.selectedId) {
    const info = id ? this.info(id) : null
    this.overlay.setGaps(info && this._gapsOn() ? this.footprint(id) : null, info)
    this.selectionBox.material.color.set(info?.conflicts.length ? 0xff5a4a : this.editing ? 0xffc857 : 0xbfd6e2)
    this.cb.onInfo?.(info)
  }

  _gapsOn() {
    return !this._walking()
  }

  // Yere değen eşyanın altına yumuşak gölge
  // Yalnızca zemine yakın parçalar gölge düşürür: klozetin üstündeki depo ya da
  // masanın tablası temas gölgesini büyütmesin.
  _ground(e) {
    if (e.ground !== undefined) return e.ground
    const local = this._local(e)
    const top = local.min.y + 0.09
    const N = 12
    const cells = new Uint8Array(N * N)
    const box = new THREE.Box3()
    const rel = new THREE.Matrix4()
    const inv = new THREE.Matrix4()
      .compose(e.group.position, e.group.quaternion, new THREE.Vector3(1, 1, 1))
      .invert()
    const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    const sx = N / (local.max.x - local.min.x || 1)
    const sz = N / (local.max.z - local.min.z || 1)
    const cell = (v) => Math.min(N - 1, Math.max(0, Math.floor(v)))
    e.group.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes.position) return
      rel.multiplyMatrices(inv, o.matrixWorld)
      const p = o.geometry.attributes.position
      const ix = o.geometry.index
      const n = ix ? ix.count : p.count
      for (let i = 0; i + 2 < n; i += 3) {
        tri.forEach((v, k) => v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(rel))
        if (Math.max(tri[0].y, tri[1].y, tri[2].y) > top) continue
        tri.forEach((v) => box.expandByPoint(v))
        const x0 = cell((Math.min(tri[0].x, tri[1].x, tri[2].x) - local.min.x) * sx + 0.01)
        const x1 = cell((Math.max(tri[0].x, tri[1].x, tri[2].x) - local.min.x) * sx - 0.01)
        const z0 = cell((Math.min(tri[0].z, tri[1].z, tri[2].z) - local.min.z) * sz + 0.01)
        const z1 = cell((Math.max(tri[0].z, tri[1].z, tri[2].z) - local.min.z) * sz - 0.01)
        for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) cells[z * N + x] = 1
      }
    })
    if (box.isEmpty()) e.ground = null
    else {
      const area = ((box.max.x - box.min.x) * sx * (box.max.z - box.min.z) * sz) || 1
      const filled = cells.reduce((a, b) => a + b, 0)
      e.ground = { box, solid: filled / area > 0.55 }
    }
    return e.ground
  }

  _syncContact(e) {
    const box = this._local(e)
    const y0 = e.group.position.y + box.min.y
    const h = box.max.y - box.min.y
    const ground = e.group.visible && y0 < 0.05 && h > 0.06 ? this._ground(e) : null
    if (!ground) {
      if (e.contact) e.contact.visible = false
      return
    }
    if (!e.contact) {
      e.contact = new THREE.Mesh(this.contactGeo, this.contactMats[ground.solid ? 0 : 1])
      e.contact.userData.noRay = true
      e.contact.renderOrder = 1
      this.contactRoot.add(e.contact)
    }
    const f = footprint(ground.box, e.group.position.toArray(), THREE.MathUtils.radToDeg(e.group.rotation.y))
    e.contact.material = this.contactMats[ground.solid ? 0 : 1]
    e.contact.visible = true
    e.contact.position.set(f.cx, 0.0035, f.cz)
    e.contact.rotation.y = e.group.rotation.y
    e.contact.scale.set(f.hx * 2 + 0.16, 1, f.hz * 2 + 0.16)
  }

  _removeEntry(id, e) {
    this.itemRoot.remove(e.group)
    if (e.contact) this.contactRoot.remove(e.contact)
    if (e.lamp) this.lighting.removeLamp(e.lamp)
    // içe aktarılan modellerin geometrisi önbellekte paylaşılıyor
    if (!e.group.userData.model) disposeObject(e.group)
    this.entries.delete(id)
  }

  _afterAsync() {
    // içe aktarılan model yerine oturdu: ölçüsü artık belli
    this.entries.forEach((e) => {
      if (e.key.startsWith('importedModel')) {
        e.local = null
        e.ground = undefined
      }
      this._syncContact(e)
    })
    this._rebuildBlockers()
    this._limitDoors()
    this._syncSelection()
    this.lighting?.markShadows()
    this.invalidate()
  }

  setSettings(s) {
    const prev = this.settings
    this.settings = s
    if (!prev) this._limitDoors() // ilk açılışta kapılar kendi halinde dursun, açılarak başlamasın
    this.renderer.toneMappingExposure = s.exposure
    this.grid.visible = !!s.grid
    this.overlay.setVisible(s.dims !== false && s.view !== 'walk')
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
    if (!prev || prev.view !== s.view) {
      this._setView(s.view)
      this._emitInfo()
    }
    this.reflectionDirty = true
    if (s.adaptive === false && this.resScale !== 1) this._setResScale(1)
    this._applyCeiling()
    this.invalidate()
  }

  // Düzenleme modu: eşyalar ancak bu açıkken taşınır
  setEditing(on) {
    this.editing = on
    if (!on) this._cancelDrag()
    this._syncSelection()
    this.invalidate()
  }

  // Yarıda kalan sürükleme (ikinci parmak, gelen arama): eşya eski yerine döner
  _cancelDrag() {
    const d = this.dragging
    if (!d) return
    this.dragging = null
    this.controls.enabled = !this._walking()
    if (d.moved) {
      d.start.forEach(([e, p]) => {
        e.group.position.copy(p)
        this._syncContact(e)
      })
      this._limitDoors()
      this.lighting.markShadows()
      this._syncSelection()
    }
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
    this._emitInfo(e && e.group.visible ? this.selectedId : null)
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
    this.lookUp = false
    this.camera.position.fromArray(cam.pos)
    this.controls.target.fromArray(cam.target)
    this._updateControls()
    this.invalidate()
  }

  // Kamera ufkun altına inmez; yalnızca tavana bakarken yere kadar inebilir.
  // Sınırın dışında kaldıysa aniden çekilmez, geri dönülebilir ama ileri gidilmez.
  _updateControls() {
    const c = this.controls
    const v = this.camera.position.clone().sub(c.target)
    const angle = (y) => Math.acos(THREE.MathUtils.clamp(y / (v.length() || 1), -1, 1))
    const limit = this.lookUp ? angle(0.3 - c.target.y) : Math.PI * 0.495
    c.maxPolarAngle = Math.max(limit, angle(v.y))
    c.update()
  }

  // Yürüme: f ileri, s sağa; boyu 1'i geçmeyen değer hız oranıdır
  setMove(f, s) {
    this.move.f = f
    this.move.s = s
  }

  _setView(view) {
    this.lookDrag = null
    this.setMove(0, 0)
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
    const bcz = (d.bath.z0 + d.bath.z1) / 2
    const cx = (d.room.x0 + d.alcove.x1) / 2
    const cz = d.room.z1 / 2
    const P = {
      hall: [
        [d.entryDoor.x, 1.95, -1.9],
        [0, 1.1, d.corridor.z1],
      ],
      room: [
        [rcx + 0.3, 5.3, d.room.z0 - 2.9],
        [rcx, 0.5, rcz],
      ],
      bath: [
        [d.alcove.x1 + 1.3, 4.1, d.bath.z0 - 2.0],
        [(d.bath.x0 + d.alcove.x1) / 2, 0.6, bcz - 0.1],
      ],
      top: [
        [cx, 11.2, cz - 0.05],
        [cx, 0, cz + 0.05],
      ],
      inside: [
        [d.room.x1 - 0.35, 1.6, d.room.z0 + 1.15],
        [d.room.x0 + 0.6, 1.0, rcz + 0.25],
      ],
      ceiling: [
        [d.room.x1 - 0.5, 1.0, d.room.z0 + 0.6],
        [rcx - 0.35, d.H - 0.15, rcz + 0.5],
      ],
    }
    const p = P[preset] || P.top
    const pos = new THREE.Vector3(...p[0])
    const target = new THREE.Vector3(...p[1])
    this.lookUp = preset === 'ceiling'
    if (preset !== 'inside' && !this.lookUp) {
      const k = preset === 'top' ? this.back || 1 : Math.max(1, (this.back || 1) * 0.8)
      pos.sub(target).multiplyScalar(k).add(target)
    }
    this._fly(pos, target)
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
    this.lookUp = false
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
        // Bakan parmak tektir: ikinci parmak kamerayı kendine çekip zıplatmasın.
        // isPrimary = ekranda başka parmak yok, yani eskisi çoktan kalkmış.
        if (this.lookDrag && !ev.isPrimary) return
        this.lookDrag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, from: [ev.clientX, ev.clientY], t: ev.timeStamp }
        return
      }
      this.touches.add(ev.pointerId)
      if (this.touches.size > 1) {
        // iki parmak: yakınlaştırma. Ne seçim ne taşıma.
        this._cancelDrag()
        this.downPos = null
        return
      }
      this.downPos = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: ev.timeStamp }
      if (!this.editing || ev.button !== 0) return
      const hit = this._pick(ev)
      // Dokunmatikte yalnızca seçili eşya sürüklenir; başka yere değen parmak
      // odayı çevirir. Seçmek için kısa dokunuş yeter (onUp).
      if (hit?.itemId && (ev.pointerType === 'mouse' || hit.itemId === this.selectedId)) {
        const e = this.entries.get(hit.itemId)
        if (!e) return
        if (hit.itemId !== this.selectedId) this.select(hit.itemId)
        const riders = this.riders(hit.itemId)
        this.dragging = {
          id: hit.itemId,
          offset: new THREE.Vector3().subVectors(e.group.position, hit.point).setY(0),
          moved: false,
          riders: riders.map((id) => this.entries.get(id)),
          start: [hit.itemId, ...riders].map((id) => this.entries.get(id)).map((x) => [x, x.group.position.clone()]),
          others: this._others(hit.itemId).filter((o) => !riders.includes(o.id)),
          type: this.items.find((i) => i.id === hit.itemId)?.type,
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
        } else if (this.lookDrag?.id === ev.pointerId) {
          // kilitlenemeyen fare ya da dokunmatik: sürükleyerek bak. Yürüme
          // çubuğundaki parmağın hareketi de buraya düşer, o sayılmaz.
          this.yaw -= (ev.clientX - this.lookDrag.x) * 0.004
          this.pitch = THREE.MathUtils.clamp(this.pitch - (ev.clientY - this.lookDrag.y) * 0.004, -1.2, 1.2)
          this.lookDrag.x = ev.clientX
          this.lookDrag.y = ev.clientY
        }
        return
      }
      if (!this.dragging || this.downPos?.id !== ev.pointerId) return
      // tıklarken titreyen el eşyayı kaydırmasın
      if (!this.dragging.moved && Math.hypot(ev.clientX - this.downPos.x, ev.clientY - this.downPos.y) < tapSlop(ev)) return
      this._toNDC(ev)
      this.raycaster.setFromCamera(this.pointer, this.camera)
      const p = new THREE.Vector3()
      if (!this.raycaster.ray.intersectPlane(this.dragPlane, p)) return
      p.add(this.dragging.offset)
      const e = this.entries.get(this.dragging.id)
      if (!e) return
      // Alt basılıyken serbest; yoksa duvar ve kolonun dışında kalır, yakınsa yapışır
      let x = Math.round(p.x * 100) / 100
      let z = Math.round(p.z * 100) / 100
      if (!ev.altKey) {
        const want = footprint(
          this._local(e),
          [x, e.group.position.y, z],
          THREE.MathUtils.radToDeg(e.group.rotation.y)
        )
        const fix = constrain(want, this.derived, this.dragging.others, {
          snap: this.settings.snap !== false && !ev.shiftKey,
          type: this.dragging.type,
        })
        x = Math.round((x + fix.dx) * 1000) / 1000
        z = Math.round((z + fix.dz) * 1000) / 1000
      }
      this.dragging.riders.forEach((r) => {
        r.group.position.x += x - e.group.position.x
        r.group.position.z += z - e.group.position.z
        this._syncContact(r)
      })
      e.group.position.x = x
      e.group.position.z = z
      this.dragging.moved = true
      this.lighting.markShadows()
      this._syncContact(e)
      this._limitDoors()
      this._syncSelection()
      this.invalidate()
    }
    this.onCancel = (ev) => {
      this.touches.delete(ev.pointerId)
      if (this.lookDrag?.id === ev.pointerId) this.lookDrag = null
      if (this.downPos?.id !== ev.pointerId) return
      this.downPos = null
      this._cancelDrag()
    }
    this.onUp = (ev) => {
      this.touches.delete(ev.pointerId)
      if (this.lookDrag?.id === ev.pointerId) {
        const { from, t } = this.lookDrag
        this.lookDrag = null
        const still = Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) < tapSlop(ev)
        // yürürken kısa dokunuş: kapıyı aç / kapat (fare kilitliyken ekranın ortası)
        this.doorTapped = still && ev.timeStamp - t < TAP_MS && this._tapDoor(this._pick(ev, this.pointerLocked))
      }
      // başka bir parmak (düğmeye basan gibi) süren işi bitirmesin
      if (this.downPos?.id !== ev.pointerId) return
      if (this.dragging) {
        const { id, moved } = this.dragging
        const e = this.entries.get(id)
        if (e && moved) {
          this.cb.onMoved?.(id, [e.group.position.x, e.group.position.y, e.group.position.z])
        }
        this.dragging = null
        this.controls.enabled = !this._walking()
      } else if (!this._walking()) {
        const moved = Math.hypot(ev.clientX - this.downPos.x, ev.clientY - this.downPos.y)
        const quick = ev.timeStamp - this.downPos.t < TAP_MS
        if (quick && moved < tapSlop(ev) && ev.target === c && ev.button === 0) {
          const hit = this._pick(ev)
          const id = hit?.itemId || null
          if (!this._tapDoor(hit) && id !== this.selectedId) this.select(id)
        }
      }
      this.downPos = null
    }
    this.onKey = (ev, down) => {
      const tag = ev.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const k = ev.key.toLowerCase()
      if (!this._walking()) {
        if (!down || !this.selectedId || ev.ctrlKey || ev.metaKey) return
        const step = ev.shiftKey ? 0.1 : 0.01
        const dir = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k]
        if (!this.editing) {
          if (dir || k === 'r') this.cb.onLocked?.()
          return
        }
        if (dir) this.nudge(dir[0], dir[1], step)
        else if (k === 'r') this.cb.onRotate?.(this.selectedId, ev.shiftKey ? -90 : 90)
        else return
        ev.preventDefault()
        return
      }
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
      const tapped = this.doorTapped
      this.doorTapped = false
      if (tapped) return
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
    window.addEventListener('pointercancel', this.onCancel)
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

  _pick(ev, centre = false) {
    if (centre) this.pointer.set(0, 0)
    else this._toNDC(ev)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    this.raycaster.near = this.camera.near // çizilmeyecek kadar yakındaki yüzeye dokunulmaz
    const hits = this.raycaster.intersectObjects([this.itemRoot, this.shell.group], true)
    for (const h of hits) {
      if (h.object.userData.noRay) continue
      let visible = true
      for (let o = h.object; o; o = o.parent) if (!o.visible) visible = false
      if (!visible) continue
      let o = h.object
      while (o && !o.userData.itemId && !o.userData.door && o !== this.scene) o = o.parent
      return { itemId: o?.userData.itemId || null, doorId: o?.userData.door || null, point: h.point, object: h.object }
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
    const inSolid = this.shell.solids.some(
      (s) => x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m
    )
    if (inSolid) return false
    const r = 0.16
    return !this.blockers.some(
      (b) => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r
    )
  }

  // Kapı kanadının içinden yürünmez; dibinde kalan uzaklaşabilir
  _pastDoors(x, z) {
    return this.doors.every((d) => {
      const gap = this._doorGap(d, d.deg, x, z)
      return gap > BODY || gap >= this._doorGap(d, d.deg)
    })
  }

  // ------------------------------------------------------------------ loop
  _stepWalk(dt) {
    const speed = 2.0 * dt
    const fx = Math.sin(this.yaw)
    const fz = Math.cos(this.yaw)
    // +z'ye bakarken sağ taraf -x
    const dir = new THREE.Vector3(fx * this.move.f - fz * this.move.s, 0, fz * this.move.f + fx * this.move.s)
    if (dir.lengthSq() > 0) {
      if (dir.lengthSq() > 1) dir.normalize()
      dir.multiplyScalar(speed)
      const nx = this.walkPos.x + dir.x
      const nz = this.walkPos.z + dir.z
      if (this._canStand(nx, this.walkPos.z) && this._pastDoors(nx, this.walkPos.z)) this.walkPos.x = nx
      if (this._canStand(this.walkPos.x, nz) && this._pastDoors(this.walkPos.x, nz)) this.walkPos.z = nz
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
    this._applyResolution(false)
    this.cb.onResolution?.(scale)
  }

  // sharp: kamera durunca, yavaş cihazda bile tam çözünürlükte tek kare
  _applyResolution(sharp) {
    this.sharp = sharp
    this.renderer.setPixelRatio(this.basePixelRatio * (sharp ? 1 : this.resScale))
    this.renderer.setSize(this.canvas.clientWidth || 800, this.canvas.clientHeight || 600, false)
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
      !!this.lightsMoving
    // çözünürlük düşürülmüşse cihaz yavaş: dururken toz için boşuna çizme
    const slow = this.resScale < 1
    const wait = active ? 0 : s.dust && !slow ? IDLE_DUST_MS : IDLE_MS
    if (now - this.lastRender < wait) return
    if (slow && this.sharp === active) this._applyResolution(!active)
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

    this._stepDoors(Math.min(0.25, dt)) // yavaş telefonda da aynı hızda dönsün
    if (s.view === 'walk') this._stepWalk(Math.min(0.05, dt))
    else this._updateControls()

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
      // kartonpiyer tavanla birlikte gizlenir
      const on = !w.userData.ceil || this._ceilOn
      if (!n || !cut) {
        w.visible = on
        return
      }
      w.getWorldPosition(v)
      v.subVectors(cam, v)
      w.visible = on && v.dot(n) > -0.15
    })
    // karşı apartman yalnızca içeriden, pencereden bakarken
    this.shell.outdoor.visible = this._ceilOn && cam.x > this.derived.room.x0
    this.overlay.update(this.camera, this.canvas.clientHeight || 600, cam.y > this.plan.ceilH)

    this.renderer.render(this.scene, this.camera)
  }

  resize() {
    const w = this.canvas.clientWidth || 800
    const h = this.canvas.clientHeight || 600
    this.camera.aspect = w / h
    // dar ekranlarda daha geniş açı, yoksa odaya çok yakın duruyor
    this.camera.fov = this.camera.aspect < 0.85 ? 66 : 52
    this.camera.updateProjectionMatrix()
    // dar ekranda plan yanlardan taşmasın: dışarıdan bakarken kamerayı geri çek
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect
    const back = Math.max(1, 0.54 / half)
    const was = this.back || 1
    this.back = back
    if (back !== was && this.settings?.view !== 'walk') {
      const pull = (p, t) => p.y > (this.plan?.ceilH || 2.5) && p.sub(t).multiplyScalar(back / was).add(t)
      pull(this.camera.position, this.controls.target)
      if (this.flyTo) pull(this.flyTo.pos, this.flyTo.target)
    }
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
    window.removeEventListener('pointercancel', this.onCancel)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    document.removeEventListener('pointerlockchange', this.onLockChange)
    c.removeEventListener('click', this.onCanvasClick)
    this.controls.dispose()
    this.lighting?.dispose()
    this.overlay.dispose()
    this.contactMats.forEach((m) => m.dispose())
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
