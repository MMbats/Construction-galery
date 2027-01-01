import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { signedUrlMap } from '../lib/photos'
import { STAGES, stageIndex } from '../lib/stages'
import Layout from '../components/Layout'
import HouseHero from '../components/HouseHero'
import Lightbox from '../components/Lightbox'
import UpdatesTab from '../components/UpdatesTab'
import PhotosTab from '../components/PhotosTab'
import SnagsTab from '../components/SnagsTab'
import MessagesTab from '../components/MessagesTab'
import { groupByProject } from '../lib/projects'
import SmsSettings from '../components/SmsSettings'
import Subscription from '../components/Subscription'

const fmtShort = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function ClaimForm({ onClaimed, initialCode = '' }) {
  const [code, setCode] = useState(initialCode)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await supabase.rpc('claim_house', { code })
    if (error) setError(error.message)
    else if (!data) setError('That code was not recognised. Check it and try again.')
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
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. K7M2XP" maxLength={12} autoCapitalize="characters" required />
      </label>
      {error && <p className="error">{error}</p>}
      <button disabled={busy}>{busy ? 'Checking…' : 'Add my house'}</button>
    </form>
  )
}

function HouseView({ house }) {
  const { session, role } = useAuth()
  const me = session.user.id
  const [tab, setTab] = useState('updates')
  const [reports, setReports] = useState(null)
  const [urls, setUrls] = useState({})
  const [stageDates, setStageDates] = useState({})
  const [unread, setUnread] = useState(0)
  const [about, setAbout] = useState(null)
  const [box, setBox] = useState(null) // lightbox: { photos, index }
  const [error, setError] = useState('')

  const refreshUnread = useCallback(async () => {
    const { data: rd } = await supabase
      .from('message_reads').select('last_read_at').eq('house_id', house.id).eq('user_id', me).maybeSingle()
    let q = supabase.from('messages').select('id', { count: 'exact', head: true }).eq('house_id', house.id).neq('author', me)
    if (rd) q = q.gt('created_at', rd.last_read_at)
    const { count } = await q
    setUnread(count ?? 0)
  }, [house.id, me])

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
        .limit(40)
      if (cancelled) return
      if (error) return setError(error.message)
      setReports(data)
      const map = await signedUrlMap(data.flatMap((r) => r.report_photos.map((p) => p.storage_path)))
      if (!cancelled) setUrls(map)
    }
    load()
    refreshUnread()
    return () => {
      cancelled = true
    }
  }, [house.id, refreshUnread])

  const current = stageIndex(house.current_stage)
  const tabs = [
    ['updates', 'Updates'],
    ['photos', 'Photos'],
    ['issues', 'Issues'],
    ['messages', 'Messages' + (unread ? ` (${unread})` : '')],
  ].filter(([k]) => k !== 'messages' || role !== 'developer') // buyer messages are private from the developer

  return (
    <>
      <HouseHero house={house} lastUpdate={reports?.[0]?.report_date} updates={reports?.length} />

      <section className="card">
        <h3>Build stages</h3>
        <ol className="stages">
          {STAGES.map((s, i) => (
            <li key={s.key} className={i < current ? 'done' : i === current ? 'now' : ''}>
              <span className="dot">{i < current ? '✓' : i + 1}</span>
              {s.label}
              {(i === current || stageDates[s.key]) && (
                <small>{[i === current && `${house.stage_progress}%`, stageDates[s.key] && `since ${fmtShort(stageDates[s.key])}`].filter(Boolean).join(' · ')}</small>
              )}
            </li>
          ))}
        </ol>
      </section>

      <nav className="tabs">
        {tabs.map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>

      {error && <p className="error">{error}</p>}
      {tab === 'updates' && (
        <UpdatesTab reports={reports} urls={urls} onOpenPhoto={(photos, index) => setBox({ photos, index })} onAsk={role === 'developer' ? null : (r) => { setAbout(r); setTab('messages') }} />
      )}
      {tab === 'photos' && <PhotosTab reports={reports} urls={urls} onOpenPhoto={(photos, index) => setBox({ photos, index })} />}
      {tab === 'issues' && <SnagsTab house={house} role={role} />}
      {tab === 'messages' && (
        <MessagesTab house={house} reports={reports} about={about} onClearAbout={() => setAbout(null)} onRead={refreshUnread} />
      )}

      {box && <Lightbox photos={box.photos} index={box.index} onIndex={(i) => setBox({ ...box, index: i })} onClose={() => setBox(null)} />}
    </>
  )
}

export default function Dashboard() {
  const { role, session } = useAuth()
  const [houses, setHouses] = useState(null)
  const [houseId, setHouseId] = useState('')
  const [adding, setAdding] = useState(false)
  const [paidCount, setPaidCount] = useState(0) // reloads the SMS box after a payment
  const onPaid = useCallback(() => setPaidCount((n) => n + 1), [])
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [params, setParams] = useSearchParams()
  const wanted = params.get('house')
  const linkCode = params.get('code') ?? ''

  useEffect(() => {
    supabase
      .from('houses')
      .select('id, unit_number, name, house_type, current_stage, stage_progress, progress_percent, projects(name)')
      .order('unit_number')
      .then(({ data, error }) => {
        if (error) return setError(error.message)
        setHouses(data)
        setHouseId((cur) => {
          const want = wanted || cur
          return data.some((h) => h.id === want) ? want : (data[0]?.id ?? '')
        })
      })
  }, [version, wanted])

  const house = houses?.find((h) => h.id === houseId)

  return (
    <Layout>
      <div className="pagehead">
        <h1>{role === 'client' ? 'Your house' : 'Houses'}</h1>
      </div>
      {error && <p className="error">{error}</p>}
      {houses === null && !error && <p className="muted">Loading…</p>}

      {houses?.length === 0 && (
        <>
          <p>Enter the house code you were given to see your house.</p>
          <ClaimForm initialCode={linkCode || session.user.user_metadata?.house_code || ''} onClaimed={() => { setParams({}, { replace: true }); setVersion((v) => v + 1) }} />
          {role === 'client' && (
            <p className="muted">
              Company staff? You don't need a code. Ask the admin to add this exact email on the Team page,
              then sign out and back in.
            </p>
          )}
        </>
      )}

      {houses?.length > 0 && (
        <>
          {houses.length > 1 && (
            <label>
              House
              <select value={houseId} onChange={(e) => setHouseId(e.target.value)}>
                {groupByProject(houses).length > 1
                  ? groupByProject(houses).map((g) => (
                      <optgroup key={g.project} label={g.project}>
                        {g.houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                      </optgroup>
                    ))
                  : houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
            </label>
          )}
          {house && <HouseView key={house.id} house={house} />}
          {role === 'client' && <Subscription onChange={onPaid} />}
          {role === 'client' && <SmsSettings key={paidCount} />}
          {role === 'client' && (
            <div className="addhouse">
              {adding || linkCode ? (
                <ClaimForm initialCode={linkCode} onClaimed={() => { setAdding(false); setParams({}, { replace: true }); setVersion((v) => v + 1) }} />
              ) : (
                <button className="secondary" onClick={() => setAdding(true)}>+ Add another house</button>
              )}
            </div>
          )}
        </>
      )}
    </Layout>
  )
}
