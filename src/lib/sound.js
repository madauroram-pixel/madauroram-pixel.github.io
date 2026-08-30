// Web Audio API procedural sound synthesizer for Japanese anime game vibes

let audioCtx = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (AudioContextClass) {
      audioCtx = new AudioContextClass()
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume()
  }
  return audioCtx
}

// Japanese Insen & Hirajoshi pentatonic scale frequencies (Hz)
const PENTATONIC = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
]

class SoundEngine {
  constructor() {
    this.muted = false
  }

  setMuted(val) {
    this.muted = val
  }

  toggleMute() {
    this.muted = !this.muted
    return this.muted
  }

  // Plucked Koto note sound
  playKoto(freqIndex = 0) {
    if (this.muted) return
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    const freq = PENTATONIC[freqIndex % PENTATONIC.length]
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, now)

    // Gentle pluck envelope
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + 0.85)
  }

  // Sparkling catch sound
  playCatch() {
    if (this.muted) return
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    const baseFreq = 587.33 // D5
    osc.frequency.setValueAtTime(baseFreq, now)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.15)

    gain.gain.setValueAtTime(0.15, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + 0.26)
  }

  // Star / Big item chime sound
  playStar() {
    if (this.muted) return
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const notes = [659.25, 783.99, 1046.5, 1318.51] // E5, G5, C6, E6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + i * 0.06)

      gain.gain.setValueAtTime(0, now + i * 0.06)
      gain.gain.linearRampToValueAtTime(0.14, now + i * 0.06 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.6)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now + i * 0.06)
      osc.stop(now + i * 0.06 + 0.65)
    })
  }

  // Japanese Wind Chime (Furin)
  playChime() {
    if (this.muted) return
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const freqs = [1760, 2093, 2637]
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + i * 0.04)

      gain.gain.setValueAtTime(0.08, now + i * 0.04)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 1.2)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now + i * 0.04)
      osc.stop(now + i * 0.04 + 1.25)
    })
  }

  // Memory unlock / quest complete fanfare
  playFanfare() {
    if (this.muted) return
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const melody = [
      { f: 523.25, d: 0.15 },
      { f: 659.25, d: 0.15 },
      { f: 783.99, d: 0.15 },
      { f: 880.0, d: 0.2 },
      { f: 1046.5, d: 0.4 },
    ]

    let time = now
    melody.forEach(({ f, d }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, time)

      gain.gain.setValueAtTime(0, time)
      gain.gain.linearRampToValueAtTime(0.18, time + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, time + d + 0.3)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(time)
      osc.stop(time + d + 0.35)
      time += d
    })
  }

  // Crystal discovery shimmer (glowing pentatonic chord)
  playCrystalShimmer(index = 0) {
    if (this.muted) return
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const chord = [
      PENTATONIC[index % PENTATONIC.length],
      PENTATONIC[(index + 2) % PENTATONIC.length],
      PENTATONIC[(index + 4) % PENTATONIC.length],
      PENTATONIC[(index + 7) % PENTATONIC.length] || 1046.5,
    ]

    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + i * 0.08)

      gain.gain.setValueAtTime(0, now + i * 0.08)
      gain.gain.linearRampToValueAtTime(0.12, now + i * 0.08 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.9)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now + i * 0.08)
      osc.stop(now + i * 0.08 + 0.95)
    })
  }

  // Soft step chime
  playStepChime() {
    if (this.muted) return
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(440 + Math.random() * 80, now)

    gain.gain.setValueAtTime(0.015, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + 0.09)
  }
}

export const sound = new SoundEngine()
