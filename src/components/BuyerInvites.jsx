import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const message = (email, house) =>
  `Hello, your progress page for ${house} is ready. Create your account with this email (${email}) and confirm it: ${window.location.origin}/signup`

export default function BuyerInvites({ onChanged }) {
  const [houses, setHouses] = useState([])
  const [invites, setInvites] = useState([])
  const [email, setEmail] = useState('')
  const [houseId, setHouseId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const [h, i] = await Promise.all([
      supabase.from('houses').select('id, name, projects(name)').order('unit_number'),
      supabase.from('buyer_invites').select('email, house_id, houses(name)').order('created_at'),
    ])
    if (h.error || i.error) return setError((h.error || i.error).message)
    setHouses(h.data)
    setInvites(i.data)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function invite(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMsg('')
    const { data, error } = await supabase.rpc('buyer_invite', { p_email: email, p_house: houseId })
    setBusy(false)
    if (error) return setError(error.message)
    setMsg(data === 'linked' ? 'They already have an account. The house is on their dashboard now.' : 'Invite saved. Copy the message below and send it to them.')
    setEmail('')
    await load()
    onChanged?.()
  }

  async function cancel(i) {
    setError('')
    const { error } = await supabase.from('buyer_invites').delete().eq('email', i.email).eq('house_id', i.house_id)
    if (error) return setError(error.message)
    load()
  }

  async function copy(i) {
    try {
      await navigator.clipboard.writeText(message(i.email, i.houses?.name ?? 'your house'))
      setMsg('Message copied.')
    } catch {
      setError('Could not copy. Check the browser clipboard permission.')
    }
  }

  return (
    <section className="card stack">
      <h2>Invite a buyer</h2>
      <form onSubmit={invite} className="stack">
        <label>
          Buyer's email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          House
          <select value={houseId} onChange={(e) => setHouseId(e.target.value)} required>
            <option value="">Choose a house…</option>
            {houses.map((h) => <option key={h.id} value={h.id}>{h.name}{h.projects?.name && ` (${h.projects.name})`}</option>)}
          </select>
        </label>
        {error && <p className="error">{error}</p>}
        {msg && <p className="ok">{msg}</p>}
        <button disabled={busy}>{busy ? 'Saving…' : 'Invite'}</button>
      </form>
      {invites.map((i) => (
        <div key={i.email + i.house_id} className="bar" style={{ flexWrap: 'wrap' }}>
          <span className="small-text">{i.email} · {i.houses?.name} · waiting for sign-up</span>
          <span className="row">
            <button className="secondary small" onClick={() => copy(i)}>Copy message</button>
            <button className="secondary small" onClick={() => cancel(i)}>Cancel</button>
          </span>
        </div>
      ))}
    </section>
  )
}
