import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { ROLE_LABEL } from '../auth/roles'
import { supabase } from '../lib/supabase'
import Layout from '../components/Layout'

const ROLES = [
  ['site_team', 'Site team: posts updates and photos, handles issues'],
  ['developer', 'Developer: views progress only'],
  ['admin', 'Admin: everything, including approvals and this page'],
]

// Admin: who is on the team, their role and which projects they work on.
// Inviting someone who has no account yet saves an invite; it takes effect when they sign up
// with that email and confirm it. Nobody gets a staff role by signing up alone.
export default function Team() {
  const { session } = useAuth()
  const [team, setTeam] = useState(null)
  const [projects, setProjects] = useState([])
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ email: '', name: '', role: 'site_team', projects: [] })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [t, p] = await Promise.all([supabase.rpc('team_list'), supabase.from('projects').select('id, name').order('created_at')])
    if (t.error || p.error) return setError((t.error || p.error).message)
    setTeam(t.data)
    setProjects(p.data)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const pname = (id) => projects.find((p) => p.id === id)?.name ?? 'Unknown project'
  const toggle = (id) =>
    setForm((f) => ({ ...f, projects: f.projects.includes(id) ? f.projects.filter((x) => x !== id) : [...f.projects, id] }))

  async function save(e, override) {
    e?.preventDefault()
    const f = override ?? form
    setBusy(true)
    setError('')
    setMsg('')
    const { data, error } = await supabase.rpc('team_set', { p_email: f.email, p_role: f.role, p_projects: f.projects, p_name: f.name || null })
    setBusy(false)
    if (error) return setError(error.message)
    setMsg(
      data === 'invited'
        ? `Invite saved. Ask ${f.email} to sign up with that exact email and confirm it; their access starts then.`
        : data === 'removed'
          ? `${f.email} was removed from the team.`
          : `${f.email} updated.`,
    )
    if (!override) setForm({ email: '', name: '', role: 'site_team', projects: [] })
    await load()
  }

  const edit = (m) => {
    setForm({ email: m.email, name: m.full_name?.includes('@') ? '' : m.full_name ?? '', role: m.role, projects: m.projects })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const remove = (m) => {
    if (confirm(`Remove ${m.email} from the team? They will lose staff access.`)) save(null, { email: m.email, role: 'client', projects: [], name: '' })
  }

  const isMe = (m) => m.id === session.user.id

  return (
    <Layout>
      <div className="pagehead">
        <h1>Team</h1>
        <p className="muted">Give each person their own account. Staff and developers only see the projects you tick.</p>
      </div>

      <form className="card stack" onSubmit={save}>
        <h2>Add or change a person</h2>
        <label>
          Email
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@company.com" />
        </label>
        <label>
          Name (optional)
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          Role
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        {form.role !== 'admin' && (
          <fieldset className="checks">
            <legend>Projects</legend>
            {projects.map((p) => (
              <label key={p.id} className="check">
                <input type="checkbox" checked={form.projects.includes(p.id)} onChange={() => toggle(p.id)} />
                {p.name}
              </label>
            ))}
          </fieldset>
        )}
        {error && <p className="error">{error}</p>}
        {msg && <p className="ok">{msg}</p>}
        <button disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>

      <h2>On the team</h2>
      {team === null && !error && <p className="muted">Loading…</p>}
      {team?.members.map((m) => (
        <article key={m.id} className="card">
          <div className="bar">
            <div>
              <strong>{m.full_name && !m.full_name.includes('@') ? m.full_name : m.email}</strong>
              <p className="muted small-text">{m.email}</p>
            </div>
            <span className="chip-type">{ROLE_LABEL[m.role]}</span>
          </div>
          <p className="muted small-text">
            {m.role === 'admin' ? 'All projects' : m.projects.length ? m.projects.map(pname).join(', ') : 'No projects yet'}
          </p>
          {!isMe(m) && (
            <div className="row">
              <button className="secondary small" onClick={() => edit(m)}>Change</button>
              <button className="secondary small" onClick={() => remove(m)}>Remove</button>
            </div>
          )}
        </article>
      ))}

      {team?.invites.length > 0 && (
        <>
          <h2>Invited, not signed up yet</h2>
          {team.invites.map((i) => (
            <article key={i.email} className="card">
              <div className="bar">
                <strong>{i.full_name || i.email}</strong>
                <span className="chip-type">{ROLE_LABEL[i.role]}</span>
              </div>
              <p className="muted small-text">{i.email} · {i.role === 'admin' ? 'All projects' : i.projects.map(pname).join(', ') || 'No projects'}</p>
              <div className="row">
                <button className="secondary small" onClick={() => remove({ email: i.email })}>Cancel invite</button>
              </div>
            </article>
          ))}
        </>
      )}
    </Layout>
  )
}
