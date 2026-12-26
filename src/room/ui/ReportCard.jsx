// Düzenin karnesi: kapıdan yatağa, dolaba, pencereye en dar geçiş kaç santim?
import { useState } from 'react'
import { grade, widthText } from '../lib/passage'

const WORD = { ok: 'rahat', mid: 'dar', bad: 'sıkışık' }

export default function ReportCard({ report, issues, onShow, onIssues }) {
  const [open, setOpen] = useState(null)
  if (!report) return null
  const rows = [...report.rows].sort((a, b) => a.width - b.width)
  const show = (row) => {
    const next = open === row.id ? null : row.id
    setOpen(next)
    onShow(next ? row : null)
  }
  return (
    <div className="rm-card">
      <div className="rm-card-head">
        <b>Geçişler</b>
        <span className="rm-foot">
          boş zemin {report.floor.toFixed(1).replace('.', ',')} / {report.area.toFixed(1).replace('.', ',')} m²
        </span>
      </div>
      <p className="rm-note small">Kapıdan oraya giderken en dar yer. Satıra dokununca yol ve dar nokta odada görünür.</p>
      {rows.map((r) => {
        const g = grade(r.width)
        return (
          <button key={r.id} type="button" className={'rm-pass ' + g + (open === r.id ? ' on' : '')} onClick={() => show(r)}>
            <span className="rm-item-name">{r.label}</span>
            <b>{widthText(r.width)}</b>
            <i>{r.width < 0.2 ? '' : WORD[g]}</i>
          </button>
        )
      })}
      {issues.length > 0 ? (
        <button type="button" className="rm-warn as-btn" onClick={onIssues}>
          ⚠ {issues.length} eşya sığmıyor ya da çakışıyor. Listeyi aç
        </button>
      ) : (
        <p className="rm-note small ok">Çakışan ya da taşan eşya yok.</p>
      )}
    </div>
  )
}
