import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Layout from '../components/Layout'

const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const LABEL = { new: 'New', confirmed: 'Confirmed', declined: 'Declined' }
const COLOR = { new: 'st-open', confirmed: 'st-done', declined: 'st-prog' }

export default function Visits() {
  const [items, setItems] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('visit_requests')
      .select('id, project, plot, full_name, phone, visit_day, note, status').order('created_at', { ascending: false }).limit(200)
    if (error) return setError(error.message)
    setItems(data)
  }, [])

  useEffect(() => { load() }, [load])

  async function answer(id, status) {
    setBusy(id)
    setError('')
    const { error } = await supabase.from('visit_requests').update({ status }).eq('id', id)
    if (error) setError(error.message)
    else await load()
    setBusy('')
  }

  return (
    <Layout>
      <div className="pagehead">
        <h1>Visits</h1>
        <p className="muted">People who asked to see a house. Call them first, then mark the visit here.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {items === null && !error && <p className="muted">Loading…</p>}
      {items?.length === 0 && <div className="card"><p className="muted">No visit requests yet.</p></div>}
      {items?.map((v) => (
        <article key={v.id} className="card stack">
          <div className="bar">
            <h2>{v.full_name}</h2>
            <span className={`badge ${COLOR[v.status]}`}>{LABEL[v.status]}</span>
          </div>
          <p>{fmt(v.visit_day)} · {v.project}{v.plot ? `, plot ${v.plot}` : ''}</p>
          {v.note && <p>{v.note}</p>}
          <div className="row">
            <a className="btnlink secondary" href={`tel:${v.phone}`}>Call {v.phone}</a>
            {v.status !== 'confirmed' && <button disabled={busy === v.id} onClick={() => answer(v.id, 'confirmed')}>Confirm visit</button>}
            {v.status !== 'declined' && <button className="secondary" disabled={busy === v.id} onClick={() => answer(v.id, 'declined')}>Decline</button>}
          </div>
        </article>
      ))}
    </Layout>
  )
}
