// ---------------------------------------------------------------------------
// ODAMIZ - 3B oda sayfası.
// Metreyle alınmış ölçülerle kurulu kat planı; ölçüler, eşyalar ve ışıklar sayfa
// içinden değiştirilebiliyor. Düzenler kaydedilip dosya olarak taşınabiliyor.
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RoomEngine } from './lib/engine'
import { ASSETS } from './lib/assets'
import {
  autoBackup,
  configFromLink,
  fingerprint,
  isConfigFile,
  importConfigFile,
  linkCode,
  linkedPlan,
  loadRepoConfig,
  missingAssets,
  normalizePlan,
  repoConfigs,
  restoreBackup,
  snapshot,
} from './lib/configs'
import { doorSentence } from './lib/doors'
import { conflictText } from './lib/fit'
import { importModelFiles } from './lib/modelLoader'
import {
  REAL_ROOM,
  clearLayout,
  defaultLayout,
  hasAutosave,
  isDirty,
  loadLayout,
  newId,
  reflowItems,
  saveLayout,
  sourceOf,
} from './lib/store'
import { ItemsPanel, LightsPanel, LookPanel, MeasuresPanel, Segmented, turn } from './ui/Panels'
import AssetStudio from './ui/AssetStudio'
import ConfigPanel from './ui/ConfigPanel'
import EditBar from './ui/EditBar'
import WalkStick from './ui/WalkStick'
import './room.css'

const TABS = [
  { key: 'items', label: 'Eşyalar', icon: '🪑' },
  { key: 'lights', label: 'Işıklar', icon: '💡' },
  { key: 'plan', label: 'Ölçüler', icon: '📐' },
  { key: 'look', label: 'Görsel', icon: '✨' },
  { key: 'studio', label: 'Stüdyo', icon: '📸' },
  { key: 'configs', label: 'Düzenler', icon: '💾' },
]

const VIEWS = [
  { value: 'hall', label: 'Koridor' },
  { value: 'room', label: 'Oda' },
  { value: 'inside', label: 'İçeriden' },
  { value: 'bath', label: 'Banyo' },
  { value: 'top', label: 'Kuş bakışı' },
]

const fmtClock = (t) => {
  const h = Math.floor(t) % 24
  const m = Math.floor((t - Math.floor(t)) * 60)
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0')
}

const round3 = (v) => Math.round(v * 1000) / 1000
const CEILING_LAMPS = ['domeLight', 'pendantLamp', 'stemLamp', 'pendantGlobe', 'rattanPendant', 'hangingPlant']
const UNDO_LIMIT = 60
const COARSE = window.matchMedia('(pointer: coarse)').matches

