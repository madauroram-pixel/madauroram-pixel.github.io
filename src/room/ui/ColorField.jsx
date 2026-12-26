// ---------------------------------------------------------------------------
// Renk alanı: HEX kodu hep görünür, yazılır, yapıştırılır, tek dokunuşla
// kopyalanır. Tarayıcının kendi penceresi RGB ile açılıyor, telefonda da çoğu
// zaman kod göstermiyor; onun yerine seçici satırın altında açılır.
// ---------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react'
import { fromHsv, parseColor, toHsv } from '../lib/color'

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (e) {
    return false
  }
}

function Picker({ value, onChange, palette, base }) {
  const area = useRef(null)
  const finger = useRef(null)
  const [hsv, setHsv] = useState(() => toHsv(value))
  // Dışarıdan değişirse izle; kendi seçtiğimizde ton gri ve siyahta kaybolmasın
  useEffect(() => {
    setHsv((c) => (fromHsv(c) === value ? c : toHsv(value)))
  }, [value])
  const pick = (next) => {
    setHsv(next)
    onChange(fromHsv(next))
  }
  const clamp = (v) => Math.min(1, Math.max(0, v))
  const drag = (ev) => {
    const r = area.current.getBoundingClientRect()
    pick({ ...hsv, s: clamp((ev.clientX - r.left) / r.width), v: 1 - clamp((ev.clientY - r.top) / r.height) })
  }
  const release = (ev) => {
    if (ev.pointerId === finger.current) finger.current = null
  }
  const chips = (palette || []).filter((p, i, all) => all.findIndex((q) => q.color === p.color) === i)
  return (
    <div className="rm-picker">
      <div
        className="rm-picker-area"
        ref={area}
        tabIndex={0}
        role="group"
        aria-label="Ton: yatay canlılık, dikey parlaklık. Ok tuşlarıyla da ayarlanır."
        style={{ '--hue': `hsl(${hsv.h} 100% 50%)` }}
        onPointerDown={(ev) => {
          if (finger.current !== null && !ev.isPrimary) return
          finger.current = ev.pointerId
          ev.currentTarget.setPointerCapture?.(ev.pointerId)
          drag(ev)
        }}
        onPointerMove={(ev) => ev.pointerId === finger.current && drag(ev)}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={(ev) => {
          const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key]
          if (!d) return
          ev.preventDefault()
          ev.stopPropagation()
          const k = ev.shiftKey ? 0.1 : 0.02
          pick({ ...hsv, s: clamp(hsv.s + d[0] * k), v: clamp(hsv.v + d[1] * k) })
        }}
      >
        <i style={{ left: hsv.s * 100 + '%', top: (1 - hsv.v) * 100 + '%', background: value }} />
      </div>
      <input
        className="rm-hue"
        type="range"
        min={0}
        max={359}
        step={1}
        value={Math.round(hsv.h)}
        aria-label="Renk"
        onChange={(e) => pick({ ...hsv, h: parseFloat(e.target.value) })}
      />
      <div className="rm-chips">
        {chips.map((p) => (
          <button key={p.color} type="button" className={p.color === value ? 'on' : ''} title={p.color.toUpperCase()} onClick={() => onChange(p.color)}>
            <i style={{ background: p.color }} />
            {p.label}
          </button>
        ))}
        {base && base !== value && (
          <button type="button" title={base.toUpperCase()} onClick={() => onChange(base)}>
            <i style={{ background: base }} />↺ İlk rengi
          </button>
        )}
        {'EyeDropper' in window && (
          <button
            type="button"
            title="Ekrandaki bir noktadan renk al"
            onClick={() =>
              new window.EyeDropper()
                .open()
                .then((r) => parseColor(r.sRGBHex) && onChange(parseColor(r.sRGBHex)))
                .catch(() => {})
            }
          >
            💧 Ekrandan al
          </button>
        )}
      </div>
    </div>
  )
}

// palette: [{ label, color }] odada kullanılan renkler; base: ilk rengi
export default function ColorField({ label, value, onChange, palette, base }) {
  const current = parseColor(value) || '#ffffff'
  const code = current.toUpperCase()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(code)
  const [typing, setTyping] = useState(false)
  const [copied, setCopied] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!typing) setText(code)
  }, [code, typing])
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1300)
    return () => clearTimeout(t)
  }, [copied])

  const set = (c) => c !== current && onChange(c)
  const bad = typing && text.trim() !== '' && !parseColor(text) && text.trim().replace('#', '').length >= 6
  return (
    <div className="rm-field rm-color">
      <div className="rm-color-row">
        <span className="rm-color-label">{label}</span>
        <input
          ref={box}
          className={'rm-hex' + (bad ? ' bad' : '')}
          type="text"
          value={text}
          aria-label={label + ' HEX kodu'}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          onFocus={(e) => {
            setTyping(true)
            e.target.select()
          }}
          onChange={(e) => {
            setText(e.target.value)
            const c = parseColor(e.target.value)
            // üç haneli kod altı hanenin başı da olabilir: onu Enter'da ya da çıkınca uygula
            if (c && e.target.value.trim().replace('#', '').length >= 6) set(c)
          }}
          onBlur={() => {
            const c = parseColor(text)
            if (c) set(c)
            setTyping(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.target.blur()
          }}
        />
        <button
          type="button"
          className="rm-copy"
          title="HEX kodunu kopyala"
          aria-label={label + ' HEX kodunu kopyala'}
          onClick={async () => {
            if (await copyText(code)) setCopied(true)
            else box.current?.focus() // pano kapalıysa kod seçili kalsın, elle kopyalansın
          }}
        >
          {copied ? '✓' : '📋'}
        </button>
        <button
          type="button"
          className={'rm-swatch' + (open ? ' on' : '')}
          style={{ background: current }}
          aria-expanded={open}
          aria-label={label + ' rengini seç'}
          onClick={() => setOpen((o) => !o)}
        />
      </div>
      {open && <Picker value={current} onChange={set} palette={palette} base={base} />}
    </div>
  )
}
