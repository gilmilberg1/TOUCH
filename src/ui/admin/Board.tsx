import { useState, type ReactNode } from 'react'
import { countdown } from '../eventPlan'
import { EventBadge, describe, eventName } from './common'
import { Sheet, useKit, useNow, usePoll } from './kit'
import { clockTime, dayLabel, relative, when } from './time'
import type { ErrorReport, EventRow, Overview, Series, Stats } from './types'
import type { LaunchStep } from '../../../server/settings'

type Cup = { cup: { status: string; humans: number; closes: number; final: number; round: number; rounds: number; champion?: { name: string } } | null }
type Need = { id: string; tone: 'bad' | 'warn'; title: string; note: string; act: string; run: () => void }

type Board = Overview & { stats: Stats | null; monthly: Cup | null; series: Series[]; events: EventRow[]; errors: ErrorReport[] }

/** The list before launch until the owner edits it (then it lives in the server's settings). */
export const LAUNCH_START: LaunchStep[] = [
  { id: 'play-account', en: 'Google Play developer account', he: 'חשבון מפתח ב־Google Play', done: false },
  { id: 'payments', en: 'Payments in the app', he: 'תשלום באפליקציה', done: false },
  { id: 'closed-test', en: 'Closed test with 12 people for 14 days', he: 'בדיקה סגורה עם 12 אנשים ל־14 יום', done: false },
  { id: 'paid-server', en: 'Paid server on launch day', he: 'שרת בתשלום ביום ההשקה', done: false },
]

/** The text the owner copies for the developer: what broke, where, how often. No player data. */
export const errorText = (e: ErrorReport) => [`TOUCH error ${e.day}`, e.message, e.at && 'at ' + e.at, `version ${e.version} · ${e.platform}`,
  `${e.times} times on ${e.devices} devices · first ${new Date(e.first).toISOString()} · last ${new Date(e.last).toISOString()}`].filter(Boolean).join('\n')

/** One letter (Hebrew) or two (English) for the weekday of a YYYY-MM-DD day. */
export const letter = (day: string, he: boolean) => { const w = new Date(day + 'T12:00:00Z').getUTCDay(); return he ? 'אבגדהוש'[w] : 'SuMoTuWeThFrSa'.slice(w * 2, w * 2 + 2) }

export const FEATURE_NAMES: Record<string, [string, string]> = {
  matchmaking: ['Find a player', 'מצא שחקן'], events: ['Events', 'אירועים'], daily: ['Daily challenge', 'אתגר יומי'],
  tournaments: ['Private tournament', 'טורניר פרטי'], watch: ['Spectating', 'צפייה'], medallion: ['Lobby medallion', 'מדליון בלובי'],
}

