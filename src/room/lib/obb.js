// ---------------------------------------------------------------------------
// Döndürülmüş dikdörtgenler: { cx, cz, hx, hz, rot }. Yerel x ekseni dünyada
// (cos rot, -sin rot), z ekseni (sin rot, cos rot) yönünde.
// ---------------------------------------------------------------------------

// İki dikdörtgen ne kadar iç içe? (0 = değmiyor)
export function obbDepth(a, b) {
  const axes = []
  ;[a.rot, b.rot].forEach((t) => {
    axes.push([Math.cos(t), -Math.sin(t)], [Math.sin(t), Math.cos(t)])
  })
  const ext = (o, [ux, uz]) => {
    const c = Math.cos(o.rot)
    const s = Math.sin(o.rot)
    return o.hx * Math.abs(c * ux - s * uz) + o.hz * Math.abs(s * ux + c * uz)
  }
  let min = Infinity
  axes.forEach((u) => {
    const dist = Math.abs((b.cx - a.cx) * u[0] + (b.cz - a.cz) * u[1])
    min = Math.min(min, ext(a, u) + ext(b, u) - dist)
  })
  return Math.max(0, min)
}

// Noktanın dikdörtgene uzaklığı (içerideyse eksi)
export function boxDistance(f, x, z) {
  const c = Math.cos(f.rot)
  const s = Math.sin(f.rot)
  const dx = x - f.cx
  const dz = z - f.cz
  const lx = Math.abs(dx * c - dz * s) - f.hx
  const lz = Math.abs(dx * s + dz * c) - f.hz
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) || Math.max(lx, lz)
}
