import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { STAGES, stageIndex } from '../lib/stages'
import HouseIllustration from '../components/HouseIllustration'

const fmtShort = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const fmtDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

function ClaimForm({ onClaimed }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('claim_house', { code })
    if (error) setError(error.message)
    else {
      setCode('')
      onClaimed()
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="card stack">
      <label>
        House code
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. 3F9A12BC" autoCapitalize="characters" required />
      </label>
      {error && <p className="error">{error}</p>}
      <button disabled={busy}>{busy ? 'Checking…' : 'Add my house'}</button>
    </form>
  )
}

function HouseView({ house }) {
  const [reports, setReports] = useState(null)
  const [urls, setUrls] = useState({})
  const [stageDates, setStageDates] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      supabase
        .from('daily_reports')
        .select('stage, report_date')
        .eq('house_id', house.id)
        .not('stage', 'is', null)
        .then(({ data }) => {
          if (cancelled || !data) return
          const first = {}
          for (const r of data) if (!first[r.stage] || r.report_date < first[r.stage]) first[r.stage] = r.report_date
          setStageDates(first)
        })
      const { data, error } = await supabase
        .from('daily_reports')
        .select('id, report_date, activities, areas, note, report_photos(id, storage_path)')
        .eq('house_id', house.id)
        .order('report_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(30)
      if (cancelled) return
      if (error) return setError(error.message)
      setReports(data)
      const paths = data.flatMap((r) => r.report_photos.map((p) => p.storage_path))
      if (paths.length) {
        const { data: signed } = await supabase.storage.from('report-photos').createSignedUrls(paths, 3600)
        if (!cancelled && signed) setUrls(Object.fromEntries(signed.map((s) => [s.path, s.signedUrl])))
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [house.id])

  const current = stageIndex(house.current_stage)

  return (
    <>
      <section className="card">
        <HouseIllustration type={house.house_type} stage={house.current_stage} />
        <div className="bar">
          <h2>{house.name}</h2>
          <strong className="pct">{house.progress_percent}%</strong>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={house.progress_percent} aria-valuemin="0" aria-valuemax="100">
          <div style={{ width: house.progress_percent + '%' }} />
        </div>
        <ol className="stages">
          {STAGES.map((s, i) => (
            <li key={s.key} className={i < current ? 'done' : i === current ? 'now' : ''}>
              <span className="dot">{i < current ? '✓' : i + 1}</span>
              {s.label}
              {stageDates[s.key] && <small>since {fmtShort(stageDates[s.key])}</small>}
            </li>
          ))}
        </ol>
      </section>

      <h2>Progress updates</h2>
      {error && <p className="error">{error}</p>}
      {reports === null && !error && <p className="muted">Loading…</p>}
      {reports?.length === 0 && <p className="muted">No updates yet. Check back soon.</p>}
      {reports?.map((r) => (
        <article key={r.id} className="card">
          <h3>{fmtDate(r.report_date)}</h3>
          {r.areas?.length > 0 && (
            <ul className="tags areas">
              {r.areas.map((a) => <li key={a}>📍 {a}</li>)}
            </ul>
          )}
          {r.activities.length > 0 && (
            <ul className="tags">
              {r.activities.map((a) => <li key={a}>{a}</li>)}
            </ul>
          )}
          {r.note && <p>{r.note}</p>}
          {r.report_photos.length > 0 && (
            <div className="gallery">
              {r.report_photos.map((p) =>
                urls[p.storage_path] ? (
                  <a key={p.id} href={urls[p.storage_path]} target="_blank" rel="noreferrer">
                    <img src={urls[p.storage_path]} loading="lazy" alt={`Site photo, ${fmtDate(r.report_date)}`} />
                  </a>
                ) : (
                  <div key={p.id} className="ph" />
                ),
              )}
            </div>
          )}
        </article>
      ))}
    </>
  )
}

export default function Dashboard() {
  const { profile, role, signOut } = useAuth()
  const [houses, setHouses] = useState(null)
  const [houseId, setHouseId] = useState('')
  const [adding, setAdding] = useState(false)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase
      .from('houses')
      .select('id, unit_number, name, house_type, current_stage, progress_percent')
      .order('unit_number')
      .then(({ data, error }) => {
        if (error) return setError(error.message)
        setHouses(data)
        setHouseId((cur) => (data.some((h) => h.id === cur) ? cur : (data[0]?.id ?? '')))
      })
  }, [version])

  const house = houses?.find((h) => h.id === houseId)

  return (
    <main className="page">
      <header className="bar">
        <h1>{role === 'client' ? 'Your house' : 'All houses'}</h1>
        <button className="secondary small" onClick={signOut}>Sign out</button>
      </header>
      <p className="muted">Hello, {profile.full_name}</p>
      {error && <p className="error">{error}</p>}
      {houses === null && !error && <p className="muted">Loading…</p>}

      {houses?.length === 0 && (
        <>
          <p>Enter the house code you were given to see your house.</p>
          <ClaimForm onClaimed={() => setVersion((v) => v + 1)} />
        </>
      )}

      {houses?.length > 0 && (
        <>
          {houses.length > 1 && (
            <label>
              House
              <select value={houseId} onChange={(e) => setHouseId(e.target.value)}>
                {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
            </label>
          )}
          {house && <HouseView key={house.id} house={house} />}
          {role === 'client' && (
            <p>
              {adding ? (
                <ClaimForm onClaimed={() => { setAdding(false); setVersion((v) => v + 1) }} />
              ) : (
                <button className="secondary" onClick={() => setAdding(true)}>+ Add another house</button>
              )}
            </p>
          )}
        </>
      )}
    </main>
  )
}
