import { useEffect, useState } from 'react'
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
 * İki sabit katmanlı (Slot A & Slot B) ping-pong mekanizmasıyla
 * resimler CSS transition ile kesintisiz ve ipeksi bir şekilde çapraz geçiş yapar.
 */
export default function Backdrop({ images = wallpapers, interval = 6000, blur = 2, dim = 0.5 }) {
  const [state, setState] = useState(() => {
    const initialIdx = (Math.random() * images.length) | 0
    return {
      activeSlot: 'A',
      indexA: initialIdx,
      indexB: pick(images.length, initialIdx),
      opacityA: dim,
      opacityB: 0,
    }
  })

  useEffect(() => {
    if (images.length < 2) return

    const id = setInterval(() => {
      setState((prev) => {
        if (prev.activeSlot === 'A') {
          const nextIndex = pick(images.length, prev.indexA)
          return {
            activeSlot: 'B',
            indexA: prev.indexA,
            indexB: nextIndex,
            opacityA: 0,
            opacityB: dim,
          }
        } else {
          const nextIndex = pick(images.length, prev.indexB)
          return {
            activeSlot: 'A',
            indexA: nextIndex,
            indexB: prev.indexB,
            opacityA: dim,
            opacityB: 0,
          }
        }
      })
    }, interval)

    return () => clearInterval(id)
  }, [images.length, interval])

  if (!images.length) return null

  const urlA = images[state.indexA]?.url
  const urlB = images[state.indexB]?.url

  return (
    <div className="backdrop" aria-hidden="true">
      {/* Katman A */}
      {urlA && (
        <img
          src={urlA}
          alt=""
          decoding="async"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: state.opacityA,
            filter: `blur(${blur}px)`,
            transform: 'scale(1.1)',
            transition: 'opacity 2.5s ease-in-out',
            willChange: 'opacity',
          }}
        />
      )}

      {/* Katman B */}
      {urlB && (
        <img
          src={urlB}
          alt=""
          decoding="async"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: state.opacityB,
            filter: `blur(${blur}px)`,
            transform: 'scale(1.1)',
            transition: 'opacity 2.5s ease-in-out',
            willChange: 'opacity',
          }}
        />
      )}

      <div className="backdrop-veil" />
    </div>
  )
}
