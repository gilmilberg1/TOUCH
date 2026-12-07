import { countdown } from '../eventPlan'
import { EventBadge, ErrorLine, describe, eventName } from './common'
import { Spark, useKit, useNow, usePoll } from './kit'
import { clockTime, relative, when } from './time'
import type { Overview as Data, UsageDay } from './types'

const online = (d: UsageDay) => (d.games.rated ?? 0) + (d.games.friend ?? 0) + (d.games.tournament ?? 0) + (d.games.event ?? 0)

function Stat({ label, value, previous, series, hint }: { label: string; value: number; previous?: number; series?: number[]; hint?: string }) {
  const { say } = useKit()
  const delta = previous === undefined ? undefined : value - previous
  return <div className="adm-stat">
    <small>{label}</small>
    <b>{value.toLocaleString()}</b>
    {delta !== undefined && <span className={'adm-delta ' + (delta > 0 ? 'up' : delta < 0 ? 'down' : '')}>
      {delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {Math.abs(delta)} <em>{say('vs yesterday', 'מול אתמול')}</em></span>}
    {hint && <span className="adm-delta">{hint}</span>}
    {series && <Spark values={series} label={label} />}
  </div>
}

/** The first screen: is everything up, who is here now, what happens next, and what just happened. */
export function Overview() {
  const kit = useKit()
  const { say, he, language, call, go } = kit
  const now = useNow()
  const { data, error, reload } = usePoll(() => call<Data>('overview'), 10_000)
  if (!data) return <>{error ? <ErrorLine error={error} retry={reload} kit={kit} /> : <div className="adm-skeleton" aria-busy="true" />}</>
  const days = data.usage?.days ?? []
  const today = days.at(-1), yesterday = days.at(-2)
  const awake = data.server.now - data.server.started
  const next = data.next
  const settings = data.settings
  const off = Object.entries(settings.features).filter(([, on]) => !on).length
  return <div className="adm-stack">
    <ErrorLine error={error} retry={reload} kit={kit} />
    <section className="adm-health">
      <span className={'adm-pulse ' + (data.server.storeFailing ? 'warn' : 'ok')} aria-hidden="true" />
      <div><b>{say('Server awake', 'השרת ער')}</b>
        <small>{say('since ', 'מאז ')}{clockTime(data.server.started, language)} · v{data.server.version}</small></div>
      <div><b>{data.server.store === 'turso' ? (data.server.storeFailing ? say('Turso: retrying', 'Turso: מנסה שוב') : say('Turso connected', 'Turso מחובר')) : say('Local storage', 'אחסון מקומי')}</b>
        <small>{say('events and settings are kept', 'אירועים והגדרות נשמרים')}</small></div>
      {(settings.maintenance || off > 0 || settings.banner) && <button className="adm-chip warn" onClick={() => go('lobby')}>
        {settings.maintenance ? say('Maintenance on', 'מצב תחזוקה פעיל') : off ? say(`${off} features off`, `${off} פיצ׳רים כבויים`) : say('Announcement live', 'הודעה פעילה')}</button>}
      {awake < 120_000 && <small className="adm-muted">{say('Just woke up: counts start fresh', 'התעורר עכשיו: הספירה מתחילה מחדש')}</small>}
    </section>

    <section className="adm-grid four">
      <Stat label={say('Online now', 'מחוברים עכשיו')} value={data.usage?.online ?? 0} hint={say('app open in the last 5 min', 'האפליקציה פתוחה ב־5 הדקות האחרונות')} />
      <Stat label={say('Live tables', 'שולחנות פעילים')} value={data.rooms.tables} hint={say(`${data.rooms.rated} rated · ${data.rooms.events} in events`, `${data.rooms.rated} מדורגים · ${data.rooms.events} באירועים`)} />
      <Stat label={say('Looking for a match', 'מחפשים יריב')} value={data.rooms.searching} />
      <div className="adm-stat next" onClick={() => go('events', next?.id)} role="button" tabIndex={0}>
        <small>{say('Next event', 'האירוע הבא')}</small>
        {next ? <>
          <div className="adm-row"><EventBadge theme={next.theme} size={36} /><b className="adm-name">{eventName(next, language)}</b></div>
          <span className="adm-count" dir="ltr">{next.status === 'running' ? say('LIVE', 'חי') : next.status === 'done' ? say('ended', 'הסתיים') : countdown(next.starts - now)}</span>
          <div className="adm-meter" aria-label={say(`${next.registered} of ${next.size} registered`, `${next.registered} מתוך ${next.size} נרשמו`)}>
            <i style={{ width: `${100 * next.registered / next.size}%` }} /></div>
          <small>{say(`${next.registered}/${next.size} registered · ${when(next.starts, 'en')}`, `${next.registered}/${next.size} נרשמו · ${when(next.starts, 'he')}`)}</small>
        </> : <><b className="adm-name">{say('None scheduled', 'אין אירוע מתוזמן')}</b><span className="adm-link">{say('Schedule one →', 'לקביעת אירוע ←')}</span></>}
      </div>
    </section>

    <h3 className="adm-h3">{say('Today', 'היום')}</h3>
    {!data.usage ? <p className="adm-muted">{say('Statistics are not available right now.', 'הסטטיסטיקה לא זמינה כרגע.')}</p> : <section className="adm-grid three">
      <Stat label={say('Players today', 'שחקנים היום')} value={today?.active ?? 0} previous={yesterday?.active} series={days.map(d => d.active)} />
      <Stat label={say('New players', 'שחקנים חדשים')} value={today?.fresh ?? 0} previous={yesterday?.fresh} series={days.map(d => d.fresh)} />
      <Stat label={say('Returning players', 'שחקנים חוזרים')} value={today?.returning ?? 0} previous={yesterday?.returning} series={days.map(d => d.returning)} />
      <Stat label={say('Online games', 'משחקים אונליין')} value={today ? online(today) : 0} previous={yesterday ? online(yesterday) : undefined} series={days.map(online)} />
      <Stat label={say('Games vs. computer', 'משחקים מול המחשב')} value={today?.games.computer ?? 0} previous={yesterday?.games.computer} series={days.map(d => d.games.computer ?? 0)} />
      <Stat label={say('Daily challenge', 'אתגר יומי')} value={today?.games.daily ?? 0} previous={yesterday?.games.daily} series={days.map(d => d.games.daily ?? 0)} />
    </section>}

    <section className="adm-split">
      <div className="adm-card">
        <header className="adm-card-head"><h3>{say('Latest activity', 'פעילות אחרונה')}</h3><button className="adm-link" onClick={() => go('feed')}>{say('All', 'הכול')}</button></header>
        {data.feed.length ? <ul className="adm-feed">{data.feed.map((a, i) => { const line = describe(a, say)
          return <li key={i}><i aria-hidden="true">{line.icon}</i><span>{line.text}</span><time>{relative(a.at, now, he)}</time></li> })}</ul>
          : <p className="adm-muted">{say('Nothing yet.', 'עדיין אין פעילות.')}</p>}
      </div>
      <div className="adm-card">
        <header className="adm-card-head"><h3>{say('Quick actions', 'פעולות מהירות')}</h3></header>
        <div className="adm-quick">
          <button className="adm-btn gold" onClick={() => go('events', 'new')}>＋ {say('New event', 'אירוע חדש')}</button>
          <button className="adm-btn" onClick={() => go('lobby', 'banner')}>📣 {say('Lobby announcement', 'הודעה בלובי')}</button>
          <button className="adm-btn" onClick={() => go('lobby', 'maintenance')}>🛠 {settings.maintenance ? say('End maintenance', 'סיום תחזוקה') : say('Maintenance mode', 'מצב תחזוקה')}</button>
          <button className="adm-btn" onClick={() => go('live')}>● {say('Live tables', 'שולחנות חיים')}</button>
        </div>
      </div>
    </section>
  </div>
}
