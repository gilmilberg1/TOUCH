import { useEffect, useRef } from 'react'
import { countdown } from '../eventPlan'
import { CupIcon, FEATURE_NAMES, Row } from './Board'
import { EventBadge, eventName } from './common'
import { Events } from './Events'
import { Feed } from './Feed'
import { useKit, useNow, usePoll } from './kit'
import { Live } from './Live'
import { BannerPreview, Lobby } from './Lobby'
import { Players } from './Players'
import { Stats } from './Stats'
import { fieldValue, when, WEEKDAYS } from './time'
import type { EventRow, Overview, Series, SettingsState } from './types'

/** Scrolls to a part of the page when another page asked for it. */
function useJump(focus: string | undefined, id: string) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (focus === id) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [focus])
  return ref
}

/** Events: tonight at a glance, the week, then every event tool and the live tables. */
export function EventsPage({ focus, stamp }: { focus?: string; stamp?: string }) {
  const { say, language, call, go } = useKit()
  const now = useNow()
  const list = usePoll(() => call<{ events: EventRow[] }>('events'), 15_000)
  const series = usePoll(() => call<{ series: Series[] }>('series'), 60_000)
  const live = useJump(focus, 'live'), cup = useJump(focus, 'cup')
  const open = (list.data?.events ?? []).filter(e => e.status === 'scheduled' || e.status === 'running').sort((a, b) => a.starts - b.starts)
  const lead = open[0]
  const last = (list.data?.events ?? []).filter(e => e.status === 'done').sort((a, b) => b.starts - a.starts)[0]
  const dayKey = (ms: number) => fieldValue(ms).slice(0, 10)
  const week = Array.from({ length: 7 }, (_, i) => {
    const at = now + i * 86_400_000, key = dayKey(at), weekday = new Date(key + 'T12:00:00Z').getUTCDay()
    const event = open.find(e => dayKey(e.starts) === key) ?? (series.data?.series ?? []).find(s => !s.paused && s.next && dayKey(s.next) === key)
    return { key, weekday, event }
  })
  return <div className="ob-in">
    <div className="ob-top"><span /><button className="ob-gold sm" onClick={() => go('events', 'new')}>{say('New event', 'אירוע חדש')}</button></div>
    <h2 className="ob-title">{!lead ? say('No event scheduled', 'אין אירוע מתוכנן') : lead.status === 'running' ? say(`${eventName(lead, 'en')} in play`, `${eventName(lead, 'he')} במשחק`)
      : say(`Next: ${eventName(lead, 'en')}`, `הבא: ${eventName(lead, 'he')}`)}</h2>
    {lead && <section className="ob-card ob-ev">
      <div className="ob-evh"><EventBadge theme={lead.theme} size={72} /><div><h3>{eventName(lead, language)}</h3>
        <p>{lead.status === 'running' ? <><span className="ob-dot" /> {say('In play now', 'במשחק עכשיו')}</> : <>{when(lead.starts, language)} · <span dir="ltr">{countdown(lead.starts - now)}</span></>}</p></div></div>
      <div className="ob-seats" aria-label={say(`${lead.registered} of ${lead.size} registered`, `${lead.registered} מתוך ${lead.size} נרשמו`)}>
        {Array.from({ length: lead.size }, (_, i) => <i key={i} className={i < lead.registered ? 'a' : ''} />)}</div>
      <p className="ob-cap"><b>{say(`${lead.registered} of ${lead.size}`, `${lead.registered} מתוך ${lead.size}`)}</b> {say('registered, bots fill the rest', 'נרשמו, בוטים ישלימו את השאר')}</p>
      <div className="ob-acts">
        {lead.status === 'running' ? <button className="ob-gold" onClick={() => live.current?.scrollIntoView({ behavior: 'smooth' })}>{say('Live tables', 'שולחנות חיים')}</button>
          : <button className="ob-gold" onClick={() => go('lobby', 'banner')}>{say('Lobby reminder', 'תזכורת בלובי')}</button>}
        <button className="ob-ghost" onClick={() => go('events', lead.id)}>{say('Manage', 'ניהול')}</button>
      </div>
    </section>}
    <section className="ob-card">
      <div className="ob-head"><b>{say('This week', 'השבוע')}</b><span>{say('Shabbat is marked', 'שבת מסומנת')}</span></div>
      <div className="ob-week">{week.map((d, i) => <div key={d.key} className={(i === 0 ? 'now' : '') + (d.weekday === 6 ? ' off' : '')}>
        <span>{i === 0 ? say('Today', 'היום') : say(WEEKDAYS[d.weekday][0].slice(0, 3), 'אבגדהוש'[d.weekday] + '׳')}</span>
        <em>{d.event ? <EventBadge theme={d.event.theme} size={28} /> : d.weekday === 6 ? say('Rest', 'שבת') : <i />}</em></div>)}</div>
      {last && <Row onClick={() => go('events', last.id)} icon={<CupIcon />} name={say('Last event: ', 'האירוע האחרון: ') + eventName(last, language)}
        note={last.champion ? say(`First place: ${last.champion.name}${last.champion.bot ? ' (bot)' : ''}`, `מקום ראשון: ${last.champion.name}${last.champion.bot ? ' (בוט)' : ''}`) : when(last.starts, language)} />}
    </section>
    <div ref={cup} className="ob-section"><h3 className="ob-h3">{say('All events, the weekly series and the cup', 'כל האירועים, הסדרות השבועיות והגביע')}</h3><Events focus={focus} stamp={stamp} /></div>
    <div ref={live} className="ob-section"><h3 className="ob-h3">{say('Live tables', 'שולחנות חיים')}</h3><Live /></div>
  </div>
}

