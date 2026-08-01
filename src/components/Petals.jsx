import { useEffect, useRef } from 'react'

const COLORS = ['#f6c9d4', '#e0607e', '#ffd9e2', '#e8b86d', '#f39ab0']

/**
 * Yavaşça süzülen taç yaprakları. `burst` arttıkça ekrana bir avuç
 * yaprak fırlatır (kalp/final anları için).
 */
export default function Petals({ count = 26, burst = 0, speed = 1 }) {
  const ref = useRef(null)
  const petals = useRef([])
  const burstRef = useRef(burst)

  useEffect(() => {
    burstRef.current = burst
  }, [burst])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let w = 0
    let h = 0
    let raf = 0
    let lastBurst = burstRef.current

    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      const nw = Math.max(1, r.width)
      const nh = Math.max(1, r.height)
      // yaprakları yeni ölçüye oranla taşı ki bir köşede toplanmasınlar
      if (w > 1 && h > 1) {
        for (const p of petals.current) {
          p.x = (p.x / w) * nw
          p.y = (p.y / h) * nh
        }
      }
      w = nw
      h = nh
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const make = (fromBurst = false) => ({
      x: Math.random() * w,
      // baştan bir kısmı ekranda olsun, hepsi yukarıda beklemesin
      y: fromBurst ? h * 0.55 + (Math.random() - 0.5) * 80 : Math.random() * h * 1.4 - h * 0.4,
      size: 6 + Math.random() * 12,
      vy: (fromBurst ? -1.6 - Math.random() * 2 : 0.25 + Math.random() * 0.7) * speed,
      vx: (Math.random() - 0.5) * 0.6,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.03,
      color: COLORS[(Math.random() * COLORS.length) | 0],
      alpha: 0.35 + Math.random() * 0.5,
      grav: fromBurst ? 0.035 : 0,
    })

    resize()
    petals.current = Array.from({ length: reduce ? 8 : count }, () => make())

    const draw = () => {
      ctx.clearRect(0, 0, w, h)

      if (burstRef.current !== lastBurst) {
        lastBurst = burstRef.current
        for (let i = 0; i < 40; i++) petals.current.push(make(true))
      }

      for (let i = petals.current.length - 1; i >= 0; i--) {
        const p = petals.current[i]
        p.vy += p.grav
        p.x += p.vx + Math.sin((p.y + p.rot * 40) / 60) * 0.5
        p.y += p.vy
        p.rot += p.vr

        if (p.y > h + 40) {
          if (p.grav > 0) {
            petals.current.splice(i, 1)
            continue
          }
          p.y = -20
          p.x = Math.random() * w
        }
        if (p.x < -40) p.x = w + 30
        if (p.x > w + 40) p.x = -30

        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.globalAlpha = p.alpha
        ctx.fillStyle = p.color
        ctx.beginPath()
        // basit taç yaprağı: iki yay
        ctx.moveTo(0, -p.size / 2)
        ctx.quadraticCurveTo(p.size / 1.6, 0, 0, p.size / 2)
        ctx.quadraticCurveTo(-p.size / 1.6, 0, 0, -p.size / 2)
        ctx.fill()
        ctx.restore()
      }

      raf = requestAnimationFrame(draw)
    }

    raf = requestAnimationFrame(draw)
    window.addEventListener('resize', resize)
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      ro.disconnect()
    }
  }, [count, speed])

  return <canvas className="petals" ref={ref} aria-hidden="true" />
}
