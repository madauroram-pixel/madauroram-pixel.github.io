// ---------------------------------------------------------------------------
// Düzenler sekmesi: kaydet, yükle, dışa/içe aktar, repodaki hazır düzenler.
// ---------------------------------------------------------------------------
import { useRef, useState } from 'react'
import {
  REPO_LIMIT_BYTES,
  REPO_WARN_BYTES,
  deleteSave,
  downloadBlob,
  exportConfig,
  importConfigFile,
  listSaves,
  loadRepoConfig,
  renameSave,
  repoConfigs,
  saveConfig,
} from '../lib/configs'
import { Switch } from './Panels'

const mb = (n) =>
  n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'
const dateText = (iso) => {
  if (!iso || iso.startsWith('1970')) return ''
  try {
    return new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
  } catch (e) {
    return ''
  }
}

export default function ConfigPanel({
  takeSnapshot,
  takeThumb,
  currentName,
  onApply,
  onReset,
  onScreenshot,
  notify,
}) {
  const fileRef = useRef(null)
  const [saves, setSaves] = useState(listSaves)
  const [name, setName] = useState(currentName || '')
  const [activeId, setActiveId] = useState(null)
  const [includeLibrary, setIncludeLibrary] = useState(false)
  const [busy, setBusy] = useState('')
  const refresh = () => setSaves(listSaves())

  const guard = async (label, fn) => {
    setBusy(label)
    try {
      await fn()
    } catch (e) {
      notify(e?.message || String(e), true)
    } finally {
      setBusy('')
    }
  }

  const save = (asNew) => {
    const active = saves.find((s) => s.id === activeId)
    const finalName = name.trim() || active?.config.name || 'Düzen ' + (saves.length + 1)
    guard('kaydet', async () => {
      const id = saveConfig(takeSnapshot(finalName), takeThumb(), asNew ? null : activeId)
      setActiveId(id)
      setName(finalName)
      refresh()
      notify('"' + finalName + '" kaydedildi.')
    })
  }

  const load = (entry) => {
    onApply(entry.config)
    setActiveId(entry.id)
    setName(entry.config.name)
    notify('"' + entry.config.name + '" yüklendi.')
  }

  const remove = (entry) => {
    if (!window.confirm('"' + entry.config.name + '" silinsin mi?')) return
    deleteSave(entry.id)
    if (activeId === entry.id) setActiveId(null)
    refresh()
  }

  const rename = (entry) => {
    const next = window.prompt('Yeni isim', entry.config.name)
    if (!next?.trim()) return
    renameSave(entry.id, next.trim())
    if (activeId === entry.id) setName(next.trim())
    refresh()
  }

  const doExport = (config) =>
    guard('dışa aktar', async () => {
      const r = await exportConfig(config, { includeLibrary })
      downloadBlob(r.blob, r.fileName)
      let msg = r.fileName + ' indirildi (' + mb(r.size) + ', ' + r.assetCount + ' dosya gömülü).'
      if (r.missing.length) msg += ' ' + r.missing.length + ' dosya bu tarayıcıda yok, eklenemedi.'
      if (r.size > REPO_LIMIT_BYTES) msg += ' 100 MB üstü: GitHub bu dosyayı kabul etmez.'
      else if (r.size > REPO_WARN_BYTES) msg += ' 50 MB üstü: GitHub uyarı verir ama kabul eder.'
      notify(msg, r.missing.length > 0 || r.size > REPO_LIMIT_BYTES)
    })

  return (
    <div className="rm-stack">
      <h4>Hazır düzenler</h4>
      <div className="rm-item static">
        <span className="rm-item-ico">🏠</span>
        <span className="rm-item-name">Odanın şu anki hali</span>
        <button
          className="rm-btn small"
          onClick={() => {
            setActiveId(null)
            setName('')
            onReset()
            notify('Odanın şu anki haline dönüldü.')
          }}
        >
          Yükle
        </button>
      </div>
      {repoConfigs.map((c) => (
        <div key={c.id} className="rm-item static">
          <span className="rm-item-ico">{c.isDefault ? '⭐' : '🛏️'}</span>
          <span className="rm-item-name">{c.name}</span>
          <button
            className="rm-btn small"
            disabled={!!busy}
            onClick={() =>
              guard('yükle', async () => {
                const cfg = await loadRepoConfig(c)
                onApply(cfg)
                setActiveId(null)
                setName(cfg.name)
                notify('"' + cfg.name + '" yüklendi.')
              })
            }
          >
            Yükle
          </button>
        </div>
      ))}

      <h4>Şu anki düzen</h4>
      <input
        className="rm-input"
        value={name}
        placeholder="Düzenin adı, örnek: Masa pencerede"
        onChange={(e) => setName(e.target.value)}
      />
      <div className="rm-row">
        <button className="rm-btn primary wide" onClick={() => save(false)}>
          {activeId ? 'Üzerine kaydet' : 'Kaydet'}
        </button>
        {activeId && (
          <button className="rm-btn wide" onClick={() => save(true)}>
            Yeni olarak kaydet
          </button>
        )}
      </div>

      <h4>Dosya</h4>
      <div className="rm-row">
        <button className="rm-btn wide" disabled={!!busy} onClick={() => doExport(takeSnapshot(name.trim() || 'duzen'))}>
          {busy === 'dışa aktar' ? 'Hazırlanıyor...' : 'Dışa aktar (.zip)'}
        </button>
        <button className="rm-btn wide" disabled={!!busy} onClick={() => fileRef.current?.click()}>
          {busy === 'içe aktar' ? 'Okunuyor...' : 'İçe aktar'}
        </button>
      </div>
      <input
        ref={fileRef}
        data-testid="config-input"
        type="file"
        accept=".zip,.json,application/zip,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          guard('içe aktar', async () => {
            const cfg = await importConfigFile(f)
            onApply(cfg)
            setActiveId(null)
            setName(cfg.name)
            notify('"' + cfg.name + '" içe aktarıldı.')
          })
        }}
      />
      <Switch
        label="Kullanılmayan kütüphane modellerini de ekle"
        checked={includeLibrary}
        onChange={setIncludeLibrary}
      />
      <p className="rm-note small">
        Zip her şeyi içerir: ölçüler, eşyalar, ışıklar, görsel ayarlar, kamera açısı,
        kullanılan modeller ve fotoğraflar. Repoya eklemek için dosyayı{' '}
        <code>src/room/configs/</code> klasörüne koy; adı <code>varsayilan.zip</code> olursa
        ilk açılışta o yüklenir.
      </p>

      <h4>Kayıtlı düzenlerim</h4>
      {saves.length === 0 && <p className="rm-note small">Henüz kayıt yok.</p>}
      {saves.map((s) => (
        <div key={s.id} className={'rm-save' + (s.id === activeId ? ' on' : '')}>
          {s.thumb ? <img src={s.thumb} alt="" /> : <span className="rm-save-empty">🏠</span>}
          <div className="rm-save-body">
            <button className="rm-save-name" title="Yeniden adlandır" onClick={() => rename(s)}>
              {s.config.name}
            </button>
            <span className="rm-save-date">{dateText(s.config.savedAt)}</span>
            <div className="rm-row">
              <button className="rm-btn small" onClick={() => load(s)}>
                Yükle
              </button>
              <button className="rm-btn small" disabled={!!busy} onClick={() => doExport(s.config)}>
                Zip
              </button>
              <button className="rm-x" onClick={() => remove(s)}>
                ✕
              </button>
            </div>
          </div>
        </div>
      ))}

      <h4>Diğer</h4>
      <button className="rm-btn wide" onClick={onScreenshot}>
        Ekran görüntüsü al
      </button>
      <button
        className="rm-btn danger wide"
        onClick={() => {
          if (window.confirm('Oda fotoğraflardaki ilk haline dönsün mü? Kayıtlı düzenler silinmez.')) {
            setActiveId(null)
            setName('')
            onReset()
          }
        }}
      >
        Başlangıç haline döndür
      </button>
    </div>
  )
}
