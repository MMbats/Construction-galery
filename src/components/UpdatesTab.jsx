const fmtDay = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const monthOf = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

export default function UpdatesTab({ reports, urls, onOpenPhoto, onAsk }) {
  if (reports === null) return <p className="muted">Loading…</p>
  if (reports.length === 0) return <p className="muted">No updates yet. Check back soon.</p>

  let lastMonth = ''
  return reports.map((r) => {
    const m = monthOf(r.report_date)
    const heading = m !== lastMonth ? <h2 key={m}>{m}</h2> : null
    lastMonth = m
    const photos = r.report_photos
      .map((p) => ({ url: urls[p.storage_path], label: fmtDay(r.report_date) }))
      .filter((p) => p.url)
    return (
      <div key={r.id}>
        {heading}
        <article className="card">
          <h3>{fmtDay(r.report_date)}</h3>
          {r.areas?.length > 0 && <ul className="tags areas">{r.areas.map((a) => <li key={a}>📍 {a}</li>)}</ul>}
          {r.activities.length > 0 && <ul className="tags">{r.activities.map((a) => <li key={a}>{a}</li>)}</ul>}
          {r.note && <p>{r.note}</p>}
          {r.report_photos.length > 0 && (
            <div className="gallery">
              {r.report_photos.map((p) => {
                const i = photos.findIndex((x) => x.url === urls[p.storage_path])
                return urls[p.storage_path] ? (
                  <button key={p.id} className="thumbbtn" onClick={() => onOpenPhoto(photos, i)}>
                    <img src={urls[p.storage_path]} loading="lazy" alt={`Site photo, ${fmtDay(r.report_date)}`} />
                  </button>
                ) : (
                  <div key={p.id} className="ph" />
                )
              })}
            </div>
          )}
          {onAsk && <button className="link" onClick={() => onAsk(r)}>Ask about this update</button>}
        </article>
      </div>
    )
  })
}
