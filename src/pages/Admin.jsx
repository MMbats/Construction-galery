import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { canWork, displayName } from '../auth/roles'
import { supabase } from '../lib/supabase'
import { STAGES, stageIndex } from '../lib/stages'
import Layout from '../components/Layout'
import ProgressRing from '../components/ProgressRing'
import StageBar from '../components/StageBar'
import ProjectTools from '../components/ProjectTools'
import EstateMap from '../components/EstateMap'
import { layoutForProject } from '../lib/layouts'

const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const TYPE_LABEL = { bungalow: 'Bungalow', maisonette: 'Maisonette', mansion: 'Mansion', flat: 'Apartment block', villa: 'Villa' }

// Presentational part (also used by the dev preview with sample data).
export function OverviewView({ houses, role, copied, onCopy, projects, projectId, onProject }) {
  const avg = houses.length ? Math.round(houses.reduce((s, h) => s + h.progress_percent, 0) / houses.length) : 0
  const issues = houses.reduce((s, h) => s + h.needsWork, 0)
  const msgs = houses.reduce((s, h) => s + h.unread, 0)
  const current = projectId ? projects?.find((p) => p.id === projectId) : projects?.length === 1 ? projects[0] : null
  const layout = layoutForProject(current?.name)
  return (
    <>
      {projects && projects.length > 1 && (
        <div className="tabs flat">
          <button className={projectId === '' ? 'on' : ''} onClick={() => onProject('')}>All projects</button>
          {projects.map((p) => (
            <button key={p.id} className={projectId === p.id ? 'on' : ''} onClick={() => onProject(p.id)}>{p.name}</button>
          ))}
        </div>
      )}
      <section className="kpis">
        <div className="kpi"><strong>{houses.length}</strong><span>Houses</span></div>
        <div className="kpi"><strong>{avg}%</strong><span>Average progress</span></div>
        <div className={'kpi' + (issues ? ' warn' : '')}><strong>{issues}</strong><span>Issues to fix</span></div>
        <div className={'kpi' + (msgs ? ' warn' : '')}><strong>{msgs}</strong><span>New messages</span></div>
      </section>

      {layout && <EstateMap layout={layout} houses={houses} canReport={canWork(role)} />}

      <div className="hcards">
        {houses.map((h) => (
          <article key={h.id} className="card hcard">
            <div className="hcard-top">
              <ProgressRing value={h.progress_percent} />
              <div className="hcard-title">
                <h2>{h.name}</h2>
                <span className="chip-type">{TYPE_LABEL[h.house_type] ?? h.house_type}</span>
                <p className="muted">
                  {STAGES[stageIndex(h.current_stage)]?.label} · {h.stage_progress}% of this stage
                </p>
              </div>
            </div>
            <StageBar stage={h.current_stage} stageProgress={h.stage_progress} />
            <p className="muted small-text">Last update: {h.lastUpdate ? fmt(h.lastUpdate) : 'none yet'}</p>
            <div className="flags">
              {h.needsWork > 0 && <span className="badge st-open">{h.needsWork} issue{h.needsWork > 1 ? 's' : ''} to fix</span>}
              {h.awaitingClient > 0 && <span className="badge st-fixed">{h.awaitingClient} awaiting client</span>}
              {h.unread > 0 && <span className="badge st-prog">{h.unread} new message{h.unread > 1 ? 's' : ''}</span>}
              {!h.needsWork && !h.awaitingClient && !h.unread && <span className="badge st-done">All clear</span>}
            </div>
            {role === 'admin' && (
              <p className="clientline">
                <span>{h.clients.length ? h.clients.join(', ') : 'No client linked yet'}</span>
                {h.clients.length === 0 && (
                  <button className="codechip" onClick={() => onCopy(h.claim_code)} title="Copy sign-up link with this house code">
                    {copied === h.claim_code ? 'Link copied ✓' : h.claim_code}
                  </button>
                )}
              </p>
            )}
            <div className="row">
              {canWork(role) && <Link className="btnlink" to={`/report?house=${h.id}`}>New report</Link>}
              <Link className="btnlink secondary" to={`/dashboard?house=${h.id}`}>Open house</Link>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

// Staff home: every house at a glance, with what needs attention.
export default function Admin() {
  const { profile, role, session } = useAuth()
  const me = session.user.id
  const [houses, setHouses] = useState(null)
  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState('')
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      const res = await Promise.all([
        supabase.from('houses').select('id, project_id, unit_number, name, house_type, current_stage, stage_progress, progress_percent, daily_reports(report_date)').order('unit_number')
          .order('report_date', { referencedTable: 'daily_reports', ascending: false }).limit(1, { referencedTable: 'daily_reports' }),
        supabase.from('snags').select('house_id, status').neq('status', 'verified'),
        supabase.from('messages').select('house_id, created_at').neq('author', me).order('created_at', { ascending: false }).limit(1000),
        supabase.from('message_reads').select('house_id, last_read_at').eq('user_id', me),
        supabase.from('client_houses').select('house_id, user_id'),
        supabase.from('profiles').select('id, full_name'),
        supabase.from('projects').select('id, name').order('created_at'),
        role === 'admin' ? supabase.rpc('house_codes') : { data: [] },
      ])
      if (cancelled) return
      const bad = res.find((r) => r.error)
      if (bad) return setError(bad.error.message)
      const [h, s, m, rd, l, p, pr, codes] = res.map((x) => x.data)
      setProjects(pr)
      const lastRead = Object.fromEntries(rd.map((x) => [x.house_id, x.last_read_at]))
      const codeOf = Object.fromEntries(codes.map((x) => [x.house_id, x.code]))
      const names = Object.fromEntries(p.map((x) => [x.id, displayName(x)]))
      setHouses(
        h.map((x) => ({
          ...x,
          claim_code: codeOf[x.id],
          lastUpdate: x.daily_reports[0]?.report_date,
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
  }, [me, role, version])

  async function copy(code) {
    await navigator.clipboard?.writeText(`${window.location.origin}/signup?code=${code}`)
    setCopied(code)
    setTimeout(() => setCopied(''), 1500)
  }

  return (
    <Layout wide>
      <div className="pagehead">
        <h1>Overview</h1>
        <p className="muted">Welcome back, {displayName(profile)}. Here is where every house stands.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {houses === null && !error && <p className="muted">Loading…</p>}
      {role === 'admin' && houses && (
        <ProjectTools projects={projects} defaultProjectId={projectId} onChanged={() => setVersion((v) => v + 1)} />
      )}
      {houses && (
        <OverviewView
          houses={projectId ? houses.filter((h) => h.project_id === projectId) : houses}
          role={role}
          copied={copied}
          onCopy={copy}
          projects={projects}
          projectId={projectId}
          onProject={setProjectId}
        />
      )}
    </Layout>
  )
}
