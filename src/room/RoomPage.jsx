// ---------------------------------------------------------------------------
// ODAMIZ - 3B oda sayfası.
// Fotoğraflardan çıkarılmış bir kat planı; ölçüler, eşyalar ve ışıklar sayfa
// içinden değiştirilebiliyor. Düzenler kaydedilip dosya olarak taşınabiliyor.
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RoomEngine } from './lib/engine'
import { ASSETS } from './lib/assets'
import {
  isConfigFile,
  importConfigFile,
  loadRepoConfig,
  missingAssets,
  normalizePlan,
  repoConfigs,
  snapshot,
} from './lib/configs'
import { importModelFiles } from './lib/modelLoader'
import {
  clearLayout,
  defaultLayout,
  hasAutosave,
  loadLayout,
  newId,
  reflowItems,
  saveLayout,
} from './lib/store'
import { ItemsPanel, LightsPanel, LookPanel, MeasuresPanel, Segmented } from './ui/Panels'
import AssetStudio from './ui/AssetStudio'
import ConfigPanel from './ui/ConfigPanel'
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

  const { plan, items, settings, custom } = layout

  const notify = useCallback((text, bad = false) => {
    setToast({ text, bad })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), bad ? 9000 : 5000)
  }, [])

  // ------------------------------------------------------------ güncelleme
  const patch = useCallback((fn) => setLayout((l) => fn(l)), [])
  const patchPlan = useCallback(
    (p) =>
      patch((l) => {
        const next = normalizePlan({ ...l.plan, ...p })
        return { ...l, plan: next, items: reflowItems(l.items, l.plan, next) }
      }),
    [patch]
  )
  const patchSettings = useCallback(
    (s) => patch((l) => ({ ...l, settings: { ...l.settings, ...s } })),
    [patch]
  )
  const updateItem = useCallback(
    (id, p) =>
      patch((l) => ({
        ...l,
        items: l.items.map((i) => (i.id === id ? { ...i, ...p } : i)),
      })),
    [patch]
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
      const ceiling = ['domeLight', 'pendantLamp', 'stemLamp', 'pendantGlobe', 'rattanPendant', 'hangingPlant'].includes(type)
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
      patch((l) => ({ ...l, items: [...l.items, item] }))
      setSelectedId(id)
      setTab('items')
      setDrawer(true)
    },
    [patch, plan.ceilH, targetSpot]
  )

  // ------------------------------------------------------------- düzenler
  const pendingPrepare = useRef(false)
  const applyConfig = useCallback(
    async (cfg) => {
      setSelectedId(null)
      // yeni malzemeler arka planda derlensin, ilk karede sayfa donmasın
      pendingPrepare.current = true
      if (engineRef.current) engineRef.current.prepared = false
      setReady(false)
      setLayout({
        version: 1,
        name: cfg.name,
        plan: cfg.plan,
        items: cfg.items,
        settings: cfg.settings,
        custom: cfg.custom,
      })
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
    [notify]
  )

  const takeSnapshot = useCallback(
    (name) => snapshot(layout, name, engineRef.current?.getCamera()),
    [layout]
  )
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
    [notify, patch, targetSpot]
  )

  const handleDrop = useCallback(
    async (ev) => {
      ev.preventDefault()
      setDropping(false)
      const files = [...(ev.dataTransfer?.files || [])]
      if (!files.length) return
      try {
        if (files.length === 1 && (await isConfigFile(files[0]))) {
          const cfg = await importConfigFile(files[0])
          await applyConfig(cfg)
          notify('"' + cfg.name + '" içe aktarıldı.')
          return
        }
      } catch (e) {
        notify(e?.message || String(e), true)
        return
      }
      importModels(files)
    },
    [applyConfig, importModels, notify]
  )

  // ------------------------------------------------------------------ motor
  useEffect(() => {
    const engine = new RoomEngine(canvasRef.current, {
      onSelect: (id) => setSelectedId(id),
      onMoved: (id, pos) => updateItem(id, { pos }),
      onLockChange: setLocked,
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
    const wait = e.shell ? clock.last + 260 - performance.now() : 0
    if (wait <= 0) run()
    else clock.timer = setTimeout(run, wait)
  }, [plan])
  useEffect(() => {
    engineRef.current?.setItems(items)
  }, [items])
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
  const autoLoaded = useRef(hasAutosave())
  useEffect(() => {
    if (autoLoaded.current) return
    autoLoaded.current = true
    const def = repoConfigs.find((c) => c.isDefault)
    if (def) loadRepoConfig(def).then(applyConfig).catch((e) => notify(e.message, true))
  }, [applyConfig, notify])

  // ------------------------------------------------------------------- UI
  const walk = settings.view === 'walk'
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

  const joystick = useRef(null)
  const onStick = (ev) => {
    const e = engineRef.current
    if (!e) return
    ev.stopPropagation()
    const r = joystick.current.getBoundingClientRect()
    const t = ev.touches?.[0] || ev
    const dx = (t.clientX - (r.left + r.width / 2)) / (r.width / 2)
    const dy = (t.clientY - (r.top + r.height / 2)) / (r.height / 2)
    e.move.s = Math.abs(dx) > 0.25 ? Math.sign(dx) : 0
    e.move.f = Math.abs(dy) > 0.25 ? -Math.sign(dy) : 0
  }
  const stopStick = () => {
    const e = engineRef.current
    if (e) {
      e.move.f = 0
      e.move.s = 0
    }
  }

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
      className={'room-page' + (drawer ? ' drawer-open' : '')}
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
      {toast && <div className={'room-toast' + (toast.bad ? ' bad' : '')}>{toast.text}</div>}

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
          <button
            className={'rm-chip' + (walk ? ' on' : '')}
            onClick={() => patchSettings({ view: walk ? 'orbit' : 'walk' })}
          >
            {walk ? '🚶 Geziyorsun' : '🚶 İçinde gez'}
          </button>
          <button className="rm-chip shot" onClick={screenshot} title="Ekran görüntüsü">
            📷
          </button>
          <button className="rm-chip solid" onClick={() => setDrawer((d) => !d)}>
            {drawer ? 'Kapat' : '⚙ Düzenle'}
          </button>
        </div>
      </div>

      {/* --------------------------------------------------------- alt dock */}
      {!walk && (
        <div className="room-dock">
          <div className="room-dock-row">
            <Segmented value="" options={VIEWS} onChange={(v) => engineRef.current?.focus(v)} />
          </div>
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
        </div>
      )}

      {/* ------------------------------------------------------ gezme modu */}
      {walk && (
        <>
          <div className="room-walk-hint">
            {locked
              ? 'Fare ile bak · W A S D ile yürü · ESC ile fareyi bırak'
              : 'Sürükleyerek ya da tıklayıp fareyle bak · W A S D ile yürü'}
          </div>
          <div
            className="room-stick"
            ref={joystick}
            onTouchStart={onStick}
            onTouchMove={onStick}
            onTouchEnd={stopStick}
          >
            <span />
          </div>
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
              <span className="room-drawer-title">⚙ Düzenleme</span>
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
              {tab === 'plan' && <MeasuresPanel plan={plan} patchPlan={patchPlan} />}
              {tab === 'items' && (
                <ItemsPanel
                  items={items}
                  custom={custom}
                  selectedId={selectedId}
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
                  currentName={layout.name}
                  onApply={applyConfig}
                  onScreenshot={screenshot}
                  notify={notify}
                  onReset={() => {
                    clearLayout()
                    setSelectedId(null)
                    setLayout(defaultLayout())
                  }}
                />
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {selected && !drawer && (
        <div className="room-sel-chip">
          <span>{selected.name}</span>
          <button
            onClick={() => {
              setDrawer(true)
              setTab('items')
            }}
          >
            Düzenle
          </button>
        </div>
      )}
    </div>
  )
}