/** The owner's first page: is TOUCH up, what waits for the owner, how today goes, and what runs now. */
export function Board() {
  const kit = useKit()
  const { say, he, language, call, go, confirm, toast, changed } = kit
  const now = useNow()
  // One reply holds everything this page shows.
  const overview = usePoll(() => call<Board>('board'), 15_000)
  const stats = { data: overview.data?.stats ?? undefined }, cup = { data: overview.data?.monthly ?? undefined }
  const series = { data: overview.data && { series: overview.data.series } }, events = { data: overview.data && { events: overview.data.events } }
  const [sheet, setSheet] = useState<'status' | 'launch' | 'store' | ErrorReport>()
  const [handled, setHandled] = useState<string[]>([])
  const data = overview.data
  const down = !!overview.error && overview.error === 'Server unavailable'
  if (!data) return <div className="ob-in">{down ? <Hero color="var(--ob-bad)" title={say('The server is not answering', 'השרת לא עונה')}
    note={say('It may be waking up (under a minute). Games against the computer go on.', 'ייתכן שהוא מתעורר (פחות מדקה). המשחק מול המחשב ממשיך.')} />
    : <div className="adm-skeleton" aria-busy="true" />}</div>

  const settings = data.settings
  const off = Object.entries(settings.features).filter(([, on]) => !on).map(([id]) => id)
  const next = data.next
  const awake = data.server.now - data.server.started
  const online = data.usage?.online ?? 0
  const thin = next && next.status === 'scheduled' && next.starts - now < 6 * 3_600_000 && next.registered < next.size / 2
  const needs: Need[] = []
  if (data.server.storeFailing) needs.push({ id: 'store', tone: 'bad', title: say('Saving to Turso is failing', 'השמירה ב־Turso נכשלת'),
    note: say('Events and settings are kept in memory until it answers', 'אירועים והגדרות נשמרים בזיכרון עד שיענה'), act: say('Details', 'פרטים'), run: () => setSheet('store') })
  if (settings.maintenance) needs.push({ id: 'maint', tone: 'warn', title: say('Maintenance is on', 'תחזוקה פעילה'),
    note: say('Online play is closed to players', 'משחק אונליין סגור לשחקנים'), act: say('End', 'לסיים'), run: async () => {
      if (!await confirm({ title: say('End maintenance?', 'לסיים את התחזוקה?'), body: say('Online play opens again for everyone.', 'המשחק אונליין ייפתח שוב לכולם.'), action: say('End maintenance', 'לסיים תחזוקה') })) return
      try { await call('settings', { maintenance: null }); toast(say('Maintenance ended', 'התחזוקה הסתיימה')); changed() } catch (e) { toast((e as Error).message, { tone: 'error' }) }
    } })
  if (off.length) needs.push({ id: 'off', tone: 'warn', title: off.length === 1 ? say(`${FEATURE_NAMES[off[0]]?.[0] ?? off[0]} is off`, `${FEATURE_NAMES[off[0]]?.[1] ?? off[0]} כבוי`) : say(`${off.length} features are off`, `${off.length} תכונות כבויות`),
    note: say('Players do not see them', 'השחקנים לא רואים אותן'), act: say('Open', 'לפתוח'), run: () => go('lobby') })
  const stuck = data.errors ?? []
  if (stuck.length) needs.unshift({ id: 'errors', tone: 'bad', title: say(`The game got stuck for ${Math.max(...stuck.map(e => e.devices))} players`, `המשחק נתקע ל־${Math.max(...stuck.map(e => e.devices))} שחקנים`),
    note: (stuck.length > 1 ? say(`${stuck.length} errors today · `, `${stuck.length} תקלות היום · `) : '') + say(`version ${stuck[0].version}, last ${relative(stuck[0].last, now, false)}`, `גרסה ${stuck[0].version}, לאחרונה ${relative(stuck[0].last, now, true)}`),
    act: say('Details', 'פרטים'), run: () => setSheet(stuck[0]) })
  if (thin && next) needs.push({ id: 'thin', tone: 'warn', title: say(`Only ${next.registered} registered for ${eventName(next, 'en')}`, `רק ${next.registered} נרשמו ל${eventName(next, 'he')}`),
    note: say(`${next.registered} of ${next.size}, starts at ${clockTime(next.starts, 'en')}`, `${next.registered} מתוך ${next.size}, מתחיל ב־${clockTime(next.starts, 'he')}`), act: say('Reminder', 'תזכורת'), run: () => go('lobby', 'banner') })
  const waiting = needs.filter(n => !handled.includes(n.id))
  const shown = waiting.slice(0, 3)

  const [title, note, color] = down ? [say('The server is not answering', 'השרת לא עונה'), say('Games against the computer go on. Online is closed.', 'מול המחשב משחקים. אונליין סגור.'), 'var(--ob-bad)']
    : !waiting.length ? [say('All is well', 'הכול תקין'), awake < 90_000 ? say('The server just woke up', 'השרת התעורר עכשיו') : say(`The server is awake, ${online} online now`, `השרת ער, ${online} מחוברים עכשיו`), 'var(--ob-good)']
    : [waiting.length === 1 ? say('One thing waits for you', 'דבר אחד מחכה לך') : say(`${waiting.length} things wait for you`, `${waiting.length} דברים מחכים לך`), say(`The server is awake, ${online} online now`, `השרת ער, ${online} מחוברים עכשיו`), 'var(--ob-warn)']

  const days = data.usage?.days ?? []
  const same = data.usage?.sameHour
  const lastWeekDay = days.length >= 8 ? days.at(-8) : undefined
  // Until the same time last week when the server knows it; otherwise the whole day, and the label says so.
  const today = same ? { ...days.at(-1), ...same.today } : days.at(-1)
  const lastWeek = same?.lastWeek ? { ...lastWeekDay, ...same.lastWeek } : lastWeekDay
  const diff = (a?: number, b?: number) => a === undefined || b === undefined ? null : a - b
  const d1 = stats.data?.retention.d1
  const coinsToday = stats.data?.coins?.days.at(-1)
  const max = Math.max(1, ...days.map(d => d.fresh + d.returning))
  const upcoming = (events.data?.events ?? []).filter(e => e.status === 'scheduled' || e.status === 'running').sort((a, b) => a.starts - b.starts)
  const nextSeries = (series.data?.series ?? []).filter(s => !s.paused && s.next).sort((a, b) => a.next! - b.next!)[0]
  const c = cup.data?.cup
  const launch = settings.launch ?? LAUNCH_START, left = launch.filter(s => !s.done)
  const saveLaunch = async (list: LaunchStep[]) => {
    try { await call('settings', { launch: list }); changed() } catch (e) { toast((e as Error).message, { tone: 'error' }) }
  }

  return <div className={'ob-in' + (down ? ' ob-stale' : '')}>
    <button className="ob-hero" onClick={() => setSheet('status')} aria-label={title + '. ' + note}>
      <Medal color={color} />
      <span><h2 className="ob-title">{title}</h2><p>{note}</p></span>
    </button>

    {!!shown.length && <section className="ob-card ob-needs" aria-label={say('Waits for you', 'מחכה לך')}>
      {shown.map(n => <div key={n.id} className="ob-need">
        <NeedIcon tone={n.tone} />
        <div><b>{n.title}</b><small>{n.note}</small></div>
        <button className={'ob-gold' + (n.tone === 'bad' ? ' red' : '')} onClick={n.run}>{n.act}</button>
      </div>)}
      {waiting.length > 3 && <p className="ob-more">{say(`and ${waiting.length - 3} more`, `ועוד ${waiting.length - 3}`)}</p>}
    </section>}

    <button className="ob-card" onClick={() => go('data')}>
      <div className="ob-head"><b>{say(`Today until ${clockTime(now, 'en')}`, `היום עד ${clockTime(now, 'he')}`)}</b><span>{!lastWeekDay ? '' : same?.lastWeek ? say(`vs last ${dayLabel(lastWeekDay.day, 'en')}, same hour`, `מול ${dayLabel(lastWeekDay.day, 'he')} שעבר, אותה שעה`) : say(`vs ${dayLabel(lastWeekDay.day, 'en')}, whole day`, `מול ${dayLabel(lastWeekDay.day, 'he')}, כל היום`)}</span></div>
      <div className="ob-nums">
        <Num value={today?.active ?? 0} label={say('came in', 'נכנסו')} delta={diff(today?.active, lastWeek?.active)} />
        <Num value={today?.fresh ?? 0} label={say('new', 'חדשים')} delta={diff(today?.fresh, lastWeek?.fresh)} />
        <Num value={d1?.cohort ? Math.round(100 * d1.back / d1.cohort) + '%' : '–'} label={say('of new came back', 'מהחדשים חזרו')} note={say('next day, last 7 days', 'למחרת, 7 ימים')} />
      </div>
      {!!days.length && <div className="ob-bars" aria-hidden="true">{days.map((d, i) => <div key={d.day} className={i === days.length - 1 ? 'now' : ''}>
        <i className="n" style={{ height: Math.round(34 * d.fresh / max) }} /><i className="r" style={{ height: Math.round(34 * d.returning / max) }} />
        <span>{i === days.length - 1 ? say('Today', 'היום') : letter(d.day, he)}</span></div>)}</div>}
      <div className="ob-key"><span><i />{say('new', 'חדשים')}</span><span><i className="o" />{say('returning', 'חוזרים')}</span><span>{say(`last ${days.length} days`, `${days.length} הימים האחרונים`)}</span></div>
    </button>

    <section className="ob-card slim" aria-label={say('Running now', 'רץ עכשיו')}>
      {upcoming.filter(e => !(thin && e.id === next?.id)).slice(0, 2).map(e => <Row key={e.id} onClick={() => go('events', e.id)} icon={<EventBadge theme={e.theme} size={34} />}
        name={eventName(e, language) + (e.status === 'running' ? say(', in play now', ', במשחק עכשיו') : '')}
        note={e.status === 'running' ? say('live', 'חי') : say(`${e.registered} of ${e.size} registered`, `${e.registered} מתוך ${e.size} נרשמו`)}
        end={e.status === 'running' ? <span className="ob-dot" /> : <span dir="ltr">{countdown(e.starts - now)}</span>} />)}
      <Row onClick={() => go('events', 'cup')} icon={<CupIcon />} name={say('Monthly cup', 'גביע החודש')}
        note={!cup.data ? '…' : !c ? say('No cup open now', 'אין גביע פתוח כרגע') : c.status === 'registration' ? say(`${c.humans} registered, closes ${relative(c.closes, now, false)}`, `${c.humans} נרשמו, ההרשמה נסגרת ${relative(c.closes, now, true)}`)
          : c.status === 'running' ? say(`Round ${c.round + 1} of ${c.rounds}, ${c.humans} players`, `סיבוב ${c.round + 1} מתוך ${c.rounds}, ${c.humans} שחקנים`)
          : c.status === 'done' ? say(`Champion: ${c.champion?.name ?? ''}`, `אלוף: ${c.champion?.name ?? ''}`) : c.status} />
      {nextSeries && <Row onClick={() => go('events')} icon={<EventBadge theme={nextSeries.theme} size={34} />} name={say('Weekly event', 'אירוע שבועי')} note={when(nextSeries.next!, language)} />}
      {!upcoming.length && !nextSeries && <Row onClick={() => go('events', 'new')} icon={<CupIcon />} name={say('No event scheduled', 'אין אירוע מתוכנן')} note={say('Schedule one in two taps', 'לקבוע אירוע בשתי נגיעות')} />}
    </section>

    <div className="ob-two">
      <button className="ob-card" onClick={() => go('data', 'coins')}>
        <div className="ob-head"><b>{say('Coins today', 'מטבעות היום')}</b></div>
        <strong>{coinsToday ? say(`${coinsToday.earned.toLocaleString()} earned`, `${coinsToday.earned.toLocaleString()} נצברו`) : '–'}</strong>
        <Meter parts={coinsToday ? [coinsToday.earned, coinsToday.spent] : [0, 0]} />
        <small>{coinsToday ? say(`${coinsToday.spent.toLocaleString()} spent in the store`, `${coinsToday.spent.toLocaleString()} הוצאו בחנות`) : say('No coin data yet', 'עוד אין נתוני מטבעות')}</small>
      </button>
      <button className="ob-card" onClick={() => setSheet('launch')}>
        <div className="ob-head"><b>{say('Until launch', 'עד ההשקה')}</b></div>
        <strong>{left.length ? say(`${left.length} things left`, `נשארו ${left.length} דברים`) : say('Ready to launch', 'מוכן להשקה')}</strong>
        <div className="ob-meter">{launch.map(s => <i key={s.id} className={s.done ? 'a' : ''} style={{ flex: 1 }} />)}</div>
        <small>{left.length ? say('Next: ', 'הבא: ') + (he ? left[0].he : left[0].en) : say('Every step is done', 'כל השלבים בוצעו')}</small>
      </button>
    </div>

    {sheet === 'status' && <Sheet title={say('What happened today', 'מה קרה היום')} close={() => setSheet(undefined)}>
      <ul className="ob-list">
        <li><b>{say('Server', 'שרת')}</b><span>{down ? say('not answering', 'לא עונה') : say(`awake since ${clockTime(data.server.started, 'en')}`, `ער מאז ${clockTime(data.server.started, 'he')}`)}</span></li>
        <li><b>{say('Version', 'גרסה')}</b><span dir="ltr">{data.server.version}</span></li>
        <li><b>{say('Storage', 'אחסון')}</b><span>{data.server.store === 'turso' ? (data.server.storeFailing ? say('Turso, retrying', 'Turso, מנסה שוב') : 'Turso') : say('local', 'מקומי')}</span></li>
        <li><b>{say('Tables in play', 'שולחנות במשחק')}</b><span>{data.rooms.tables}</span></li>
        {data.feed.slice(0, 8).map((a, i) => <li key={i}><b>{describe(a, say).text}</b><span>{relative(a.at, now, he)}</span></li>)}
      </ul>
      <div className="ob-acts"><button className="ob-ghost" onClick={() => { setSheet(undefined); go('data', 'log') }}>{say('The whole log', 'כל היומן')}</button></div>
    </Sheet>}
    {sheet === 'launch' && <Sheet title={say('Until launch', 'עד ההשקה')} close={() => setSheet(undefined)}>
      <ul className="ob-steps">{launch.map(s => <li key={s.id}>
        <button role="checkbox" aria-checked={s.done} className={s.done ? 'on' : ''} onClick={() => saveLaunch(launch.map(x => x.id === s.id ? { ...x, done: !x.done } : x))}>
          <i aria-hidden="true">{s.done && <svg viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}</i>
          <span>{he ? s.he : s.en}</span></button></li>)}</ul>
      <p className="adm-muted">{say('Tap a step when it is done. The list is kept on the server.', 'נוגעים בשלב כשהוא בוצע. הרשימה נשמרת בשרת.')}</p>
    </Sheet>}
    {typeof sheet === 'object' && <ErrorSheet error={sheet} close={() => setSheet(undefined)} />}
    {sheet === 'store' && <Sheet title={say('Saving to Turso is failing', 'השמירה ב־Turso נכשלת')} close={() => setSheet(undefined)}>
      <p className="adm-muted">{say('The server keeps trying. Until it answers, new events and settings live only in the server\'s memory and are lost if it restarts. Check the Turso database and the TURSO variables in Render.',
        'השרת ממשיך לנסות. עד שיענה, אירועים והגדרות חדשים נשמרים רק בזיכרון השרת ויאבדו אם יופעל מחדש. כדאי לבדוק את מסד הנתונים ב־Turso ואת משתני TURSO ב־Render.')}</p>
      <div className="ob-acts"><button className="ob-ghost" onClick={() => { setHandled(h => [...h, 'store']); setSheet(undefined) }}>{say('Handled', 'טופל')}</button></div>
    </Sheet>}
  </div>
}

