import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Petals from './components/Petals'
import Maze from './components/Maze'
import { carnations, flowers, quoteImages, wallpapers } from './lib/images'
import { CARNATION_LINES, HER_QUOTES, LETTER, LETTER_CLOSING, NOTES, VERSES } from './data/content'
import { HER_NAME, MONTHS, START_DATE } from './config'
import { disDis } from './lib/sound'

const fadeUp = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0 },
}

/** Görünür olunca içeriğini yumuşakça getiren sarmalayıcı. */
function Reveal({ children, delay = 0, className, style }) {
  return (
    <motion.div
      className={className}
      style={style}
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.75, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

function Cue({ text = 'kaydır' }) {
  return (
    <div className="scroll-cue">
      <span>{text}</span>
      <motion.span
        className="line"
        animate={{ scaleY: [0.4, 1, 0.4], opacity: [0.3, 1, 0.3] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originY: 0 }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ 1 */

export function Opening({ onStart }) {
  return (
    <section className="chapter opening" id="acilis">
      <Petals count={30} />
      <Reveal>
        <p className="eyebrow">4 Ay · Küçük bir sürpriz</p>
      </Reveal>
      <motion.h1
        className="huge"
        initial={{ opacity: 0, scale: 0.92, filter: 'blur(10px)' }}
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
      >
        {HER_NAME}
      </motion.h1>
      <Reveal delay={0.5}>
        <p className="sub">
          Elimde çiçek yoktu, o yüzden bir tane büyüttüm.
          <br />
          Burada solmuyorlar.
        </p>
      </Reveal>
      <Reveal delay={0.9}>
        <button className="pill" onClick={onStart}>
          Aç
        </button>
      </Reveal>
      <Cue />
    </section>
  )
}

/* ------------------------------------------------------------------ 2 */

function useElapsed() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  return useMemo(() => {
    const ms = Math.max(0, now - START_DATE.getTime())
    const s = Math.floor(ms / 1000)
    return {
      days: Math.floor(s / 86400),
      hours: Math.floor(s / 3600) % 24,
      minutes: Math.floor(s / 60) % 60,
      seconds: s % 60,
    }
  }, [now])
}

export function Counter() {
  const t = useElapsed()
  const bg = wallpapers[0]

  return (
    <section className="chapter counter" id="sayac">
      {bg && (
        <div className="bg">
          <img src={bg.url} alt="" />
        </div>
      )}
      <Petals count={14} speed={0.6} />
      <Reveal>
        <p className="eyebrow">Bugüne kadar</p>
        <h2 className="title">
          <span className="script" style={{ color: '#ffd9e2' }}>
            {MONTHS} ay
          </span>{' '}
          oldu
        </h2>
      </Reveal>

      <Reveal delay={0.2}>
        <div className="clock">
          {[
            [t.days, 'gün'],
            [t.hours, 'saat'],
            [t.minutes, 'dakika'],
            [t.seconds, 'saniye'],
          ].map(([n, l]) => (
            <div className="unit" key={l}>
              <div className="n">{String(n).padStart(2, '0')}</div>
              <div className="l">{l}</div>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal delay={0.35}>
        <p className="lead" style={{ margin: '0 auto' }}>
          …ve sayaç durmuyor. Bundan sonrası da var: aylar, yıllar, bir sürü sabah.
        </p>
      </Reveal>
      <Cue />
    </section>
  )
}

/* ------------------------------------------------------------------ 3 */

export function Gallery() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % VERSES.length), 5200)
    return () => clearInterval(id)
  }, [])

  return (
    <section className="chapter gallery" id="cicekler">
      <Reveal>
        <p className="eyebrow">Sana bir demet</p>
        <h2 className="title" style={{ textAlign: 'center' }}>
          Çiçekler
        </h2>
      </Reveal>

      <Reveal delay={0.15} style={{ width: '100%' }}>
        <div className="strip">
          {flowers.map((f, idx) => (
            <motion.figure
              key={f.url}
              className="frame"
              style={{ margin: 0 }}
              initial={{ opacity: 0, y: 30, rotate: idx % 2 ? 2 : -2 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: Math.min(idx * 0.05, 0.5) }}
            >
              <img src={f.url} alt="" loading="lazy" />
            </motion.figure>
          ))}
        </div>
      </Reveal>

      <div className="verse">
        <AnimatePresence mode="wait">
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.7 }}
          >
            {VERSES[i]}
          </motion.span>
        </AnimatePresence>
      </div>
      <Cue />
    </section>
  )
}

