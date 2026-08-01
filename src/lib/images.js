// Vite, images/ klasöründeki dosyaları build sırasında kendisi kopyalar ve
// isimlendirir. Bu yüzden dosya adlarındaki boşluk / parantez / emoji sorun olmaz.
//
// Not: import.meta.glob'un ikinci argümanı düz bir nesne olmak zorunda,
// değişkene alınamıyor. O yüzden her satırda tekrar yazılı.

const load = (globbed) =>
  Object.entries(globbed)
    .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
    .map(([path, url]) => ({
      url,
      name: path.split('/').pop().replace(/\.[^.]+$/, ''),
    }))

export const flowers = load(
  import.meta.glob('../../images/phone_flowers/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', {
    eager: true,
    query: '?url',
    import: 'default',
  })
)

export const wallpapers = load(
  import.meta.glob('../../images/phone_wallpaper/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', {
    eager: true,
    query: '?url',
    import: 'default',
  })
)

export const carnations = load(
  import.meta.glob('../../images/random_carnation/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', {
    eager: true,
    query: '?url',
    import: 'default',
  })
)

export const quoteImages = load(
  import.meta.glob('../../images/quote_images/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', {
    eager: true,
    query: '?url',
    import: 'default',
  })
)

export function preloadAllImages() {
  const all = [...flowers, ...wallpapers, ...carnations, ...quoteImages]
  all.forEach((item) => {
    const img = new Image()
    img.src = item.url
  })
}
