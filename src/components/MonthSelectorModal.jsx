import { motion, AnimatePresence } from 'framer-motion'
import { sound } from '../lib/sound'
import { getMonth5Img } from '../lib/images'

export default function MonthSelectorModal({ isOpen, onClose, currentMonth, onSelectMonth }) {
  if (!isOpen) return null

  const sakuraBg = getMonth5Img('anime_sakura_garden')
  const chibiMascot = getMonth5Img('anime_chibi_mascot')

  const months = [
    {
      id: 'month4',
      number: '4. Ay',
      title: 'İlk Yolculuk & Labirent',
      description: 'Zaman sayacı, notlar, kalbe giden aşk labirenti, sana yazılan mektup ve çiçekler.',
      badge: 'Başlangıç',
      icon: '💌',
      activeColor: '#e0607e',
      available: true,
    },
    {
      id: 'month5',
      number: '5. Ay',
      title: 'Sakura Bahçesi & Anime Macerası',
      description: 'Japon anime temalı interaktif çiçek toplama mini-oyunu, dilek ağacı ve havai fişek şöleni.',
      badge: 'Yeni! 🌸',
      icon: '⛩️',
      image: sakuraBg || chibiMascot,
      activeColor: '#ff7fa8',
      available: true,
    },
    {
      id: 'room',
      number: 'Odamız',
      title: '3B Odamız & Koridor',
      description:
        'Gerçek odamızın 3 boyutlu maketi. İçinde gezebilir, eşyaları taşıyabilir, gündüz–gece ışığını ve lambaları değiştirebilirsin.',
      badge: 'Yeni! 🏠',
      icon: '🏠',
      activeColor: '#e8b86d',
      available: true,
    },
  ]

  const handleSelect = (m) => {
    if (!m.available) {
      sound.playKoto(1)
      return
    }
    sound.playStar()
    onSelectMonth(m.id)
    onClose()
  }

  return (
    <AnimatePresence>
      <motion.div
        className="month-modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="month-modal-card"
          initial={{ opacity: 0, scale: 0.9, y: 25 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="month-modal-header">
            <div>
              <p className="modal-eyebrow">Birlikte Geçen Zaman</p>
              <h2 className="modal-title">Aylarımız &amp; Anılarımız</h2>
            </div>
            <button className="modal-close-btn" onClick={onClose} aria-label="Kapat">
              ✕
            </button>
          </div>

          <div className="months-grid">
            {months.map((m) => {
              const isCurrent = currentMonth === m.id
              return (
                <motion.div
                  key={m.id}
                  className={`month-card ${isCurrent ? 'current' : ''} ${!m.available ? 'locked' : ''}`}
                  whileHover={m.available ? { scale: 1.02, y: -4 } : {}}
                  whileTap={m.available ? { scale: 0.98 } : {}}
                  onClick={() => handleSelect(m)}
                >
                  <div className="month-card-header">
                    <span className="month-number">{m.number}</span>
                    <span className={`month-status-badge ${isCurrent ? 'active-badge' : ''}`}>
                      {isCurrent ? 'Şu Anki 🌸' : m.badge}
                    </span>
                  </div>

                  <div className="month-card-body">
                    <div className="month-icon-wrap">
                      <span className="month-icon">{m.icon}</span>
                    </div>
                    <div className="month-info">
                      <h3 className="month-name">{m.title}</h3>
                      <p className="month-desc">{m.description}</p>
                    </div>
                  </div>

                  <div className="month-card-action">
                    {m.available ? (
                      <span className="go-btn-text">
                        {isCurrent ? 'Görüntüleniyor' : 'Aya Git →'}
                      </span>
                    ) : (
                      <span className="locked-text">Kilitli 🔒</span>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