/** One error from players' devices: what, where, how often; copy for the developer; handled until it happens again. */
function ErrorSheet({ error, close }: { error: ErrorReport; close: () => void }) {
  const { say, he, call, toast, changed } = useKit()
  const now = useNow()
  const copy = async () => {
    try { await navigator.clipboard.writeText(errorText(error)); toast(say('Copied for the developer', 'הועתק למפתח')) }
    catch { toast(say('Copy is not available here', 'אי אפשר להעתיק כאן'), { tone: 'error' }) }
  }
  const handle = async () => {
    try { await call(`errors/${error.key}/handle`, {}); toast(say('Marked handled. It comes back if it happens again.', 'סומן כטופל. יחזור אם יקרה שוב.')); changed(); close() }
    catch (e) { toast((e as Error).message, { tone: 'error' }) }
  }
  return <Sheet title={say(`Stuck for ${error.devices} players today`, `נתקע ל־${error.devices} שחקנים היום`)} close={close}
    footer={<div className="ob-acts"><button className="ob-ghost" onClick={copy}>{say('Copy for the developer', 'להעתיק למפתח')}</button><button className="ob-gold" onClick={handle}>{say('Handled', 'טופל')}</button></div>}>
    <pre className="ob-code" dir="ltr">{error.message}{error.at ? '\n' + error.at : ''}</pre>
    <ul className="ob-list">
      <li><b>{say('How often', 'כמה פעמים')}</b><span>{say(`${error.times} times on ${error.devices} devices`, `${error.times} פעמים ב־${error.devices} מכשירים`)}</span></li>
      <li><b>{say('Version', 'גרסה')}</b><span dir="ltr">{error.version} · {error.platform}</span></li>
      <li><b>{say('First', 'לראשונה')}</b><span>{relative(error.first, now, he)}</span></li>
      <li><b>{say('Last', 'לאחרונה')}</b><span>{relative(error.last, now, he)}</span></li>
    </ul>
    <p className="adm-muted">{say('No player name or key is kept with a report.', 'עם דיווח לא נשמרים שם או מפתח של שחקן.')}</p>
  </Sheet>
}

