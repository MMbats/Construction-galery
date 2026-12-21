import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/compressImage'
import { signedUrlMap } from '../lib/photos'
import { AREAS } from '../lib/areas'

const STATUS = {
  open: ['Reported', 'st-open'],
  in_progress: ['In progress', 'st-prog'],
  fixed: ['Fixed - please check', 'st-fixed'],
  verified: ['Confirmed ✓', 'st-done'],
}
const DEFAULT_HANDOVER = [
  'Final inspection with the client',
  'Keys and gate remotes handed over',
  'Electricity and water meter readings recorded',
  'As-built drawings and manuals provided',
  'Warranty and defects-liability information provided',
  'Site cleaned and handed over',
]
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export default function SnagsTab({ house, role }) {
  const staff = role === 'admin' || role === 'site_team'
  const client = role === 'client'
  const isAdmin = role === 'admin'
  const [snags, setSnags] = useState(null)
  const [items, setItems] = useState(null)
  const [urls, setUrls] = useState({})
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const [area, setArea] = useState('')
  const [desc, setDesc] = useState('')
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [s, h] = await Promise.all([
      supabase.from('snags').select('*').eq('house_id', house.id).order('created_at', { ascending: false }),
      supabase.from('handover_items').select('*').eq('house_id', house.id).order('label'),
    ])
    if (s.error || h.error) return setError((s.error || h.error).message)
    setSnags(s.data)
    setItems(h.data)
    setUrls(await signedUrlMap(s.data.map((x) => x.photo_path).filter(Boolean)))
  }, [house.id])

  useEffect(() => {
    load()
  }, [load])

  async function run(fn) {
    setError('')
    const { error } = await fn()
    if (error) setError(error.message)
    await load()
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      let photo_path = null
      if (photo) {
        photo_path = `${house.id}/snags/${crypto.randomUUID()}.jpg`
        const { error } = await supabase.storage
          .from('report-photos')
          .upload(photo_path, await compressImage(photo), { contentType: 'image/jpeg' })
        if (error) throw error
      }
      const { error } = await supabase.from('snags').insert({
        house_id: house.id,
        title: title.trim(),
        area: area || null,
        description: desc.trim() || null,
        photo_path,
      })
      if (error) throw error
      setTitle('')
      setArea('')
      setDesc('')
      setPhoto(null)
      await load()
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  const setStatus = (id, status) => run(() => supabase.rpc('set_snag_status', { snag: id, new_status: status }))
  const allAccepted = items?.length > 0 && items.every((i) => i.accepted_at)

  return (
    <>
      {error && <p className="error">{error}</p>}

      {(staff || client) && <h2>Report an issue</h2>}
      {(staff || client) && <form onSubmit={submit} className="card stack">
        <label>
          What is wrong?
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Crack above bedroom window" required />
        </label>
        <label>
          Where?
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">Not sure / other</option>
            {AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
        <label>
          More detail (optional)
          <textarea rows="2" value={desc} onChange={(e) => setDesc(e.target.value)} />
        </label>
        <label className="photo-btn">
          {photo ? `📷 ${photo.name}` : '📷 Add a photo (optional)'}
          <input type="file" accept="image/*" hidden onChange={(e) => setPhoto(e.target.files[0] ?? null)} />
        </label>
        <button disabled={busy}>{busy ? 'Sending…' : 'Submit'}</button>
      </form>}

      <h2>Snag list</h2>
      {snags === null && <p className="muted">Loading…</p>}
      {snags?.length === 0 && <p className="muted">Nothing reported yet.</p>}
      {snags?.map((s) => (
        <article key={s.id} className="card">
          <div className="bar">
            <h3>{s.title}</h3>
            <span className={'badge ' + STATUS[s.status][1]}>{STATUS[s.status][0]}</span>
          </div>
          <p className="muted">{[s.area, fmt(s.created_at)].filter(Boolean).join(' · ')}</p>
          {s.description && <p>{s.description}</p>}
          {s.photo_path && urls[s.photo_path] && (
            <a href={urls[s.photo_path]} target="_blank" rel="noreferrer">
              <img className="snag-img" src={urls[s.photo_path]} loading="lazy" alt={s.title} />
            </a>
          )}
          <div className="row">
            {staff && s.status === 'open' && <button className="secondary small" onClick={() => setStatus(s.id, 'in_progress')}>Start work</button>}
            {staff && (s.status === 'open' || s.status === 'in_progress') && <button className="small" onClick={() => setStatus(s.id, 'fixed')}>Mark fixed</button>}
            {client && s.status === 'fixed' && (
              <>
                <button className="small" onClick={() => setStatus(s.id, 'verified')}>Confirm it is fixed</button>
                <button className="secondary small" onClick={() => setStatus(s.id, 'open')}>Still a problem</button>
              </>
            )}
          </div>
        </article>
      ))}

      <h2>Handover</h2>
      {items?.length === 0 && (
        <div className="card">
          <p className="muted">The handover checklist has not been prepared yet.</p>
          {isAdmin && (
            <button className="small" onClick={() => run(() => supabase.from('handover_items').insert(DEFAULT_HANDOVER.map((label) => ({ house_id: house.id, label }))))}>
              Prepare handover checklist
            </button>
          )}
        </div>
      )}
      {items?.length > 0 && (
        <div className="card stack">
          {allAccepted && <p><strong>🎉 Handover complete.</strong></p>}
          {items.map((i) => (
            <div key={i.id} className="bar">
              <span>{i.accepted_at ? '✓ ' : ''}{i.label}</span>
              {i.accepted_at ? (
                <small className="muted">Accepted {fmt(i.accepted_at)}</small>
              ) : i.ready ? (
                client ? <button className="small" onClick={() => run(() => supabase.rpc('accept_handover_item', { item: i.id }))}>Accept</button> : <small className="muted">Awaiting client</small>
              ) : isAdmin ? (
                <button className="secondary small" onClick={() => run(() => supabase.from('handover_items').update({ ready: true }).eq('id', i.id))}>Mark ready</button>
              ) : (
                <small className="muted">Not ready yet</small>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
