// ---------------------------------------------------------------------------
// Sağ paneldeki sekmeler: Ölçüler / Eşyalar / Işıklar / Görsel
// ---------------------------------------------------------------------------
import { useMemo, useState } from 'react'
import { ASSETS, ASSET_LIST } from '../lib/assets'

// --------------------------------------------------------------- küçük parçalar
export function Slider({ label, value, min, max, step = 0.01, unit = 'cm', mul = 100, onChange }) {
  return (
    <label className="rm-field">
      <span className="rm-field-head">
        <span>{label}</span>
        <span className="rm-val">
          {Math.round(value * mul)}
          <i>{unit}</i>
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={Math.max(max, value)}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </label>
  )
}

export function Switch({ label, checked, onChange, hint }) {
  return (
    <button
      type="button"
      className={'rm-switch' + (checked ? ' on' : '')}
      onClick={() => onChange(!checked)}
      title={hint}
    >
      <span className="rm-switch-track">
        <span className="rm-switch-dot" />
      </span>
      <span>{label}</span>
    </button>
  )
}

export function Segmented({ value, options, onChange }) {
  return (
    <div className="rm-seg">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------ ÖLÇÜLER
export function MeasuresPanel({ plan, patchPlan }) {
  const p = plan
  const sub = (key, field) => (v) => patchPlan({ [key]: { ...p[key], [field]: v } })
  const subPil = (field) => (v) =>
    patchPlan({ room: { ...p.room, pilaster: { ...p.room.pilaster, [field]: v } } })
  return (
    <div className="rm-stack">
      <p className="rm-note">
        Ölçüler fotoğraflardan tahmin. Mezurayla ölçünce buradan düzelt; eşyalar en
        yakın duvarlarına yapışık kalır.
      </p>

      <h4>Genel</h4>
      <Slider label="Tavan yüksekliği" value={p.ceilH} min={2.2} max={3.4} onChange={(v) => patchPlan({ ceilH: v })} />
      <Slider label="Duvar kalınlığı" value={p.wallT} min={0.06} max={0.3} step={0.005} onChange={(v) => patchPlan({ wallT: v })} />

      <h4>Koridor</h4>
      <Slider label="Genişlik" value={p.corridor.w} min={0.8} max={2.2} onChange={sub('corridor', 'w')} />
      <Slider label="Uzunluk" value={p.corridor.l} min={2} max={7} onChange={sub('corridor', 'l')} />

      <h4>Oda</h4>
      <Slider label="Uzunluk (kapıdan pencereye)" value={p.room.w} min={2.5} max={8} onChange={sub('room', 'w')} />
      <Slider label="Genişlik (yataktan kanepeye)" value={p.room.d} min={2} max={6} onChange={sub('room', 'd')} />
      <Slider label="Koridordaki başlangıcı" value={p.room.z0} min={0} max={4} onChange={sub('room', 'z0')} />
      <Slider label="Kolonun kapıya uzaklığı" value={p.room.pilaster.x} min={0.3} max={7} onChange={subPil('x')} />
      <Slider label="Kolon genişliği" value={p.room.pilaster.w} min={0} max={1} onChange={subPil('w')} />
      <Slider label="Kolon derinliği" value={p.room.pilaster.d} min={0} max={0.6} onChange={subPil('d')} />

      <h4>Banyo</h4>
      <Slider label="Genişlik" value={p.bath.w} min={1.3} max={4} onChange={sub('bath', 'w')} />
      <Slider label="Derinlik" value={p.bath.d} min={1.2} max={3.6} onChange={sub('bath', 'd')} />
      <Slider label="Klozet girintisi" value={p.bath.notch} min={0} max={1.4} onChange={sub('bath', 'notch')} />
      <Slider label="Asma tavan yüksekliği" value={p.bath.ceil} min={2} max={3.4} onChange={sub('bath', 'ceil')} />

      <h4>Gömme dolap</h4>
      <Slider label="Uzunluk" value={p.wardrobe.len} min={0.8} max={3.8} onChange={sub('wardrobe', 'len')} />
      <Slider label="Derinlik" value={p.wardrobe.depth} min={0.3} max={0.9} onChange={sub('wardrobe', 'depth')} />
      <Slider label="Yükseklik" value={p.wardrobe.h} min={1.4} max={2.7} onChange={sub('wardrobe', 'h')} />
      <Slider label="Girişe uzaklığı" value={p.wardrobe.z0} min={0} max={3} onChange={sub('wardrobe', 'z0')} />
      <Switch label="Sürgülü kapağı açık (ayakkabılar görünsün)" checked={p.wardrobe.open} onChange={sub('wardrobe', 'open')} />

      <h4>Pencere</h4>
      <Slider label="Genişlik" value={p.window.w} min={0.6} max={2.6} onChange={sub('window', 'w')} />
      <Slider label="Yükseklik" value={p.window.h} min={0.6} max={2.2} onChange={sub('window', 'h')} />
      <Slider label="Denizlik yüksekliği" value={p.window.sill} min={0.3} max={1.6} onChange={sub('window', 'sill')} />
      <Slider label="Duvardaki yeri" value={p.window.z} min={0.8} max={8} onChange={sub('window', 'z')} />

      <h4>Kapılar</h4>
      <Slider label="Giriş kapısı genişliği" value={p.entryDoor.w} min={0.6} max={1.1} onChange={sub('entryDoor', 'w')} />
      <Slider label="Oda kapısı genişliği" value={p.roomDoor.w} min={0.6} max={1.2} onChange={sub('roomDoor', 'w')} />
      <Slider label="Oda kapısının yeri" value={p.roomDoor.z} min={0.6} max={6} onChange={sub('roomDoor', 'z')} />
      <Slider label="Banyo kapısı genişliği" value={p.bathDoor.w} min={0.55} max={1.0} onChange={sub('bathDoor', 'w')} />
      <Slider label="Banyo kapısının yeri" value={p.bathDoor.x} min={-0.5} max={0.5} onChange={sub('bathDoor', 'x')} />
    </div>
  )
}

// ---------------------------------------------- içe aktarılan modelin ayarları
function ModelEditor({ item, onUpdate }) {
  const p = item.params || {}
  const [lock, setLock] = useState(true)
  const setSize = (key, v) => {
    const base = p[key] || 1
    const k = v / base
    const next = lock
      ? { ...p, w: (p.w || 1) * k, h: (p.h || 1) * k, d: (p.d || 1) * k }
      : { ...p, [key]: v }
    onUpdate(item.id, { params: next })
  }
  const setRot = (key, v) => onUpdate(item.id, { params: { ...p, [key]: v } })
  return (
    <>
      <h4>Model ölçüleri</h4>
      <Switch label="Oranları koru" checked={lock} onChange={setLock} />
      <Slider label="Genişlik" value={p.w || 1} min={0.02} max={6} onChange={(v) => setSize('w', v)} />
      <Slider label="Yükseklik" value={p.h || 1} min={0.02} max={4} onChange={(v) => setSize('h', v)} />
      <Slider label="Derinlik" value={p.d || 1} min={0.02} max={6} onChange={(v) => setSize('d', v)} />
      <h4>Yön düzeltme</h4>
      <p className="rm-note small">Model yan yatık geldiyse X ya da Z ile 90° çevir.</p>
      <Slider label="X" value={p.rx || 0} min={-180} max={180} step={90} unit="°" mul={1} onChange={(v) => setRot('rx', v)} />
      <Slider label="Z" value={p.rz || 0} min={-180} max={180} step={90} unit="°" mul={1} onChange={(v) => setRot('rz', v)} />
    </>
  )
}

// ------------------------------------------------------------------ EŞYALAR
const ZONE_LABEL = { corridor: 'Koridor', room: 'Oda', bath: 'Banyo', any: 'Diğer' }

export function ItemsPanel({
  items,
  custom,
  selectedId,
  onSelect,
  onUpdate,
  onAdd,
  onRemove,
  onDuplicate,
}) {
  const [adding, setAdding] = useState(false)
  const sel = items.find((i) => i.id === selectedId)
  const grouped = useMemo(() => {
    const g = {}
    items.forEach((i) => {
      const z = i.zone || ASSETS[i.type]?.zone || 'any'
      ;(g[z] = g[z] || []).push(i)
    })
    return g
  }, [items])

  const isLampType = !!(sel && ASSETS[sel.type]?.light)

  return (
    <div className="rm-stack">
      {sel ? (
        <div className="rm-card rm-selected">
          <div className="rm-card-head">
            <input
              className="rm-name"
              value={sel.name || ''}
              onChange={(e) => onUpdate(sel.id, { name: e.target.value })}
            />
            <button className="rm-x" onClick={() => onSelect(null)}>
              ✕
            </button>
          </div>
          <Slider label="Sağ - sol" value={sel.pos[0]} min={-8} max={3} onChange={(v) => onUpdate(sel.id, { pos: [v, sel.pos[1], sel.pos[2]] })} />
          <Slider label="Ön - arka" value={sel.pos[2]} min={-1} max={8} onChange={(v) => onUpdate(sel.id, { pos: [sel.pos[0], sel.pos[1], v] })} />
          <Slider label="Yükseklik" value={sel.pos[1]} min={0} max={3.4} onChange={(v) => onUpdate(sel.id, { pos: [sel.pos[0], v, sel.pos[2]] })} />
          <Slider label="Dönüş" value={sel.rot || 0} min={-180} max={180} step={1} unit="°" mul={1} onChange={(v) => onUpdate(sel.id, { rot: v })} />
          <Slider label="Büyüklük" value={sel.scale ?? 1} min={0.2} max={3} unit="%" onChange={(v) => onUpdate(sel.id, { scale: v })} />
          {sel.type === 'importedModel' && <ModelEditor item={sel} onUpdate={onUpdate} />}
          {!isLampType && (
            <Switch
              label="Işık kaynağı olsun"
              checked={!!sel.light}
              onChange={(v) =>
                onUpdate(sel.id, {
                  light: v ? { color: '#ffd9a0', intensity: 6, distance: 6, on: true } : undefined,
                })
              }
            />
          )}
          <div className="rm-row">
            <button className="rm-btn" onClick={() => onDuplicate(sel.id)}>
              Kopyala
            </button>
            <button className="rm-btn danger" onClick={() => onRemove(sel.id)}>
              Sil
            </button>
          </div>
          <p className="rm-note small">Eşyayı sahnede sürükleyerek de taşıyabilirsin.</p>
        </div>
      ) : (
        <p className="rm-note">Bir eşyaya tıkla ya da listeden seç.</p>
      )}

      <button className="rm-btn primary wide" onClick={() => setAdding((a) => !a)}>
        {adding ? 'Kapat' : '+ Eşya ekle'}
      </button>

      {adding && (
        <div className="rm-grid">
          {custom.map((c) => (
            <button
              key={c.id}
              className="rm-tile custom"
              onClick={() => {
                onAdd(c.template, c.params, c.name)
                setAdding(false)
              }}
            >
              <span className="rm-tile-ico">{c.template === 'importedModel' ? '🧩' : '🖼️'}</span>
              <span>{c.name}</span>
            </button>
          ))}
          {ASSET_LIST.map((a) => (
            <button
              key={a.key}
              className="rm-tile"
              onClick={() => {
                onAdd(a.key)
                setAdding(false)
              }}
            >
              <span className="rm-tile-ico">{a.icon}</span>
              <span>{a.label}</span>
            </button>
          ))}
        </div>
      )}

      {Object.entries(grouped).map(([zone, list]) => (
        <div key={zone} className="rm-group">
          <h4>{ZONE_LABEL[zone] || zone}</h4>
          {list.map((i) => (
            <button
              key={i.id}
              className={'rm-item' + (i.id === selectedId ? ' on' : '')}
              onClick={() => onSelect(i.id)}
            >
              <span className="rm-item-ico">{ASSETS[i.type]?.icon || '📦'}</span>
              <span className="rm-item-name">{i.name || ASSETS[i.type]?.label || i.type}</span>
              <span
                className="rm-eye"
                onClick={(e) => {
                  e.stopPropagation()
                  onUpdate(i.id, { hidden: !i.hidden })
                }}
              >
                {i.hidden ? '🚫' : '👁'}
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------- IŞIKLAR
const fmtHour = (t) => {
  const h = Math.floor(t) % 24
  const m = Math.floor((t - Math.floor(t)) * 60)
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0')
}

export function LightsPanel({ items, settings, patchSettings, onUpdate, onSelect }) {
  const lamps = items.filter((i) => i.light)
  return (
    <div className="rm-stack">
      <label className="rm-field">
        <span className="rm-field-head">
          <span>Saat</span>
          <span className="rm-val">{fmtHour(settings.timeOfDay)}</span>
        </span>
        <input
          type="range"
          min={0}
          max={24}
          step={0.1}
          value={settings.timeOfDay}
          onChange={(e) => patchSettings({ timeOfDay: parseFloat(e.target.value) })}
        />
      </label>
      <div className="rm-row wrap">
        {[
          ['Sabah', 7.6],
          ['Öğle', 13],
          ['Gün batımı', 18.6],
          ['Gece', 22.5],
        ].map(([l, v]) => (
          <button key={l} className="rm-btn small" onClick={() => patchSettings({ timeOfDay: v })}>
            {l}
          </button>
        ))}
      </div>
      <label className="rm-field">
        <span className="rm-field-head">
          <span>Güneş pencereye saat kaçta vuruyor</span>
          <span className="rm-val">{fmtHour(settings.sunHour ?? 15)}</span>
        </span>
        <input
          type="range"
          min={6}
          max={20}
          step={0.5}
          value={settings.sunHour ?? 15}
          onChange={(e) => patchSettings({ sunHour: parseFloat(e.target.value) })}
        />
      </label>
      <Switch
        label="Lambalar hava kararınca yansın"
        checked={settings.autoLights}
        onChange={(v) => patchSettings({ autoLights: v })}
      />

      <h4>Lambalar</h4>
      {lamps.map((i) => (
        <div key={i.id} className="rm-card">
          <div className="rm-card-head">
            <button className="rm-link" onClick={() => onSelect(i.id)}>
              {i.name || ASSETS[i.type]?.label}
            </button>
            <Switch
              label=""
              checked={i.light.on !== false}
              onChange={(v) => onUpdate(i.id, { light: { ...i.light, on: v } })}
            />
          </div>
          <Slider
            label="Parlaklık"
            value={i.light.intensity ?? 8}
            min={0}
            max={30}
            step={0.5}
            unit=""
            mul={1}
            onChange={(v) => onUpdate(i.id, { light: { ...i.light, intensity: v } })}
          />
          {!ASSETS[i.type]?.light && (
            <Slider
              label="Işığın eşya üzerindeki yüksekliği"
              value={i.light.y ?? 0.8}
              min={0}
              max={3}
              onChange={(v) => onUpdate(i.id, { light: { ...i.light, y: v } })}
            />
          )}
          <label className="rm-field rm-color">
            <span>Işık rengi</span>
            <input
              type="color"
              value={i.light.color || '#ffd9a0'}
              onChange={(e) => onUpdate(i.id, { light: { ...i.light, color: e.target.value } })}
            />
          </label>
        </div>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------- GÖRSEL
export function LookPanel({ settings, patchSettings, plan, patchPlan }) {
  const fin = plan.finish
  const setFin = (p) => patchPlan({ finish: { ...fin, ...p } })
  const color = (label, key) => (
    <label className="rm-field rm-color">
      <span>{label}</span>
      <input type="color" value={fin[key] || '#f1ece3'} onChange={(e) => setFin({ [key]: e.target.value })} />
    </label>
  )
  return (
    <div className="rm-stack">
      <h4>Renkler</h4>
      {color('Oda duvarları', 'roomWall')}
      {color('Vurgu duvarı', 'accentWall')}
      <p className="rm-note small">Vurgu duvarı hangisi olsun?</p>
      <Segmented
        value={fin.accentSide}
        onChange={(v) => setFin({ accentSide: v })}
        options={[
          { value: 'none', label: 'Yok' },
          { value: 'z1', label: 'Uzun' },
          { value: 'z0', label: 'Karşı' },
          { value: 'window', label: 'Pencere' },
          { value: 'door', label: 'Kapı' },
        ]}
      />
      <Switch
        label="Oda kapısını boya"
        checked={!!fin.roomDoor}
        onChange={(v) => setFin({ roomDoor: v ? '#f1ece3' : '' })}
      />
      {fin.roomDoor && color('Kapı rengi', 'roomDoor')}
      <h4>Görünüm</h4>
      <Switch label="Tavan görünsün" checked={settings.showCeiling} onChange={(v) => patchSettings({ showCeiling: v })} />
      <Switch label="Öne gelen duvarları gizle" checked={settings.cutaway} onChange={(v) => patchSettings({ cutaway: v })} />
      <Switch label="Işık huzmesi ve toz" checked={settings.dust} onChange={(v) => patchSettings({ dust: v })} />
      <Switch label="Lamba parlaması" checked={settings.bloom} onChange={(v) => patchSettings({ bloom: v })} />
      <Switch label="Yavaşlarsa çözünürlüğü otomatik düşür" checked={settings.adaptive !== false} onChange={(v) => patchSettings({ adaptive: v })} />
      <Switch label="Ölçü ızgarası (kare 25 cm)" checked={settings.grid} onChange={(v) => patchSettings({ grid: v })} />
      <h4>Gölge kalitesi</h4>
      <Segmented
        value={settings.shadows}
        onChange={(v) => patchSettings({ shadows: v })}
        options={[
          { value: 'off', label: 'Kapalı' },
          { value: 'low', label: 'Hızlı' },
          { value: 'high', label: 'Güzel' },
        ]}
      />
      <Slider label="Pozlama" value={settings.exposure} min={0.4} max={2} unit="" onChange={(v) => patchSettings({ exposure: v })} />
    </div>
  )
}
