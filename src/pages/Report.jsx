import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/compressImage'
import { STAGES, overallPercent } from '../lib/stages'
import Layout from '../components/Layout'
import { AREAS } from '../lib/areas'
import { groupByProject } from '../lib/projects'

const COMMON_ACTIVITIES = [
  'Site clearing', 'Excavation', 'Foundation walling', 'Formwork',
  'Beams casting', 'Slab casting', 'Masonry walls', 'Roofing',
  'Electrical works', 'Plumbing works', 'Plastering', 'Painting',
]

// Show the house name; only add the number if the name doesn't already contain it
const houseLabel = (h) => (h.name.includes(String(h.unit_number)) ? h.name : `House ${h.unit_number} – ${h.name}`)

const today = () => new Date().toLocaleDateString('en-CA') // local YYYY-MM-DD

export default function Report() {
  const { role } = useAuth()
  const [houses, setHouses] = useState([])
  const [houseId, setHouseId] = useState('')
  const [stage, setStage] = useState('')
  const [stageProgress, setStageProgress] = useState(0)
  const [params] = useSearchParams()
  const wantedHouse = params.get('house')
  const [date, setDate] = useState(today())
  const [activities, setActivities] = useState([])
  const [custom, setCustom] = useState('')
  const [note, setNote] = useState('')
  const [areas, setAreas] = useState([])
  const [isPublic, setIsPublic] = useState(true)
  const [photos, setPhotos] = useState([]) // { blob, url }
  const [status, setStatus] = useState('') // progress text while sending
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase
      .from('houses')
      .select('id, unit_number, name, current_stage, stage_progress, progress_percent, claim_code, projects(name)')
      .order('unit_number')
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else {
          setHouses(data)
          const w = data.find((h) => h.id === wantedHouse) // arrived from the Overview with ?house=
          if (w) {
            setHouseId(w.id)
            setStage(w.current_stage)
            setStageProgress(w.stage_progress)
          }
        }
      })
  }, [wantedHouse])

  function pickHouse(id) {
    setHouseId(id)
    const h = houses.find((x) => x.id === id)
    if (h) {
      setStage(h.current_stage)
      setStageProgress(h.stage_progress)
    }
  }

  const toggleArea = (a) => setAreas((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]))

  const toggle = (a) =>
    setActivities((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]))

  function addCustom() {
    const a = custom.trim()
    if (a && !activities.includes(a)) setActivities((cur) => [...cur, a])
    setCustom('')
  }

  async function onPickPhotos(e) {
    const files = [...e.target.files]
    e.target.value = '' // allow picking the same photo again
    setStatus('Preparing photos…')
    try {
      const added = []
      for (const f of files) {
        const blob = await compressImage(f)
        added.push({ blob, url: URL.createObjectURL(blob) })
      }
      setPhotos((cur) => [...cur, ...added])
    } catch (err) {
      setError(err.message)
    }
    setStatus('')
  }

  function removePhoto(i) {
    URL.revokeObjectURL(photos[i].url)
    setPhotos((cur) => cur.filter((_, j) => j !== i))
  }

  function reset() {
    photos.forEach((p) => URL.revokeObjectURL(p.url))
    setActivities([])
    setNote('')
    setAreas([])
    setPhotos([])
    setDone(false)
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (!houseId) return setError('Choose a house.')
    if (activities.length === 0 && !note.trim() && photos.length === 0)
      return setError('Add at least one activity, a note or a photo.')

    setBusy(true)
    try {
      // Update stage/progress first: it is safe to repeat if the rest fails and the user retries.
      const house = houses.find((h) => h.id === houseId)
      if (stage !== house.current_stage || stageProgress !== house.stage_progress) {
        const { error: hErr } = await supabase
          .from('houses')
          .update({ current_stage: stage, stage_progress: stageProgress })
          .eq('id', houseId)
        if (hErr) throw hErr
        setHouses((cur) => cur.map((h) => (h.id === houseId ? { ...h, current_stage: stage, stage_progress: stageProgress, progress_percent: overallPercent(stage, stageProgress) } : h)))
      }
      const reportId = crypto.randomUUID()
      const paths = []
      // Upload photos first: if one fails, no half-empty report is created.
      for (let i = 0; i < photos.length; i++) {
        setStatus(`Uploading photo ${i + 1} of ${photos.length}…`)
        const path = `${houseId}/${reportId}/${crypto.randomUUID()}.jpg`
        const { error } = await supabase.storage
          .from('report-photos')
          .upload(path, photos[i].blob, { contentType: 'image/jpeg' })
        if (error) throw error
        paths.push(path)
      }
      setStatus('Saving report…')
      const { error: repErr } = await supabase.from('daily_reports').insert({
        id: reportId,
        house_id: houseId,
        report_date: date,
        activities,
        note: note.trim() || null,
        stage,
        areas,
        // Admins publish directly; site team only ask, and an admin approves (enforced by the database too).
        ...(role === 'admin' ? { is_public: isPublic } : { publish_requested: isPublic }),
      })
      if (repErr) throw repErr
      if (paths.length) {
        const { error: phErr } = await supabase
          .from('report_photos')
          .insert(paths.map((storage_path) => ({ report_id: reportId, storage_path })))
        if (phErr) throw phErr
      }
      setDone(true)
    } catch (err) {
      setError(err.message || 'Something went wrong. Check your connection and try again.')
    }
    setStatus('')
    setBusy(false)
  }

  if (done)
    return (
      <Layout>
        <div className="card center done">
          <div className="tick">✓</div>
          <h1>Report sent</h1>
          <p className="muted">
            The client can see it now
            {isPublic ? (role === 'admin' ? ', and it is shown on the company website' : '. It goes on the company website once an admin approves it') : ''}.
          </p>
          <div className="stack">
            <button onClick={reset}>Send another report</button>
          </div>
        </div>
      </Layout>
    )

  const house = houses.find((h) => h.id === houseId)

  return (
    <Layout>
      <div className="pagehead">
        <h1>Daily report</h1>
        <p className="muted">Tell the client what happened on site today.</p>
      </div>

      <form onSubmit={onSubmit} className="reportform">
        <section className="card stack">
          <h2><span className="stepno">1</span> House and stage</h2>
          <label>
            House
            <select value={houseId} onChange={(e) => pickHouse(e.target.value)} required>
              <option value="">Choose a house…</option>
              {groupByProject(houses).length > 1
                ? groupByProject(houses).map((g) => (
                    <optgroup key={g.project} label={g.project}>
                      {g.houses.map((h) => <option key={h.id} value={h.id}>{houseLabel(h)}</option>)}
                    </optgroup>
                  ))
                : houses.map((h) => <option key={h.id} value={h.id}>{houseLabel(h)}</option>)}
            </select>
          </label>

          {house && (
            <>
              <label>
                Current build stage
                <select
                  value={stage}
                  onChange={(e) => {
                    setStage(e.target.value)
                    setStageProgress(house.current_stage === e.target.value ? house.stage_progress : 0)
                  }}
                >
                  {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </label>
              <label>
                How far is this stage? <strong className="pct-inline">{stageProgress}%</strong>
                <input type="range" min="0" max="100" step="5" value={stageProgress} onChange={(e) => setStageProgress(Number(e.target.value))} />
              </label>
              <div className="preview">
                <span>Whole house will show</span>
                <strong>{overallPercent(stage, stageProgress)}%</strong>
              </div>
              {role === 'admin' && (
                <p className="muted small-text">Client code for this house: <strong>{house.claim_code}</strong></p>
              )}
            </>
          )}
        </section>

        <section className="card stack">
          <h2><span className="stepno">2</span> Work done</h2>
          <label>
            Date
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <fieldset>
            <legend>Activities</legend>
            <div className="chips">
              {[...new Set([...COMMON_ACTIVITIES, ...activities])].map((a) => (
                <label key={a} className={'chip' + (activities.includes(a) ? ' on' : '')}>
                  <input type="checkbox" checked={activities.includes(a)} onChange={() => toggle(a)} />
                  {a}
                </label>
              ))}
            </div>
            <div className="row">
              <input
                value={custom}
                placeholder="Other activity…"
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustom())}
              />
              <button type="button" className="secondary" onClick={addCustom}>Add</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Which part of the house?</legend>
            <div className="chips">
              {AREAS.map((a) => (
                <label key={a} className={'chip' + (areas.includes(a) ? ' on' : '')}>
                  <input type="checkbox" checked={areas.includes(a)} onChange={() => toggleArea(a)} />
                  {a}
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className="card stack">
          <h2><span className="stepno">3</span> Photos and note</h2>
          <label className="photo-btn">
            📷 Add photos
            <input type="file" accept="image/*" multiple hidden onChange={onPickPhotos} />
          </label>
          {photos.length > 0 && (
            <div className="thumbs">
              {photos.map((p, i) => (
                <div key={p.url} className="thumb">
                  <img src={p.url} alt={`Photo ${i + 1}`} />
                  <button type="button" aria-label="Remove photo" onClick={() => removePhoto(i)}>×</button>
                </div>
              ))}
            </div>
          )}
          <label>
            Note (optional)
            <textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything the client should know…" />
          </label>
          <label className="check">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            {role === 'admin' ? 'Also show this update on the company website' : 'Ask to show this on the company website (an admin approves it first)'}
          </label>
        </section>

        <div className="sendbar">
          {error && <p className="error">{error}</p>}
          {status && <p className="muted">{status}</p>}
          <button disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
        </div>
      </form>
    </Layout>
  )
}
