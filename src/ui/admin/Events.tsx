import { useEffect, useMemo, useState } from 'react'
import { EventCoin } from '../EventArt'
import { countdown, eventThemes } from '../eventPlan'
import { EventBadge, ErrorLine, eventName, themeName } from './common'
import { Empty, Segmented, Sheet, Toggle, useKit, useNow, usePoll } from './kit'
import { WEEKDAYS, ZONE, clockTime, dayAt, fieldValue, fromField, relative, tonightAt, when } from './time'
import { translate } from '../language'
import type { AdminEventView, EventOptions, EventRow, Series } from './types'
import type { CupView } from '../../../server/monthly'

type Filter = 'upcoming' | 'live' | 'ended' | 'cancelled'
type Form = { theme: string; title: string; starts: string; size: 8 | 16; botLabel: boolean; level: EventOptions['level']; turn: EventOptions['turn']
  minHumans: number; visibility: 'now' | 'day' | 'hour'; repeat: boolean }
type Editing = { mode: 'create' | 'edit' | 'duplicate'; id?: string; form: Form }

// A new event opens ready to schedule: tomorrow at 21:00, 16 players, once (two taps).
const formOf = (event?: EventRow, starts?: number): Form => ({
  theme: event?.theme ?? 'midnight', title: event?.options.title ?? '', size: event?.size ?? 16,
  starts: fieldValue(starts ?? event?.starts ?? dayAt(1, 21)),
  botLabel: event?.options.botLabel ?? true, level: event?.options.level ?? 'hard', turn: event?.options.turn ?? 60, minHumans: event?.options.minHumans ?? 1,
  visibility: !event?.options.visibleFrom ? 'now' : event.starts - event.options.visibleFrom >= 86_400_000 ? 'day' : 'hour', repeat: false,
})
const zoneParts = (ms: number) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', weekday: 'short', hour: '2-digit', minute: '2-digit' })
  .formatToParts(ms).map(p => [p.type, p.value]))

