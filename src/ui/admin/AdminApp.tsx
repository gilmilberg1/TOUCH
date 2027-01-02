import { useEffect, useState } from 'react'
import { Emblem } from '../EventArt'
import { adminCall, storeKey, storedKey } from './api'
import { Board } from './Board'
import { KitProvider, useKit, type Tab } from './kit'
import { DataPage, EventsPage, LobbyPage, PlayersPage } from './Pages'
import './admin.css'
import './board.css'

const TABS: Tab[] = ['board', 'events', 'players', 'lobby', 'data']
/** Filled icons, the same family as the game's own bar. */
const ICONS: Record<Tab, string> = {
  board: 'M3 4h8v7H3zM13 4h8v4h-8zM13 10h8v10h-8zM3 13h8v7H3z',
  events: 'M6 3h12v6c0 4-2.5 6.5-6 6.5S6 13 6 9zM10.5 15h3v3h-3zM7 18h10v3H7zM2.5 5H5v2.2c0 2 .5 3.2 1.5 4.3C3.8 11 2.5 8.5 2.5 5zM21.5 5H19v2.2c0 2-.5 3.2-1.5 4.3 2.7-.5 4-3 4-6.5z',
  players: 'M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM1.5 20c0-4.5 3-7 7.5-7s7.5 2.5 7.5 7zM15.5 4.3a4 4 0 0 1 0 7.4c1-2.3 1-5 0-7.4zM17 13.3c3.5.3 5.5 2.7 5.5 6.7h-4c0-2.8-.4-5-1.5-6.7z',
  lobby: 'M3 9v6h4l7 5V4L7 9zM16.5 7.5c2.5 2.5 2.5 6.5 0 9l1.6 1.6c3.4-3.4 3.4-8.8 0-12.2z',
  data: 'M3 13h4.5v8H3zM9.8 8h4.5v13H9.8zM16.5 3H21v18h-4.5z',
}
/** Old addresses (#admin/live, #admin/stats ...) open the page that holds them now. */
const OLD: Record<string, [Tab, string?]> = { overview: ['board'], live: ['events', 'live'], stats: ['data'], feed: ['data', 'log'] }
function fromHash(): [Tab, string?] {
  const id = location.hash.match(/^#admin\/(\w+)/)?.[1] ?? ''
  return (TABS as string[]).includes(id) ? [id as Tab] : OLD[id] ?? ['board']
}

/** The owner's admin at #admin: its own chunk, never loaded by players. */
export default function AdminApp({ language: initial, close }: { language: 'he' | 'en'; close: () => void }) {
  const [key, setKey] = useState(storedKey)
  const [language, setLanguage] = useState<'he' | 'en'>(() => { try { return (localStorage.getItem('touch-admin-language') as 'he' | 'en') || initial } catch { return initial } })
  const [start] = useState(fromHash)
  const [tab, setTab] = useState<Tab>(start[0])
  const [focus, setFocus] = useState<string | undefined>(start[1] ? start[1] + ':' + Date.now() : undefined)
  const [from, setFrom] = useState<Tab>(start[0])
  useEffect(() => { try { localStorage.setItem('touch-admin-language', language) } catch { /* optional */ } }, [language])
  useEffect(() => { history.replaceState(null, '', '#admin' + (tab === 'board' ? '' : '/' + tab)) }, [tab])
  useEffect(() => { document.title = 'TOUCH · Admin' }, [])
  const he = language === 'he'
  const say = (en: string, heb: string) => he ? heb : en
  if (!key) return <SignIn language={language} setLanguage={setLanguage} close={close} done={value => { storeKey(value); setKey(value) }} />
  const names: Record<Tab, string> = { board: say('Board', 'לוח'), events: say('Events', 'אירועים'), players: say('Players', 'שחקנים'), lobby: say('Lobby', 'לובי'), data: say('Data', 'נתונים') }
  const go = (next: Tab, target?: string) => { setFrom(tab); setTab(next); setFocus(target ? target + ':' + Date.now() : undefined); if (!target) window.scrollTo({ top: 0 }) }
  const focused = focus?.split(':')[0]
  const step = TABS.indexOf(tab) - TABS.indexOf(from)
  return <div className="adm ob" dir={he ? 'rtl' : 'ltr'} lang={language}>
    <KitProvider apiKey={key} language={language} go={go} onUnauthorized={() => { storeKey(''); setKey('') }}>
      <aside className="adm-rail">
        <div className="adm-brand"><span className="adm-brand-mark"><Emblem theme="midnight" /></span><div><b>TOUCH</b><small>{say('Owner', 'ניהול')}</small></div></div>
        <nav aria-label={say('Sections', 'אזורים')}>{TABS.map(id => <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[id]} /></svg><span>{names[id]}</span></button>)}</nav>
        <Footer language={language} setLanguage={setLanguage} close={close} signOut={() => { storeKey(''); setKey('') }} />
      </aside>
      <main className="adm-main" onTouchStart={swipeStart} onTouchEnd={e => { const dir = swipeEnd(e, he); if (dir) { const i = TABS.indexOf(tab) + dir; if (i >= 0 && i < TABS.length) go(TABS[i]) } }}>
        <header className="adm-top ob-bar">
          <span className="ob-brand">TOUCH</span>
          <h1>{names[tab]}</h1>
          <div className="adm-row">
            <button className="adm-icon lang" onClick={() => setLanguage(he ? 'en' : 'he')} aria-label={he ? 'English' : 'עברית'}>{he ? 'EN' : 'עב'}</button>
            <button className="adm-icon" onClick={close} aria-label={say('Back to the game', 'חזרה למשחק')} title={say('Back to the game', 'חזרה למשחק')}>♠</button>
          </div>
        </header>
        <div key={tab} className={'ob-page ' + (step > 0 ? 'ob-next' : step < 0 ? 'ob-prev' : '')}><Screen tab={tab} focus={focused} stamp={focus} /></div>
      </main>
      <Bar tab={tab} names={names} go={go} he={he} label={say('Sections', 'אזורים')} />
    </KitProvider>
  </div>
}

