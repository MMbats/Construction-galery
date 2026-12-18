import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'

const fmt = (d) =>
  new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function MessagesTab({ house, reports, about, onClearAbout, onRead }) {
  const { session, role } = useAuth()
  const me = session.user.id
  const staff = role !== 'client'
  const [msgs, setMsgs] = useState(null)
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('id, report_id, author, from_staff, body, created_at')
      .eq('house_id', house.id)
      .order('created_at')
    if (error) return setError(error.message)
    setMsgs(data)
    await supabase.from('message_reads').upsert({ user_id: me, house_id: house.id, last_read_at: new Date().toISOString() })
    onRead?.()
  }, [house.id, me, onRead])

  useEffect(() => {
    load()
    const t = setInterval(load, 20000) // light polling; realtime can come later
    return () => clearInterval(t)
  }, [load])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [msgs?.length])

  async function send(e) {
    e.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    setError('')
    const { error } = await supabase.from('messages').insert({
      house_id: house.id,
      report_id: about?.id ?? null,
      body: body.trim(),
    })
    if (error) setError(error.message)
    else {
      setBody('')
      onClearAbout?.()
      await load()
    }
    setBusy(false)
  }

  const reportLabel = (id) => {
    const r = reports?.find((x) => x.id === id)
    return r ? new Date(r.report_date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null
  }

  return (
    <>
      <h2>Messages</h2>
      {error && <p className="error">{error}</p>}
      {msgs === null && <p className="muted">Loading…</p>}
      {msgs?.length === 0 && <p className="muted">No messages yet. Ask a question about your house below.</p>}
      <div className="chat">
        {msgs?.map((m) => (
          <div key={m.id} className={'msg ' + (m.author === me ? 'me' : 'them')}>
            <small className="muted">
              {m.author === me ? 'You' : m.from_staff ? 'Site team' : 'Client'} · {fmt(m.created_at)}
            </small>
            {m.report_id && reportLabel(m.report_id) && <small className="ref">Re: update of {reportLabel(m.report_id)}</small>}
            <p>{m.body}</p>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="stack">
        {about && (
          <p className="ref">
            About the update of {reportLabel(about.id)} <button type="button" className="link" onClick={onClearAbout}>remove</button>
          </p>
        )}
        <textarea rows="2" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder={staff ? 'Reply to the client…' : 'Ask a question…'} />
        <button disabled={busy || !body.trim()}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
    </>
  )
}
