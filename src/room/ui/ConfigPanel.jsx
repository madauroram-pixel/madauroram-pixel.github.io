// ---------------------------------------------------------------------------
// Düzenler sekmesi: ekrandaki düzen (kaydet, paylaş, karnesi), hazır düzenler,
// kayıtlı düzenler, dosya ve yedek.
// ---------------------------------------------------------------------------
import { useRef, useState } from 'react'
import {
  REPO_LIMIT_BYTES,
  REPO_WARN_BYTES,
  canLink,
  configToLink,
  deleteSave,
  downloadBlob,
  exportAll,
  exportConfig,
  freeName,
  isAutoSave,
  listSaves,
  loadRepoConfig,
  normalizeConfig,
  planLink,
  renameSave,
  repoConfigs,
  saveConfig,
} from '../lib/configs'
import { Switch } from './Panels'
import ReportCard from './ReportCard'
import nowThumb from '../data/simdiki-oda.jpg'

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

// Telefonda paylaşım menüsü; bilgisayarda panoya kopyala. Dönen: 'shared' | 'copied' | 'closed' | null
async function shareLink(title, url) {
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, url })
      return 'shared'
    } catch (e) {
      if (e?.name === 'AbortError') return 'closed'
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch (e) {
    return null
  }
}

export default function ConfigPanel({
  takeSnapshot,
  takeThumb,
  source,
  name: currentName,
  dirty,
  report,
  issues,
  onRoute,
  onIssues,
  onApply,
  onOpenFile,
  onSaved,
  onReset,
  onScreenshot,
  notify,
}) {
  const fileRef = useRef(null)
  const [saves, setSaves] = useState(listSaves)
  const [draft, setDraft] = useState(null) // null: adı ekrandaki düzenden al
  const [includeLibrary, setIncludeLibrary] = useState(false)
  const [busy, setBusy] = useState('')
  const [link, setLink] = useState('')
  const refresh = () => setSaves(listSaves())

  // Ekrandaki düzen hangi kayda ait? (kayıt silinmişse hiçbirine)
  const active = source?.kind === 'save' ? saves.find((s) => s.id === source.id) : null
  const name = draft ?? currentName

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

  const save = (asNew) =>
    guard('kaydet', async () => {
      const wanted = name.trim() || 'Düzen ' + (saves.length + 1)
      const over = !asNew && active
      const finalName = over ? wanted : freeName(wanted)
      const id = saveConfig(takeSnapshot(finalName), takeThumb(), over ? active.id : null)
      onSaved(id, finalName)
      setDraft(null)
      refresh()
      notify('"' + finalName + '" kaydedildi.')
    })

  const apply = async (cfg, from) => {
    await onApply(cfg, from)
    setDraft(null)
    setLink('')
    refresh()
  }

  const reset = () => {
    onReset()
    setDraft(null)
    setLink('')
    refresh()
  }

  const remove = (entry) => {
    if (!window.confirm('"' + entry.config.name + '" silinsin mi?')) return
    deleteSave(entry.id)
    refresh()
  }

  const rename = (entry) => {
    const next = window.prompt('Yeni isim', entry.config.name)
    if (!next?.trim()) return
    renameSave(entry.id, next.trim())
    if (active?.id === entry.id && !dirty) onSaved(entry.id, next.trim())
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

  const doBackup = () =>
    guard('yedek', async () => {
      const r = await exportAll()
      downloadBlob(r.blob, r.fileName)
      notify(r.count + ' düzen ' + r.fileName + ' dosyasına yedeklendi (' + mb(r.size) + ').')
    })

  const doShare = (config) =>
    guard('paylaş', async () => {
      const url = await configToLink(config)
      const how = await shareLink('Odamız: ' + config.name, url)
      setLink(how ? '' : url)
      if (how === 'copied') notify('Bağlantı kopyalandı. Açan kişi "' + config.name + '" düzenini odanın içinde görür.')
    })

  // Hazır düzen: kısa adres, düzen güncellense de aynı kalır
  const sharePlan = (c) =>
    guard('paylaş', async () => {
      const url = planLink(c.id)
      const how = await shareLink('Odamız: ' + c.name, url)
      if (how === 'copied') notify('"' + c.name + '" bağlantısı kopyalandı. Düzen güncellenince aynı bağlantı yeni halini açar.')
      else if (!how) window.prompt('Bağlantı', url)
    })

  const snap = () => takeSnapshot(name.trim() || 'Düzen')
  const state = dirty
    ? 'Kaydedilmemiş değişiklik var'
    : active
      ? 'Kayıtlı'
      : source?.kind === 'repo'
        ? 'Hazır düzen, değişiklik yok'
        : source?.kind === 'default'
          ? 'Ölçtüğünüz oda, değişiklik yok'
          : 'Bu tarayıcıda kayıtlı değil'

  const row = (s) => (
    <div key={s.id} className={'rm-save' + (s.id === active?.id ? ' on' : '')}>
      {s.thumb ? <img src={s.thumb} alt="" /> : <span className="rm-save-empty">🏠</span>}
      <div className="rm-save-body">
        <button className="rm-save-name" title="Yeniden adlandır" onClick={() => rename(s)}>
          {s.config.name}
        </button>
        <span className="rm-save-date">{dateText(s.config.savedAt)}</span>
        <div className="rm-row">
          <button
            className="rm-btn small"
            disabled={!!busy}
            onClick={() => guard('yükle', () => apply(normalizeConfig(s.config), { kind: 'save', id: s.id }))}
          >
            Yükle
          </button>
          <button className="rm-btn small" disabled={!!busy} onClick={() => doExport(s.config)}>
            Zip
          </button>
          <button className="rm-x" aria-label={s.config.name + ' kaydını sil'} onClick={() => remove(s)}>
            ✕
          </button>
        </div>
      </div>
    </div>
  )
  const mine = saves.filter((s) => !isAutoSave(s))
  const autos = saves.filter(isAutoSave)

  return (
    <div className="rm-stack">
      <div className="rm-card rm-current">
        <input
          className="rm-name"
          value={name}
          aria-label="Düzenin adı"
          placeholder="Düzenin adı, örnek: Masa pencerede"
          onChange={(e) => setDraft(e.target.value)}
        />
        <p className={'rm-foot' + (dirty ? ' dirty' : '')}>
          {dirty ? '● ' : ''}
          {state}
        </p>
        <div className="rm-row">
          <button className="rm-btn primary wide" disabled={!!busy || (!!active && !dirty && name === currentName)} onClick={() => save(false)}>
            {active ? 'Üzerine kaydet' : 'Kaydet'}
          </button>
          {active && (
            <button className="rm-btn wide" disabled={!!busy} onClick={() => save(true)}>
              Yeni kaydet
            </button>
          )}
          <button
            className="rm-btn wide"
            disabled={!!busy || !canLink(takeSnapshot(''))}
            title="Fotoğraf ya da 3B model yoksa düzen bağlantının içine sığar"
            onClick={() => doShare(snap())}
          >
            Bağlantı
          </button>
        </div>
        {link && <input className="rm-input" readOnly value={link} aria-label="Bağlantı" onFocus={(e) => e.target.select()} />}
      </div>

      <ReportCard report={report} issues={issues} onShow={onRoute} onIssues={onIssues} />

      <h4>Hazır düzenler</h4>
      <div className={'rm-design' + (source?.kind === 'default' ? ' on' : '')}>
        <img src={nowThumb} alt="" loading="lazy" />
        <div className="rm-design-body">
          <b>Odanın şu anki hali</b>
          <span>Ölçtüğünüz oda, bugünkü eşyalarıyla.</span>
        </div>
        <button className="rm-btn small" disabled={!!busy} onClick={reset}>
          Yükle
        </button>
      </div>
      {repoConfigs.map((c) => (
        <div key={c.id} className={'rm-design' + (source?.kind === 'repo' && source.id === c.id ? ' on' : '')}>
          {c.thumb && <img src={c.thumb} alt="" loading="lazy" />}
          <div className="rm-design-body">
            <b>
              {c.isDefault ? '⭐ ' : ''}
              {c.name}
            </b>
            {c.about && <span>{c.about}</span>}
          </div>
          <div className="rm-design-actions">
            <button
              className="rm-btn small"
              disabled={!!busy}
              onClick={() => guard('yükle', async () => apply(await loadRepoConfig(c), { kind: 'repo', id: c.id }))}
            >
              Yükle
            </button>
            <button className="rm-btn small" disabled={!!busy} title="Kısa bağlantısını paylaş" aria-label={c.name + ' bağlantısını paylaş'} onClick={() => sharePlan(c)}>
              🔗
            </button>
          </div>
        </div>
      ))}

      <h4>Kayıtlı düzenlerim</h4>
      {mine.length === 0 && <p className="rm-note small">Henüz kayıt yok. Kayıtlar yalnızca bu tarayıcıda durur.</p>}
      {mine.map(row)}
      {autos.length > 0 && (
        <>
          <p className="rm-note small">Kaydetmeden başka düzene geçtiğinde eskisi burada bekler (son 3).</p>
          {autos.map(row)}
        </>
      )}

      <h4>Dosya</h4>
      <div className="rm-row">
        <button className="rm-btn wide" disabled={!!busy} onClick={() => doExport(snap())}>
          {busy === 'dışa aktar' ? 'Hazırlanıyor...' : 'Bu düzeni indir (.zip)'}
        </button>
        <button className="rm-btn wide" disabled={!!busy} onClick={() => fileRef.current?.click()}>
          {busy === 'içe aktar' ? 'Okunuyor...' : 'Dosyadan aç'}
        </button>
      </div>
      <button className="rm-btn wide" disabled={!!busy || saves.length === 0} onClick={doBackup}>
        Bütün kayıtlarımı yedekle
      </button>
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
            await onOpenFile(f)
            setDraft(null)
            refresh()
          })
        }}
      />
      <Switch
        label="Kullanılmayan kütüphane modellerini de ekle"
        checked={includeLibrary}
        onChange={setIncludeLibrary}
      />
      <p className="rm-note small">
        Zip her şeyi içerir: ölçüler, eşyalar, ışıklar, kamera açısı, modeller ve fotoğraflar. Repoya eklemek için{' '}
        <code>src/room/configs/</code> klasörüne koy; adı <code>varsayilan.zip</code> olursa ilk açılışta o yüklenir.
      </p>
      <button className="rm-btn wide" onClick={onScreenshot}>
        Ekran görüntüsü al
      </button>
    </div>
  )
}
