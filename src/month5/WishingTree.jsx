import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { sound } from '../lib/sound'
import { getMonth5Img } from '../lib/images'

const EMA_WISHES = [
  {
    id: 1,
    kanji: '愛',
    title: '1. Dilek: Büyüyen Sevgi',
    tag: '5. Ay Kutlaması',
    quote: '5. Ayımız kutlu olsun bir tanem! Birlikte geçirdiğimiz her bir gün, sevgimizi katbekat büyütüyor ve kalbime huzur veriyor.',
    icon: '🌸',
  },
  {
    id: 2,
    kanji: '夢',
    title: '2. Dilek: Masal Gibi Anlar',
    tag: 'Büyülü Hatıralar',
    quote: 'Seninle olmak, en sevdiğin anime sahneleri kadar büyülü, renkli ve huzur dolu. Yanında zamanın nasıl geçtiğini unutuyorum.',
    icon: '✨',
  },
  {
    id: 3,
    kanji: '光',
    title: '3. Dilek: En Parlak Işığım',
    tag: 'Gülüşün',
    quote: 'Gülüşün ve neşen, baharın en güzel kiraz çiçeğinden bile daha tatlı. Sen gülümsediğinde tüm dünyam aydınlanıyor.',
    icon: '☀️',
  },
  {
    id: 4,
    kanji: '絆',
    title: '4. Dilek: Kopmaz Bağımız',
    tag: 'Sonsuz Güven',
    quote: 'Aramızdaki mesafeler ne olursa olsun, kalbimin senin için attığı gerçeği asla değişmeyecek. Her zaman yanındayım.',
    icon: '🎋',
  },
  {
    id: 5,
    kanji: '幸',
    title: '5. Dilek: Geleceğimiz',
    tag: 'Birlikte Yarınlara',
    quote: 'O bahçeli güzel yuvamızda, sabahları sana kahvaltı hazırlayacağımız ve beraber güleceğimiz nice aylara ve yıllara.',
    icon: '🏡',
  },
]

export default function WishingTree({ onComplete }) {
  const [activeWish, setActiveWish] = useState(EMA_WISHES[0])
  const [unlockedIds, setUnlockedIds] = useState([1])

  const emaPlaqueImg = getMonth5Img('anime_ema_wishing')
  const omamoriCharmImg = getMonth5Img('anime_omamori_charm')

  const handleSelectWish = (wish) => {
    sound.playKoto(wish.id + 2)
    setActiveWish(wish)
    if (!unlockedIds.includes(wish.id)) {
      const nextUnlocked = [...unlockedIds, wish.id]
      setUnlockedIds(nextUnlocked)
      if (nextUnlocked.length === EMA_WISHES.length) {
        sound.playFanfare()
      }
    }
  }

  const allRead = unlockedIds.length === EMA_WISHES.length

  return (
    <div className="wishing-tree-container">
      <div className="section-header-wrap">
        <span className="anime-section-badge">⛩️ 2. Bölüm: Dilek Ağacı (Ema)</span>
        <h2 className="anime-section-title">5. Ay Dileklerimiz &amp; Notlarımız</h2>
        <p className="anime-section-sub">
          Dilek ağacına asılmış ahşap Ema levhalarına dokunarak 5. aya özel yazılan her bir notu oku.
        </p>
      </div>

      <div className="ema-shrine-layout">
        {/* Left / Top: Ema Plaques Rail */}
        <div className="ema-plaques-grid">
          {EMA_WISHES.map((w, idx) => {
            const isSelected = activeWish?.id === w.id
            const isRead = unlockedIds.includes(w.id)
            return (
              <motion.button
                key={w.id}
                className={`ema-plaque-card ${isSelected ? 'selected' : ''} ${isRead ? 'read' : ''}`}
                onClick={() => handleSelectWish(w)}
                whileHover={{ scale: 1.05, y: -4 }}
                whileTap={{ scale: 0.95 }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
              >
                <div className="ema-hanger-cord" />
                <div className="ema-kanji-stamp">{w.kanji}</div>
                <div className="ema-card-content">
                  <span className="ema-icon">{w.icon}</span>
                  <span className="ema-label">{w.title}</span>
                  <span className="ema-read-status">{isRead ? '✨ Okundu' : '🌸 Oku'}</span>
                </div>
              </motion.button>
            )
          })}
        </div>

        {/* Right / Bottom: Active Wish Display Paper */}
        <div className="ema-reading-stand">
          <AnimatePresence mode="wait">
            {activeWish && (
              <motion.div
                key={activeWish.id}
                className="ema-scroll-display"
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -15 }}
                transition={{ duration: 0.4 }}
              >
                <div className="scroll-ornament top-ornament">🌸 · ⛩️ · 🌸</div>
                <div className="wish-kanji-big">{activeWish.kanji}</div>
                <span className="wish-tag-pill">{activeWish.tag}</span>
                <h3 className="wish-headline">{activeWish.title}</h3>

                <p className="wish-body-quote">“{activeWish.quote}”</p>

                <div className="wish-footer">
                  <span className="wish-signature">— Ayşen için sevgiyle</span>
                  <span className="wish-stamp">5. AY 🌸</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Advance to Finale Banner */}
      <div className="wishing-action-footer">
        <div className="progress-info">
          <span>Okunan Dilekler: {unlockedIds.length} / {EMA_WISHES.length}</span>
          <div className="wishing-progress-bar">
            <div
              className="wishing-progress-fill"
              style={{ width: `${(unlockedIds.length / EMA_WISHES.length) * 100}%` }}
            />
          </div>
        </div>

        {allRead ? (
          <motion.button
            className="anime-play-btn glowing-btn"
            onClick={() => {
              sound.playFanfare()
              onComplete()
            }}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Gece Festivali &amp; Omikuji Falına Geç 🎆👘
          </motion.button>
        ) : (
          <p className="read-hint-text">
            Tüm 5 dileği okuduğunda Gece Festivali &amp; Fal kutlaması açılacak! 🌸
          </p>
        )}
      </div>
    </div>
  )
}
