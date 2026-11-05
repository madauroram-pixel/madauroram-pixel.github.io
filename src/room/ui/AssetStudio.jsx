// ---------------------------------------------------------------------------
// Stüdyo: 3B model içe aktarma + fotoğraftan eşya üretme.
//
// images/room/ klasörüne atılan fotoğraflar burada kendiliğinden görünür.
// İçe aktarılan her şey tarayıcıda saklanır; "Düzenler" sekmesinden dışa
// aktarılan .zip dosyasının içine de girer.
// ---------------------------------------------------------------------------
import { useMemo, useRef, useState } from 'react'
import { imageUrl, storeImage } from '../lib/assetStore'
import { MODEL_ACCEPT } from '../lib/modelLoader'
import { newId } from '../lib/store'
import { Slider } from './Panels'

const repoImages = Object.entries(
  import.meta.glob('../../../images/room/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', {
    eager: true,
    query: '?url',
    import: 'default',
  })
).map(([path, url]) => ({ url, name: path.split('/').pop().replace(/\.[^.]+$/, '') }))

const TEMPLATES = [
  { key: 'photoPanel', label: 'Tablo / poster', icon: '🖼️', wall: true },
  { key: 'photoBox', label: 'Dolap / kutu', icon: '🧊' },
  { key: 'photoSoft', label: 'Koltuk / yatak', icon: '🛋️' },
  { key: 'photoTable', label: 'Masa / tezgah', icon: '🪵' },
]

export default function AssetStudio({ custom, busy, onImportModels, onSaveCustom, onDeleteCustom, onAdd }) {
  const modelRef = useRef(null)
  const fileRef = useRef(null)
  const [img, setImg] = useState(null) // { ref, preview, name }
  const [name, setName] = useState('')
  const [template, setTemplate] = useState('photoPanel')
  const [size, setSize] = useState({ w: 0.7, h: 0.5, d: 0.05 })
  const [color, setColor] = useState('#cfc6b6')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  const tpl = useMemo(() => TEMPLATES.find((t) => t.key === template), [template])

  const params = {
    w: size.w,
    h: size.h,
    d: size.d,
    image: img?.ref,
    color,
    frame: template === 'photoPanel' ? '#3a2a20' : undefined,
  }

  const usePhoto = async (source, label) => {
    setWorking(true)
    setError('')
    try {
      const r = await storeImage(source, label)
      setImg({ ref: r.ref, preview: await imageUrl(r.ref.slice(6)), name: label })
      if (!name) setName(label)
      if (r.width && r.height) {
        setSize((s) => ({ ...s, h: Math.round(((s.w * r.height) / r.width) * 100) / 100 }))
      }
    } catch (e) {
      setError('Fotoğraf okunamadı: ' + (e?.message || e))
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="rm-stack">
      <h4>3B model yükle</h4>
      <p className="rm-note">
        GLB, glTF, OBJ, FBX, STL, PLY, DAE, 3MF, 3DS, USDZ, WRL, AMF, KMZ ya da
        bunların .zip hali. glTF / OBJ için .bin, .mtl ve dokuları birlikte seç.
        Dosyayı sayfanın üstüne sürükleyip bırakabilirsin de.
      </p>
      <button className="rm-btn primary wide" disabled={busy} onClick={() => modelRef.current?.click()}>
        {busy ? 'Model okunuyor...' : 'Model dosyası seç'}
      </button>
      <input
        ref={modelRef}
        data-testid="model-input"
        type="file"
        multiple
        accept={MODEL_ACCEPT}
        hidden
        onChange={(e) => {
          const files = [...(e.target.files || [])]
          e.target.value = ''
          if (files.length) onImportModels(files)
        }}
      />

      <h4>Fotoğraftan eşya</h4>
      <div className="rm-row">
        <button className="rm-btn wide" onClick={() => fileRef.current?.click()} disabled={working}>
          {working ? 'İşleniyor...' : 'Fotoğraf seç'}
        </button>
        {img && (
          <button className="rm-btn small" onClick={() => setImg(null)}>
            Kaldır
          </button>
        )}
      </div>
      <input
        ref={fileRef}
        data-testid="photo-input"
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) usePhoto(f, f.name.replace(/\.[^.]+$/, ''))
        }}
      />
      {repoImages.length > 0 && (
        <>
          <p className="rm-note small">images/room/ klasöründen:</p>
          <div className="rm-thumbs">
            {repoImages.map((r) => (
              <button
                key={r.url}
                className={'rm-thumb' + (img?.name === r.name ? ' on' : '')}
                onClick={() => usePhoto(r.url, r.name)}
              >
                <img src={r.url} alt={r.name} />
              </button>
            ))}
          </div>
        </>
      )}
      {img && (
        <div className="rm-preview">
          <img src={img.preview} alt="seçilen" />
        </div>
      )}
      {error && <p className="rm-note bad">{error}</p>}

      <div className="rm-grid">
        {TEMPLATES.map((t) => (
          <button
            key={t.key}
            className={'rm-tile' + (template === t.key ? ' on' : '')}
            onClick={() => setTemplate(t.key)}
          >
            <span className="rm-tile-ico">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <Slider label="Genişlik" value={size.w} min={0.05} max={3} onChange={(w) => setSize((s) => ({ ...s, w }))} />
      <Slider label="Yükseklik" value={size.h} min={0.03} max={2.6} onChange={(h) => setSize((s) => ({ ...s, h }))} />
      {template !== 'photoPanel' && (
        <Slider label="Derinlik" value={size.d} min={0.03} max={1.6} onChange={(d) => setSize((s) => ({ ...s, d }))} />
      )}
      <label className="rm-field rm-color">
        <span>Gövde rengi</span>
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
      </label>
      <input
        className="rm-input"
        value={name}
        placeholder="İsim, örnek: Annemin dolabı"
        onChange={(e) => setName(e.target.value)}
      />

      <div className="rm-row">
        <button className="rm-btn primary wide" onClick={() => onAdd(template, params, name || tpl.label)}>
          Sahneye ekle
        </button>
        <button
          className="rm-btn wide"
          onClick={() =>
            onSaveCustom({ id: newId('custom'), name: name || tpl.label, template, params })
          }
        >
          Kütüphaneye kaydet
        </button>
      </div>
      {tpl?.wall && (
        <p className="rm-note small">
          Tablo duvara asılır: ekledikten sonra "Eşyalar" sekmesinden yüksekliğini ve
          dönüşünü ayarla.
        </p>
      )}

      {custom.length > 0 && (
        <>
          <h4>Kütüphanen</h4>
          {custom.map((c) => (
            <div key={c.id} className="rm-item static">
              <span className="rm-item-ico">{c.template === 'importedModel' ? '🧩' : '🖼️'}</span>
              <span className="rm-item-name">{c.name}</span>
              <button className="rm-btn small" onClick={() => onAdd(c.template, c.params, c.name)}>
                Ekle
              </button>
              <button className="rm-x" onClick={() => onDeleteCustom(c.id)}>
                ✕
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