/* ------------------------------------------------------------------ 4 */

export function Wallpapers() {
  return (
    <section className="chapter walls" id="duvar-kagitlari">
      <Reveal>
        <p className="eyebrow">Telefonun için</p>
        <h2 className="title" style={{ textAlign: 'center' }}>
          Duvar kağıtları
        </h2>
        <p className="lead" style={{ margin: '0.9rem auto 1.4rem', textAlign: 'center' }}>
          Beğendiğine dokun, indir. Ekranına bakınca aklına ben geleyim.
        </p>
      </Reveal>

      <div className="wall-grid">
        {wallpapers.map((w, i) => (
          <motion.div
            className="wall"
            key={w.url}
            initial={{ opacity: 0, scale: 0.94 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: Math.min(i * 0.04, 0.4) }}
          >
            <img src={w.url} alt="" loading="lazy" />
            <a href={w.url} download={`aysen-${i + 1}.jpg`}>
              indir
            </a>
          </motion.div>
        ))}
      </div>
      <Cue />
    </section>
  )
}

/* ------------------------------------------------------------------ 5 */

export function Notes() {
  return (
    <section className="chapter notes" id="notlar">
      <Reveal>
        <p className="eyebrow">Sürekli söylediklerim</p>
        <h2 className="title" style={{ textAlign: 'center' }}>
          Küçük notlar
        </h2>
      </Reveal>

      <div className="note-grid">
        {NOTES.map((n, i) => (
          <motion.div
            key={n.text}
            className={`note${n.sound ? ' sound' : ''}`}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: Math.min(i * 0.06, 0.5) }}
            whileTap={n.sound ? { scale: 0.96, rotate: -2 } : undefined}
            onClick={n.sound ? () => disDis() : undefined}
            role={n.sound ? 'button' : undefined}
            tabIndex={n.sound ? 0 : undefined}
            onKeyDown={n.sound ? (e) => e.key === 'Enter' && disDis() : undefined}
          >
            <div className="emoji">{n.emoji}</div>
            <p className="text">{n.text}</p>
            <div className="hint">{n.hint}</div>
            {n.sound && <span className="tap">sesi aç, dokun</span>}
          </motion.div>
        ))}
      </div>
      <Cue />
    </section>
  )
}

/* ------------------------------------------------------------------ 6 */

export function MazeChapter() {
  const [burst, setBurst] = useState(0)

  return (
    <section className="chapter maze-ch" id="labirent">
      <Petals count={10} burst={burst} speed={0.5} />
      <Reveal>
        <p className="eyebrow">Küçük bir oyun</p>
        <h2 className="title" style={{ textAlign: 'center', marginBottom: '0.4rem' }}>
          Kalbe giden yol
        </h2>
        <p className="lead" style={{ margin: '0 auto 1.2rem', textAlign: 'center' }}>
          Ortadaki kalbe ulaşmaya çalış. Önce kim olduğunu seç.
        </p>
      </Reveal>

      <Maze onWin={() => setBurst((b) => b + 1)} />
      <Cue />
    </section>
  )
}

/* ------------------------------------------------------------------ 7 */

export function Quotes() {
  return (
    <section className="chapter quotes" id="alintilar">
      <Reveal>
        <p className="eyebrow">Senin kaydettiklerin</p>
        <h2 className="title" style={{ textAlign: 'center' }}>
          Panondan
        </h2>
      </Reveal>

      <div className="quote-rail">
        {quoteImages.map((q, i) => (
          <motion.figure
            key={q.url}
            className="quote-card"
            style={{ margin: 0 }}
            initial={{ opacity: 0, y: 26, rotate: i % 2 ? 1.5 : -1.5 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: Math.min(i * 0.07, 0.5) }}
          >
            <img src={q.url} alt="" loading="lazy" />
          </motion.figure>
        ))}
      </div>

      <Reveal delay={0.2}>
        {HER_QUOTES.map((q) => (
          <p className="her-quote" key={q}>
            “{q}”
          </p>
        ))}
        <p className="lead" style={{ margin: '1rem auto 0', textAlign: 'center' }}>
          Bunlara ben de inanıyorum. Sen yapabilirsin, ve yapacaksın.
        </p>
      </Reveal>
      <Cue />
    </section>
  )
}