/** Scheduling and running the events: the list by stage, weekly series, and the event form. */
export function Events({ focus, stamp }: { focus?: string; stamp?: string }) {
  const kit = useKit()
  const { say, language, call, toast, confirm, changed, go } = kit
  const now = useNow()
  const list = usePoll(() => call<{ events: EventRow[] }>('events'), 15_000)
  const series = usePoll(() => call<{ series: Series[] }>('series'), 30_000)
  const [filter, setFilter] = useState<Filter>('upcoming')
  const [editing, setEditing] = useState<Editing>()
  const [open, setOpen] = useState<string>()
  useEffect(() => {
    if (focus === 'new') setEditing({ mode: 'create', form: formOf() })
    else if (focus && /^[a-f0-9]{24}$/.test(focus)) setOpen(focus)
  }, [focus, stamp])
  const events = list.data?.events ?? []
  const groups: Record<Filter, EventRow[]> = {
    upcoming: events.filter(e => e.status === 'scheduled').sort((a, b) => a.starts - b.starts),
    live: events.filter(e => e.status === 'running'),
    ended: events.filter(e => e.status === 'done'),
    cancelled: events.filter(e => e.status === 'cancelled'),
  }
  async function act(event: EventRow, op: 'start' | 'extend' | 'cancel') {
    if (op === 'cancel' && !await confirm({ title: say('Cancel this event?', 'לבטל את האירוע?'), danger: true, action: say('Cancel event', 'בטל אירוע'),
      body: event.registered ? say(`${event.registered} registered players will see that it was cancelled.`, `${event.registered} הנרשמים יראו שהאירוע בוטל.`) : undefined })) return
    if (op === 'start' && !await confirm({ title: say('Close registration now?', 'לסגור את ההרשמה עכשיו?'), action: say('Start now', 'התחל עכשיו'),
      body: say(`The groups are drawn now with ${event.registered} players; bots fill ${event.size - event.registered} seats.`, `הבתים יוגרלו עכשיו עם ${event.registered} שחקנים; בוטים ישלימו ${event.size - event.registered} מקומות.`) })) return
    try {
      await call(`events/${event.id}/${op}`, op === 'extend' ? { minutes: 10 } : {})
      toast(op === 'cancel' ? say('Event cancelled', 'האירוע בוטל') : op === 'start' ? say('Registration closed: drawing groups', 'ההרשמה נסגרה: מגרילים בתים') : say('10 more minutes to register', 'נוספו 10 דקות להרשמה'))
      changed()
    } catch (error) { toast((error as Error).message, { tone: 'error' }) }
  }
  return <div className="adm-stack">
    <div className="adm-toolbar">
      <Segmented label={say('Show', 'הצג')} value={filter} onChange={setFilter} options={[
        ['upcoming', say(`Upcoming ${groups.upcoming.length || ''}`, `קרובים ${groups.upcoming.length || ''}`)], ['live', say(`Live ${groups.live.length || ''}`, `חיים ${groups.live.length || ''}`)],
        ['ended', say('Ended', 'הסתיימו')], ['cancelled', say('Cancelled', 'בוטלו')]]} />
    </div>
    <ErrorLine error={list.error} retry={list.reload} kit={kit} />
    {!list.data && !list.error && <div className="adm-skeleton" />}
    {list.data && !groups[filter].length && <Empty title={filter === 'upcoming' ? say('No events scheduled', 'אין אירועים מתוזמנים') : say('Nothing here yet', 'אין כאן עדיין כלום')}>
      {filter === 'upcoming' && <p>{say('Schedule one, or set a weekly event below.', 'קבע אירוע, או הגדר אירוע שבועי למטה.')}</p>}</Empty>}
    <div className="adm-events">
      {groups[filter].map(event => <article key={event.id} className={'adm-event ' + event.status + ' theme-' + event.theme}>
        <button className="adm-event-main" onClick={() => setOpen(event.id)}>
          <EventBadge theme={event.theme} size={54} />
          <div>
            <b>{eventName(event, language)}</b>
            <small>{when(event.starts, language)} · {relative(event.starts, now, kit.he)}</small>
            <div className="adm-tags">
              <span>{event.size} {say('players', 'שחקנים')}</span>
              {event.options.series && <span>↻ {say('weekly', 'שבועי')}</span>}
              {!event.options.botLabel && <span>{say('bots unmarked', 'בוטים ללא סימון')}</span>}
              {event.options.level !== 'hard' && <span>{say('bots', 'בוטים')}: {event.options.level === 'expert' ? say('Expert', 'מומחה') : say('Medium', 'בינוני')}</span>}
              {event.options.turn !== 60 && <span>{event.options.turn}{say('s per turn', ' שנ׳ לתור')}</span>}
              {event.cancelled === 'few' && <span>{say('too few players', 'מעט מדי שחקנים')}</span>}
              {event.cancelled === 'empty' && <span>{say('nobody registered', 'אף אחד לא נרשם')}</span>}
            </div>
          </div>
          {event.status === 'scheduled' && <div className="adm-event-count"><b dir="ltr">{countdown(event.starts - now)}</b>
            <div className="adm-meter"><i style={{ width: `${100 * event.registered / event.size}%` }} /></div>
            <small>{event.registered}/{event.size}</small></div>}
          {event.status === 'running' && <span className="adm-live-pill">● {say('LIVE', 'חי')}</span>}
          {event.status === 'done' && event.champion && <div className="adm-event-count"><b>🏆</b><small>{event.champion.name}{event.champion.bot ? ' 🤖' : ''}</small></div>}
        </button>
        <div className="adm-event-actions">
          {event.status === 'scheduled' && <>
            <button className="adm-btn small" onClick={() => setEditing({ mode: 'edit', id: event.id, form: formOf(event) })}>{say('Edit', 'עריכה')}</button>
            <button className="adm-btn small" onClick={() => void act(event, 'extend')}>+10 {say('min', 'דק׳')}</button>
            <button className="adm-btn small" onClick={() => void act(event, 'start')}>{say('Start now', 'התחל עכשיו')}</button>
            <button className="adm-btn small danger-text" onClick={() => void act(event, 'cancel')}>{say('Cancel', 'ביטול')}</button>
          </>}
          {event.status === 'running' && <button className="adm-btn small gold" onClick={() => go('events', 'live')}>{say('Manage live', 'ניהול חי')} →</button>}
          <button className={'adm-btn small' + (event.status === 'scheduled' ? ' icon' : '')} title={say('Duplicate', 'שכפול')} aria-label={say('Duplicate', 'שכפול')}
            onClick={() => setEditing({ mode: 'duplicate', form: formOf(event, Math.max(event.starts + 7 * 86_400_000, tonightAt(21))) })}>{event.status === 'scheduled' ? '⧉' : say('Duplicate', 'שכפול')}</button>
        </div>
      </article>)}
    </div>

    <MonthlyCard />
    <SeriesList series={series.data?.series} reload={() => { void series.reload(); void list.reload() }} />
    {editing && <EventForm editing={editing} close={() => setEditing(undefined)} />}
    {open && <EventDetail id={open} close={() => setOpen(undefined)} edit={event => { setOpen(undefined); setEditing({ mode: 'edit', id: event.id, form: formOf(event) }) }} />}
  </div>
}

