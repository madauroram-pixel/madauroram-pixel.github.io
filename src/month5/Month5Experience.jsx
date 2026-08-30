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



      {/* Main 3D Interactive Stage */}
      <main className="month5-main-stage">
        <SakuraIsland3D />
      </main>
    </div>
  )
}
