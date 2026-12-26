// ---------------------------------------------------------------------------
// Sağ paneldeki sekmeler: Ölçüler / Eşyalar / Işıklar / Görsel
// ---------------------------------------------------------------------------
import { useEffect, useMemo, useState } from 'react'
import { ASSETS, ASSET_LIST } from '../lib/assets'
import { doorSentence } from '../lib/doors'
import { conflictText } from '../lib/fit'
import { PHOTO_BASED } from '../lib/plan'
import { DEFAULT_PLAN } from '../data/defaults'
import { PLAIN_FIELDS, SIZES } from '../data/sizes'
import ColorField from './ColorField'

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

// Santim olarak yazılan sayı kutusu. Yazarken değil, Enter'da ya da çıkınca uygular.
export function NumField({ value, min = -Infinity, max = Infinity, step = 1, mul = 100, unit = 'cm', label, onChange }) {
  const show = (v) => String(Math.round(v * mul * 10) / 10)
  const [text, setText] = useState(show(value))
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (!editing) setText(show(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editing])
  const apply = (n) => {
    const v = Math.min(max, Math.max(min, n / mul))
    if (Number.isFinite(v) && Math.abs(v - value) > 1e-6) onChange(v)
    else setText(show(value))
  }
  const commit = () => {
    setEditing(false)
    apply(parseFloat(text.replace(',', '.')))
  }
  return (
    <span className="rm-num">
      <button type="button" aria-label={(label || 'Değer') + ' azalt'} onClick={() => apply(value * mul - step)}>
        −
      </button>
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        value={text}
        onFocus={(e) => {
          setEditing(true)
          e.target.select()
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.target.blur()
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            const n = value * mul + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1)
            setText(show(n / mul))
            apply(n)
          }
        }}
      />
      <i>{unit}</i>
      <button type="button" aria-label={(label || 'Değer') + ' artır'} onClick={() => apply(value * mul + step)}>
        +
      </button>
    </span>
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

// Kilit şeridi: düzenleme kapalıyken hiçbir şey yerinden oynamaz
export function LockStrip({ editing, text, onEdit, onDone }) {
  return (
    <div className={'rm-lock' + (editing ? ' on' : '')}>
      <span>{editing ? '✏️ Düzenleme açık' : '🔒 ' + text}</span>
      <button type="button" className="rm-btn small" onClick={editing ? onDone : onEdit}>
        {editing ? '✓ Bitti' : 'Düzenlemeyi aç'}
      </button>
    </div>
  )
}