type CupSummary = { cup: (CupView & { humans: number; size: number; open: number }) | null }
/** The monthly cup: its state, and the owner's controls for testing it without waiting for the calendar. */
function MonthlyCard() {
  const { say, language, call, toast, confirm } = useKit()
  const now = useNow()
  const { data, reload } = usePoll(() => call<CupSummary>('monthly'), 10_000)
  const cup = data?.cup
  async function act(op: 'open' | 'step' | 'cancel') {
    const body = op === 'open' ? say('Registration opens now for 10 minutes, then the bracket is drawn. Rounds are daily; "Next step" ends a round at once.',
      'ההרשמה נפתחת עכשיו ל־10 דקות, ואז הטבלה מוגרלת. הסיבובים יומיים; "השלב הבא" מסיים סיבוב מיד.')
      : op === 'step' ? (cup?.status === 'registration' ? say('Registration closes now and the bracket is drawn.', 'ההרשמה תיסגר עכשיו והטבלה תוגרל.')
        : say('This round ends now: matches with no agreed time are decided by hours offered, and the next round opens.', 'הסיבוב הזה מסתיים עכשיו: משחקים בלי שעה מוסכמת יוכרעו לפי השעות שהוצעו, והסיבוב הבא נפתח.'))
      : say('Players will see that this month’s cup was cancelled.', 'השחקנים יראו שגביע החודש בוטל.')
    if (!await confirm({ title: op === 'open' ? say('Open a test cup now?', 'לפתוח גביע בדיקה עכשיו?') : op === 'step' ? say('Move the cup on?', 'להעביר את הגביע לשלב הבא?') : say('Cancel the cup?', 'לבטל את הגביע?'),
      body, danger: op === 'cancel', action: op === 'open' ? say('Open', 'פתח') : op === 'step' ? say('Next step', 'השלב הבא') : say('Cancel cup', 'בטל גביע') })) return
    try { await call('monthly', { op }); toast(say('Done', 'בוצע')); void reload() } catch (error) { toast((error as Error).message, { tone: 'error' }) }
  }
  return <section className="adm-card">
    <header className="adm-card-head"><h3>🏆 {say('Monthly cup', 'גביע החודש')}</h3></header>
    {!data ? <div className="adm-skeleton" /> : !cup ? <p className="adm-muted">{say('No cup now. Registration opens by itself on the 1st of the month (first week).', 'אין גביע כרגע. ההרשמה נפתחת לבד ב־1 בחודש (השבוע הראשון).')}</p>
      : <p className="adm-muted">{cup.id} · {cup.status === 'registration' ? say(`registration · ${cup.humans} registered · closes in `, `הרשמה · ${cup.humans} נרשמו · נסגרת בעוד `) + countdown(cup.closes - now)
        : cup.status === 'running' ? say(`round ${cup.round + 1} of ${cup.rounds} · ${cup.humans} people, ${cup.size} seats · ${cup.open} matches open`, `סיבוב ${cup.round + 1} מתוך ${cup.rounds} · ${cup.humans} אנשים, ${cup.size} מקומות · ${cup.open} משחקים פתוחים`)
        : cup.status === 'done' ? say('champion: ', 'אלוף: ') + (cup.champion?.name ?? '') + (cup.champion?.bot ? ' 🤖' : '') + (cup.prize && cup.prize.name !== cup.champion?.name ? say(' · prize: ', ' · פרס: ') + cup.prize.name : '')
        : cup.status} · {say('final', 'גמר')} {when(cup.final, language)}</p>}
    <div className="adm-row">
      {(!cup || cup.status === 'done' || cup.status === 'cancelled' || cup.status === 'registration') && <button className="adm-btn small" onClick={() => void act('open')}>{say('Open test cup now', 'פתח גביע בדיקה עכשיו')}</button>}
      {cup && (cup.status === 'registration' || cup.status === 'running') && <button className="adm-btn small gold" onClick={() => void act('step')}>{say('Next step', 'השלב הבא')}</button>}
      {cup && (cup.status === 'registration' || cup.status === 'running') && <button className="adm-btn small danger-text" onClick={() => void act('cancel')}>{say('Cancel', 'ביטול')}</button>}
    </div>
  </section>
}
function SeriesList({ series, reload }: { series?: Series[]; reload: () => void }) {
  const { say, language, call, toast, confirm } = useKit()
  if (!series) return null
  async function set(item: Series, op: 'pause' | 'resume' | 'delete') {
    if (op === 'delete' && !await confirm({ title: say('Delete this weekly event?', 'למחוק את האירוע השבועי?'), danger: true, action: say('Delete', 'מחק'),
      body: say('Events already scheduled from it stay; no new ones are created.', 'אירועים שכבר נקבעו ממנו נשארים; לא ייווצרו חדשים.') })) return
    try { await call(`series/${item.id}/${op}`, {}); toast(op === 'pause' ? say('Paused', 'הושהה') : op === 'resume' ? say('Resumed', 'חודש') : say('Deleted', 'נמחק')); reload() }
    catch (error) { toast((error as Error).message, { tone: 'error' }) }
  }
  return <section className="adm-card">
    <header className="adm-card-head"><h3>↻ {say('Weekly events', 'אירועים שבועיים')}</h3></header>
    {!series.length ? <p className="adm-muted">{say('Turn on "Repeat every week" when scheduling, and the next one is always ready a week ahead.', 'הפעל "חזרה כל שבוע" בעת קביעת אירוע, והבא בתור תמיד יהיה מוכן שבוע מראש.')}</p>
      : <ul className="adm-series">{series.map(item => <li key={item.id} className={item.paused ? 'paused' : ''}>
        <EventBadge theme={item.theme} size={36} />
        <div><b>{item.options.title || themeName(item.theme, language)} · {item.size}</b>
          <small>{say(`Every ${WEEKDAYS[item.weekday][0]} at`, `כל יום ${WEEKDAYS[item.weekday][1]} ב־`)} {String(Math.floor(item.minute / 60)).padStart(2, '0')}:{String(item.minute % 60).padStart(2, '0')}
            {item.paused ? say(' · paused', ' · מושהה') : item.next ? ' · ' + say('next ', 'הבא ') + when(item.next, language) : ''}</small></div>
        <div className="adm-row">
          <button className="adm-btn small" onClick={() => void set(item, item.paused ? 'resume' : 'pause')}>{item.paused ? say('Resume', 'חדש') : say('Pause', 'השהה')}</button>
          <button className="adm-btn small danger-text" onClick={() => void set(item, 'delete')}>{say('Delete', 'מחק')}</button>
        </div>
      </li>)}</ul>}
  </section>
}

