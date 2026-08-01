import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { wallpapers } from '../lib/images'

const pick = (len, not) => {
  if (len < 2) return 0
  let n
  do {
    n = (Math.random() * len) | 0
  } while (n === not)
  return n
}

/**
 * Bölümün arkasında yavaşça değişen, bulanık fotoğraf katmanı.
 * Fotoğraflar rastgele sırayla geliyor, her açılışta farklı.
 */
export default function Backdrop({ images = wallpapers, interval = 9000, blur = 26, dim = 0.34 }) {
  const [i, setI] = useState(() => (Math.random() * images.length) | 0)

  useEffect(() => {
    if (images.length < 2) return
    const id = setInterval(() => setI((v) => pick(images.length, v)), interval)
    return () => clearInterval(id)
  }, [images.length, interval])

  if (!images.length) return null

  return (
    <div className="backdrop" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.img
          key={images[i].url}
          src={images[i].url}
          alt=""
          // ölçek hep 1'in üstünde kalsın ki bulanıklık kenarlarda boşluk açmasın
          initial={{ opacity: 0, scale: 1.26 }}
          animate={{ opacity: dim, scale: 1.1 }}
          // exit'e kendi süresi verilmezse yavaş scale bitene kadar DOM'da
          // kalır ve fotoğraflar üst üste birikir
          exit={{ opacity: 0, transition: { duration: 2.2 } }}
          transition={{ opacity: { duration: 2.6 }, scale: { duration: 11, ease: 'linear' } }}
          style={{ filter: `blur(${blur}px)` }}
        />
      </AnimatePresence>
      <div className="backdrop-veil" />
    </div>
  )
}