// ------------------------------------------------------------------ ÖLÇÜLER
const PLAN_FIELDS = [
  [
    'Oda',
    [
      ['room.w', 'Uzunluk (kapıdan pencereye)', 2.5, 8],
      ['room.d', 'Genişlik (yataktan kanepeye)', 2, 6],
      ['ceilH', 'Tavan yüksekliği', 2.2, 3.4],
    ],
  ],
  [
    'Odadaki kolon ve çıkıntı',
    [
      ['room.column.from', 'Kolon: pencere duvarından', 0, 5],
      ['room.column.w', 'Kolon genişliği', 0, 2],
      ['room.column.d', 'Kolonun duvardan çıkması', 0, 0.6],
      ['room.corner.w', 'Siyah raf arkası çıkıntı: genişlik', 0, 1.5],
      ['room.corner.d', 'Siyah raf arkası çıkıntı: derinlik', 0, 0.4],
    ],
  ],
  [
    'Pencere',
    [
      ['window.off', 'Kanepe duvarından', 0, 2],
      ['window.w', 'Genişlik', 0.6, 2.8],
      ['window.sill', 'Yerden yükseklik', 0, 1.6],
      ['window.h', 'Yükseklik', 0.6, 2.2],
      ['trim.pelmet', 'Perdelik: tavanda duvardan çıkma', 0, 0.4],
    ],
  ],
  [
    'Banyo',
    [
      ['bath.w', 'Desenli duvardan küvete', 1.3, 4],
      ['bath.d', 'Kapı duvarından karşıya', 1.2, 3.6],
      ['bath.column.w', 'Kolon: duvardan çıkması', 0, 0.8],
      ['bath.column.l', 'Kolon: duvar boyunca', 0, 1.2],
      ['bath.niche.w', 'Klozet girintisi: genişlik', 0.5, 1.5],
      ['bath.niche.d', 'Klozet girintisi: derinlik', 0, 1.4],
      ['bath.tub.l', 'Küvet uzunluğu', 1, 2],
      ['bath.tub.d', 'Küvet derinliği', 0.5, 1],
      ['bath.tub.h', 'Küvet yüksekliği', 0.3, 0.7],
      ['bath.tub.back', 'Küvetin kapı duvarını geçmesi', 0, 1],
      ['bath.ceil', 'Asma tavan yüksekliği', 1.9, 3.4],
    ],
  ],
  [
    'Koridor',
    [
      ['corridor.w', 'Genişlik', 0.8, 2.2],
      ['corridor.l', 'Uzunluk', 2, 7],
      ['corridor.jogD', 'Girişteki çıkıntı: derinlik', 0, 0.4],
      ['corridor.jogL', 'Girişteki çıkıntı: uzunluk', 0, 3],
      ['room.z0', 'Odanın başladığı yer', 0, 4],
    ],
  ],
  [
    'Gömme dolap',
    [
      ['wardrobe.len', 'Uzunluk', 0.8, 3.8],
      ['wardrobe.depth', 'Derinlik', 0.3, 0.9],
      ['wardrobe.h', 'Yükseklik', 1.4, 2.7],
      ['wardrobe.z0', 'Girişten uzaklığı', 0, 3],
    ],
  ],
  [
    'Kapılar',
    [
      ['roomDoor.w', 'Oda kapısı genişliği', 0.6, 1.2],
      ['roomDoor.h', 'Oda kapısı yüksekliği', 1.8, 2.3],
      ['roomDoor.off', 'Oda kapısı: yatak duvarından', 0, 2.5],
      ['bathDoor.w', 'Banyo kapısı genişliği', 0.55, 1.0],
      ['bathDoor.h', 'Banyo kapısı yüksekliği', 1.8, 2.3],
      ['bathDoor.off', 'Banyo kapısı: desenli duvardan', 0, 1],
      ['entryDoor.w', 'Giriş kapısı genişliği', 0.6, 1.1],
      ['entryDoor.h', 'Giriş kapısı yüksekliği', 1.8, 2.3],
    ],
  ],
  ['Genel', [['wallT', 'Duvar kalınlığı', 0.06, 0.3]]],
]

const getPath = (o, path) => path.split('.').reduce((v, k) => v?.[k], o)
// Yalnızca değişen dalı kopyalar; patchPlan'a verilecek parçayı döndürür
const planPatch = (plan, path, value) => {
  const [head, ...rest] = path.split('.')
  if (!rest.length) return { [head]: value }
  const set = (o, keys) => ({ ...o, [keys[0]]: keys.length > 1 ? set(o[keys[0]], keys.slice(1)) : value })
  return { [head]: set(plan[head], rest) }
}

