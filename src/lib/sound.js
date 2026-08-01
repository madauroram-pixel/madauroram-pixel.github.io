// Tarayıcının kendi ses motoruyla üretilen efektler - hiç ses dosyası yok.

let ctx = null

const audio = () => {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

/** "Dış!" - havaya atılan tokat sesi (beyaz gürültü + hızlı sönen filtre). */
export function dis(pitch = 1) {
  const ac = audio()
  if (!ac) return
  const dur = 0.18
  const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const t = i / data.length
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3)
  }
  const src = ac.createBufferSource()
  src.buffer = buf

  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(1800 * pitch, ac.currentTime)
  filter.frequency.exponentialRampToValueAtTime(320 * pitch, ac.currentTime + dur)
  filter.Q.value = 1.1

  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.55, ac.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur)

  src.connect(filter).connect(gain).connect(ac.destination)
  src.start()
}

/** İki tokat: "Dış dış!" */
export function disDis() {
  dis(1)
  setTimeout(() => dis(0.82), 190)
}

/** Yumuşak çan - kalbe ulaşınca. */
export function chime(freq = 660, when = 0) {
  const ac = audio()
  if (!ac) return
  const t0 = ac.currentTime + when
  const osc = ac.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, t0)

  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4)

  osc.connect(gain).connect(ac.destination)
  osc.start(t0)
  osc.stop(t0 + 1.5)
}

/** Kalbe varış melodisi. */
export function bloom() {
  ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => chime(f, i * 0.12))
}

/** Yanlış / imkânsız his veren kısa bozuk ses. */
export function glitch() {
  const ac = audio()
  if (!ac) return
  const osc = ac.createOscillator()
  osc.type = 'square'
  osc.frequency.setValueAtTime(180, ac.currentTime)
  osc.frequency.exponentialRampToValueAtTime(70, ac.currentTime + 0.14)

  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.07, ac.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.16)

  osc.connect(gain).connect(ac.destination)
  osc.start()
  osc.stop(ac.currentTime + 0.17)
}