function Hero({ color, title, note }: { color: string; title: string; note: string }) {
  return <div className="ob-hero"><Medal color={color} /><span><h2 className="ob-title">{title}</h2><p>{note}</p></span></div>
}
function Medal({ color }: { color: string }) {
  return <span className="ob-medal" aria-hidden="true">
    <span className="ob-medal-face">♠</span>
    <svg viewBox="0 0 86 86"><circle cx="43" cy="43" r="40" fill="none" stroke="#ffffff1c" strokeWidth="5" /><circle className="ob-ring" cx="43" cy="43" r="40" fill="none" stroke={color} strokeWidth="5" /></svg>
  </span>
}
function NeedIcon({ tone }: { tone: 'bad' | 'warn' }) {
  return tone === 'bad' ? <svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="14" fill="#ee7f68" /><rect x="13.3" y="7" width="3.4" height="10" rx="1.7" fill="#2a120c" /><circle cx="15" cy="21.3" r="2.1" fill="#2a120c" /></svg>
    : <svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="14" fill="#e9a94d" /><path d="M15 7.5V15l5 3.4" fill="none" stroke="#2b1c06" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
export function CupIcon() {
  return <svg viewBox="0 0 64 64" aria-hidden="true" className="ob-cup"><g fill="#e2b85f"><path d="M19 15H11C11 24 15 28 21 29L22 26C17 25 15 22 15 18H19Z" /><path d="M45 15H53C53 24 49 28 43 29L42 26C47 25 49 22 49 18H45Z" /><path d="M17 8H47V20C47 30 40 36 32 36S17 30 17 20Z" /><path d="M29 36H35V44H29Z" /><path d="M20 44H44V50H20Z" /></g></svg>
}
function Num({ value, label, delta, note }: { value: number | string; label: string; delta?: number | null; note?: string }) {
  return <div><strong>{typeof value === 'number' ? value.toLocaleString() : value}</strong><span>{label}</span>
    {delta != null ? <em className={delta < 0 ? 'dn' : ''}>{delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {Math.abs(delta)}</em> : note ? <em className="soft">{note}</em> : null}</div>
}
export function Row({ icon, name, note, end, onClick }: { icon: ReactNode; name: string; note?: string; end?: ReactNode; onClick?: () => void }) {
  return <button className="ob-run" onClick={onClick}>{icon}<div><b>{name}</b>{note && <small>{note}</small>}</div><em>{end ?? <Chevron />}</em></button>
}
export function Chevron() {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#8fa79d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ob-chev"><path d="M14.5 6l-6 6 6 6" /></svg>
}
function Meter({ parts }: { parts: [number, number] }) {
  const total = Math.max(1, parts[0] + parts[1])
  return <div className="ob-meter"><i className="a" style={{ width: `${Math.round(100 * parts[0] / total)}%` }} /><i style={{ width: `${Math.round(100 * parts[1] / total)}%` }} /></div>
}