export function MeasuresPanel({ plan, patchPlan, editing, onEdit, onDone }) {
  const changed = PLAN_FIELDS.some(([, list]) =>
    list.some(([path]) => Math.abs(getPath(plan, path) - getPath(DEFAULT_PLAN, path)) > 1e-6)
  )
  const restore = () => {
    const { finish, rev, trim, wardrobe, ...rest } = JSON.parse(JSON.stringify(DEFAULT_PLAN))
    patchPlan({ ...rest, wardrobe: { ...wardrobe, open: plan.wardrobe.open } })
  }
  return (
    <div className="rm-stack">
      <LockStrip editing={editing} text="Ölçüler kilitli" onEdit={onEdit} onDone={onDone} />
      <p className="rm-note">
        <b className="rm-tag ok">ölçüldü</b> metreyle aldığınız ölçü. <b className="rm-tag">≈ fotoğraf</b>{' '}
        fotoğrafların perspektifinden hesaplandı, birkaç cm oynayabilir. Metreyle ölçünce buraya yaz: duvarlar
        yeniden kurulur, eşyalar dayandıkları duvarda kalır.
      </p>
      {changed && editing && (
        <button className="rm-btn wide" onClick={restore}>
          Kayıtlı gerçek ölçülere dön
        </button>
      )}
      {PLAN_FIELDS.map(([title, list]) => (
        <div key={title} className="rm-measures">
          <h4>{title}</h4>
          {list.map(([path, label, min, max]) => {
            const v = getPath(plan, path)
            const own = Math.abs(v - getPath(DEFAULT_PLAN, path)) > 1e-6
            return (
              <div key={path} className="rm-measure">
                <span className="rm-measure-name">
                  {label}
                  {own ? (
                    <b className="rm-tag edited">değişti</b>
                  ) : PHOTO_BASED.has(path) ? (
                    <b className="rm-tag">≈ fotoğraf</b>
                  ) : (
                    <b className="rm-tag ok">ölçüldü</b>
                  )}
                </span>
                {editing ? (
                  <NumField label={label} value={v} min={min} max={max} onChange={(n) => patchPlan(planPatch(plan, path, n))} />
                ) : (
                  <b className="rm-fixed">{String(Math.round(v * 1000) / 10).replace('.', ',')} cm</b>
                )}
              </div>
            )
          })}
          {title === 'Gömme dolap' && (
            <Switch
              label="Sürgülü kapağı açık (ayakkabılar görünsün)"
              checked={plan.wardrobe.open}
              onChange={(v) => patchPlan(planPatch(plan, 'wardrobe.open', v))}
            />
          )}
        </div>
      ))}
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

// --------------------------------------------------- seçili eşya: ölçü ve yer
const cm = (v) => Math.round(v * 100)
// -180..180 arasında tut
export const turn = (rot, by) => ((((rot || 0) + by + 180) % 360) + 360) % 360 - 180

function SizeEditor({ item, onResize }) {
  const def = SIZES[item.type]
  if (!def) return null
  const p = item.params || {}
  const same = (set) => Object.entries(set).every(([k, v]) => Math.abs((p[k] ?? defOf(def, k)) - v) < 1e-6)
  return (
    <>
      <h4>Ölçü</h4>
      {def.presets && (
        <div className="rm-row wrap tight">
          {def.presets.map(([label, set]) => (
            <button
              key={label}
              type="button"
              className={'rm-pill' + (same(set) ? ' on' : '')}
              onClick={() => onResize({ ...p, ...set })}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {def.fields.map(([key, label, min, max, d]) => {
        const plain = PLAIN_FIELDS[key]
        return (
          <div key={key} className="rm-measure">
            <span className="rm-measure-name">{label}</span>
            <NumField
              label={label}
              value={p[key] ?? d}
              min={min}
              max={max}
              mul={plain ? 1 : 100}
              unit={plain ? (key === 'inches' ? 'inç' : 'adet') : 'cm'}
              onChange={(v) => onResize({ ...p, [key]: plain ? Math.round(v) : v })}
            />
          </div>
        )
      })}
    </>
  )
}
const defOf = (def, key) => def.fields.find((f) => f[0] === key)?.[4] ?? 0

function PlaceEditor({ item, info, onMove }) {
  const side = Object.fromEntries(info.sides.map((s) => [s.side, s]))
  const shift = (axis, by) => {
    const pos = [...item.pos]
    pos[axis] = Math.round((pos[axis] + by) * 1000) / 1000
    onMove(pos)
  }
  const row = (key) => {
    const s = side[key]
    const axis = key[0] === 'x' ? 0 : 2
    const toward = key[1] === '0' ? -1 : 1 // duvara doğru yön
    const blocked = s.to !== s.wall
    return (
      <div key={key} className="rm-side">
        <div className="rm-measure">
          <span className="rm-measure-name">{s.wall}</span>
          <NumField label={s.wall + ' uzaklığı'} value={s.wallDist} onChange={(v) => shift(axis, toward * (s.wallDist - v))} />
          <button
            type="button"
            className="rm-pill"
            disabled={s.dist < 0.002}
            title={s.to + ' tarafına yasla'}
            onClick={() => shift(axis, toward * s.dist)}
          >
            Yasla
          </button>
        </div>
        {blocked && (
          <span className={'rm-side-note' + (s.dist > 0.02 && s.dist < 0.6 ? ' tight' : '')}>
            arada {s.to}: {s.dist < 0.005 ? 'bitişik' : cm(s.dist) + ' cm boşluk'}
          </span>
        )}
      </div>
    )
  }
  const centre = (a, b, axis) => {
    const by = (side[b].dist - side[a].dist) / 2
    return (
      <button type="button" className="rm-pill" disabled={Math.abs(by) < 0.003} onClick={() => shift(axis, by)}>
        İkisinin ortasına al
      </button>
    )
  }
  return (
    <>
      <h4>Yeri</h4>
      {row('x0')}
      {row('x1')}
      {centre('x0', 'x1', 0)}
      {row('z0')}
      {row('z1')}
      {centre('z0', 'z1', 2)}
    </>
  )
}

// Gerçek ürünse: üreticinin notu ve ürün sayfası
function ProductNote({ type }) {
  const { url, note } = ASSETS[type] || {}
  if (!url) return null
  return (
    <p className="rm-note small">
      {note}{' '}
      <a href={url} target="_blank" rel="noreferrer">
        Ürün sayfası ↗
      </a>
    </p>
  )
}

// ------------------------------------------------------------------ EŞYALAR
const ZONE_LABEL = { corridor: 'Koridor', room: 'Oda', bath: 'Banyo', any: 'Diğer' }

export function ItemsPanel({
  items,
  custom,
  editing,
  onEdit,
  onDone,
  selectedId,
  info,
  issues,
  onSelect,
  onUpdate,
  onReshape,
  onMove,
  onAdd,
  onRemove,
  onDuplicate,
}) {
  const [adding, setAdding] = useState(false)
  const [query, setQuery] = useState('')
  const sel = items.find((i) => i.id === selectedId)
  const grouped = useMemo(() => {
    const g = {}
    items.forEach((i) => {
      const z = i.zone || ASSETS[i.type]?.zone || 'any'
      ;(g[z] = g[z] || []).push(i)
    })
    return g
  }, [items])
  const troubled = useMemo(() => new Set(issues.flatMap((c) => [c.itemId, c.id])), [issues])

  const isLampType = !!(sel && ASSETS[sel.type]?.light)
  const here = sel && info?.id === sel.id ? info : null
  const q = query.trim().toLocaleLowerCase('tr')
  const tiles = ASSET_LIST.filter((a) => !q || a.label.toLocaleLowerCase('tr').includes(q))

  return (
    <div className="rm-stack">
      <LockStrip editing={editing} text="Eşyalar kilitli, sadece bakıyorsun" onEdit={onEdit} onDone={onDone} />
      {sel && !editing ? (
        <div className="rm-card rm-selected">
          <div className="rm-card-head">
            <b>{sel.name}</b>
            <button className="rm-x" aria-label="Seçimi bırak" onClick={() => onSelect(null)}>
              ✕
            </button>
          </div>
          {here && (
            <p className="rm-foot">
              {cm(here.size.w)} × {cm(here.size.d)} cm yer kaplıyor, {cm(here.size.h)} cm yüksek
            </p>
          )}
          {here?.conflicts.slice(0, 3).map((c) => (
            <p key={c.kind + (c.id || c.to)} className="rm-warn">
              ⚠ {conflictText(c)}
            </p>
          ))}
          {here?.doors.map((n) => (
            <p key={n.to} className="rm-foot">
              🚪 {conflictText({ kind: 'door', ...n })}
            </p>
          ))}
          <ProductNote type={sel.type} />
          {here?.sides.map((s) => (
            <div key={s.side} className="rm-fact">
              <span>{s.to}</span>
              <b>{s.dist < 0.005 ? 'bitişik' : cm(s.dist) + ' cm'}</b>
            </div>
          ))}
        </div>
      ) : sel ? (
        <div className="rm-card rm-selected">
          <div className="rm-card-head">
            <input
              className="rm-name"
              value={sel.name || ''}
              onChange={(e) => onUpdate(sel.id, { name: e.target.value })}
            />
            <button className="rm-x" aria-label="Seçimi bırak" onClick={() => onSelect(null)}>
              ✕
            </button>
          </div>
          {here && (
            <p className="rm-foot">
              {cm(here.size.w)} × {cm(here.size.d)} cm yer kaplıyor, {cm(here.size.h)} cm yüksek
            </p>
          )}
          {here?.conflicts.slice(0, 3).map((c) => (
            <p key={c.kind + (c.id || c.to)} className="rm-warn">
              ⚠ {conflictText(c)}
            </p>
          ))}
          {here?.doors.map((n) => (
            <p key={n.to} className="rm-foot">
              🚪 {conflictText({ kind: 'door', ...n })}
            </p>
          ))}
          <ProductNote type={sel.type} />
          {here?.conflicts.length > 3 && (
            <p className="rm-foot">ve {here.conflicts.length - 3} eşyayla daha çakışıyor</p>
          )}
          <div className="rm-row">
            <button className="rm-btn wide" onClick={() => onReshape(sel.id, { rot: turn(sel.rot, -90) })}>
              ↺ 90°
            </button>
            <button className="rm-btn wide" onClick={() => onReshape(sel.id, { rot: turn(sel.rot, 90) })}>
              ↻ 90°
            </button>
          </div>

          <SizeEditor item={sel} onResize={(params) => onReshape(sel.id, { params })} />
          {sel.type === 'importedModel' && <ModelEditor item={sel} onUpdate={onUpdate} />}
          {here && <PlaceEditor item={sel} info={here} onMove={(pos) => onMove(sel.id, pos)} />}
          <div className="rm-measure">
            <span className="rm-measure-name">Yerden yükseklik</span>
            <NumField
              label="Yerden yükseklik"
              value={sel.pos[1]}
              min={0}
              max={3.4}
              onChange={(v) => onMove(sel.id, [sel.pos[0], v, sel.pos[2]])}
            />
          </div>
          <Slider label="Dönüş" value={sel.rot || 0} min={-180} max={180} step={1} unit="°" mul={1} onChange={(v) => onReshape(sel.id, { rot: v })} />
          <Slider label="Büyüklük (oranlı)" value={sel.scale ?? 1} min={0.2} max={3} unit="%" onChange={(v) => onReshape(sel.id, { scale: v })} />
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
            <button className="rm-btn wide" onClick={() => onDuplicate(sel.id)}>
              Kopyala
            </button>
            <button className="rm-btn wide" onClick={() => onUpdate(sel.id, { hidden: !sel.hidden })}>
              {sel.hidden ? 'Göster' : 'Gizle'}
            </button>
            <button className="rm-btn danger wide" onClick={() => onRemove(sel.id)}>
              Sil
            </button>
          </div>
          <p className="rm-note small">
            Sahnede sürükle: duvara ve kolona yapışır, içine girmez. Shift yapışmayı, Alt duvar sınırını kapatır. Ok
            tuşları 1 cm, Shift ile 10 cm oynatır; R çevirir, Ctrl+Z geri alır.
          </p>
        </div>
      ) : (
        <p className="rm-note">Bir eşyaya tıkla ya da listeden seç; ölçüsü ve duvarlara uzaklığı burada açılır.</p>
      )}

      <button className="rm-btn primary wide" onClick={() => setAdding((a) => !a)}>
        {adding ? 'Kapat' : '+ Eşya ekle'}
      </button>

      {adding && (
        <>
          <input className="rm-input" value={query} placeholder="Ara: yatak, dolap, masa…" onChange={(e) => setQuery(e.target.value)} />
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
            {tiles.map((a) => (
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
        </>
      )}

      {issues.length > 0 && (
        <div className="rm-group">
          <h4>Sığmayan / çakışan ({issues.length})</h4>
          {issues.map((c) => (
            <button key={c.itemId + c.kind + (c.id || c.to)} className="rm-item warn" onClick={() => onSelect(c.itemId)}>
              <span className="rm-item-ico">⚠</span>
              <span className="rm-item-name">
                {c.name}: {conflictText(c)}
              </span>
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
              {troubled.has(i.id) && <span className="rm-item-warn">⚠</span>}
              {(editing || i.hidden) && (
                <span
                  className="rm-eye"
                  onClick={(e) => {
                    if (!editing) return
                    e.stopPropagation()
                    onUpdate(i.id, { hidden: !i.hidden })
                  }}
                >
                  {i.hidden ? '🚫' : '👁'}
                </span>
              )}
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
          <ColorField
            label="Işık rengi"
            value={i.light.color || '#ffd9a0'}
            onChange={(c) => onUpdate(i.id, { light: { ...i.light, color: c } })}
          />
        </div>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------- GÖRSEL
export function LookPanel({ settings, patchSettings, plan, patchPlan, doors, onDoor, onLookUp }) {
  const fin = plan.finish
  const setFin = (p) => patchPlan({ finish: { ...fin, ...p } })
  const palette = [
    { key: 'roomWall', label: 'Duvar', color: fin.roomWall },
    fin.accentSide !== 'none' && { key: 'accentWall', label: 'Vurgu', color: fin.accentWall },
    { key: 'ceiling', label: 'Tavan', color: fin.ceiling },
    { key: 'crown', label: 'Kartonpiyer', color: fin.crown },
    fin.roomDoor && { key: 'roomDoor', label: 'Kapı', color: fin.roomDoor },
  ].filter(Boolean)
  const color = (label, key) => (
    <ColorField
      label={label}
      value={fin[key] || '#f1ece3'}
      onChange={(c) => setFin({ [key]: c })}
      palette={palette.filter((p) => p.key !== key)}
      base={DEFAULT_PLAN.finish[key]}
    />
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
      {onLookUp && (
        <div className="rm-paint-note">
          <p className="rm-note small">Üstten bakarken tavan ve kartonpiyer (tavan kenarı) görünmez.</p>
          <button className="rm-btn small" onClick={onLookUp}>
            👀 Tavana bak
          </button>
        </div>
      )}
      {color('Tavan', 'ceiling')}
      {color('Kartonpiyer', 'crown')}
      <Switch
        label="Oda kapısını boya"
        checked={!!fin.roomDoor}
        onChange={(v) => setFin({ roomDoor: v ? '#f1ece3' : '' })}
      />
      {fin.roomDoor && color('Kapı rengi', 'roomDoor')}
      <h4>Kapılar</h4>
      <p className="rm-note small">Sahnede kapıya dokununca da açılıp kapanır. Önünde eşya varsa ona dayanıp durur.</p>
      {doors.map((d) => (
        <div key={d.id}>
          <Switch label={d.label + ' açık'} checked={!!settings.doors[d.id]} onChange={() => onDoor(d.id)} />
          {d.by && <p className="rm-foot">{doorSentence(d)}</p>}
        </div>
      ))}
      <h4>Görünüm</h4>
      <Switch label="Ölçü çizgileri ve kolon etiketleri" checked={settings.dims !== false} onChange={(v) => patchSettings({ dims: v })} />
      <Switch label="Taşırken duvara ve eşyaya yapış" checked={settings.snap !== false} onChange={(v) => patchSettings({ snap: v })} />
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