/** The game's own bar: the chosen page takes a wide gold pill that glides; the others keep icon and label. */
function Bar({ tab, names, go, he, label }: { tab: Tab; names: Record<Tab, string>; go: (t: Tab) => void; he: boolean; label: string }) {
  const at = TABS.indexOf(tab), one = 94 / 6.3, side = he ? 'right' : 'left'
  let x = 3
  const cells = TABS.map((id, i) => { const w = i === at ? one * 2.3 : one, start = x; x += w; return { id, start, w } })
  const chosen = cells[at]
  return <nav className="ob-nav" aria-label={label}>
    <span className="ob-well" style={{ [side]: `${chosen.start - .8}%`, width: `${chosen.w + 1.6}%` }} />
    <span className="ob-pill" style={{ [side]: `${chosen.start + 1}%`, width: `${chosen.w - 2}%` }} />
    {cells.map(({ id, start, w }) => <button key={id} className={id === tab ? 'on' : ''} aria-current={id === tab ? 'page' : undefined} onClick={() => go(id)} style={{ [side]: `${start}%`, width: `${w}%` }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[id]} /></svg><span>{names[id]}</span></button>)}
  </nav>
}

let touch: { x: number; y: number; at: number; skip: boolean } | undefined
function swipeStart(e: React.TouchEvent) {
  const t = e.touches[0], target = e.target as HTMLElement
  // Sheets, fields and anything that scrolls sideways keep their own gestures.
  touch = { x: t.clientX, y: t.clientY, at: Date.now(), skip: !!target.closest('input, textarea, select, .adm-sheet, .adm-scrim, [data-no-swipe], .adm-segmented, .adm-heat') }
}
/** +1 for the next page, -1 for the one before, 0 for no swipe; a flick toward the start edge goes forward. */
function swipeEnd(e: React.TouchEvent, rtl: boolean) {
  const t = e.changedTouches[0], s = touch
  touch = undefined
  if (!s || s.skip || Date.now() - s.at > 600) return 0
  const dx = t.clientX - s.x, dy = t.clientY - s.y
  if (Math.abs(dx) < 70 || Math.abs(dx) < 2 * Math.abs(dy)) return 0
  return (dx < 0) !== rtl ? 1 : -1
}

