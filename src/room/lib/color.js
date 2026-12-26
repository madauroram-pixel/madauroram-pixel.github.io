// ---------------------------------------------------------------------------
// Renk yardımcıları. Her yerde tek biçim: küçük harfli "#rrggbb".
// ---------------------------------------------------------------------------
const two = (n) => Math.round(n).toString(16).padStart(2, '0')
const toHex = (r, g, b) => '#' + two(r) + two(g) + two(b)

// Elle yazılan ya da yapıştırılan renk: #A1C08C, a1c08c, #abc, 161,192,140,
// rgb(161 192 140). Tanınmazsa null.
export function parseColor(text) {
  const t = String(text ?? '').trim().toLowerCase()
  const hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/.exec(t)?.[1]
  if (hex) return '#' + (hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex)
  const rgb = /^(?:rgb\()?\s*(\d{1,3})\s*[,;\s]\s*(\d{1,3})\s*[,;\s]\s*(\d{1,3})\s*\)?$/.exec(t)?.slice(1).map(Number)
  return rgb && rgb.every((v) => v <= 255) ? toHex(...rgb) : null
}

// h 0..360, s ve v 0..1
export function toHsv(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const v = Math.max(r, g, b)
  const c = v - Math.min(r, g, b)
  const h = !c ? 0 : v === r ? ((g - b) / c + 6) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4
  return { h: h * 60, s: v ? c / v : 0, v }
}

export function fromHsv({ h, s, v }) {
  const f = (n) => {
    const k = (n + h / 60) % 6
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255
  }
  return toHex(f(5), f(3), f(1))
}
