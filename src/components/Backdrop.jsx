import { useEffect, useRef, useState } from 'react'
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
 * İki katmanlı (Base & Fade) yapıyla her zaman altta bir resim kalır,
 * yeni resim üstte yumuşakça belirir ve hiçbir zaman boşluk/siyahlık oluşmaz.
 */
export default function Backdrop({ images = wallpapers, interval = 5000, blur = 2, dim = 0.5 }) {
  const [currIndex, setCurrIndex] = useState(() => (Math.random() * images.length) | 0)
  const [prevIndex, setPrevIndex] = useState(currIndex)
  const [isFading, setIsFading] = useState(false)
  const timeoutRef = useRef(null)

  useEffect(() => {
    if (images.length < 2) return
    const id = setInterval(() => {
      setCurrIndex((oldIndex) => {
        const nextIndex = pick(images.length, oldIndex)
        setPrevIndex(oldIndex)
        setIsFading(false)

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setIsFading(true)
          })
        })

        clearTimeout(timeoutRef.current)
        timeoutRef.current = setTimeout(() => {
          setPrevIndex(nextIndex)
          setIsFading(false)
        }, 2300)

        return nextIndex
      })
    }, interval)

    return () => {
      clearInterval(id)
      clearTimeout(timeoutRef.current)
    }
  }, [images.length, interval])

  if (!images.length) return null

  const prevUrl = images[prevIndex]?.url
  const currUrl = images[currIndex]?.url

  return (
    <div className="backdrop" aria-hidden="true">
      {/* Taban Katmanı: Eski resim tam opaklıkta altta sabit kalır */}
      {prevUrl && (
        <img
          src={prevUrl}
          alt=""
          decoding="async"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: dim,
            filter: `blur(${blur}px)`,
            transform: 'scale(1.1)',
          }}
        />
      )}

      {/* Geçiş Katmanı: Yeni resim üstte 0'dan 'dim' opaklığına yumuşakça geçer */}
      {currUrl && currIndex !== prevIndex && (
        <img
          src={currUrl}
          alt=""
          decoding="async"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: isFading ? dim : 0,
            filter: `blur(${blur}px)`,
            transform: 'scale(1.1)',
            transition: 'opacity 2.2s ease-in-out',
            willChange: 'opacity',
          }}
        />
      )}

      <div className="backdrop-veil" />
    </div>
  )
}
