import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Carnation,
  Counter,
  Finale,
  Gallery,
  Letter,
  MazeChapter,
  Notes,
  Opening,
  Quotes,
} from './chapters'
import Rail from './components/Rail'
import { preloadAllImages } from './lib/images'

const CHAPTERS = [
  { id: 'acilis', label: 'Açılış' },
  { id: 'sayac', label: 'Sayaç' },
  { id: 'cicekler', label: 'Çiçekler' },
  { id: 'notlar', label: 'Notlar' },
  { id: 'labirent', label: 'Labirent' },
  { id: 'alintilar', label: 'Panondan' },
  { id: 'mektup', label: 'Mektup' },
  { id: 'karanfil', label: 'Karanfil' },
  { id: 'final', label: 'Final' },
]

export default function App() {
  const deck = useRef(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    preloadAllImages()
  }, [])

  const go = useCallback((i) => {
    const el = document.getElementById(CHAPTERS[i].id)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  useEffect(() => {
    const sections = CHAPTERS.map((c) => document.getElementById(c.id)).filter(Boolean)
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          const i = CHAPTERS.findIndex((c) => c.id === e.target.id)
          if (i !== -1) setActive(i)
        })
      },
      { root: deck.current, threshold: 0.3 }
    )
    sections.forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [])

  return (
    <>
      <div className="grain" aria-hidden="true" />
      <Rail chapters={CHAPTERS} active={active} onGo={go} />
      <main className="deck" ref={deck}>
        <Opening onStart={() => go(1)} />
        <Counter />
        <Gallery />
        <Notes />
        <MazeChapter />
        <Quotes />
        <Letter />
        <Carnation />
        <Finale />
      </main>
    </>
  )
}
