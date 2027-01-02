import { useEffect, useRef, useState } from 'react'
import { ErrorLine, eventName } from './common'
import { Segmented, Toggle, useKit, usePoll } from './kit'
import { clockTime, dayAt, fieldValue, fromField, relative, when } from './time'
import type { EventRow, SettingsState } from './types'

type Feature = keyof SettingsState['features']
type Banner = NonNullable<SettingsState['banner']>

/** What players see in the lobby: an announcement, maintenance, and which online features are open. */
export function Lobby({ focus }: { focus?: string }) {
  const kit = useKit()
  const { say, he, language, call, toast, changed, confirm } = kit
  const { data, error, reload } = usePoll(() => call<SettingsState>('settings'), 20_000)
  const events = usePoll(() => call<{ events: EventRow[] }>('events'), 60_000)
  const [draft, setDraft] = useState<{ he: string; en: string; style: Banner['style']; event: string; expires: string }>({ he: '', en: '', style: 'info', event: '', expires: '' })
  const [maintenance, setMaintenance] = useState({ he: '', en: '' })
  const banner = useRef<HTMLElement>(null), service = useRef<HTMLElement>(null)
  useEffect(() => { (focus === 'banner' ? banner : focus === 'maintenance' ? service : undefined)?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [focus])
  async function save(body: object, message: string, undo?: object) {
    try {
      await call('settings', body)
      toast(message, undo ? { undo: () => { void call('settings', undo).then(() => { changed(); void reload() }) } } : undefined)
      changed(); void reload()
    } catch (e) { toast((e as Error).message, { tone: 'error' }) }
  }
  if (!data) return <>{error ? <ErrorLine error={error} retry={reload} kit={kit} /> : <div className="adm-skeleton" />}</>
  const features: [Feature, string, string][] = [
    ['matchmaking', say('Find a player', 'מצא שחקן'), say('Rated matches against real players', 'משחקים מדורגים מול שחקנים אמיתיים')],
    ['tournaments', say('Private tournaments', 'טורנירים פרטיים'), say('Opening and joining tournaments by invitation', 'פתיחה והצטרפות לטורנירים בהזמנה')],
    ['events', say('Events', 'אירועים'), say('Registration and the event page', 'הרשמה ודף האירוע')],
    ['medallion', say('Lobby medallion', 'מדליון בלובי'), say('The event countdown in the lobby', 'הספירה לאחור לאירוע בלובי')],
    ['daily', say('Daily challenge', 'אתגר יומי'), say('Submitting daily results', 'שליחת תוצאות יומיות')],
    ['watch', say('Spectating', 'צפייה במשחקים'), say('The live games list and watching tables', 'רשימת המשחקים החיים וצפייה בשולחנות')],
  ]
  const expiresAt = draft.expires ? fromField(draft.expires) : undefined
  const upcoming = (events.data?.events ?? []).filter(e => e.status === 'scheduled' || e.status === 'running')
  const preview = { he: draft.he || draft.en, en: draft.en || draft.he }
  const next = upcoming.filter(e => e.status === 'scheduled').sort((a, b) => a.starts - b.starts)[0]
  // Ready messages: each opens filled in both languages with an end time; a second tap sends it.
  const templates: [string, () => typeof draft][] = [
    ...(next ? [[say('Event reminder', 'תזכורת לאירוע'), () => ({ style: 'event' as const, event: next.id, expires: fieldValue(next.starts),
      he: `${eventName(next, 'he')} מתחיל ב־${clockTime(next.starts, 'he')}. נשארו ${Math.max(0, next.size - next.registered)} מקומות, כדאי להירשם.`,
      en: `${eventName(next, 'en')} starts at ${clockTime(next.starts, 'en')}. ${Math.max(0, next.size - next.registered)} seats left, register now.` })]] as [string, () => typeof draft][] : []),
    [say('New version', 'גרסה חדשה'), () => ({ style: 'info' as const, event: '', expires: fieldValue(Date.now() + 86_400_000),
      he: 'גרסה חדשה של TOUCH כאן. כדאי לעדכן כדי לקבל את כל החידושים.', en: 'A new version of TOUCH is here. Update to get everything new.' })],
    [say('Free text', 'טקסט חופשי'), () => ({ style: 'info' as const, event: '', expires: fieldValue(Date.now() + 86_400_000), he: '', en: '' })],
  ]
  async function startMaintenance() {
    if (!await confirm({ title: say('Close online play for everyone?', 'לסגור את המשחק אונליין לכולם?'), danger: true, action: say('Start maintenance', 'הפעל תחזוקה'),
      body: say('Players see your message; games already at a table finish, and play against the computer stays open.', 'השחקנים יראו את ההודעה; שולחנות שכבר במשחק יסתיימו, והמשחק מול המחשב נשאר פתוח.') })) return
    await save({ maintenance }, say('Maintenance on', 'מצב תחזוקה הופעל'), { maintenance: null })
  }
  return <div className="adm-stack">
    <ErrorLine error={error} retry={reload} kit={kit} />
    <section className="adm-card" ref={banner}>
      <header className="adm-card-head"><h3>📣 {say('Lobby announcement', 'הודעה בלובי')}</h3>
        {data.banner && <span className="adm-live-pill">● {say('Live', 'פעילה')}</span>}</header>
      {data.banner && <div className="adm-stack tight">
        <BannerPreview banner={data.banner} language={language} />
        <p className="adm-muted">{data.banner.expires ? say('Ends ', 'מסתיימת ') + relative(data.banner.expires, Date.now(), he) : say('No end time', 'ללא זמן סיום')}</p>
        <button className="adm-btn danger-text" onClick={() => void save({ banner: null }, say('Announcement removed', 'ההודעה הוסרה'), { banner: data.banner })}>{say('Remove announcement', 'הסר הודעה')}</button>
      </div>}
      <div className="adm-stack tight">
        <div className="adm-chips" role="group" aria-label={say('Ready messages', 'הודעות מוכנות')}>{templates.map(([label, fill]) =>
          <button key={label} className="adm-chip" onClick={() => setDraft(fill())}>{label}</button>)}</div>
        <label className="adm-field">{say('Hebrew', 'עברית')}<textarea dir="rtl" rows={2} maxLength={280} value={draft.he} onChange={e => setDraft({ ...draft, he: e.target.value })} /></label>
        <label className="adm-field">{say('English', 'אנגלית')}<textarea dir="ltr" rows={2} maxLength={280} value={draft.en} onChange={e => setDraft({ ...draft, en: e.target.value })} /></label>
        <div className="adm-field"><span>{say('Style', 'סגנון')}</span>
          <Segmented label={say('Style', 'סגנון')} value={draft.style} onChange={style => setDraft({ ...draft, style })}
            options={[['info', say('Info', 'מידע')], ['event', say('Event', 'אירוע')], ['important', say('Important', 'חשוב')]]} /></div>
        {!!upcoming.length && <label className="adm-field">{say('Opens an event (optional)', 'פותחת אירוע (לא חובה)')}
          <select value={draft.event} onChange={e => setDraft({ ...draft, event: e.target.value })}>
            <option value="">{say('No link', 'ללא קישור')}</option>
            {upcoming.map(e => <option key={e.id} value={e.id}>{eventName(e, language)} · {when(e.starts, language)}</option>)}
          </select></label>}
        <div className="adm-field"><span>{say('Ends', 'מסתיימת')}</span>
          <div className="adm-chips">
            {([[say('In 1 hour', 'בעוד שעה'), Date.now() + 3_600_000], [say('Tonight', 'הלילה'), dayAt(1, 0)], [say('In 24 hours', 'בעוד 24 שעות'), Date.now() + 86_400_000]] as [string, number][])
              .map(([label, at]) => <button key={label} className="adm-chip" onClick={() => setDraft({ ...draft, expires: fieldValue(at) })}>{label}</button>)}
            <button className={'adm-chip' + (!draft.expires ? ' on' : '')} onClick={() => setDraft({ ...draft, expires: '' })}>{say('No end', 'ללא סיום')}</button>
          </div>
          <input type="datetime-local" value={draft.expires} onChange={e => setDraft({ ...draft, expires: e.target.value })} aria-label={say('End time', 'זמן סיום')} /></div>
        {(draft.he || draft.en) && <BannerPreview banner={{ id: 'draft', ...preview, style: draft.style }} language={language} label={say('Preview', 'תצוגה מקדימה')} />}
        <button className="adm-btn gold" disabled={!draft.he.trim() && !draft.en.trim()} onClick={() => void save({ banner: { he: draft.he, en: draft.en, style: draft.style,
          ...(draft.event ? { event: draft.event } : {}), ...(expiresAt ? { expires: expiresAt } : {}) } }, say('Announcement published', 'ההודעה פורסמה'), { banner: data.banner })
          .then(() => setDraft({ he: '', en: '', style: 'info', event: '', expires: '' }))}>{data.banner ? say('Replace announcement', 'החלף הודעה') : say('Publish', 'פרסם')}</button>
      </div>
    </section>

    <section className={'adm-card' + (data.maintenance ? ' alert' : '')} ref={service}>
      <header className="adm-card-head"><h3>🛠 {say('Maintenance mode', 'מצב תחזוקה')}</h3></header>
      <p className="adm-muted">{say('Online play closes with your message; games already at a table finish, and play against the computer stays open.',
        'המשחק אונליין נסגר עם ההודעה שלך; שולחנות שכבר במשחק יסתיימו, והמשחק מול המחשב נשאר פתוח.')}</p>
      {data.maintenance ? <>
        <BannerPreview banner={{ id: 'm', ...data.maintenance, style: 'important' }} language={language} />
        <button className="adm-btn gold" onClick={() => void save({ maintenance: null }, say('Maintenance ended: online play is open', 'התחזוקה הסתיימה: המשחק אונליין פתוח'), { maintenance: data.maintenance })}>{say('End maintenance', 'סיים תחזוקה')}</button>
      </> : <>
        <label className="adm-field">{say('Message in Hebrew (optional)', 'הודעה בעברית (לא חובה)')}<input dir="rtl" maxLength={200} value={maintenance.he} onChange={e => setMaintenance({ ...maintenance, he: e.target.value })} placeholder="TOUCH בתחזוקה קצרה. המשחק מול המחשב פתוח." /></label>
        <label className="adm-field">{say('Message in English (optional)', 'הודעה באנגלית (לא חובה)')}<input dir="ltr" maxLength={200} value={maintenance.en} onChange={e => setMaintenance({ ...maintenance, en: e.target.value })} placeholder="TOUCH is under short maintenance. Play against the computer meanwhile." /></label>
        <SlideToConfirm label={say('Slide to start maintenance', 'להחליק להפעלת תחזוקה')} onDone={() => void startMaintenance()} />
      </>}
    </section>

    <section className="adm-card">
      <header className="adm-card-head"><h3>⚙ {say('Features', 'פיצ׳רים')}</h3></header>
      <div className="adm-stack tight">
        {features.map(([key, label, hint]) => <Toggle key={key} on={data.features[key]} label={label} hint={hint}
          onChange={on => void save({ features: { [key]: on } }, on ? say(`${label} is on`, `${label} פעיל`) : say(`${label} is off`, `${label} כבוי`), { features: { [key]: !on } })} />)}
      </div>
    </section>
  </div>
}

/** A slider that acts only when dragged to the end; it springs back otherwise. */
export function SlideToConfirm({ label, onDone }: { label: string; onDone: () => void }) {
  const [value, setValue] = useState(0)
  const release = () => { if (value >= 96) onDone(); setValue(0) }
  return <label className="ob-slide" style={{ ['--v' as string]: value / 100 }}>
    <span className="ob-slide-text">{label}</span>
    <input type="range" min={0} max={100} value={value} aria-label={label} onChange={e => setValue(Number(e.target.value))}
      onPointerUp={release} onTouchEnd={release} onKeyUp={e => { if (e.key === 'Enter' || e.key === 'End') { setValue(0); onDone() } }} onBlur={() => setValue(0)} />
  </label>
}

/** The announcement as the lobby shows it. */
export function BannerPreview({ banner, language, label }: { banner: Banner; language: 'he' | 'en'; label?: string }) {
  return <div className="adm-banner-preview" aria-label={label}>
    {label && <small>{label}</small>}
    <div className={'lobby-banner ' + banner.style} dir={language === 'he' ? 'rtl' : 'ltr'}><span>{language === 'he' ? banner.he : banner.en}</span></div>
  </div>
}
