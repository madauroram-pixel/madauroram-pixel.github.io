import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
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

// 3B bolumler agir; sadece acildiklarinda indirilsinler.
const Month5Experience = lazy(() => import('./month5/Month5Experience'))
const RoomPage = lazy(() => import('./room/RoomPage'))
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
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase()
      if (hash.includes('room') || hash.includes('oda')) return 'room'
      if (hash.includes('month5') || hash.includes('5')) return 'month5'
      const search = new URLSearchParams(window.location.search)
      if (search.get('month') === 'room') return 'room'
      if (search.get('month') === 'month5' || search.get('month') === '5') return 'month5'
      const saved = localStorage.getItem('selected_month')
      if (saved === 'month5' || saved === 'month4' || saved === 'room') return saved
    }
    return 'month4'
  })
  const [isMonthModalOpen, setIsMonthModalOpen] = useState(false)

  useEffect(() => {
    // Oda sayfası bu fotoğrafları kullanmıyor; orada 11 MB boşuna inmesin.
    if (currentMonth !== 'room') preloadAllImages()
  }, [currentMonth])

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

  // Scroll to top when switching months and persist choice
  const handleSelectMonth = (monthId) => {
    setCurrentMonth(monthId)
    if (typeof window !== 'undefined') {
      localStorage.setItem('selected_month', monthId)
      window.location.hash = monthId
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      {/* Tam ekran karışım katmanı 3B görüntüyü her karede yeniden işletiyor */}
      {currentMonth !== 'room' && <div className="grain" aria-hidden="true" />}

      {/* Top Floating Month Navigation Bar (odada kendi basligi var) */}
      {currentMonth !== 'room' && (
        <TopBar
          currentMonth={currentMonth}
          onOpenMonthSelector={() => setIsMonthModalOpen(true)}
        />
      )}

      {/* Month Selector Modal */}
      <MonthSelectorModal
        isOpen={isMonthModalOpen}
        onClose={() => setIsMonthModalOpen(false)}
        currentMonth={currentMonth}
        onSelectMonth={handleSelectMonth}
      />

      <AnimatePresence mode="wait">
        {currentMonth === 'room' ? (
          <motion.div
            key="room"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Suspense fallback={<div className="lazy-splash">Odamız yükleniyor...</div>}>
              <RoomPage onOpenMonths={() => setIsMonthModalOpen(true)} />
            </Suspense>
          </motion.div>
        ) : currentMonth === 'month4' ? (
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
            <Suspense fallback={<div className="lazy-splash">Yükleniyor...</div>}>
              <Month5Experience />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
