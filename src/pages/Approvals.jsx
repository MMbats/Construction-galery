import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { signedUrlMap } from '../lib/photos'
import { STAGES, stageIndex } from '../lib/stages'
import Layout from '../components/Layout'

const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

// Admin: site updates the team asked to show on the company website. Nothing goes public until approved here.
export default function Approvals() {
  const [items, setItems] = useState(null)
  const [urls, setUrls] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('daily_reports')
      .select('id, report_date, stage, activities, note, houses(name, projects(name)), report_photos(storage_path)')
      .eq('publish_requested', true)
      .order('report_date', { ascending: false })
    if (error) return setError(error.message)
    setItems(data)
    setUrls(await signedUrlMap(data.flatMap((r) => r.report_photos.map((p) => p.storage_path))))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function review(id, approve) {
    setBusy(id)
    setError('')
    const { error } = await supabase.rpc('review_report', { report: id, approve })
    if (error) setError(error.message)
    setBusy('')
    await load()
  }

  return (
    <Layout>
      <div className="pagehead">
        <h1>Approvals</h1>
        <p className="muted">Updates the site team asked to show on the company website. Check the photos before approving: anything approved is public.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {items === null && !error && <p className="muted">Loading…</p>}
      {items?.length === 0 && <div className="card"><p className="muted">Nothing waiting. You're all caught up.</p></div>}
      {items?.map((r) => (
        <article key={r.id} className="card stack">
          <div className="bar">
            <h2>{r.houses?.name}</h2>
            <span className="muted small-text">{r.houses?.projects?.name}</span>
          </div>
          <p className="muted">
            {fmt(r.report_date)}
            {r.stage && ` · ${STAGES[stageIndex(r.stage)]?.label}`}
          </p>
          {r.activities?.length > 0 && <p>{r.activities.join(', ')}</p>}
          {r.note && <p>{r.note}</p>}
          {r.report_photos.length > 0 && (
            <div className="thumbs">
              {r.report_photos.map((p) =>
                urls[p.storage_path] ? <img key={p.storage_path} src={urls[p.storage_path]} alt="Site photo" loading="lazy" /> : <div key={p.storage_path} className="ph" />,
              )}
            </div>
          )}
          <div className="row">
            <button disabled={busy === r.id} onClick={() => review(r.id, true)}>Approve for website</button>
            <button className="secondary" disabled={busy === r.id} onClick={() => review(r.id, false)}>Keep private</button>
          </div>
        </article>
      ))}
    </Layout>
  )
}
