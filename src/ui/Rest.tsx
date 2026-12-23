import { useEffect, useId, useState, type ReactNode } from 'react'
import { BANNER_BEFORE, NOTICE_BEFORE, ONLINE_CLOSES, inIsrael, nextRest, type Rest, type RestKind } from '../rest'
import { roomsApi } from './OnlineRoom'
import './rest.css'

type Language = 'he' | 'en'
const MINUTE = 60_000

/**
 * The clock the rest follows. `?rest=now|soon|notice` moves it next to the coming Shabbat,
 * so the owner can look at each state on a phone without waiting for Friday.
 */
const shift = (() => {
  try {
    const mode = new URLSearchParams(location.search).get('rest')
    if (!mode) return 0
    const now = Date.now(), start = nextRest(now).start
    const target = mode === 'now' ? start + 2 * MINUTE : mode === 'soon' ? start - 45 * MINUTE : mode === 'notice' ? start - 9 * MINUTE : now
    return target - now
  } catch { return 0 }
})()
export const restClock = () => Date.now() + shift

export type RestState = { israel: boolean; now: number; next: Rest; resting: boolean; onlineClosed: boolean; banner: boolean; notice: boolean }
function stateAt(now: number, israel: boolean): RestState {
  const next = nextRest(now)
  const resting = israel && next.start <= now
  return { israel, now, next, resting,
    onlineClosed: israel && now >= next.start - ONLINE_CLOSES,
    banner: israel && !resting && now >= next.start - BANNER_BEFORE,
    notice: israel && !resting && now >= next.start - NOTICE_BEFORE }
}
/** Where the coming Shabbat or Yom Tov stands for this player, refreshed every second near it when `precise`, else every half minute. */
export function useRest(precise = true): RestState {
  const [israel] = useState(inIsrael)
  const [now, setNow] = useState(restClock)
  const state = stateAt(now, israel)
  const near = israel && now >= state.next.start - BANNER_BEFORE - MINUTE
  useEffect(() => {
    if (!israel) return
    const timer = setInterval(() => setNow(restClock()), precise && near ? 1000 : 30_000)
    return () => clearInterval(timer)
  }, [israel, near, precise])
  return state
}

const time = (ms: number) => new Date(ms).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
const NAMES: Record<RestKind, [string, string]> = {
  shabbat: ['שבת', 'Shabbat'], 'rosh-hashana': ['ראש השנה', 'Rosh Hashana'], 'yom-kippur': ['יום כיפור', 'Yom Kippur'],
  sukkot: ['סוכות', 'Sukkot'], 'shemini-atzeret': ['שמיני עצרת', 'Shemini Atzeret'], pesach: ['פסח', 'Pesach'], shavuot: ['שבועות', 'Shavuot'],
}
/** The holiday when there is one, otherwise Shabbat. */
const mainKind = (rest: Rest) => rest.kinds.find(k => k !== 'shabbat') ?? 'shabbat'
const greeting = (kind: RestKind, he: boolean) => kind === 'shabbat' ? (he ? 'שבת שלום' : 'Shabbat Shalom')
  : kind === 'yom-kippur' ? (he ? 'גמר חתימה טובה' : 'Gmar Chatima Tova')
  : kind === 'rosh-hashana' ? (he ? 'שנה טובה' : 'Shana Tova') : (he ? 'חג שמח' : 'Chag Sameach')
const restName = (rest: Rest, he: boolean) => NAMES[mainKind(rest)][he ? 0 : 1]
/** "השבת נכנסת" / "החג נכנס". */
const arrives = (rest: Rest, he: boolean) => mainKind(rest) === 'shabbat'
  ? (he ? 'השבת נכנסת' : 'Shabbat begins') : (he ? `${restName(rest, true)} נכנס` : `${restName(rest, false)} begins`)

