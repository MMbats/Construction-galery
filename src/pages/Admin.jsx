import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { displayName } from '../auth/roles'
import { supabase } from '../lib/supabase'
import { STAGES, stageIndex } from '../lib/stages'
import StaffNav from '../components/StaffNav'

const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

// Staff home: every house at a glance, with what needs attention.
export default function Admin() {
  const { profile, role, session, signOut } = useAuth()
  const me = session.user.id
  const [houses, setHouses] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      const res = await Promise.all([
        supabase.from('houses').select('id, unit_number, name, house_type, current_stage, stage_progress, progress_percent, claim_code').order('unit_number'),
        supabase.from('daily_reports').select('house_id, report_date').order('report_date', { ascending: false }).limit(300),
        supabase.from('snags').select('house_id, status').neq('status', 'verified'),
        supabase.from('messages').select('house_id, created_at').neq('author', me).limit(500),
        supabase.from('message_reads').select('house_id, last_read_at').eq('user_id', me),
        supabase.from('client_houses').select('house_id, user_id'),
        supabase.from('profiles').select('id, full_name'),
      ])
      if (cancelled) return
      const bad = res.find((r) => r.error)
      if (bad) return setError(bad.error.message)
      const [h, r, s, m, rd, l, p] = res.map((x) => x.data)
      const lastRead = Object.fromEntries(rd.map((x) => [x.house_id, x.last_read_at]))
      const names = Object.fromEntries(p.map((x) => [x.id, displayName(x)]))
      setHouses(
        h.map((x) => ({
          ...x,
          lastUpdate: r.find((y) => y.house_id === x.id)?.report_date,
          needsWork: s.filter((y) => y.house_id === x.id && y.status !== 'fixed').length,
          awaitingClient: s.filter((y) => y.house_id === x.id && y.status === 'fixed').length,
          unread: m.filter((y) => y.house_id === x.id && (!lastRead[x.id] || y.created_at > lastRead[x.id])).length,
          clients: l.filter((y) => y.house_id === x.id).map((y) => names[y.user_id] || 'Client'),
        })),
      )
    }
    load()
    return () => {
      cancelled = true
    }
  }, [me])

  async function copy(code) {
    await navigator.clipboard?.writeText(code)
    setCopied(code)
    setTimeout(() => setCopied(''), 1500)
  }

  const attention = houses?.filter((h) => h.needsWork || h.unread).length

  return (
    <main className="page">
      <header className="bar">
        <h1>Overview</h1>
        <button className="secondary small" onClick={signOut}>Sign out</button>
      </header>
      <StaffNav />
      <p className="muted">
        Hello, {displayName(profile)}
        {houses && ` · ${houses.length} houses · ${attention ? `${attention} need attention` : 'nothing needs attention'}`}
      </p>
      {error && <p className="error">{error}</p>}
      {houses === null && !error && <p className="muted">Loading…</p>}

      <div className="hcards">
        {houses?.map((h) => (
          <article key={h.id} className="card hcard">
            <div className="bar">
              <h2>{h.name}</h2>
              <span className="badge st-prog">{h.house_type}</span>
            </div>
            <p className="muted">
              {STAGES[stageIndex(h.current_stage)]?.label} · {h.stage_progress}% of stage
            </p>
            <div className="progress"><div style={{ width: h.progress_percent + '%' }} /></div>
            <div className="bar">
              <strong>{h.progress_percent}% complete</strong>
              <small className="muted">Last update: {h.lastUpdate ? fmt(h.lastUpdate) : 'none yet'}</small>
            </div>
            <div className="flags">
              {h.needsWork > 0 && <span className="badge st-open">{h.needsWork} issue{h.needsWork > 1 ? 's' : ''} to fix</span>}
              {h.awaitingClient > 0 && <span className="badge st-fixed">{h.awaitingClient} awaiting client</span>}
              {h.unread > 0 && <span className="badge st-prog">{h.unread} new message{h.unread > 1 ? 's' : ''}</span>}
            </div>
            {role === 'admin' && (
              <p className="muted small-text">
                Client: {h.clients.length ? h.clients.join(', ') : 'not linked yet'} · Code{' '}
                <button className="link" onClick={() => copy(h.claim_code)}>{copied === h.claim_code ? 'copied' : h.claim_code}</button>
              </p>
            )}
            <div className="row">
              <Link className="btnlink" to={`/report?house=${h.id}`}>New report</Link>
              <Link className="btnlink secondary" to={`/dashboard?house=${h.id}`}>Open house</Link>
            </div>
          </article>
        ))}
      </div>
    </main>
  )
}