/* ------------------------------------------------------------------ 8 */

export function Letter() {
  const [open, setOpen] = useState(false)

  return (
    <section className="chapter letter-ch" id="mektup">
      <Petals count={12} speed={0.5} />
      <AnimatePresence mode="wait">
        {!open ? (
          <motion.div
            key="env"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.7 }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.4rem' }}
          >
            <p className="eyebrow" style={{ color: 'var(--cream)' }}>
              Sana bir mektup yazdım
            </p>
            <motion.button
              className="envelope"
              onClick={() => setOpen(true)}
              aria-label="Mektubu aç"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            >
              <span className="seal">💌</span>
            </motion.button>
            <span className="tiny-link" style={{ color: 'var(--cream)' }}>
              açmak için dokun
            </span>
          </motion.div>
        ) : (
          <motion.article
            key="paper"
            className="paper"
            initial={{ opacity: 0, y: 40, rotateX: -8 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            <p
              className="script"
              style={{ fontSize: '1.9rem', color: 'var(--deep-rose)', marginBottom: '1.2rem' }}
            >
              {HER_NAME},
            </p>
            {LETTER.map((line, i) => (
              <motion.p
                key={i}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.35 + i * 0.55 }}
              >
                {line}
              </motion.p>
            ))}
            <motion.p
              className="closing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.2, delay: 0.35 + LETTER.length * 0.55 }}
            >
              {LETTER_CLOSING}
            </motion.p>
            <motion.p
              className="sign"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.8 + LETTER.length * 0.55 }}
            >
              — ben
            </motion.p>
          </motion.article>
        )}
      </AnimatePresence>
      <Cue />
    </section>
  )
}

/* ------------------------------------------------------------------ 9 */

export function Carnation() {
  return (
    <section className="chapter carn" id="karanfil">
      <Petals count={18} />
      <Reveal>
        <p className="eyebrow">Senin çiçeğin</p>
        <h2 className="title">
          <span className="script">Karanfil</span>
        </h2>
      </Reveal>

      <div className="carn-stage">
        {carnations.map((c, i) => (
          <motion.div
            key={c.url}
            className="petal-img"
            initial={{ opacity: 0, scale: 0.7, rotate: -8 }}
            whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{
              duration: 0.7,
              delay: Math.min(i * 0.07, 0.7),
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <img src={c.url} alt="" loading="lazy" />
          </motion.div>
        ))}
      </div>

      <Reveal delay={0.2}>
        {CARNATION_LINES.map((l) => (
          <p className="lead" key={l} style={{ margin: '0 auto 0.3rem', textAlign: 'center' }}>
            {l}
          </p>
        ))}
      </Reveal>
      <Cue />
    </section>
  )
}

/* ----------------------------------------------------------------- 10 */

export function Finale() {
  const [burst, setBurst] = useState(0)

  return (
    <section className="chapter finale" id="final">
      <Petals count={26} burst={burst} />
      <Reveal>
        <p className="eyebrow">Ve son olarak</p>
        <h2 className="big">
          Seni çok
          <br />
          seviyorum
        </h2>
        <p className="lead" style={{ margin: '1.2rem auto 0', textAlign: 'center' }}>
          {HER_NAME}, sen benim her şeyimsin. Ne yazık ki artık benden kaçamazsın
          muahahahaha.
        </p>
      </Reveal>

      <Reveal delay={0.25}>
        <button className="hearts-btn" onClick={() => setBurst((b) => b + 1)}>
          bana bir daha söyle
        </button>
        <p className="foot">4 ay · daha çok var</p>
      </Reveal>
    </section>
  )
}