/** The event form: the event's look first, then when, then the size, with the finer settings folded away. */
function EventForm({ editing, close }: { editing: Editing; close: () => void }) {
  const { say, language, call, toast, changed } = useKit()
  const [form, setForm] = useState(editing.form)
  const [more, setMore] = useState(editing.mode !== 'create')
  const [busy, setBusy] = useState(false)
  const now = useNow()
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm(f => ({ ...f, [key]: value }))
  const starts = fromField(form.starts)
  const valid = Number.isFinite(starts) && starts > now + 5_000
  const quick: [string, number][] = [
    [say('Tonight 21:00', 'הערב 21:00'), tonightAt(21, now)], [say('Tomorrow 21:00', 'מחר 21:00'), dayAt(1, 21, now)],
    [say('In 1 hour', 'בעוד שעה'), Math.ceil((now + 3_600_000) / 300_000) * 300_000], [say('In 15 min', 'בעוד 15 דק׳'), Math.ceil((now + 900_000) / 60_000) * 60_000]]
  const parts = valid ? zoneParts(starts) : undefined
  const weekday = parts ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday) : 0
  async function submit() {
    if (!valid) return
    setBusy(true)
    const options = { title: form.title, botLabel: form.botLabel, level: form.level, turn: form.turn, minHumans: form.minHumans,
      visibleFrom: form.visibility === 'now' ? null : starts - (form.visibility === 'day' ? 86_400_000 : 3_600_000) }
    try {
      if (form.repeat && editing.mode !== 'edit') {
        await call('series', { ...options, visibleFrom: undefined, theme: form.theme, size: form.size, weekday, minute: Number(parts!.hour) * 60 + Number(parts!.minute) })
        toast(say('Weekly event created', 'נוצר אירוע שבועי'))
      } else if (editing.mode === 'edit') {
        await call(`events/${editing.id}/update`, { ...options, theme: form.theme, size: form.size, starts })
        toast(say('Event updated', 'האירוע עודכן'))
      } else {
        await call('events', { ...options, theme: form.theme, size: form.size, starts })
        toast(say('Event scheduled', 'האירוע נקבע'))
      }
      changed(); close()
    } catch (error) {
      const message = (error as Error).message
      toast(message === 'Choose a start time in the next 60 days' ? say('Choose a start time in the next 60 days', 'בחר מועד ב־60 הימים הקרובים') : message, { tone: 'error' })
    } finally { setBusy(false) }
  }
  const title = editing.mode === 'edit' ? say('Edit event', 'עריכת אירוע') : editing.mode === 'duplicate' ? say('Duplicate event', 'שכפול אירוע') : say('New event', 'אירוע חדש')
  const preview = { theme: form.theme, title: form.title.trim() || undefined }
  return <Sheet title={title} close={close} footer={<>
    <div className="adm-preview" aria-label={say('Lobby preview', 'תצוגה בלובי')}>
      <span className="event-medal adm-medal"><EventCoin clock={valid ? countdown(starts - now) : '–'} share={.7} word={say('EVENT', 'אירוע')} kicker={say('TOURNAMENT', 'טורניר')} /></span>
      <div><b>{eventName(preview, language)}</b><small>{valid ? when(starts, language) : say('Choose a time', 'בחר מועד')} · {form.size} {say('players', 'שחקנים')}</small></div>
    </div>
    <button className="adm-btn gold wide" disabled={busy || !valid} onClick={() => void submit()}>
      {form.repeat && editing.mode !== 'edit' ? say('Create weekly event', 'צור אירוע שבועי') : editing.mode === 'edit' ? say('Save changes', 'שמור שינויים') : say('Schedule event', 'קבע אירוע')}</button>
  </>}>
    <fieldset className="adm-themes ob-theme-chips"><legend>{say('Event', 'אירוע')}</legend><div className="ob-theme-row">
      {eventThemes.map(theme => <label key={theme.id} className={'adm-theme' + (form.theme === theme.id ? ' on' : '')}>
        <input type="radio" name="theme" checked={form.theme === theme.id} onChange={() => set('theme', theme.id)} />
        <EventBadge theme={theme.id} size={44} /><b>{themeName(theme.id, language)}</b><small>{say('Prize', 'פרס')}: {translate(language, theme.deck)}</small>
      </label>)}
    </div></fieldset>
    <div className="adm-field"><span>{say('Starts, Israel time (registration closes)', 'מתחיל, שעון ישראל (ההרשמה נסגרת)')}</span>
      <div className="adm-chips">{quick.map(([label, at]) => <button key={label} className={'adm-chip' + (Math.abs(at - starts) < 60_000 ? ' on' : '')} onClick={() => set('starts', fieldValue(at))}>{label}</button>)}</div>
      <input type="datetime-local" value={form.starts} onChange={e => set('starts', e.target.value)} aria-label={say('Start time', 'מועד התחלה')} />
      {valid ? <small className="adm-muted">{relative(starts, now, language === 'he')} · {clockTime(starts, language)}</small> : <small className="adm-error-text">{say('Choose a time in the future', 'בחר מועד עתידי')}</small>}</div>
    <div className="adm-field"><span>{say('Players', 'שחקנים')}</span>
      <Segmented label={say('Players', 'שחקנים')} value={form.size} onChange={v => set('size', v)} options={[[8, say('8 · 2 groups', '8 · 2 בתים')], [16, say('16 · 4 groups', '16 · 4 בתים')]]} /></div>
    {editing.mode !== 'edit' && <Toggle on={form.repeat} onChange={v => set('repeat', v)} label={say('Repeat every week', 'חזרה כל שבוע')}
      hint={valid ? say(`Every ${WEEKDAYS[weekday][0]} at ${parts!.hour}:${parts!.minute}`, `כל יום ${WEEKDAYS[weekday][1]} ב־${parts!.hour}:${parts!.minute}`) : undefined} />}
    <button className="adm-disclose" aria-expanded={more} onClick={() => setMore(!more)}>{more ? '▾' : '▸'} {say('Name, bots, clock and visibility', 'שם, בוטים, שעון ונראות')}</button>
    {more && <div className="adm-stack tight">
      <label className="adm-field">{say('Name (optional)', 'שם (לא חובה)')}
        <input value={form.title} maxLength={40} placeholder={themeName(form.theme, language)} onChange={e => set('title', e.target.value)} /></label>
      <Toggle on={form.botLabel} onChange={v => set('botLabel', v)} label={say('Show the "BOT" label to players', 'הצג לשחקנים תווית "בוט"')}
        hint={form.botLabel ? say('Players see which seats are bots', 'השחקנים רואים מי בוט') : say('Bots look like ordinary players; you still see them here', 'הבוטים נראים כמו שחקנים רגילים; כאן תמיד רואים אותם')} />
      <div className="adm-field"><span>{say('Bot level', 'רמת הבוטים')}</span>
        <Segmented label={say('Bot level', 'רמת הבוטים')} value={form.level} onChange={v => set('level', v)} options={[['normal', say('Medium', 'בינוני')], ['hard', say('Hard', 'קשה')], ['expert', say('Expert', 'מומחה')]]} /></div>
      <div className="adm-field"><span>{say('Time per turn', 'זמן לתור')}</span>
        <Segmented label={say('Time per turn', 'זמן לתור')} value={form.turn} onChange={v => set('turn', v)} options={[[30, '30s'], [60, '60s'], [90, '90s']]} /></div>
      <div className="adm-field"><span>{say('Minimum real players', 'מינימום שחקנים אמיתיים')}</span>
        <div className="adm-chips">{[1, 2, 4, 8].filter(n => n <= form.size).map(n => <button key={n} className={'adm-chip' + (form.minHumans === n ? ' on' : '')} aria-pressed={form.minHumans === n}
          onClick={() => set('minHumans', n)}>{n}</button>)}</div>
        <small className="adm-muted">{say('With fewer at the start, the event is cancelled.', 'אם יהיו פחות בזמן ההתחלה, האירוע יבוטל.')}</small></div>
      <div className="adm-field"><span>{say('Show in the lobby', 'הצגה בלובי')}</span>
        <Segmented label={say('Show in the lobby', 'הצגה בלובי')} value={form.visibility} onChange={v => set('visibility', v)}
          options={[['now', say('Right away', 'מיד')], ['day', say('A day before', 'יום לפני')], ['hour', say('An hour before', 'שעה לפני')]]} /></div>
    </div>}
  </Sheet>
}

