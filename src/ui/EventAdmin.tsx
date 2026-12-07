import { useEffect, useState } from 'react'
import type { EventView } from '../../server/events'
import { translate, type Language } from './language'
import { roomsApi } from './OnlineRoom'
import { countdown, eventThemes } from './eventPlan'

const KEY = 'touch-admin-key'
const readKey = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }
const saveKey = (key: string) => { try { if (key) localStorage.setItem(KEY, key); else localStorage.removeItem(KEY) } catch { /* this device only */ } }
/** A local "YYYY-MM-DDTHH:MM" for a datetime-local field. */
const localInput = (ms: number) => {
  const d = new Date(ms), two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`
}

/**
 * The owner's screen for scheduling events, reached only by the address #admin. The key is the server's
 * TOUCH_ADMIN_KEY; it is kept on this device and the server refuses every request without it.
 */
export function EventAdmin({ language, close }: { language: Language; close: () => void }) {
  const he = language === 'he'
  const say = (en: string, heb: string) => he ? heb : en
  const [key, setKey] = useState(readKey)
  const [draft, setDraft] = useState('')
  const [events, setEvents] = useState<EventView[]>()
  const [theme, setTheme] = useState<EventView['theme']>('midnight')
  const [size, setSize] = useState<8 | 16>(8)
  const [starts, setStarts] = useState(() => localInput(Date.now() + 3_600_000))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function call(path: string, body?: object, with_ = key) {
    const res = await fetch(roomsApi + '/api/admin/events' + path, {
      method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(20_000),
      headers: { Authorization: 'Bearer ' + with_, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
    })
    const result = await res.json().catch(() => ({}))
    if (!res.ok) throw Object.assign(new Error((result as { error?: string }).error || 'Server unavailable'), { status: res.status })
    return result
  }
  async function load(with_ = key) {
    try {
      const result = await call('', undefined, with_) as { events: EventView[] }
      setEvents(result.events)
      return true
    } catch (error) {
      const status = (error as { status?: number }).status
      if (status === 403) { saveKey(''); setKey(''); setEvents(undefined) }
      setMessage(status === 403 ? say('Wrong admin key.', 'מפתח ניהול שגוי.')
        : status === 503 ? say('TOUCH_ADMIN_KEY is not set on the server.', 'המפתח TOUCH_ADMIN_KEY לא הוגדר בשרת.')
        : say('Could not reach the server.', 'אין חיבור לשרת.'))
      return false
    }
  }
  useEffect(() => { if (key) void load() }, [])

  async function enter() {
    const value = draft.trim()
    if (!value) return
    setBusy(true)
    if (await load(value)) { saveKey(value); setKey(value); setDraft(''); setMessage('') }
    setBusy(false)
  }
  async function schedule() {
    const at = new Date(starts).getTime()
    if (!Number.isFinite(at)) return setMessage(say('Choose a start time.', 'בחר מועד התחלה.'))
    setBusy(true)
    try {
      await call('', { theme, size, starts: at })
      await load()
      setMessage(say('Event scheduled.', 'האירוע נקבע.'))
    } catch (error) {
      setMessage((error as Error).message === 'Choose a start time in the next 60 days'
        ? say('Choose a start time in the next 60 days.', 'בחר מועד ב־60 הימים הקרובים.') : (error as Error).message)
    } finally { setBusy(false) }
  }
  async function cancel(id: string) {
    if (!confirm(say('Cancel this event?', 'לבטל את האירוע?'))) return
    setBusy(true)
    try { await call('/' + id + '/cancel', {}); await load() } catch (error) { setMessage((error as Error).message) } finally { setBusy(false) }
  }
  const name = (id: string) => translate(language, eventThemes.find(t => t.id === id)?.name ?? id)
  const status = (event: EventView) => event.status === 'scheduled'
    ? say(`Starts in ${countdown(event.starts - event.now)}`, `מתחיל בעוד ${countdown(event.starts - event.now)}`)
    : event.status === 'running' ? say('Live', 'בשידור') : event.status === 'done' ? say('Ended', 'הסתיים') : say('Cancelled', 'בוטל')

  return <main className="event-admin" dir={he ? 'rtl' : 'ltr'}>
    <header><h1>{say('Events · Owner', 'אירועים · ניהול')}</h1>
      <button onClick={close}>{say('Lobby', 'לובי')}</button></header>
    {!key ? <section className="admin-card">
      <label>{say('Admin key', 'מפתח ניהול')}
        <input type="password" autoComplete="current-password" value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') void enter() }} /></label>
      <p>{say('The key set as TOUCH_ADMIN_KEY on the server. It stays on this device.', 'המפתח שהוגדר כ־TOUCH_ADMIN_KEY בשרת. הוא נשמר רק במכשיר הזה.')}</p>
      <button className="gold" disabled={busy || !draft.trim()} onClick={() => void enter()}>{say('Enter', 'כניסה')}</button>
    </section> : <>
      <section className="admin-card">
        <h2>{say('Schedule an event', 'קביעת אירוע')}</h2>
        <label>{say('Event', 'אירוע')}
          <select value={theme} onChange={e => setTheme(e.target.value as EventView['theme'])}>
            {eventThemes.map(t => <option key={t.id} value={t.id}>{name(t.id)}</option>)}
          </select></label>
        <label>{say('Starts (registration closes)', 'מועד התחלה (סגירת ההרשמה)')}
          <input type="datetime-local" value={starts} onChange={e => setStarts(e.target.value)} /></label>
        <fieldset><legend>{say('Players', 'שחקנים')}</legend>
          {([8, 16] as const).map(n => <label key={n} className="admin-choice"><input type="radio" name="size" checked={size === n} onChange={() => setSize(n)} />{n}</label>)}
        </fieldset>
        <p>{say('Seats nobody takes are filled with Hard bots when registration closes.', 'מקומות שלא נתפסו יושלמו בבוטים ברמת קשה כשההרשמה תיסגר.')}</p>
        <button className="gold" disabled={busy} onClick={() => void schedule()}>{say('Schedule', 'קבע אירוע')}</button>
      </section>
      <section className="admin-card">
        <h2>{say('Events', 'אירועים')}</h2>
        {events && !events.length && <p>{say('No events yet.', 'אין אירועים עדיין.')}</p>}
        <ul className="admin-list">
          {events?.map(event => <li key={event.id}>
            <div><b>{name(event.theme)} · {event.size}</b>
              <small dir="ltr">{new Date(event.starts).toLocaleString(language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
              <small>{status(event)} · {say(`${event.registered} registered`, `${event.registered} נרשמו`)}</small></div>
            {event.status === 'scheduled' && <button disabled={busy} onClick={() => void cancel(event.id)}>{say('Cancel', 'ביטול')}</button>}
          </li>)}
        </ul>
        <button className="admin-link" onClick={() => { saveKey(''); setKey(''); setEvents(undefined) }}>{say('Forget the key on this device', 'שכח את המפתח במכשיר הזה')}</button>
      </section>
    </>}
    {message && <p className="admin-message" role="status">{message}</p>}
  </main>
}