/** The lobby line for the hour before: when it starts, and when online play closes. */
export function restBanner(state: RestState, language: Language) {
  const he = language === 'he', rest = state.next
  const closes = time(rest.start - ONLINE_CLOSES)
  return {
    he: state.onlineClosed ? `${arrives(rest, true)} ב־${time(rest.start)} · משחק אונליין נסגר לקראתה. מול המחשב פתוח עד אז` : `${arrives(rest, true)} היום ב־${time(rest.start)} · משחקים אונליין פתוחים עד ${closes}`,
    en: state.onlineClosed ? `${arrives(rest, false)} at ${time(rest.start)} · online play has closed. The computer is open until then` : `${arrives(rest, false)} today at ${time(rest.start)} · online games are open until ${closes}`,
    title: he ? greeting(mainKind(rest), true) : greeting(mainKind(rest), false),
  }
}

/** Two gold Shabbat candles in their candlesticks (drawn without any crossbar). */
export function Candles({ size = 150 }: { size?: number }) {
  const id = useId().replace(/:/g, '')
  return <svg className="rest-candles" width={size} height={size} viewBox="0 0 150 150" aria-hidden="true">
    <defs>
      <linearGradient id={id + 'g'} x1="0" x2="1"><stop offset="0" stopColor="#79501f" /><stop offset=".3" stopColor="#e5c17b" /><stop offset=".5" stopColor="#fff1c4" /><stop offset=".7" stopColor="#c49a50" /><stop offset="1" stopColor="#79501f" /></linearGradient>
      <radialGradient id={id + 'f'} cx=".5" cy=".62"><stop offset="0" stopColor="#fffbe9" /><stop offset=".35" stopColor="#ffe08a" /><stop offset=".75" stopColor="#ff9f2f" /><stop offset="1" stopColor="#ff7a1a" stopOpacity="0" /></radialGradient>
      <linearGradient id={id + 'w'} x1="0" x2="1"><stop offset="0" stopColor="#d9cdb4" /><stop offset=".45" stopColor="#fffaf0" /><stop offset="1" stopColor="#cfc2a6" /></linearGradient>
    </defs>
    {[0, 60].map(x => <g key={x} transform={`translate(${x} 0)`}>
      <path className="rest-flame" d="M45 22c-6 9-7 15-1 21 6-6 5-12 1-21z" fill={`url(#${id}f)`} />
      <rect x="40" y="44" width="10" height="46" rx="2" fill={`url(#${id}w)`} />
      <path d="M31 90 Q45 96 59 90 Q55 101 48 104 Q46.5 118 49 127 Q60 129 62 136 H28 Q30 129 41 127 Q43.5 118 42 104 Q35 101 31 90Z" fill={`url(#${id}g)`} />
    </g>)}
  </svg>
}

const clockText = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':')
}

/** The whole app while Shabbat or Yom Tov is on in Israel. */
export function RestScreen({ state, language }: { state: RestState; language: Language }) {
  const he = language === 'he', rest = state.next, kind = mainKind(rest)
  const share = Math.min(1, Math.max(0, (state.now - rest.start) / (rest.end - rest.start)))
  const shabbat = kind === 'shabbat'
  return <main className="rest-screen" dir={he ? 'rtl' : 'ltr'} lang={language} role="main" aria-label={greeting(kind, he)}>
    <div className="rest-brand">TOUCH <span>♠</span></div>
    <div className="rest-glow" />
    <Candles />
    <h1>{greeting(kind, he)}</h1>
    {!shabbat && <p className="rest-name">{restName(rest, he)}</p>}
    <p className="rest-sub">{he ? <>TOUCH נח ב{shabbat ? 'שבת' : 'חג'}.<br />נתראה {shabbat ? 'במוצאי שבת' : 'במוצאי החג'} ליד השולחן.</>
      : <>TOUCH rests on {shabbat ? 'Shabbat' : 'the holiday'}.<br />See you at the table afterwards.</>}</p>
    <div className="rest-ring">
      <svg viewBox="0 0 210 210" aria-hidden="true">
        <circle cx="105" cy="105" r="96" className="rest-ring-track" />
        <circle cx="105" cy="105" r="96" className="rest-ring-fill" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - 100 * share} transform="rotate(-90 105 105)" />
        <circle cx="105" cy="105" r="84" className="rest-ring-inner" />
      </svg>
      <div className="rest-ring-text">
        <small>{he ? 'המשחק חוזר בעוד' : 'The game returns in'}</small>
        <strong role="timer">{clockText(rest.end - state.now)}</strong>
        <em>{he ? (shabbat ? 'מוצאי שבת' : 'מוצאי החג') : new Date(rest.end).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'long' }) + ' night'} · {time(rest.end)}</em>
      </div>
    </div>
    <div className="rest-times">
      <div><small>{he ? (shabbat ? 'כניסת שבת' : 'כניסת החג') : 'Begins'}</small><b>{time(rest.start)}</b></div>
      <div><small>{he ? (shabbat ? 'צאת שבת' : 'צאת החג') : 'Ends'}</small><b>{time(rest.end)}</b></div>
    </div>
    <p className="rest-note">{he ? <>הזמנים לפי ירושלים ומתעדכנים כל שבוע.<br />משחק מול המחשב נשמר וימשיך אחרי {shabbat ? 'השבת' : 'החג'}.</>
      : <>Times follow Jerusalem and change every week.<br />A game against the computer is saved and goes on afterwards.</>}</p>
  </main>
}