/** Players: who is new and who is here, then search, lists and each player's card. */
export function PlayersPage() {
  const { say, call } = useKit()
  const overview = usePoll(() => call<Overview>('overview'), 30_000)
  const today = overview.data?.usage?.days.at(-1)
  return <div className="ob-in">
    <h2 className="ob-title">{say(`${today?.fresh ?? 0} new today`, `${today?.fresh ?? 0} חדשים היום`)}</h2>
    <p className="ob-sub">{say(`${overview.data?.usage?.online ?? 0} online now`, `${overview.data?.usage?.online ?? 0} מחוברים עכשיו`)}</p>
    <Players />
  </div>
}

/** Lobby: one sentence on what players see now, then the message, the switches and maintenance. */
export function LobbyPage({ focus }: { focus?: string }) {
  const { say, call } = useKit()
  const { data } = usePoll(() => call<SettingsState>('settings'), 20_000)
  const off = data ? Object.entries(data.features).filter(([, on]) => !on).map(([id]) => id) : []
  const title = !data ? '' : data.maintenance ? say('Online is closed for maintenance', 'אונליין סגור לתחזוקה')
    : off.length ? (off.length === 1 ? say(`${FEATURE_NAMES[off[0]]?.[0] ?? off[0]} is off`, `${FEATURE_NAMES[off[0]]?.[1] ?? off[0]} כבוי`) : say(`${off.length} features are off`, `${off.length} תכונות כבויות`))
    : say('Everything is open to players', 'הכול פתוח לשחקנים')
  return <div className="ob-in">
    <h2 className="ob-title">{title}</h2>
    <p className="ob-sub">{data?.banner ? say('A message is showing in the lobby', 'מוצגת הודעה בלובי') : say('No message in the lobby now', 'אין הודעה בלובי כרגע')}</p>
    {data && <LobbyPicture settings={data} />}
    <Lobby focus={focus} />
  </div>
}

/** A small picture of the lobby as players see it now: the message or maintenance text, and which features are open. */
function LobbyPicture({ settings }: { settings: SettingsState }) {
  const { say, language, he } = useKit()
  const banner = settings.maintenance ? { id: 'maintenance', ...settings.maintenance, style: 'important' as const }
    : settings.banner && (!settings.banner.expires || settings.banner.expires > Date.now()) ? settings.banner : null
  return <figure className="ob-lobby" aria-label={say('What players see now', 'מה השחקנים רואים עכשיו')}>
    <div className="ob-lobby-top"><span>TOUCH</span><i /><i /></div>
    {/* Keyed by the message, so a new one drops in. */}
    <div className="ob-lobby-msg" key={banner?.id ?? 'none'}>{banner ? <BannerPreview banner={banner} language={language} />
      : <p>{say('No message', 'אין הודעה')}</p>}</div>
    <div className="ob-lobby-grid">{Object.entries(FEATURE_NAMES).map(([id, [en, heb]]) => {
      const open = !settings.maintenance && settings.features[id as keyof SettingsState['features']]
      return <span key={id} className={open ? '' : 'off'}>{he ? heb : en}{!open && <small>{settings.maintenance ? say('closed', 'סגור') : say('off', 'כבוי')}</small>}</span>
    })}</div>
    <div className="ob-lobby-play">{say('Play', 'שחק')}</div>
  </figure>
}

/** Data: players a day against the period before, then every statistic and the activity log. */
export function DataPage({ focus }: { focus?: string }) {
  const { say, call } = useKit()
  const overview = usePoll(() => call<Overview>('overview'), 60_000)
  const log = useJump(focus, 'log'), coins = useJump(focus, 'coins')
  const days = overview.data?.usage?.days ?? []
  const week = days.slice(-7), before = days.slice(-14, -7)
  const avg = (rows: typeof days) => rows.length ? rows.reduce((a, d) => a + d.active, 0) / rows.length : 0
  const now = avg(week), prior = avg(before)
  const change = prior ? Math.round(100 * (now - prior) / prior) : null
  return <div className="ob-in">
    <h2 className="ob-title">{say(`${Math.round(now)} players a day`, `${Math.round(now)} שחקנים ביום`)}</h2>
    <p className="ob-sub">{change === null ? say('the last 7 days', '7 הימים האחרונים')
      : <><em className={change < 0 ? 'dn' : ''}>{change >= 0 ? '▲' : '▼'} {Math.abs(change)}%</em> {say('vs the week before', 'מול השבוע שלפני')}</>}</p>
    <div ref={coins}><Stats /></div>
    <div ref={log} className="ob-section"><h3 className="ob-h3">{say('Activity log', 'יומן פעילות')}</h3><Feed /></div>
  </div>
}
