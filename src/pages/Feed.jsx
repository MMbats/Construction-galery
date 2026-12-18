import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { signedUrlMap } from '../lib/photos'
import { STAGES } from '../lib/stages'
import Lightbox from '../components/Lightbox'

const fmtDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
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
  const [box, setBox] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const { data, error } = await supabase.rpc('public_feed', { max_rows: limit })
      if (cancelled) return
      if (error) return setError(error.message)
      setItems(data)
      const map = await signedUrlMap(data.flatMap((r) => r.photos))
      if (!cancelled) setUrls(map)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [limit])

  return (
    <main className="feed">
      {!embed && (
        <header className="feed-head">
          <h1>Project updates</h1>
          <p>Fresh from the site: see how our homes are coming along.</p>
        </header>
      )}
      {error && <p className="error">{error}</p>}
      {items === null && !error && <p className="muted">Loading…</p>}
      {items?.length === 0 && <p className="muted">No updates yet.</p>}
      <div className="feed-grid">
        {items?.map((r) => {
          const photos = r.photos.filter((p) => urls[p]).map((p) => ({ url: urls[p], label: `${r.house} · ${fmtDate(r.report_date)}` }))
          const extra = photos.length - 3
          return (
            <article key={r.id} className="fcard">
              {photos.length > 0 && (
                <div className="fphotos">
                  <button className="thumbbtn main" onClick={() => setBox({ photos, index: 0 })}>
                    <img src={photos[0].url} loading="lazy" alt={`${r.house} progress`} />
                  </button>
                  {photos.slice(1, 3).map((p, i) => (
                    <button key={p.url} className="thumbbtn" onClick={() => setBox({ photos, index: i + 1 })}>
                      <img src={p.url} loading="lazy" alt="" />
                      {i === 1 && extra > 0 && <span className="more">+{extra}</span>}
                    </button>
                  ))}
                </div>
              )}
              <div className="fbody">
                <div className="bar">
                  <h3>{r.house}</h3>
                  {r.stage && <span className="badge st-prog">{stageLabel(r.stage)}</span>}
                </div>
                <p className="muted">{fmtDate(r.report_date)}</p>
                {r.areas.length > 0 && <ul className="tags areas">{r.areas.map((a) => <li key={a}>📍 {a}</li>)}</ul>}
                {r.activities.length > 0 && <ul className="tags">{r.activities.map((a) => <li key={a}>{a}</li>)}</ul>}
                {r.note && <p>{r.note}</p>}
              </div>
            </article>
          )
        })}
      </div>
      {box && <Lightbox photos={box.photos} index={box.index} onIndex={(i) => setBox({ ...box, index: i })} onClose={() => setBox(null)} />}
    </main>
  )
}