/** Ten minutes before: what happens to the game in play. Shown once per rest. */
function RestNotice({ state, language, close }: { state: RestState; language: Language; close: () => void }) {
  const he = language === 'he', minutes = Math.max(1, Math.ceil((state.next.start - state.now) / MINUTE))
  return <div className="rest-notice-veil" role="presentation">
    <div className="rest-notice" role="alertdialog" aria-modal="true" aria-labelledby="rest-notice-title" dir={he ? 'rtl' : 'ltr'}>
      <Candles size={56} />
      <b id="rest-notice-title">{he ? `${arrives(state.next, true)} בעוד ${minutes} דקות` : `${arrives(state.next, false)} in ${minutes} minutes`}</b>
      <p>{he ? <>אפשר לסיים את הסיבוב.<br />מול המחשב – המשחק יישמר ויחכה לך.<br />משחק אונליין שלא הסתיים – יבוטל בלי הפסד דירוג ובלי חיוב.</>
        : <>You can finish the round.<br />Against the computer, the game is saved for you.<br />An unfinished online game is called off with no rating loss and no charge.</>}</p>
      <button onClick={close}>{he ? 'הבנתי' : 'Got it'}</button>
    </div>
  </div>
}

/** An online table still in play stops with no result when the rest begins. */
function stopOnlineTable() {
  const room = location.hash.match(/^#room=([0-9a-f]{32})$/)?.[1]
  if (!room || !roomsApi) return
  let token = ''
  try { token = (JSON.parse(localStorage.getItem('touch-seat-' + room) ?? '{}') as { token?: string }).token ?? '' } catch { /* no seat */ }
  if (!token) return
  void fetch(roomsApi + '/api/rooms/' + room + '/rest', { method: 'POST', keepalive: true,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => { /* the table runs out on its own */ })
}

const storedLanguage = (): Language => {
  try { const stored = localStorage.getItem('touch-language'); if (stored === 'he' || stored === 'en') return stored } catch { /* optional */ }
  return /^he\b/i.test(navigator.language) ? 'he' : 'en'
}

/** In Israel, the game closes for Shabbat and Yom Tov and shows the rest screen instead. */
export function RestGate({ children }: { children: ReactNode }) {
  const state = useRest()
  const [language, setLanguage] = useState(storedLanguage)
  const [seen, setSeen] = useState(() => { try { return sessionStorage.getItem('touch-rest-notice') } catch { return null } })
  useEffect(() => { if (state.resting) { stopOnlineTable(); setLanguage(storedLanguage()) } }, [state.resting])
  if (state.resting) return <RestScreen state={state} language={language} />
  const key = String(state.next.start)
  return <>
    {children}
    {state.notice && seen !== key && <RestNotice state={state} language={storedLanguage()} close={() => { try { sessionStorage.setItem('touch-rest-notice', key) } catch { /* optional */ } setSeen(key) }} />}
  </>
}
