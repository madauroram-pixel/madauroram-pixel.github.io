// ---------------------------------------------------------------------------
// Yürüme çubuğu (dokunmatik). Yalnızca kendi üstüne basan parmağı izler; öteki
// parmak aynı anda etrafa bakabilir. Ne kadar itilirse o kadar hızlı yürünür.
// ---------------------------------------------------------------------------
import { useEffect, useRef } from 'react'

const DEAD = 0.16 // ortadaki boşluk: dinlenen parmak yürütmesin
const FULL = 0.8 // yarıçapın bu kadarında tam hız

export default function WalkStick({ onMove }) {
  const base = useRef(null)
  const knob = useRef(null)
  const finger = useRef(null)
  const send = useRef(onMove)
  send.current = onMove

  const push = (ev) => {
    const r = base.current.getBoundingClientRect()
    const half = r.width / 2
    const x = (ev.clientX - r.left - half) / half
    const y = (ev.clientY - r.top - half) / half
    const len = Math.hypot(x, y)
    const speed = Math.min(1, Math.max(0, (len - DEAD) / (FULL - DEAD)))
    const k = len ? speed / len : 0
    send.current(-y * k || 0, x * k || 0)
    const reach = len > FULL ? FULL / len : 1
    knob.current.style.transform = `translate(${x * reach * half}px, ${y * reach * half}px)`
  }
  const stop = () => {
    finger.current = null
    send.current(0, 0)
    if (knob.current) knob.current.style.transform = ''
  }
  const mine = (fn) => (ev) => {
    if (ev.pointerId === finger.current) fn(ev)
  }
  // çubuk basılıyken çıkılırsa yürüme takılı kalmasın
  useEffect(() => stop, [])

  return (
    <div
      className="room-stick"
      ref={base}
      onPointerDown={(ev) => {
        if (finger.current !== null && !ev.isPrimary) return
        finger.current = ev.pointerId
        ev.currentTarget.setPointerCapture?.(ev.pointerId)
        push(ev)
      }}
      onPointerMove={mine(push)}
      onPointerUp={mine(stop)}
      onPointerCancel={mine(stop)}
      onLostPointerCapture={mine(stop)}
      onContextMenu={(ev) => ev.preventDefault()}
    >
      <span ref={knob} />
    </div>
  )
}
