const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export default function PhotosTab({ reports, urls, onOpenPhoto }) {
  if (reports === null) return <p className="muted">Loading…</p>
  const photos = reports.flatMap((r) =>
    r.report_photos.filter((p) => urls[p.storage_path]).map((p) => ({ url: urls[p.storage_path], label: fmt(r.report_date) })),
  )
  if (photos.length === 0) return <p className="muted">No photos yet.</p>
  return (
    <div className="gallery big">
      {photos.map((p, i) => (
        <button key={p.url} className="thumbbtn" onClick={() => onOpenPhoto(photos, i)}>
          <img src={p.url} loading="lazy" alt={`Site photo, ${p.label}`} />
        </button>
      ))}
    </div>
  )
}