export default function RoomPage({ onOpenMonths }) {
  const canvasRef = useRef(null)
  const engineRef = useRef(null)
  const toastTimer = useRef(null)
  const [layout, setLayout] = useState(loadLayout)
  const [selectedId, setSelectedId] = useState(null)
  const [drawer, setDrawer] = useState(false)
  const [tab, setTab] = useState('items')
  const [ready, setReady] = useState(false)
  const [locked, setLocked] = useState(false)
  const [toast, setToast] = useState(null)
  const [importing, setImporting] = useState(false)
  const [dropping, setDropping] = useState(false)
  const [info, setInfo] = useState(null) // seçili eşyanın yeri, boşlukları, sorunları
  const [issues, setIssues] = useState([])
  const [report, setReport] = useState(null)
  const [doors, setDoors] = useState([]) // kapılar ne kadar açılabiliyor
  const [undoable, setUndoable] = useState(false)
  // Kilit: düzenleme açılmadan hiçbir eşya yerinden oynamaz
  const [editing, setEditing] = useState(false)
  const [step, setStep] = useState(0.01)
  const editFrom = useRef(null) // düzenlemeye başlarkenki yerleşim
  // boyutu / yönü değişen eşya, sahnede yenilendikten sonra duvara göre yerleşir
  const pendingFit = useRef(null)
  const history = useRef({ list: [], at: 0 })

  const { plan, items, settings, custom } = layout
  const latest = useRef(layout)
  latest.current = layout

  // action: { label, run } verilirse bildirimde düğme çıkar
  const notify = useCallback((text, bad = false, action = null) => {
    setToast({ text, bad, action })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), bad || action ? 9000 : 5000)
  }, [])

  const startEdit = useCallback(() => {
    editFrom.current = latest.current
    setEditing(true)
    setToast(null)
  }, [])
  const endEdit = useCallback(() => {
    editFrom.current = null
    setEditing(false)
  }, [])

  // ------------------------------------------------------------ güncelleme
  // Kaydırıcı sürüklenirken her ara değer değil, yarım saniyelik adımlar hatırlanır
  const remember = useCallback((l) => {
    const h = history.current
    const now = performance.now()
    if (h.list[h.list.length - 1] !== l && now - h.at > 500) {
      h.list.push(l)
      if (h.list.length > UNDO_LIMIT) h.list.shift()
      setUndoable(true)
    }
    h.at = now
  }, [])
  const patch = useCallback(
    (fn) =>
      setLayout((l) => {
        const next = fn(l)
        if (next.items !== l.items || next.plan !== l.plan) remember(l)
        return next
      }),
    [remember]
  )
  const undo = useCallback(() => {
    const h = history.current
    const prev = h.list.pop()
    if (!prev) return
    h.at = 0
    setUndoable(h.list.length > 0)
    setLayout((l) => {
      // aynı düzenin içinde geri alırken kaydın kimliği kalır; başka düzene dönülüyorsa o da döner
      const same = l.source?.seq === prev.source?.seq
      return { ...l, name: same ? l.name : prev.name, plan: prev.plan, items: prev.items, source: same ? l.source : prev.source }
    })
  }, [])
  // Düzenlemeye başlamadan önceki hale dön (bu da geri alınabilir)
  const cancelEdit = useCallback(() => {
    const from = editFrom.current
    if (from) {
      history.current.at = 0
      patch((l) => ({ ...l, plan: from.plan, items: from.items }))
    }
    endEdit()
  }, [endEdit, patch])
  const patchPlan = useCallback(
    (p) =>
      patch((l) => {
        const next = normalizePlan({ ...l.plan, ...p })
        const paintOnly = Object.keys(p).every((k) => k === 'finish')
        return { ...l, plan: next, items: paintOnly ? l.items : reflowItems(l.items, l.plan, next) }
      }),
    [patch]
  )
  const patchSettings = useCallback(
    (s) => patch((l) => ({ ...l, settings: { ...l.settings, ...s } })),
    [patch]
  )
  // Kapıyı aç / kapat; önü kapalıysa ne kadar açıldığını söyle
  const toggleDoor = useCallback(
    (id) => {
      const now = latest.current.settings.doors
      patchSettings({ doors: { ...now, [id]: !now[id] } })
      const d = !now[id] && engineRef.current?.doorStates().find((x) => x.id === id)
      if (d?.by) notify(doorSentence(d))
    },
    [notify, patchSettings]
  )
  const updateItem = useCallback(
    (id, p) =>
      patch((l) => ({
        ...l,
        items: l.items.map((i) => (i.id === id ? { ...i, ...p } : i)),
      })),
    [patch]
  )
  // Taşınınca üstünde duranlar da gelir
  const moveItem = useCallback(
    (id, pos) => {
      const riders = engineRef.current?.riders(id) || []
      patch((l) => {
        const from = l.items.find((i) => i.id === id)?.pos
        if (!from) return l
        return {
          ...l,
          items: l.items.map((i) => {
            if (i.id === id) return { ...i, pos }
            if (!riders.includes(i.id)) return i
            return { ...i, pos: i.pos.map((v, k) => round3(v + pos[k] - from[k])) }
          }),
        }
      })
    },
    [patch]
  )
  // Boyut, dönüş, ölçek: dayandığı duvara dayalı kalarak değişir
  const beginFit = useCallback((id) => {
    const e = engineRef.current
    pendingFit.current = {
      id,
      before: e?.anchor(id) || null,
      host: e?.items.find((i) => i.id === id),
      riders: e?.riders(id) || [],
    }
  }, [])
  const reshapeItem = useCallback(
    (id, p) => {
      beginFit(id)
      updateItem(id, p)
    },
    [beginFit, updateItem]
  )
  const rotateItem = useCallback(
    (id, by) => {
      beginFit(id)
      patch((l) => ({ ...l, items: l.items.map((i) => (i.id === id ? { ...i, rot: turn(i.rot, by) } : i)) }))
    },
    [beginFit, patch]
  )
  const removeItem = useCallback(
    (id) => {
      setSelectedId(null)
      patch((l) => ({ ...l, items: l.items.filter((i) => i.id !== id) }))
    },
    [patch]
  )
  const duplicateItem = useCallback(
    (id) =>
      patch((l) => {
        const src = l.items.find((i) => i.id === id)
        if (!src) return l
        const copy = {
          ...JSON.parse(JSON.stringify(src)),
          id: newId(src.type),
          name: src.name + ' (kopya)',
          pos: [src.pos[0] + 0.3, src.pos[1], src.pos[2] + 0.3],
        }
        return { ...l, items: [...l.items, copy] }
      }),
    [patch]
  )

  const targetSpot = useCallback(() => {
    const t = engineRef.current?.controls?.target
    return t ? [round3(t.x), round3(t.z)] : [-3, 4.2]
  }, [])

  const addItem = useCallback(
    (type, params, name) => {
      const def = ASSETS[type]
      const [x, z] = targetSpot()
      const wallish = type === 'framedArt' || type === 'photoPanel'
      const ceiling = CEILING_LAMPS.includes(type)
      const id = newId(type)
      const item = {
        id,
        type,
        name: name || def?.label || type,
        zone: 'any',
        pos: [x, ceiling ? plan.ceilH : (def?.mountY ?? (wallish ? 1.6 : 0)), z],
        rot: 0,
        scale: 1,
      }
      if (params) item.params = params
      if (def?.light) {
        item.light = { color: '#ffd9a0', intensity: 8, distance: 7, on: true, glowOnly: !!def.glowOnly }
      }
      pendingFit.current = { id, before: null, fresh: true }
      patch((l) => ({ ...l, items: [...l.items, item] }))
      setSelectedId(id)
      setTab('items')
      setDrawer(true)
      if (!editFrom.current) startEdit()
    },
    [patch, plan.ceilH, startEdit, targetSpot]
  )

  // ------------------------------------------------------------- düzenler
  const pendingPrepare = useRef(false)
  // Ekrandaki yerleşim kaydedilmemişse, üstüne yenisi gelmeden yedeğini al
  const keepUnsaved = useCallback(() => {
    const l = latest.current
    if (!isDirty(l)) return false
    try {
      const title = 'Otomatik yedek: ' + (l.name || l.source?.name || 'Düzen')
      autoBackup(snapshot(l, title, engineRef.current?.getCamera()), engineRef.current?.screenshot(240))
      return true
    } catch (e) {
      notify(e.message, true)
      return false
    }
  }, [notify])
  // from: { kind: 'repo' | 'save' | 'file' | 'link', id }
  const applyConfig = useCallback(
    async (cfg, from = {}) => {
      const kept = keepUnsaved()
      setSelectedId(null)
      endEdit()
      // yeni malzemeler arka planda derlensin, ilk karede sayfa donmasın
      pendingPrepare.current = true
      if (engineRef.current) engineRef.current.prepared = false
      setReady(false)
      setLayout((l) => {
        history.current.at = 0
        remember(l)
        return {
          version: 1,
          name: cfg.name,
          plan: cfg.plan,
          items: cfg.items,
          settings: cfg.settings,
          custom: cfg.custom,
          source: sourceOf(from.kind || 'file', from.id || null, cfg.name, cfg),
        }
      })
      if (!cfg.migrated) {
        notify('"' + cfg.name + '" yüklendi.' + (kept ? ' Önceki yerleşimin yedeği Kayıtlı düzenlerim altında.' : ''), false, { label: 'Geri al', run: undo })
      } else notify('"' + cfg.name + '" ölçmeden önce yapılmıştı; duvarlar gerçek ölçülere, eşyalar en yakın duvarlarına taşındı.')
      if (cfg.camera) {
        requestAnimationFrame(() => engineRef.current?.setCamera(cfg.camera))
      }
      const missing = await missingAssets(cfg)
      if (missing.length) {
        notify(
          missing.length + ' model/fotoğraf bu tarayıcıda yok, kırmızı kutu olarak görünür. Düzeni .zip olarak içe aktar.',
          true
        )
      }
    },
    [endEdit, keepUnsaved, notify, remember, undo]
  )
  const resetRoom = useCallback(() => {
    const kept = keepUnsaved()
    clearLayout()
    setSelectedId(null)
    endEdit()
    setLayout((l) => {
      history.current.at = 0
      remember(l)
      return defaultLayout()
    })
    notify('Odanın şu anki haline dönüldü.' + (kept ? ' Önceki yerleşimin yedeği Kayıtlı düzenlerim altında.' : ''), false, { label: 'Geri al', run: undo })
  }, [endEdit, keepUnsaved, notify, remember, undo])

  // Dosya: tek düzen ya da bütün düzenlerin yedeği. Dönen: eklenen kayıt sayısı ya da null
  const openFile = useCallback(
    async (file) => {
      const got = await importConfigFile(file)
      if (got.backup) {
        const n = restoreBackup(got.backup)
        notify(n ? 'Yedekten ' + n + ' düzen eklendi. Kayıtlı düzenlerim altında.' : 'Yedekteki düzenlerin hepsi zaten burada.')
        return n
      }
      await applyConfig(got, { kind: 'file' })
      return null
    },
    [applyConfig, notify]
  )

  const takeSnapshot = useCallback(
    (name) => snapshot(layout, name, engineRef.current?.getCamera()),
    [layout]
  )
  // Kaydedildi: yerleşimin adı ve parmak izi artık bu kaydınki
  const markSaved = useCallback((id, name) => setLayout((l) => ({ ...l, name, source: { ...sourceOf('save', id, name, l), seq: l.source?.seq } })), [])
  const takeThumb = useCallback(() => engineRef.current?.screenshot(240) || null, [])

  // ------------------------------------------------------------ model yükle
  const importModels = useCallback(
    async (files) => {
      setImporting(true)
      try {
        const engine = engineRef.current
        const results = await importModelFiles(files, engine?.renderer)
        const [x, z] = targetSpot()
        const added = results.map((r, i) => {
          const params = { assetId: r.assetId, w: r.size.w, h: r.size.h, d: r.size.d }
          return {
            lib: { id: newId('custom'), name: r.name, template: 'importedModel', params },
            item: {
              id: newId('importedModel'),
              type: 'importedModel',
              name: r.name,
              zone: 'any',
              pos: [x + i * 0.4, 0, z],
              rot: 0,
              scale: 1,
              params,
            },
            info: r,
          }
        })
        patch((l) => {
          const known = new Set(l.custom.map((c) => c.params?.assetId))
          return {
            ...l,
            custom: [...l.custom, ...added.map((a) => a.lib).filter((c) => !known.has(c.params.assetId))],
            items: [...l.items, ...added.map((a) => a.item)],
          }
        })
        const first = added[0]
        setSelectedId(first.item.id)
        if (!editFrom.current) startEdit()
        setTab('items')
        setDrawer(true)
        const s = first.info.size
        const dims = [s.w, s.h, s.d].map((v) => Math.round(v * 100)).join(' × ')
        notify(
          (added.length > 1 ? added.length + ' model eklendi. ' : first.info.name + ' eklendi. ') +
            dims +
            ' cm, ' +
            first.info.tris.toLocaleString('tr-TR') +
            ' üçgen. Ölçü dosyadan tahmin edildi, Eşyalar sekmesinden düzelt.'
        )
        if (first.info.tris > 1500000) {
          notify('Model çok ağır (' + first.info.tris.toLocaleString('tr-TR') + ' üçgen), telefonda yavaşlatabilir.', true)
        }
      } catch (e) {
        console.warn('[odamız] model içe aktarılamadı:', e)
        notify('Model okunamadı: ' + (e?.message || e), true)
      } finally {
        setImporting(false)
      }
    },
    [notify, patch, startEdit, targetSpot]
  )

  const handleDrop = useCallback(
    async (ev) => {
      ev.preventDefault()
      setDropping(false)
      const files = [...(ev.dataTransfer?.files || [])]
      if (!files.length) return
      try {
        if (files.length === 1 && (await isConfigFile(files[0]))) {
          await openFile(files[0])
          return
        }
      } catch (e) {
        notify(e?.message || String(e), true)
        return
      }
      importModels(files)
    },
    [importModels, notify, openFile]
  )

  // ------------------------------------------------------------------ motor
  useEffect(() => {
    const engine = new RoomEngine(canvasRef.current, {
      onSelect: (id) => setSelectedId(id),
      onMoved: moveItem,
      onRotate: rotateItem,
      onInfo: setInfo,
      onDoor: toggleDoor,
      onDoors: setDoors,
      onLockChange: setLocked,
      onLocked: () => notify('Eşyalar kilitli, yerlerinden oynamaz.', false, { label: 'Düzenlemeyi aç', run: startEdit }),
    })
    engineRef.current = engine
    const ro = new ResizeObserver(() => engine.resize())
    ro.observe(canvasRef.current.parentElement)
    return () => {
      ro.disconnect()
      engine.dispose()
      engineRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Ölçü kaydırırken duvarlar saniyede birkaç kez yeniden kurulsun, kaydırıcı akıcı kalsın
  const planClock = useRef({ last: 0, timer: null })
  useEffect(() => {
    const e = engineRef.current
    if (!e) return
    const clock = planClock.current
    clearTimeout(clock.timer)
    const run = () => {
      if (engineRef.current !== e) return
      clock.last = performance.now()
      e.setPlan(plan)
    }
    const wait = e.shell && !e.sameShape(plan) ? clock.last + 260 - performance.now() : 0
    if (wait <= 0) run()
    else clock.timer = setTimeout(run, wait)
  }, [plan])
  useEffect(() => {
    const e = engineRef.current
    if (!e) return
    e.setItems(items)
    const fit = pendingFit.current
    if (!fit) return
    pendingFit.current = null
    const it = items.find((i) => i.id === fit.id)
    if (!it) return
    const spot = fit.fresh && !CEILING_LAMPS.includes(it.type) ? e.freeSpot(fit.id) : null
    if (fit.fresh && !spot && e.info(fit.id)?.conflicts.length) {
      notify('Bu boyda boş yer kalmadı. Çakışan eşyaları gizle ya da ölçüsünü küçült.', true)
    }
    const pos = spot?.pos || e.settle(fit.id, fit.before) || it.pos
    const rot = spot?.rot ?? it.rot
    const zone = fit.fresh ? e.zoneOf(fit.id) : it.zone
    // üstündekiler: eşyayla birlikte dönsün, yüksekliği değişirse alçalıp yükselsin
    const riders = new Map()
    if (fit.riders?.length && fit.host) {
      const a = (((it.rot || 0) - (fit.host.rot || 0)) * Math.PI) / 180
      const lift = e.footprint(fit.id).y1 - fit.before.f.y1
      fit.riders.forEach((rid) => {
        const r = items.find((i) => i.id === rid)
        const dx = r.pos[0] - fit.host.pos[0]
        const dz = r.pos[2] - fit.host.pos[2]
        riders.set(rid, {
          rot: turn(r.rot, (it.rot || 0) - (fit.host.rot || 0)),
          pos: [
            round3(pos[0] + dx * Math.cos(a) + dz * Math.sin(a)),
            round3(r.pos[1] + lift),
            round3(pos[2] - dx * Math.sin(a) + dz * Math.cos(a)),
          ],
        })
      })
    }
    if (pos === it.pos && rot === it.rot && zone === it.zone && !riders.size) return
    setLayout((l) => ({
      ...l,
      items: l.items.map((i) => {
        if (i.id === fit.id) return { ...i, pos, rot, zone }
        return riders.has(i.id) ? { ...i, ...riders.get(i.id) } : i
      }),
    }))
  }, [items, notify])
  // Yerleşim değişince sığmayanları ve geçişleri yeniden hesapla
  useEffect(() => {
    engineRef.current?.showRoute(null)
    const t = setTimeout(() => {
      setIssues(engineRef.current?.audit() || [])
      setReport(engineRef.current?.report() || null)
    }, 450)
    return () => clearTimeout(t)
  }, [items, plan, ready])
  useEffect(() => {
    engineRef.current?.setSettings(settings)
  }, [settings])
  useEffect(() => {
    if (!pendingPrepare.current) return
    pendingPrepare.current = false
    const e = engineRef.current
    // ölçü değişikliği kısa bir gecikmeyle uygulanıyor, onu bekle
    const t = setTimeout(() => {
      e?.prepare().then(() => {
        if (engineRef.current === e) setReady(true)
      })
    }, 300)
    return () => clearTimeout(t)
  }, [items])
  useEffect(() => {
    const e = engineRef.current
    if (e && e.selectedId !== selectedId) e.select(selectedId)
  }, [selectedId])
  useEffect(() => {
    engineRef.current?.setEditing(editing)
  }, [editing])
  useEffect(() => {
    saveLayout(layout)
  }, [layout])
  // plan, eşyalar ve ayarlar motora girdikten sonra sahneyi hazırla
  useEffect(() => {
    const e = engineRef.current
    e?.prepare().then(() => {
      if (engineRef.current === e) setReady(true)
    })
  }, [])

  // İlk açılış: kayıt yoksa repodaki varsayılan düzeni yükle
  // Adreste paylaşılan bir düzen varsa o açılır.
  const autoLoaded = useRef(hasAutosave())
  useEffect(() => {
    const openRepo = (entry) => loadRepoConfig(entry).then((cfg) => applyConfig(cfg, { kind: 'repo', id: entry.id })).catch((e) => notify(e.message, true))
    const openLink = () => {
      const { hash, pathname, search } = window.location
      const code = linkCode(hash)
      const planned = linkedPlan(hash)
      if (!code && !planned) return false
      window.history.replaceState(null, '', pathname + search + '#room')
      if (planned?.missing) notify('"' + planned.missing + '" adında bir düzen yok.', true)
      else if (planned) openRepo(planned)
      else {
        configFromLink(code)
          .then((cfg) => applyConfig(cfg, { kind: 'link' }))
          .catch((e) => notify(e.message, true))
      }
      return true
    }
    // Ekrandaki hazır düzenin yayında daha yeni hali varsa: dokunulmamışsa yenile, değiştirilmişse sor
    const refreshRepo = async () => {
      const l = latest.current
      const entry = l.source?.kind === 'repo' && repoConfigs.find((c) => c.id === l.source.id)
      if (!entry) return
      const cfg = await loadRepoConfig(entry).catch(() => null)
      if (!cfg || fingerprint(cfg) === l.source.print || latest.current.source !== l.source) return
      if (!isDirty(latest.current)) await applyConfig(cfg, { kind: 'repo', id: entry.id })
      else notify('"' + cfg.name + '" güncellenmiş. Ekrandaki senin değiştirdiğin hali.', false, { label: 'Yenisini aç', run: () => openRepo(entry) })
    }
    window.addEventListener('hashchange', openLink)
    const off = () => window.removeEventListener('hashchange', openLink)
    if (openLink()) {
      autoLoaded.current = true
      return off
    }
    if (autoLoaded.current) {
      refreshRepo()
      return off
    }
    autoLoaded.current = true
    const def = repoConfigs.find((c) => c.isDefault)
    if (def) openRepo(def)
    return off
  }, [applyConfig, notify])

  // ------------------------------------------------------------------- UI
  const walk = settings.view === 'walk'
  const dirty = useMemo(() => isDirty(layout), [layout])
  const editChanged = !!editFrom.current && (editFrom.current.items !== items || editFrom.current.plan !== plan)
  const selected = items.find((i) => i.id === selectedId)
  const lampsOn = useMemo(() => items.some((i) => i.light && i.light.on !== false), [items])

  const toggleAllLamps = () =>
    patch((l) => ({
      ...l,
      items: l.items.map((i) => (i.light ? { ...i, light: { ...i.light, on: !lampsOn } } : i)),
    }))

  const screenshot = () => {
    const data = engineRef.current?.screenshot()
    if (!data) return
    const a = document.createElement('a')
    a.href = data
    a.download = 'odamiz.jpg'
    a.click()
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return
      const tag = e.target?.tagName
      if (tag === 'TEXTAREA' || (tag === 'INPUT' && e.target.type !== 'range')) return
      e.preventDefault()
      undo()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [undo])

  // E: düzenlemeyi aç / kapat, Esc: önce paneli, sonra düzenlemeyi kapat
  useEffect(() => {
    if (walk) return
    const onKeyDown = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.toLowerCase() === 'e') editing ? endEdit() : startEdit()
      else if (e.key === 'Escape' && editing && !drawer) endEdit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawer, editing, endEdit, startEdit, walk])

  useEffect(() => {
    if (!drawer) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDrawer(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawer])

  return (
    <div
      className={'room-page' + (drawer ? ' drawer-open' : '') + (editing && !walk ? ' editing' : '')}
      onDragOver={(e) => {
        if (![...(e.dataTransfer?.types || [])].includes('Files')) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={(e) => {
        if (e.relatedTarget === null) setDropping(false)
      }}
      onDrop={handleDrop}
    >
      <div className="room-stage">
        <canvas ref={canvasRef} className="room-canvas" />
      </div>

      <AnimatePresence>
        {!ready && (
          <motion.div className="room-loading" exit={{ opacity: 0 }}>
            <div className="room-loading-inner">
              <span className="room-spark">🏠</span>
              <p>Odamız hazırlanıyor...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {dropping && <div className="room-drop">Model ya da düzen dosyasını bırak</div>}
      {toast && (
        <div className={'room-toast' + (toast.bad ? ' bad' : '')} role="status">
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                setToast(null)
                toast.action.run()
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}

      {/* ------------------------------------------------------ üst başlık */}
      <div className="room-head">
        <div className="room-title">
          <span className="room-title-ico">🏠</span>
          <div>
            <h1>Odamız</h1>
            <p>{fmtClock(settings.timeOfDay)} · kendi odamızın 3B maketi</p>
          </div>
        </div>
        <div className="room-head-actions">
          {onOpenMonths && (
            <button className="rm-chip" onClick={onOpenMonths} title="Aylar">
              ✨
            </button>
          )}
          {undoable && !walk && !editing && drawer && (
            <button className="rm-chip" onClick={undo} title="Geri al (Ctrl+Z)" aria-label="Geri al">
              ↶
            </button>
          )}
          {!walk && (
            <button
              className={'rm-chip' + (settings.dims !== false ? ' on' : '')}
              onClick={() => patchSettings({ dims: settings.dims === false })}
              title="Ölçü çizgilerini ve kolon etiketlerini göster / gizle"
            >
              📐<span className="rm-chip-text"> Ölçüler</span>
            </button>
          )}
          <button
            className={'rm-chip' + (walk ? ' on' : '')}
            onClick={() => {
              endEdit()
              if (COARSE && !walk) setDrawer(false) // telefonda panel çubuğun üstünü örtüyor
              patchSettings({ view: walk ? 'orbit' : 'walk' })
            }}
            title="Odanın içinde yürü"
          >
            🚶<span className="rm-chip-text">{walk ? ' Geziyorsun' : ' İçinde gez'}</span>
          </button>
          <button className="rm-chip shot" onClick={screenshot} title="Ekran görüntüsü">
            📷
          </button>
          {!walk && (
            <button
              className={'rm-chip edit' + (editing ? ' on' : '')}
              onClick={editing ? endEdit : startEdit}
              title={editing ? 'Düzenlemeyi bitir, eşyaları kilitle (E)' : 'Eşyaları taşımak için aç (E)'}
              aria-pressed={editing}
            >
              {editing ? '✓ Bitti' : '✏️ Düzenle'}
            </button>
          )}
          <button className="rm-chip solid" onClick={() => setDrawer((d) => !d)} title="Eşyalar, ölçüler, ışıklar, düzenler">
            {drawer ? 'Kapat' : '☰ Menü'}
          </button>
        </div>
      </div>

      {/* --------------------------------------------------------- alt dock */}
      {!walk && (
        <div className="room-dock">
          <div className="room-dock-row">
            <Segmented value="" options={VIEWS} onChange={(v) => engineRef.current?.focus(v)} />
          </div>
          {editing ? (
            <EditBar
              item={selected}
              info={info}
              step={step}
              changed={editChanged}
              undoable={undoable}
              onStep={setStep}
              onNudge={(x, y) => engineRef.current?.nudge(x, y, step)}
              onRotate={() => rotateItem(selected.id, 90)}
              onDetails={() => {
                setDrawer(true)
                setTab('items')
              }}
              onUndo={undo}
              onCancel={cancelEdit}
              onDone={endEdit}
            />
          ) : (
            <div className="room-dock-row time">
              <span className="room-clock">{fmtClock(settings.timeOfDay)}</span>
              <input
                className="room-time"
                type="range"
                min={0}
                max={24}
                step={0.1}
                value={settings.timeOfDay}
                onChange={(e) => patchSettings({ timeOfDay: parseFloat(e.target.value) })}
              />
              <button className={'rm-chip' + (lampsOn ? ' on' : '')} onClick={toggleAllLamps}>
                {lampsOn ? '💡 Işıklar açık' : '🌑 Işıklar kapalı'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------ gezme modu */}
      {walk && (
        <>
          <div className="room-walk-hint">
            {locked
              ? 'Fare ile bak · W A S D ile yürü · ESC ile fareyi bırak'
              : COARSE
                ? 'Çubukla yürü, öteki parmağınla bak, kapıya dokun'
                : 'Sürükleyerek ya da tıklayıp fareyle bak · W A S D ile yürü · kapıya tıkla'}
          </div>
          <WalkStick onMove={(f, s) => engineRef.current?.setMove(f, s)} />
          <button className="rm-chip room-walk-exit" onClick={() => patchSettings({ view: 'orbit' })}>
            ✕ Çık
          </button>
        </>
      )}

      {/* ------------------------------------------------------- yan panel */}
      <AnimatePresence>
        {drawer && (
          <motion.aside
            className="room-drawer"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 260 }}
          >
            <div className="room-drawer-head">
              <span className="room-drawer-title">Odamız menüsü</span>
              <button
                type="button"
                className="room-drawer-close"
                onClick={() => setDrawer(false)}
                title="Kapat (ESC)"
                aria-label="Kapat"
              >
                ✕ Kapat
              </button>
            </div>
            <div className="room-tabs">
              {TABS.map((t) => (
                <button key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
                  <span>{t.icon}</span>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="room-drawer-body">
              {tab === 'plan' && <MeasuresPanel plan={plan} patchPlan={patchPlan} editing={editing} onEdit={startEdit} onDone={endEdit} />}
              {tab === 'items' && (
                <ItemsPanel
                  items={items}
                  custom={custom}
                  editing={editing}
                  onEdit={startEdit}
                  onDone={endEdit}
                  selectedId={selectedId}
                  info={info}
                  issues={issues}
                  onReshape={reshapeItem}
                  onMove={moveItem}
                  onSelect={(id) => {
                    setSelectedId(id)
                    if (id) engineRef.current?.focusItem(id)
                  }}
                  onUpdate={updateItem}
                  onAdd={addItem}
                  onRemove={removeItem}
                  onDuplicate={duplicateItem}
                />
              )}
              {tab === 'lights' && (
                <LightsPanel
                  items={items}
                  settings={settings}
                  patchSettings={patchSettings}
                  onUpdate={updateItem}
                  onSelect={(id) => {
                    setSelectedId(id)
                    engineRef.current?.focusItem(id)
                  }}
                />
              )}
              {tab === 'look' && (
                <LookPanel
                  settings={settings}
                  patchSettings={patchSettings}
                  plan={plan}
                  patchPlan={patchPlan}
                  doors={doors}
                  onDoor={toggleDoor}
                  onLookUp={walk ? null : () => engineRef.current?.focus('ceiling')}
                />
              )}
              {tab === 'studio' && (
                <AssetStudio
                  custom={custom}
                  busy={importing}
                  onImportModels={importModels}
                  onAdd={addItem}
                  onSaveCustom={(c) => patch((l) => ({ ...l, custom: [...l.custom, c] }))}
                  onDeleteCustom={(id) =>
                    patch((l) => ({ ...l, custom: l.custom.filter((c) => c.id !== id) }))
                  }
                />
              )}
              {tab === 'configs' && (
                <ConfigPanel
                  takeSnapshot={takeSnapshot}
                  takeThumb={takeThumb}
                  source={layout.source}
                  name={layout.name || layout.source?.name || REAL_ROOM}
                  dirty={dirty}
                  report={report}
                  issues={issues}
                  onRoute={(row) => engineRef.current?.showRoute(row)}
                  onIssues={() => setTab('items')}
                  onApply={applyConfig}
                  onOpenFile={openFile}
                  onSaved={markSaved}
                  onReset={resetRoom}
                  onScreenshot={screenshot}
                  notify={notify}
                />
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {selected && !drawer && !walk && !editing && (
        <div className={'room-sel-chip' + (info?.conflicts.length ? ' bad' : '')}>
          <div className="room-sel-text">
            <b>{selected.name}</b>
            {info?.id === selected.id && (
              <span>
                {Math.round(info.size.w * 100)} × {Math.round(info.size.d * 100)} cm
                {info.conflicts[0]
                  ? ' · ⚠ ' + conflictText(info.conflicts[0])
                  : info.doors[0]
                    ? ' · ' + conflictText({ kind: 'door', ...info.doors[0] })
                    : ''}
              </span>
            )}
          </div>
          <button onClick={startEdit} title="Düzenlemeyi aç ve bu eşyayı taşı (E)">
            Taşı
          </button>
          <button
            onClick={() => {
              setDrawer(true)
              setTab('items')
            }}
          >
            Ayrıntı
          </button>
        </div>
      )}
    </div>
  )
}
