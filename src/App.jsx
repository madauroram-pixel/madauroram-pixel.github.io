import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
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
import TopBar from './components/TopBar'
import MonthSelectorModal from './components/MonthSelectorModal'
import Month5Experience from './month5/Month5Experience'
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
  const [currentMonth, setCurrentMonth] = useState('month4')
  const [isMonthModalOpen, setIsMonthModalOpen] = useState(false)

  useEffect(() => {
    preloadAllImages()
  }, [])

  const go = useCallback((i) => {
    const el = document.getElementById(CHAPTERS[i].id)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  useEffect(() => {
    if (currentMonth !== 'month4') return

    const sections = CHAPTERS.map((c) => document.getElementById(c.id)).filter(Boolean)
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          const i = CHAPTERS.findIndex((c) => c.id === e.target.id)
          if (i !== -1) setActive(i)
        })
      },
      { root: null, threshold: 0.3 }
    )
    sections.forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [currentMonth])

  // Scroll to top when switching months
  const handleSelectMonth = (monthId) => {
    setCurrentMonth(monthId)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <div className="grain" aria-hidden="true" />

      {/* Top Floating Month Navigation Bar */}
      <TopBar
        currentMonth={currentMonth}
        onOpenMonthSelector={() => setIsMonthModalOpen(true)}
      />

      {/* Month Selector Modal */}
      <MonthSelectorModal
        isOpen={isMonthModalOpen}
        onClose={() => setIsMonthModalOpen(false)}
        currentMonth={currentMonth}
        onSelectMonth={handleSelectMonth}
      />

      <AnimatePresence mode="wait">
        {currentMonth === 'month4' ? (
          <motion.div
            key="month4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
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
          </motion.div>
        ) : (
          <motion.div
            key="month5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Month5Experience />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
