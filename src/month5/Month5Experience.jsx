import { motion } from 'framer-motion'
import SakuraIsland3D from './SakuraIsland3D'
import { getMonth5Img } from '../lib/images'
import Petals from '../components/Petals'

export default function Month5Experience() {
  const sakuraGardenBg = getMonth5Img('anime_sakura_garden')
  const chibiMascotImg = getMonth5Img('anime_chibi_mascot')

  return (
    <div className="month5-wrapper">
      {/* Anime Background Backdrop */}
      {sakuraGardenBg && (
        <div className="month5-bg">
          <img src={sakuraGardenBg} alt="Sakura Garden" />
          <div className="month5-bg-overlay" />
        </div>
      )}

      {/* Floating Sakura Petals */}
      <Petals count={24} speed={0.4} />

      {/* Hero Welcome Header & Anime Dialogue */}
      <section className="month5-hero">
        <motion.div
          className="anime-dialogue-card"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <div className="chibi-avatar-wrap">
            {chibiMascotImg ? (
              <img src={chibiMascotImg} alt="Ayşen Chibi Mascot" className="chibi-avatar-img" />
            ) : (
              <div className="chibi-fallback">🌸</div>
            )}
            <span className="online-indicator">✨</span>
          </div>

          <div className="dialogue-speech-bubble">
            <div className="speaker-tag">🌸 Ayşen'in Sakura Bahçesi · 5. Ay Masalı</div>
            <p className="dialogue-text">
              “Konnichiwa Ayşen! 🌸 5. Ayımıza hoş geldin! Sana özel hazırladığım bu 3D Sakura Adasında gezinebilir, geleneksel çay evimizi ve sakura ağacını ziyaret edebilir, 5 aya özel saklanmış hatıra taşlarını toplayabilirsin.”
            </p>
          </div>
        </motion.div>
      </section>

      {/* Main 3D Interactive Stage */}
      <main className="month5-main-stage">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <SakuraIsland3D />
        </motion.div>
      </main>
    </div>
  )
}
