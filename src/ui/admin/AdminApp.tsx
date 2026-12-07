import { useEffect, useState, type ReactNode } from 'react'
import { Emblem } from '../EventArt'
import { adminCall, storeKey, storedKey } from './api'
import { Events } from './Events'
import { Feed } from './Feed'
import { KitProvider, useKit, type Tab } from './kit'
import { Live } from './Live'
import { Lobby } from './Lobby'
import { Overview } from './Overview'
import { Players } from './Players'
import { Stats } from './Stats'
import './admin.css'

const ICONS: Record<Tab, ReactNode> = {
  overview: <path d="M4 13h6V4H4zm10 7h6V11h-6zM4 20h6v-4H4zm10-11h6V4h-6z" />,
  events: <path d="M7 3v3m10-3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm4 7h2v2H9z" />,
  live: <><circle cx="12" cy="12" r="3" /><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4M3.5 3.5a12 12 0 0 0 0 17M20.5 3.5a12 12 0 0 1 0 17" /></>,
  players: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3a6.5 6.5 0 0 1 3.5 5.7" /></>,
  stats: <path d="M4 20V10m6 10V4m6 16v-7m5 7H3" />,
  lobby: <path d="M4 10v4h3l5 4V6L7 10zm12-1.5a4 4 0 0 1 0 7M18.5 6a7.5 7.5 0 0 1 0 12" />,
  feed: <path d="M5 6h14M5 12h14M5 18h9" />,
}

/** The owner's admin at #admin: its own chunk, never loaded by players. */
export default function AdminApp({ language: initial, close }: { language: 'he' | 'en'; close: () => void }) {
  const [key, setKey] = useState(storedKey)
  const [language, setLanguage] = useState<'he' | 'en'>(() => { try { return (localStorage.getItem('touch-admin-language') as 'he' | 'en') || initial } catch { return initial } })
  const [tab, setTab] = useState<Tab>(() => (location.hash.match(/^#admin\/(\w+)/)?.[1] as Tab) || 'overview')
  const [focus, setFocus] = useState<string>()
  const [more, setMore] = useState(false)
  useEffect(() => { try { localStorage.setItem('touch-admin-language', language) } catch { /* optional */ } }, [language])
  useEffect(() => { history.replaceState(null, '', '#admin' + (tab === 'overview' ? '' : '/' + tab)) }, [tab])
  useEffect(() => { document.title = 'TOUCH · Admin' }, [])
  const he = language === 'he'
  const say = (en: string, heb: string) => he ? heb : en
  if (!key) return <SignIn language={language} setLanguage={setLanguage} close={close} done={value => { storeKey(value); setKey(value) }} />
  const tabs: [Tab, string][] = [['overview', say('Overview', 'סקירה')], ['events', say('Events', 'אירועים')], ['live', say('Live', 'חי')], ['players', say('Players', 'שחקנים')],
    ['stats', say('Statistics', 'סטטיסטיקה')], ['lobby', say('Lobby', 'לובי')], ['feed', say('Activity', 'פעילות')]]
  // A phone shows four tabs and "More" for the rest.
  const extra = tabs.slice(4)
  const inExtra = extra.some(([id]) => id === tab)
  const go = (next: Tab, target?: string) => { setTab(next); setFocus(target ? target + ':' + Date.now() : undefined); window.scrollTo({ top: 0 }) }
  const focused = focus?.split(':')[0]
  return <div className="adm" dir={he ? 'rtl' : 'ltr'} lang={language}>
    <KitProvider apiKey={key} language={language} go={go} onUnauthorized={() => { storeKey(''); setKey('') }}>
      <aside className="adm-rail">
        <div className="adm-brand"><span className="adm-brand-mark"><Emblem theme="midnight" /></span><div><b>TOUCH</b><small>{say('Owner', 'ניהול')}</small></div></div>
        <nav aria-label={say('Sections', 'אזורים')}>{tabs.map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[id]}</svg><span>{label}</span></button>)}</nav>
        <Footer language={language} setLanguage={setLanguage} close={close} signOut={() => { storeKey(''); setKey('') }} />
      </aside>
      <main className="adm-main">
        <header className="adm-top">
          <h1>{tabs.find(([id]) => id === tab)![1]}</h1>
          <div className="adm-row">
            <button className="adm-icon lang" onClick={() => setLanguage(he ? 'en' : 'he')} aria-label={he ? 'English' : 'עברית'}>{he ? 'EN' : 'עב'}</button>
            <button className="adm-icon" onClick={close} aria-label={say('Back to the game', 'חזרה למשחק')} title={say('Back to the game', 'חזרה למשחק')}>♠</button>
          </div>
        </header>
        <Screen tab={tab} focus={focused} />
      </main>
      <nav className="adm-tabs" aria-label={say('Sections', 'אזורים')}>{tabs.slice(0, 4).map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[id]}</svg><span>{label}</span></button>)}
        <button className={inExtra ? 'on' : ''} aria-expanded={more} onClick={() => setMore(!more)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{inExtra ? ICONS[tab] : <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />}</svg><span>{inExtra ? tabs.find(([id]) => id === tab)![1] : say('More', 'עוד')}</span></button></nav>
      {more && <div className="adm-more-scrim" onClick={() => setMore(false)}><div className="adm-more" role="menu" onClick={e => e.stopPropagation()}>
        {extra.map(([id, label]) => <button key={id} role="menuitem" className={tab === id ? 'on' : ''} onClick={() => { setMore(false); go(id) }}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[id]}</svg><span>{label}</span></button>)}
      </div></div>}
    </KitProvider>
  </div>
}

function Screen({ tab, focus }: { tab: Tab; focus?: string }) {
  useKit()
  return tab === 'overview' ? <Overview /> : tab === 'events' ? <Events focus={focus} /> : tab === 'live' ? <Live /> : tab === 'players' ? <Players />
    : tab === 'stats' ? <Stats /> : tab === 'lobby' ? <Lobby focus={focus} /> : <Feed />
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
