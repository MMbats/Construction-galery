import { useState } from 'react'
import { supabase } from '../lib/supabase'

const day = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })

export default function BookVisit({ plot, onPlot, plots }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [date, setDate] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('request_visit', {
      p_project: 'Elimi Meadows', p_plot: plot, p_name: name, p_phone: phone, p_day: date, p_note: note,
    })
    setBusy(false)
    if (error) return setError(error.message)
    setDone(true)
  }

  return (
    <section className="pj-section" id="visit">
      <h2>Book a visit</h2>
      {done ? (
        <div role="status">
          <p>Thank you, {name.trim()}. Your request is in. Nextage will call you to confirm the day.</p>
          <button className="secondary" onClick={() => { setDone(false); setDate(''); setNote('') }}>Book another visit</button>
        </div>
      ) : (
        <form className="pj-form" onSubmit={submit}>
          <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} autoComplete="name" required /></label>
          <label>Phone number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="0712 345 678" required /></label>
          <label>Day<input type="date" value={date} min={day(1)} max={day(90)} onChange={(e) => setDate(e.target.value)} required /></label>
          <label>
            Plot
            <select value={plot ?? ''} onChange={(e) => onPlot(Number(e.target.value) || null)}>
              <option value="">Not sure yet</option>
              {plots.map((n) => <option key={n} value={n}>Plot {n}</option>)}
            </select>
          </label>
          <label className="wide">Anything we should know? (optional)<textarea rows="3" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="wide">
            {error && <p className="error" role="alert">{error}</p>}
            <button disabled={busy}>{busy ? 'Sending…' : 'Book a visit'}</button>
            <p className="muted small-text">Your number is only used to arrange this visit.</p>
          </div>
        </form>
      )}
    </section>
  )
}
