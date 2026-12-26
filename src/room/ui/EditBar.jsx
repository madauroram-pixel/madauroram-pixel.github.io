// ---------------------------------------------------------------------------
// Düzenleme çubuğu: eşyalar yalnızca bu açıkken yerinden oynar. Telefonda
// sürüklemek kaba kaldığı için oklarla santim santim kaydırma da burada.
// ---------------------------------------------------------------------------
import { useEffect, useRef } from 'react'
import { conflictText } from '../lib/fit'

const STEPS = [0.01, 0.05, 0.1]

// Basılı tutunca tekrarlar
function HoldButton({ onFire, children, ...rest }) {
  const timer = useRef(null)
  const fire = useRef(onFire)
  fire.current = onFire
  const stop = () => {
    clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => stop, [])
  const start = (e) => {
    if (e.button) return
    e.preventDefault()
    stop()
    fire.current()
    const again = () => {
      fire.current()
      timer.current = setTimeout(again, 70)
    }
    timer.current = setTimeout(again, 380)
  }
  return (
    <button
      type="button"
      {...rest}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fire.current()}
    >
      {children}
    </button>
  )
}

export default function EditBar({ item, info, step, changed, undoable, onStep, onNudge, onRotate, onDetails, onUndo, onCancel, onDone }) {
  const here = item && info?.id === item.id ? info : null
  const bad = here?.conflicts[0]
  const near = here && [...here.sides].sort((a, b) => a.dist - b.dist).find((s) => s.dist > 0.004)
  return (
    <div className={'room-edit' + (bad ? ' bad' : '')} role="toolbar" aria-label="Düzenleme">
      <div className="room-edit-top">
        <div className="room-edit-text">
          <b>{item ? item.name : 'Düzenleme açık'}</b>
          <span>
            {bad
              ? '⚠ ' + conflictText(bad)
              : here
                ? here.doors[0]
                  ? '🚪 ' + conflictText({ kind: 'door', ...here.doors[0] })
                  : Math.round(here.size.w * 100) + ' × ' + Math.round(here.size.d * 100) + ' cm' + (near ? ' · ' + near.to + ': ' + Math.round(near.dist * 100) + ' cm' : '')
                : 'Taşımak için bir eşyaya dokun'}
          </span>
        </div>
        {undoable && (
          <button type="button" className="room-edit-ico" onClick={onUndo} title="Geri al (Ctrl+Z)" aria-label="Geri al">
            ↶
          </button>
        )}
        {changed && (
          <button type="button" className="room-edit-quiet" onClick={onCancel} title="Düzenlemeye başlamadan önceki hale dön">
            Vazgeç
          </button>
        )}
        <button type="button" className="room-edit-done" onClick={onDone}>
          ✓ Bitti
        </button>
      </div>
      {item && (
        <div className="room-edit-tools">
          <HoldButton className="room-edit-ico" aria-label="Sola kaydır" onFire={() => onNudge(-1, 0)}>
            ←
          </HoldButton>
          <HoldButton className="room-edit-ico" aria-label="Geriye kaydır" onFire={() => onNudge(0, 1)}>
            ↑
          </HoldButton>
          <HoldButton className="room-edit-ico" aria-label="Öne kaydır" onFire={() => onNudge(0, -1)}>
            ↓
          </HoldButton>
          <HoldButton className="room-edit-ico" aria-label="Sağa kaydır" onFire={() => onNudge(1, 0)}>
            →
          </HoldButton>
          <button
            type="button"
            className="room-edit-step"
            title="Ok başına kayma"
            onClick={() => onStep(STEPS[(STEPS.indexOf(step) + 1) % STEPS.length])}
          >
            {Math.round(step * 100)} cm
          </button>
          <button type="button" className="room-edit-ico" onClick={onRotate} title="90° çevir (R)" aria-label="90 derece çevir">
            ↻
          </button>
          <button type="button" className="room-edit-size" onClick={onDetails} title="Ölçüsünü ve duvarlara uzaklığını yaz">
            Ölçü
          </button>
        </div>
      )}
    </div>
  )
}
