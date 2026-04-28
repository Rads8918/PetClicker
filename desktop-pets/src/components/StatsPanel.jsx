function formatInt(n) {
  return Number(n || 0).toLocaleString('en-US')
}

function getLast7Days(history) {
  const byDate = new Map((Array.isArray(history) ? history : []).map((entry) => [entry.date, entry]))
  const out = []
  const cursor = new Date()
  cursor.setHours(0, 0, 0, 0)
  for (let i = 6; i >= 0; i--) {
    const d = new Date(cursor)
    d.setDate(cursor.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({
      date: key,
      points: Number(byDate.get(key)?.points) || 0,
    })
  }
  return out
}

function shortDate(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`)
  return d.toLocaleDateString('es-MX', { weekday: 'short' })
}

export default function StatsPanel({
  open,
  onToggle,
  currentStreak,
  todayPoints,
  yesterdayPoints,
  topKeys,
  statsHistory,
}) {
  const bars = getLast7Days(statsHistory)
  const maxPoints = Math.max(1, ...bars.map((b) => b.points))

  return (
    <section className="section section--stats" aria-labelledby="stats-heading">
      <div className="section-head section-head--stats">
        <h2 id="stats-heading" className="section-label">
          ESTADISTICAS
        </h2>
        <button type="button" className="btn-stats-toggle" onClick={onToggle}>
          {open ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      {open && (
        <>
          <div className="stats-summary-grid">
            <article className="stats-card">
              <p className="stats-card-label">Racha actual</p>
              <p className="stats-card-value">🔥 {formatInt(currentStreak)} dias</p>
              <p className="stats-card-hint">Minimo 100 puntos por dia</p>
            </article>
            <article className="stats-card">
              <p className="stats-card-label">Puntos hoy</p>
              <p className="stats-card-value">{formatInt(todayPoints)}</p>
            </article>
            <article className="stats-card">
              <p className="stats-card-label">Puntos ayer</p>
              <p className="stats-card-value">{formatInt(yesterdayPoints)}</p>
            </article>
          </div>

          <div className="stats-top-keys">
            <p className="stats-subtitle">Top teclas</p>
            <div className="stats-keys-row">
              {(topKeys?.length ? topKeys : [{ key: '-', count: 0 }]).map((entry) => (
                <span key={entry.key} className="stats-key-pill">
                  {entry.key}: {formatInt(entry.count)}
                </span>
              ))}
            </div>
          </div>

          <div className="stats-bars">
            {bars.map((bar) => (
              <div key={bar.date} className="stats-bar-col">
                <div className="stats-bar-track">
                  <div
                    className="stats-bar-fill"
                    style={{ height: `${Math.max(4, (bar.points / maxPoints) * 100)}%` }}
                    title={`${bar.date}: ${formatInt(bar.points)}`}
                  />
                </div>
                <span className="stats-bar-label">{shortDate(bar.date)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
