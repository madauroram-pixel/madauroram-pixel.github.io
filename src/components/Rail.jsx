export default function Rail({ chapters, active, onGo }) {
  return (
    <nav className="rail" aria-label="Bölümler">
      {chapters.map((c, i) => (
        <button
          key={c.id}
          data-active={i === active}
          onClick={() => onGo(i)}
          aria-label={c.label}
          aria-current={i === active ? 'true' : undefined}
        >
          <span className="label">{c.label}</span>
          <span className="dot" />
        </button>
      ))}
    </nav>
  )
}
