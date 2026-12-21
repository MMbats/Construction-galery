import { useState } from 'react'
import { supabase } from '../lib/supabase'

const TYPES = [
  ['bungalow', 'Bungalow'],
  ['maisonette', 'Maisonette'],
  ['mansion', 'Mansion'],
  ['flat', 'Apartment block'],
  ['villa', 'Villa'],
]

// Admin-only: create a project, and add a numbered range of houses/plots to it in one go.
export default function ProjectTools({ projects, defaultProjectId, onChanged }) {
  const [open, setOpen] = useState('') // '' | 'project' | 'houses'
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [name, setName] = useState('')
  const [developer, setDeveloper] = useState('')
  const [location, setLocation] = useState('')

  const [projectId, setProjectId] = useState(defaultProjectId || '')
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(70)
  const [prefix, setPrefix] = useState('Plot')
  const [type, setType] = useState('bungalow')

  function close() {
    setOpen('')
    setError('')
  }

  async function addProject(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.from('projects').insert({
      name: name.trim(),
      developer: developer.trim() || null,
      location: location.trim() || null,
    })
    setBusy(false)
    if (error) return setError(error.message)
    setMsg(`Project "${name.trim()}" created.`)
    setName('')
    setDeveloper('')
    setLocation('')
    close()
    onChanged()
  }

  async function addHouses(e) {
    e.preventDefault()
    const a = Number(from)
    const b = Number(to)
    if (!projectId) return setError('Choose a project.')
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < a) return setError('Enter a valid range, for example 1 to 70.')
    if (b - a + 1 > 200) return setError('Add at most 200 at a time.')
    setBusy(true)
    setError('')
    const rows = []
    for (let n = a; n <= b; n++) {
      rows.push({ project_id: projectId, unit_number: n, name: `${prefix.trim() || 'House'} ${n}`, house_type: type })
    }
    const { error } = await supabase.from('houses').insert(rows)
    setBusy(false)
    if (error) {
      return setError(
        error.code === '23505' ? 'Some of those numbers already exist in this project. Pick a different range.' : error.message,
      )
    }
    setMsg(`Added ${rows.length} houses.`)
    close()
    onChanged()
  }

  return (
    <section className="card stack">
      <div className="row">
        <button className="secondary small" onClick={() => setOpen(open === 'project' ? '' : 'project')}>+ New project</button>
        <button className="secondary small" onClick={() => setOpen(open === 'houses' ? '' : 'houses')} disabled={!projects.length}>
          + Add houses
        </button>
        {msg && <span className="muted">{msg}</span>}
      </div>

      {open === 'project' && (
        <form onSubmit={addProject} className="stack">
          <label>Project name<input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Nazarene – Elimi Meadows" /></label>
          <label>Developer (optional)<input value={developer} onChange={(e) => setDeveloper(e.target.value)} /></label>
          <label>Location (optional)<input value={location} onChange={(e) => setLocation(e.target.value)} /></label>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button disabled={busy}>{busy ? 'Saving…' : 'Create project'}</button>
            <button type="button" className="secondary" onClick={close}>Cancel</button>
          </div>
        </form>
      )}

      {open === 'houses' && (
        <form onSubmit={addHouses} className="stack">
          <label>
            Project
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} required>
              <option value="">Choose a project…</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <div className="row">
            <label style={{ flex: 1 }}>From number<input type="number" min="1" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label style={{ flex: 1 }}>To number<input type="number" min="1" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          <label>Name prefix<input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="Plot" /></label>
          <label>
            House type
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <p className="muted small-text">Creates "{prefix.trim() || 'House'} {from}" to "{prefix.trim() || 'House'} {to}".</p>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button disabled={busy}>{busy ? 'Adding…' : 'Add houses'}</button>
            <button type="button" className="secondary" onClick={close}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  )
}
