import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { bloom, chime, glitch } from '../lib/sound'
import { HER_NAME } from '../config'

const S = 11 // tek sayı olmalı ki tam ortası olsun
const C = (S - 1) / 2

const DIRS = {
  n: { dr: -1, dc: 0, opp: 's' },
  s: { dr: 1, dc: 0, opp: 'n' },
  e: { dr: 0, dc: 1, opp: 'w' },
  w: { dr: 0, dc: -1, opp: 'e' },
}

const inside = (r, c) => r >= 0 && c >= 0 && r < S && c < S

function emptyGrid() {
  return Array.from({ length: S }, () =>
    Array.from({ length: S }, () => ({ n: true, e: true, s: true, w: true }))
  )
}

/** Recursive backtracker - her hücreye tek bir yol giden "mükemmel" labirent. */
function generate() {
  const g = emptyGrid()
  const seen = Array.from({ length: S }, () => Array(S).fill(false))
  const stack = [[0, 0]]
  seen[0][0] = true

  while (stack.length) {
    const [r, c] = stack[stack.length - 1]
    const options = Object.keys(DIRS).filter((d) => {
      const nr = r + DIRS[d].dr
      const nc = c + DIRS[d].dc
      return inside(nr, nc) && !seen[nr][nc]
    })

    if (!options.length) {
      stack.pop()
      continue
    }

    const d = options[(Math.random() * options.length) | 0]
    const nr = r + DIRS[d].dr
    const nc = c + DIRS[d].dc
    g[r][c][d] = false
    g[nr][nc][DIRS[d].opp] = false
    seen[nr][nc] = true
    stack.push([nr, nc])
  }
  return g
}

/** Kalbi tamamen duvarla çevir - hiçbir çözüm kalmaz. */
function sealHeart(g) {
  for (const d of Object.keys(DIRS)) {
    g[C][C][d] = true
    const nr = C + DIRS[d].dr
    const nc = C + DIRS[d].dc
    if (inside(nr, nc)) g[nr][nc][DIRS[d].opp] = true
  }
  return g
}

/**
 * Ayşen için: köşeden kalbe doğru dosdoğru bir koridor aç.
 * Labirent yine labirent gibi görünür ama en kısa yol artık bu koridordur.
 */
function carveDirect(g) {
  let r = 0
  let c = 0
  while (r !== C || c !== C) {
    const canDown = r < C
    const canRight = c < C
    const goDown = canDown && (!canRight || Math.random() < 0.5)
    const d = goDown ? 's' : 'e'
    g[r][c][d] = false
    r += DIRS[d].dr
    c += DIRS[d].dc
    g[r][c][DIRS[d].opp] = false
  }
  return g
}

function solve(g, from = [0, 0], to = [C, C]) {
  const prev = new Map()
  const key = (r, c) => `${r},${c}`
  const q = [from]
  const seen = new Set([key(...from)])

  while (q.length) {
    const [r, c] = q.shift()
    if (r === to[0] && c === to[1]) break
    for (const d of Object.keys(DIRS)) {
      if (g[r][c][d]) continue
      const nr = r + DIRS[d].dr
      const nc = c + DIRS[d].dc
      if (!inside(nr, nc) || seen.has(key(nr, nc))) continue
      seen.add(key(nr, nc))
      prev.set(key(nr, nc), [r, c])
      q.push([nr, nc])
    }
  }

  if (!seen.has(key(...to))) return null
  const path = [to]
  let cur = to
  while (key(...cur) !== key(...from)) {
    cur = prev.get(key(...cur))
    if (!cur) return null
    path.unshift(cur)
  }
  return path
}

const STRANGE = [
  'Duvarlar yerinde durmuyor…',
  'Bu yol da kapalıymış.',
  'Bir daha dene. (denemesi bedava)',
  'Hmm. Sanki kalp biraz uzaklaştı.',
  'Bu labirent tuhaf davranıyor.',
  'Çıkış yok gibi… değil mi?',
]

