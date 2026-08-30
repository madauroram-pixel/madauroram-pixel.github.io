import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { sound } from '../lib/sound'
import { getMonth5Img } from '../lib/images'

export default function OmikujiFestival({ onRestart }) {
  const [fortuneDrawn, setFortuneDrawn] = useState(false)
  const [isShaking, setIsShaking] = useState(false)
  const [fireworksCount, setFireworksCount] = useState(0)

  const nightBg = getMonth5Img('anime_night_festival')
  const omamoriImg = getMonth5Img('anime_omamori_charm')

  const handleDrawFortune = () => {
    if (isShaking) return
    setIsShaking(true)
    sound.playKoto(1)
    sound.playKoto(3)

    setTimeout(() => {
      setIsShaking(false)
      setFortuneDrawn(true)
      sound.playFanfare()
      sound.playStar()
    }, 1200)
  }

  const handleTriggerFireworks = () => {
    setFireworksCount((c) => c + 1)
    sound.playStar()
    sound.playChime()
  }

  return (
    <div className="festival-container">
      {/* Night Festival Backdrop */}
      {nightBg && (
        <div className="festival-bg-backdrop">
          <img src={nightBg} alt="Anime Night Festival" />
          <div className="festival-bg-veil" />
        </div>
      )}

      {/* Floating lanterns / sparkles */}
      <div className="festival-sparks-layer" aria-hidden="true">
        {Array.from({ length: 16 }).map((_, i) => (
          <span
            key={i}
            className="spark-lantern"
            style={{
              left: `${(i * 6.5) % 100}%`,
              animationDelay: `${(i * 0.4) % 4}s`,
              animationDuration: `${4 + (i % 3)}s`,
            }}
          >
            🏮
          </span>
        ))}
      </div>

      <div className="festival-content-wrap">
        <div className="section-header-wrap">
          <span className="anime-section-badge">🎆 3. Bölüm: Gece Festivali &amp; Kutlama</span>
          <h2 className="festival-main-title">5. Ayımız Kutlu Olsun!</h2>
          <p className="festival-main-sub">
            Geleneksel Japon Omikuji aşk falını çek ve gökyüzünü havai fişeklerle aydınlat.
          </p>
        </div>

        <div className="festival-interactive-grid">
          {/* Omikuji Fortune Box */}
          <div className="omikuji-stand">
            <h3 className="omikuji-stand-title">🌸 Aşk &amp; Gelecek Falı (Omikuji)</h3>
            <p className="omikuji-stand-sub">
              Şans kutusunu sallayarak 5. aya özel kader falını öğren.
            </p>

            <div className="omikuji-cylinder-area">
              <motion.div
                className="omikuji-box"
                animate={isShaking ? { rotate: [-10, 10, -10, 10, -5, 5, 0], y: [-5, 5, -5, 5, 0] } : {}}
                transition={{ duration: 1.1 }}
                onClick={handleDrawFortune}
              >
                <div className="box-top-hole">🎋</div>
                <div className="box-kanji">御神籤</div>
                <div className="box-label">Omikuji</div>
              </motion.div>

              {!fortuneDrawn ? (
                <motion.button
                  className="anime-play-btn"
                  onClick={handleDrawFortune}
                  disabled={isShaking}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {isShaking ? 'Kutu Sallanıyor... ✨' : 'Falı Çek 🎋✨'}
                </motion.button>
              ) : (
                <button className="anime-replay-btn" onClick={handleDrawFortune}>
                  Yeniden Fal Çek 🔄
                </button>
              )}
            </div>

            <AnimatePresence>
              {fortuneDrawn && (
                <motion.div
                  className="fortune-result-card"
                  initial={{ opacity: 0, scale: 0.8, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: 'spring', damping: 20 }}
                >
                  <div className="fortune-header">
                    <span className="fortune-kanji-big">大吉</span>
                    <div>
                      <h4 className="fortune-level">DAI-KICHI (En Büyük Şans)</h4>
                      <p className="fortune-meaning">Mükemmel Uyum &amp; Sonsuz Sevgi</p>
                    </div>
                  </div>

                  <div className="fortune-details">
                    <div className="fortune-row">
                      <span className="f-label">🌸 Aşk:</span>
                      <span className="f-val">Birbirinize her geçen gün daha da aşık olacaksınız.</span>
                    </div>
                    <div className="fortune-row">
                      <span className="f-label">🏡 Yuva:</span>
                      <span className="f-val">Huzurlu, neşeli ve bol sarılmalı bir gelecek.</span>
                    </div>
                    <div className="fortune-row">
                      <span className="f-label">🍀 Şanslı Çiçek:</span>
                      <span className="f-val">Kiraz Çiçeği &amp; Karanfil</span>
                    </div>
                    <div className="fortune-row">
                      <span className="f-label">✨ Tavsiye:</span>
                      <span className="f-val">Ayşen'e her fırsatta ne kadar sevildiğini söyle!</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Grand 5th Month Love Scroll Certificate */}
          <div className="love-scroll-stand">
            <div className="anime-love-scroll">
              <div className="scroll-kanji-watermark">愛</div>
              <div className="scroll-badge">🌸 5. Ay Anı Belgesi 🌸</div>
              <h3 className="scroll-title">Ayşen &amp; Ben</h3>
              <p className="scroll-text">
                Birlikte geçirdiğimiz 5 ay boyunca her günümü daha anlamlı, daha renkli kıldın.
                Mesafelerin sadece haritalarda olduğunu, kalplerimizin hep yan yana attığını bir kez daha kanıtladık.
              </p>
              <p className="scroll-highlight">
                Seni çok seviyorum Ayşen. 5. ayımız, nice mutlu aylarımızın ve yıllarımızın en güzel basamaklarından biri olsun.
              </p>

              <div className="scroll-seal-area">
                <div className="anime-seal">
                  <span>永遠の愛</span>
                  <small>5. AY</small>
                </div>
                <div className="scroll-sign">
                  <span>Daima seninle,</span>
                  <strong>— Sevgilin</strong>
                </div>
              </div>
            </div>

            {/* Fireworks Button */}
            <div className="fireworks-action-wrap">
              <motion.button
                className="anime-play-btn glowing-btn"
                onClick={handleTriggerFireworks}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
              >
                Gökyüzüne Havai Fişek Fırlat 🎆✨
              </motion.button>
              <p className="fireworks-count-text">
                {fireworksCount > 0 && `Patlatılan Havai Fişek: ${fireworksCount} 🎆`}
              </p>
            </div>
          </div>
        </div>

        {/* Restart or Go to Month 4 */}
        <div className="festival-bottom-actions">
          <button className="nav-back-button" onClick={onRestart}>
            🌸 Sakura Bahçesini Baştan Gez
          </button>
        </div>
      </div>
    </div>
  )
}