function EventDetail({ id, close, edit }: { id: string; close: () => void; edit: (event: EventRow) => void }) {
  const kit = useKit()
  const { say, language, call, toast, confirm, changed, go } = kit
  const { data, error, reload } = usePoll(() => call<AdminEventView>(`events/${id}`), 8_000)
  const now = useNow()
  const humans = useMemo(() => data?.tournament ? data.tournament.entrants.length - (data.tournament.bots?.length ?? 0) : data?.registered ?? 0, [data])
  async function remove(index: number, name: string) {
    if (!await confirm({ title: say(`Remove ${name}?`, `להסיר את ${name}?`), danger: true, action: say('Remove', 'הסר'),
      body: say('They can register again until registration closes.', 'אפשר להירשם שוב עד סגירת ההרשמה.') })) return
    try { await call(`events/${id}/remove`, { index }); toast(say('Player removed', 'השחקן הוסר')); changed(); void reload() }
    catch (e) { toast((e as Error).message, { tone: 'error' }) }
  }
  return <Sheet title={data ? eventName(data, language) : say('Event', 'אירוע')} close={close}>
    <ErrorLine error={error} retry={reload} kit={kit} />
    {data && <div className="adm-stack">
      <div className="adm-row"><EventBadge theme={data.theme} size={64} />
        <div><b>{when(data.starts, language)}</b><small className="adm-muted"> · {relative(data.starts, now, kit.he)}</small>
          <p className="adm-muted">{data.size} {say('players', 'שחקנים')} · {say('bots', 'בוטים')}: {data.options.level === 'expert' ? say('Expert', 'מומחה') : data.options.level === 'normal' ? say('Medium', 'בינוני') : say('Hard', 'קשה')}
            {' · '}{data.options.turn}{say('s per turn', ' שנ׳ לתור')} · {data.options.botLabel ? say('bots marked', 'בוטים מסומנים') : say('bots unmarked', 'בוטים לא מסומנים')}</p></div></div>
      {data.status === 'scheduled' && <>
        <h3 className="adm-h3">{say(`Registered · ${data.registered}/${data.size}`, `נרשמו · ${data.registered}/${data.size}`)}</h3>
        {!data.registrants.length ? <p className="adm-muted">{say('Nobody yet. Bots fill every empty seat at the start.', 'עדיין אף אחד. בוטים ישלימו כל מקום פנוי בהתחלה.')}</p>
          : <ol className="adm-people">{data.registrants.map((p, i) => <li key={p.name + p.tag + i}>
            <span className="adm-avatar" aria-hidden="true">{p.name[0]}</span><b><bdi>{p.name}</bdi><small>#{p.tag}</small></b>
            <span className="adm-muted">{p.rating ?? say('new', 'חדש')}</span>
            <button className="adm-btn small danger-text" onClick={() => void remove(i, p.name)}>{say('Remove', 'הסר')}</button></li>)}</ol>}
        <button className="adm-btn" onClick={() => edit(data as EventRow)}>{say('Edit event', 'עריכת אירוע')}</button>
      </>}
      {data.status === 'running' && <>
        <p>{say(`In play: ${humans} players and ${data.size - humans} bots.`, `במשחק: ${humans} שחקנים ו־${data.size - humans} בוטים.`)}</p>
        <button className="adm-btn gold" onClick={() => { close(); go('events', 'live') }}>{say('Manage live', 'ניהול חי')} →</button></>}
      {data.status === 'done' && data.tournament?.champion !== undefined && <p className="adm-champion">🏆 <bdi>{data.tournament.entrants[data.tournament.champion].name}</bdi>
        {data.tournament.bots?.includes(data.tournament.champion) ? say(' (bot)', ' (בוט)') : ''}</p>}
      {data.status === 'cancelled' && <p className="adm-muted">{data.cancelled === 'owner' ? say('You cancelled this event.', 'ביטלת את האירוע.')
        : data.cancelled === 'few' ? say('Cancelled at the start: too few players.', 'בוטל בהתחלה: מעט מדי שחקנים.') : say('Cancelled at the start: nobody registered.', 'בוטל בהתחלה: אף אחד לא נרשם.')}</p>}
    </div>}
  </Sheet>
}