export default function Maze({ onWin }) {
  const [mode, setMode] = useState('idle') // idle | her | other | reveal
  const [grid, setGrid] = useState(() => generate())
  const [pos, setPos] = useState([0, 0])
  const [path, setPath] = useState(null)
  const [trail, setTrail] = useState([])
  const [msg, setMsg] = useState('')
  const [won, setWon] = useState(false)
  const [bumps, setBumps] = useState(0)
  const boardRef = useRef(null)
  const touch = useRef(null)

  // onWin her render'da yeni bir fonksiyon olabilir; ref'te tutmazsak
  // kazanma anı efekti yeniden tetikler ve yürüyüş sonsuz döngüye girer.
  const onWinRef = useRef(onWin)
  useEffect(() => {
    onWinRef.current = onWin
  }, [onWin])

  const reset = useCallback(() => {
    setMode('idle')
    setGrid(generate())
    setPos([0, 0])
    setPath(null)
    setTrail([])
    setMsg('')
    setWon(false)
    setBumps(0)
  }, [])

  // --------------------------------------------------------- "Ayşen" modu
  const startHer = useCallback(() => {
    let g = carveDirect(generate())
    let p = solve(g)
    let guard = 0
    while (!p && guard++ < 40) {
      g = carveDirect(generate())
      p = solve(g)
    }
    setGrid(g)
    setPath(p)
    setPos([0, 0])
    setTrail([[0, 0]])
    setWon(false)
    setMsg('Duvarlar çekiliyor…')
    setMode('her')
  }, [])

  useEffect(() => {
    if (mode !== 'her' || !path) return
    let i = 0
    let alive = true

    const step = () => {
      if (!alive) return
      i += 1
      if (i >= path.length) {
        setWon(true)
        setMsg(`Yol hep sana açıktı, ${HER_NAME}. 💗`)
        bloom()
        onWinRef.current?.()
        return
      }
      setPos(path[i])
      setTrail((t) => [...t, path[i]])
      if (i % 3 === 0) chime(520 + i * 18)
      timer = setTimeout(step, 135)
    }

    let timer = setTimeout(step, 750)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [mode, path])

  // ---------------------------------------------------- "Başkası" modu
  const startOther = useCallback(() => {
    setGrid(sealHeart(generate()))
    setPos([0, 0])
    setPath(null)
    setTrail([])
    setWon(false)
    setBumps(0)
    setMsg('Bir yol bulmayı dene…')
    setMode('other')
  }, [])

  // labirent kendi kendine karışsın
  useEffect(() => {
    if (mode !== 'other') return
    const id = setInterval(() => {
      setGrid(sealHeart(generate()))
      setMsg(STRANGE[(Math.random() * STRANGE.length) | 0])
      glitch()
    }, 2800)
    return () => clearInterval(id)
  }, [mode])

  const move = useCallback(
    (d) => {
      if (mode !== 'other') return
      setPos(([r, c]) => {
        if (grid[r][c][d]) {
          glitch()
          setBumps((b) => b + 1)
          return [r, c]
        }
        const nr = r + DIRS[d].dr
        const nc = c + DIRS[d].dc
        if (!inside(nr, nc)) return [r, c]
        return [nr, nc]
      })
    },
    [grid, mode]
  )

  useEffect(() => {
    if (mode === 'other' && bumps > 0 && bumps % 4 === 0) {
      setMsg('Olmuyor. Gerçekten olmuyor.')
    }
  }, [bumps, mode])

  // klavye
  useEffect(() => {
    if (mode !== 'other') return
    const keys = {
      ArrowUp: 'n',
      ArrowDown: 's',
      ArrowLeft: 'w',
      ArrowRight: 'e',
      w: 'n',
      s: 's',
      a: 'w',
      d: 'e',
    }
    const onKey = (e) => {
      const d = keys[e.key]
      if (!d) return
      e.preventDefault()
      move(d)
    }
    window.addEventListener('keydown', onKey, { passive: false })
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, move])

  // kaydırma (mobil)
  const onTouchStart = (e) => {
    const t = e.touches[0]
    touch.current = [t.clientX, t.clientY]
  }
  const onTouchEnd = (e) => {
    if (!touch.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - touch.current[0]
    const dy = t.clientY - touch.current[1]
    touch.current = null
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'e' : 'w')
    else move(dy > 0 ? 's' : 'n')
  }

  const giveUp = () => {
    setMode('reveal')
    setMsg('')
  }

  // ------------------------------------------------------------- çizim
  const walls = useMemo(() => {
    const lines = []
    for (let r = 0; r < S; r++) {
      for (let c = 0; c < S; c++) {
        const cell = grid[r][c]
        if (cell.n) lines.push([c, r, c + 1, r])
        if (cell.w) lines.push([c, r, c, r + 1])
        if (r === S - 1 && cell.s) lines.push([c, r + 1, c + 1, r + 1])
        if (c === S - 1 && cell.e) lines.push([c + 1, r, c + 1, r + 1])
      }
    }
    return lines
  }, [grid])

  const showBoard = mode !== 'reveal'

  return (
    <div className="maze-wrap">
      <AnimatePresence mode="wait">
        {showBoard ? (
          <motion.div
            key="board"
            className="maze-board"
            ref={boardRef}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
          >
            <svg viewBox={`-0.4 -0.4 ${S + 0.8} ${S + 0.8}`} role="img" aria-label="Labirent">
              <defs>
                <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="0.16" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <radialGradient id="heartGlow">
                  <stop offset="0%" stopColor="#ffd9e2" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#e0607e" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* iz */}
              {trail.map(([r, c], i) => (
                <motion.circle
                  key={`t${i}`}
                  cx={c + 0.5}
                  cy={r + 0.5}
                  r={0.2}
                  fill="#f6c9d4"
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 0.55, scale: 1 }}
                  transition={{ duration: 0.35 }}
                />
              ))}

              {/* duvarlar */}
              <g
                stroke={mode === 'other' ? 'rgba(255,255,255,0.34)' : 'rgba(255,214,224,0.42)'}
                strokeWidth="0.11"
                strokeLinecap="round"
              >
                {walls.map(([x1, y1, x2, y2], i) => {
                  const onPath =
                    mode === 'her' &&
                    trail.some(
                      ([r, c]) =>
                        (x1 === c && y1 === r) ||
                        (x1 === c + 1 && y1 === r) ||
                        (x1 === c && y1 === r + 1)
                    )
                  return (
                    <motion.line
                      key={`w${i}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      initial={false}
                      animate={{ opacity: onPath ? 0.12 : 1 }}
                      transition={{ duration: 0.5 }}
                    />
                  )
                })}
              </g>

              {/* kalp */}
              <motion.g
                animate={
                  mode === 'other'
                    ? { x: [0, 0.12, -0.1, 0], y: [0, -0.1, 0.12, 0], opacity: [1, 0.5, 1] }
                    : { scale: won ? [1, 1.45, 1.15] : [1, 1.08, 1] }
                }
                transition={{
                  duration: mode === 'other' ? 2.4 : 1.6,
                  repeat: won ? 0 : Infinity,
                  ease: 'easeInOut',
                }}
                style={{ originX: '50%', originY: '50%' }}
              >
                <circle cx={C + 0.5} cy={C + 0.5} r={1.5} fill="url(#heartGlow)" />
                <text
                  x={C + 0.5}
                  y={C + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="0.95"
                  filter="url(#glow)"
                >
                  {won ? '🌸' : '💗'}
                </text>
              </motion.g>

              {/* oyuncu */}
              {mode !== 'idle' && (
                <motion.g
                  initial={false}
                  animate={{ x: pos[1], y: pos[0] }}
                  transition={{ type: 'tween', duration: 0.12, ease: 'easeOut' }}
                >
                  <circle
                    cx={0.5}
                    cy={0.5}
                    r={0.27}
                    fill={mode === 'her' ? '#ffe3ea' : '#a8bfa2'}
                    filter="url(#glow)"
                  />
                </motion.g>
              )}
            </svg>
          </motion.div>
        ) : (
          <motion.div
            key="reveal"
            className="maze-board"
            style={{ display: 'grid', placeItems: 'center', padding: '2rem' }}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <p className="lead" style={{ textAlign: 'center' }}>
              Bu labirentin bir çözümü yok. Hiç olmadı.
              <br />
              <br />
              Çünkü kalbime giden yol
              <br />
              <span className="script" style={{ fontSize: '1.6em', color: '#ffd9e2' }}>
                sadece bir kişiye açık.
              </span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="maze-msg">{msg}</p>

      {mode === 'idle' && (
        <div className="choices">
          <button className="choice her" onClick={startHer}>
            {HER_NAME}
          </button>
          <button className="choice other" onClick={startOther}>
            Başka biri
          </button>
        </div>
      )}

      {mode === 'other' && (
        <>
          <div className="dpad">
            <span />
            <button onClick={() => move('n')} aria-label="Yukarı">
              ↑
            </button>
            <span />
            <button onClick={() => move('w')} aria-label="Sol">
              ←
            </button>
            <button onClick={() => move('s')} aria-label="Aşağı">
              ↓
            </button>
            <button onClick={() => move('e')} aria-label="Sağ">
              →
            </button>
          </div>
          <button className="tiny-link" onClick={giveUp}>
            pes ediyorum
          </button>
        </>
      )}

      {mode === 'reveal' && (
        <div className="choices">
          <button className="choice her" onClick={startHer}>
            Peki ya {HER_NAME}?
          </button>
        </div>
      )}

      {mode === 'her' && won && (
        <button className="tiny-link" onClick={reset}>
          baştan
        </button>
      )}
    </div>
  )
}
