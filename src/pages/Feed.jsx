import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { STAGES } from '../lib/stages'

const fmtDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const stageLabel = (k) => STAGES.find((s) => s.key === k)?.label

// Public, read-only feed of recent site updates. Embed it in another website with:
//   <iframe src="https://YOUR-APP/feed?embed=1&limit=6" style="width:100%;border:0;height:900px"></iframe>
export default function Feed() {
  const [params] = useSearchParams()
  const embed = params.get('embed') === '1'
  const limit = Math.min(Number(params.get('limit')) || 10, 50)
  const [items, setItems] = useState(null)
  const [urls, setUrls] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      const { data, error } = await supabase.rpc('public_feed', { max_rows: limit })
      if (cancelled) return
      if (error) return setError(error.message)
      setItems(data)
      const paths = data.flatMap((r) => r.photos)
      if (paths.length) {
        const { data: signed } = await supabase.storage.from('report-photos').createSignedUrls(paths, 3600)
        if (!cancelled && signed) setUrls(Object.fromEntries(signed.map((s) => [s.path, s.signedUrl])))
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [limit])

  return (
    <main className="page">
      {!embed && <h1>Latest project updates</h1>}
      {error && <p className="error">{error}</p>}
      {items === null && !error && <p className="muted">Loading…</p>}
      {items?.length === 0 && <p className="muted">No updates yet.</p>}
      {items?.map((r) => (
        <article key={r.id} className="card">
          <div className="bar">
            <h3>{r.house}</h3>
            <span className="muted">{fmtDate(r.report_date)}</span>
          </div>
          {r.stage && <p className="muted">Stage: {stageLabel(r.stage)}</p>}
          {r.areas.length > 0 && (
            <ul className="tags areas">{r.areas.map((a) => <li key={a}>📍 {a}</li>)}</ul>
          )}
          {r.activities.length > 0 && (
            <ul className="tags">{r.activities.map((a) => <li key={a}>{a}</li>)}</ul>
          )}
          {r.note && <p>{r.note}</p>}
          {r.photos.length > 0 && (
            <div className="gallery">
              {r.photos.map((p) =>
                urls[p] ? (
                  <a key={p} href={urls[p]} target="_blank" rel="noreferrer">
                    <img src={urls[p]} loading="lazy" alt={`${r.house} progress photo`} />
                  </a>
                ) : (
                  <div key={p} className="ph" />
                ),
              )}
            </div>
          )}
        </article>
      ))}
    </main>
  )
}