function Screen({ tab, focus, stamp }: { tab: Tab; focus?: string; stamp?: string }) {
  useKit()
  return tab === 'board' ? <Board /> : tab === 'events' ? <EventsPage focus={focus} stamp={stamp} /> : tab === 'players' ? <PlayersPage />
    : tab === 'lobby' ? <LobbyPage focus={focus} /> : <DataPage focus={focus} />
}

function Footer({ language, setLanguage, close, signOut }: { language: 'he' | 'en'; setLanguage: (l: 'he' | 'en') => void; close: () => void; signOut: () => void }) {
  const { say, confirm } = useKit()
  return <div className="adm-rail-foot">
    <button onClick={() => setLanguage(language === 'he' ? 'en' : 'he')}>{language === 'he' ? 'English' : 'עברית'}</button>
    <button onClick={close}>♠ {say('Back to the game', 'חזרה למשחק')}</button>
    <button onClick={async () => { if (await confirm({ title: say('Sign out on this device?', 'להתנתק במכשיר הזה?'), action: say('Sign out', 'התנתק') })) signOut() }}>{say('Sign out', 'התנתקות')}</button>
  </div>
}

function SignIn({ language, setLanguage, close, done }: { language: 'he' | 'en'; setLanguage: (l: 'he' | 'en') => void; close: () => void; done: (key: string) => void }) {
  const he = language === 'he'
  const say = (en: string, heb: string) => he ? heb : en
  const [value, setValue] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function enter() {
    if (!value.trim()) return
    setBusy(true); setError('')
    try { await adminCall(value.trim(), 'session'); done(value.trim()) } catch (e) {
      const status = (e as { status?: number }).status
      setError(status === 403 ? say('Wrong admin key.', 'מפתח ניהול שגוי.') : status === 429 ? say('Too many tries. Wait a minute.', 'יותר מדי ניסיונות. חכה דקה.')
        : status === 503 ? say('TOUCH_ADMIN_KEY is not set on the server.', 'המפתח TOUCH_ADMIN_KEY לא הוגדר בשרת.') : say('The server is not answering. It may be waking up (up to a minute).', 'השרת לא עונה. ייתכן שהוא מתעורר (עד דקה).'))
    } finally { setBusy(false) }
  }
  return <div className="adm adm-signin" dir={he ? 'rtl' : 'ltr'} lang={language}>
    <form className="adm-signin-card" onSubmit={e => { e.preventDefault(); void enter() }}>
      <span className="adm-signin-mark"><Emblem theme="midnight" /></span>
      <h1>TOUCH</h1>
      <p>{say('Owner sign-in', 'כניסת בעלים')}</p>
      <label className="adm-field">{say('Admin key', 'מפתח ניהול')}
        <span className="adm-password"><input type={show ? 'text' : 'password'} autoComplete="current-password" value={value} onChange={e => setValue(e.target.value)} autoFocus />
          <button type="button" className="adm-icon" onClick={() => setShow(!show)} aria-label={show ? say('Hide', 'הסתר') : say('Show', 'הצג')}>{show ? '◡' : '◉'}</button></span></label>
      <small className="adm-muted">{say('The key set as TOUCH_ADMIN_KEY in Render. It stays on this device for 30 days.', 'המפתח שהוגדר כ־TOUCH_ADMIN_KEY ברנדר. הוא נשמר במכשיר הזה ל־30 יום.')}</small>
      {error && <p className="adm-error" role="status">{error}</p>}
      <button className="adm-btn gold wide" disabled={busy || !value.trim()}>{busy ? say('Checking…', 'בודק…') : say('Enter', 'כניסה')}</button>
      <div className="adm-row adm-between">
        <button type="button" className="adm-link" onClick={close}>♠ {say('Back to the game', 'חזרה למשחק')}</button>
        <button type="button" className="adm-link" onClick={() => setLanguage(he ? 'en' : 'he')}>{he ? 'English' : 'עברית'}</button>
      </div>
    </form>
  </div>
}
