import { motion } from 'framer-motion'
import { sound } from '../lib/sound'
import { useState } from 'react'

export default function TopBar({ currentMonth, onOpenMonthSelector }) {
  const [muted, setMuted] = useState(sound.muted)

  const handleToggleSound = () => {
    const isMuted = sound.toggleMute()
    setMuted(isMuted)
    if (!isMuted) {
      sound.playChime()
    }
  }

  const monthLabel = currentMonth === 'month5' ? '5. Ay · Sakura' : '4. Ay · Başlangıç'

  return (
    <header className="top-nav-bar" role="banner">
      <div className="top-nav-content">
        <motion.div 
          className="brand-badge"
          initial={{ opacity: 0, x: -15 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
        >
          <span className="brand-dot">🌸</span>
          <span className="brand-title">Ayşen</span>
          <span className="brand-divider">/</span>
          <span className="month-pill-tag">{monthLabel}</span>
        </motion.div>

        <div className="top-nav-actions">
          <button
            className="sound-toggle-btn"
            onClick={handleToggleSound}
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
          >
            {muted ? '🔇' : '🎵'}
          </button>

          <motion.button
            className="months-switch-btn"
            onClick={() => {
              sound.playKoto(3)
              onOpenMonthSelector()
            }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <span className="btn-icon">✨</span>
            <span className="btn-text">Aylar</span>
            <span className="btn-sparkle">🌸</span>
          </motion.button>
        </div>
      </div>
    </header>
  )
}
