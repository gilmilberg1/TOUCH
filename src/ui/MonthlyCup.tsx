import { useEffect, useRef, useState } from 'react'
import type { CupSeat, CupView } from '../../server/monthly'
import { Symbols } from './Card'
import { EventCoin } from './EventArt'
import { countdown } from './eventPlan'
import { translate, type Language } from './language'
import { matchToken, roomsApi, storedProfile } from './OnlineRoom'
import { makeProfile, saveProfile } from './QuickMatch'
import { onLive } from './live'
import { recordEarned } from './achievements'
import { EARN } from './shopItems'
import { Coin } from './Skins'

type Say = (en: string, he: string) => string
const headers = () => ({ Authorization: 'Bearer ' + matchToken(), 'Content-Type': 'application/json' })
const DAY = 86_400_000

/** The current monthly cup from the server (null when none, undefined until the first answer), polled every 30 seconds. */
export function useMonthly() {
  const [cup, setCup] = useState<CupView | null | undefined>(undefined)
  const [now, setNow] = useState(Date.now)
  const offset = useRef(0)
  const load = useRef<() => Promise<void>>(async () => undefined)
  useEffect(() => {
    let live = true
    load.current = () => fetch(roomsApi + '/api/monthly', { headers: headers(), cache: 'no-store', signal: AbortSignal.timeout(15000) })
      .then(res => res.ok ? res.json() as Promise<{ cup: CupView | null }> : null)
      .then(reply => { if (live && reply) { if (reply.cup) offset.current = reply.cup.now - Date.now(); setCup(reply.cup) } }, () => undefined)
    void load.current()
    const poll = setInterval(() => void load.current(), 30_000), tick = setInterval(() => setNow(Date.now() + offset.current), 1000)
    const off = onLive(kind => { if (kind === 'events') void load.current() })
    return () => { live = false; clearInterval(poll); clearInterval(tick); off() }
  }, [])
  // The cup's prize also opens the Champion achievement and its crown, once.
  const crowned = cup?.status === 'done' && !!cup.prize?.you
  useEffect(() => { if (crowned) recordEarned(['tournament-champion']) }, [crowned])
  return { cup, now, set: (next: CupView) => { offset.current = next.now - Date.now(); setCup(next) }, reload: () => load.current() }
}

/** What the coin shows: the time to the next thing that matters for this player, and how much of it is left. */
function coinState(cup: CupView, now: number, say: Say, he: boolean) {
  const m = cup.match
  if (cup.status === 'registration') return { clock: countdown(cup.closes - now, he), share: Math.min(1, (cup.closes - now) / (cup.closes - cup.opens || 1)) }
  if (cup.status === 'done') return { clock: say('CHAMPION', 'אלוף'), share: 1 }
  if (m && !m.result && m.room) return { clock: say('PLAY', 'שחק'), share: 1 }
  if (m && !m.result && m.agreed !== undefined) return { clock: countdown(m.agreed - now, he), share: Math.min(1, (m.agreed - now) / DAY) }
  if (m && !m.result) return { clock: countdown(m.closes - now, he), share: Math.min(1, (m.closes - now) / DAY) }
  return { clock: say(`ROUND ${cup.round + 1}`, `סיבוב ${cup.round + 1}`), share: 1 }
}

/**
 * The lobby coin of the monthly cup, in the place of the scheduled-event medallion when no event is on. It counts
 * down to the end of registration, then to the player's match (or the end of its window), and says PLAY when the
 * room is open.
 */
export function MonthlyCoin({ language, open }: { language: Language; open: () => void }) {
  const he = language === 'he', say: Say = (en, heb) => he ? heb : en
  const { cup, now } = useMonthly()
  if (!cup || cup.status === 'cancelled') return null
  const { clock, share } = coinState(cup, now, say, he)
  return <button className="event-medal monthly-medal" onClick={open}
    aria-label={say('Monthly cup', 'גביע החודש') + ' · ' + (cup.status === 'registration' ? say('Registration closes in ', 'ההרשמה נסגרת בעוד ') + clock : clock)}>
    <EventCoin clock={clock} share={share} word={say('MONTHLY', 'החודשי')} kicker={say('TOURNAMENT', 'טורניר')} />
  </button>
}

/**
 * The Club's poster while no scheduled event is on: the monthly cup, with its coin, the time left and what the
 * champion wins. Between cups it says when registration opens next.
 */
export function CupPoster({ language, open }: { language: Language; open: () => void }) {
  const he = language === 'he', say: Say = (en, heb) => he ? heb : en
  const { cup, now } = useMonthly()
  const on = !!cup && cup.status !== 'cancelled'
  return <section className={'event-poster empty monthly' + (cup === undefined ? ' loading' : '')} aria-busy={cup === undefined} aria-label={say('Monthly cup', 'גביע החודש')}>
    {on && <span className="event-poster-coin"><EventCoin {...coinState(cup, now, say, he)} word={say('MONTHLY', 'החודשי')} kicker={say('TOURNAMENT', 'טורניר')} /></span>}
    <small className="event-poster-kicker">{on ? monthName(cup.id, language) : say('EVERY MONTH', 'בכל חודש')}</small>
    <h3>{say('Monthly cup', 'גביע החודש')}</h3>
    <p className="event-poster-tagline">{!on ? say('Registration opens on the 1st of every month.', 'ההרשמה נפתחת ב־1 בכל חודש.')
      : cup.status === 'registration' ? say('A knockout for everyone, free to enter. One match a day, at an hour that suits you.', 'טורניר נוקאאוט לכולם, בכניסה חופשית. משחק אחד ביום, בשעה שנוחה לכם.')
      : cup.status === 'done' ? say('The champion: ', 'האלוף: ') + (cup.champion?.name ?? '') : say('The cup is under way.', 'הגביע בעיצומו.')}</p>
    {on && <CupPrize language={language} />}
    {on && <div className="event-poster-foot">
      <span className="event-poster-seats"><b dir="ltr">{cup.registered}</b> {say('registered', 'נרשמו')}{cup.joined && <> · <em>{say('You are in', 'נרשמת')}</em></>}</span>
      <button className="event-poster-go" onClick={open}>{cup.status === 'registration' && !cup.joined ? say('Register', 'הרשמה') : say('Open', 'לגביע')}</button>
    </div>}
  </section>
}

/** The monthly cup as a small card under an event's poster, so the players in it always find their way back. */
export function CupStrip({ language, open }: { language: Language; open: () => void }) {
  const he = language === 'he', say: Say = (en, heb) => he ? heb : en
  const { cup, now } = useMonthly()
  if (!cup || cup.status === 'cancelled') return null
  const entering = cup.status === 'registration', match = cup.match && !cup.match.result
  return <section className="cup-strip" aria-label={say('Monthly cup', 'גביע החודש')}>
    <span className="cup-strip-coin"><EventCoin {...coinState(cup, now, say, he)} word={say('MONTHLY', 'החודשי')} kicker={say('TOURNAMENT', 'טורניר')} /></span>
    <div><h3>{say('Monthly cup', 'גביע החודש')}</h3>
      <p>{entering ? <>{cup.joined ? say('You are in. Starts in ', 'נרשמת. מתחיל בעוד ') : say('Registration is open for ', 'ההרשמה פתוחה עוד ')}<bdi>{countdown(cup.closes - now, he)}</bdi></>
        : cup.status === 'done' ? <>{say('The champion: ', 'האלוף: ')}<bdi>{cup.champion?.name}</bdi></>
        : match ? say('Your match is waiting.', 'המשחק שלך מחכה.') : say('The cup is under way.', 'הגביע בעיצומו.')}
        {entering && !cup.joined && <span>{say('Free entry, one match a day', 'כניסה חופשית, משחק אחד ביום')}</span>}</p></div>
    <button className="event-poster-go" onClick={open}>{entering && !cup.joined ? say('Register', 'הרשמה') : say('Open', 'לגביע')}</button>
  </section>
}

/** What the champion of the monthly cup wins: coins, a Champion coin and the crown TOUCH button. */
function CupPrize({ language }: { language: Language }) {
  const he = language === 'he'
  return <div className="event-poster-prize cup-prize">
    <span className="touch-swatch skin-crown" aria-hidden="true" />
    <div><small>{translate(language, 'Champion’s prize')}</small><b>{he ? 'כפתור כתר האלופים' : 'The champion crown button'}</b>
      <span className="event-poster-coins"><Coin />{EARN.eventChampion} · <Coin kind="champion" />{EARN.championCoin}</span></div>
  </div>
}

const time = (ms: number, language: Language, withDay = false) => new Date(ms).toLocaleString(language === 'he' ? 'he-IL' : 'en-GB',
  withDay ? { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' })
const dayName = (ms: number, language: Language) => new Date(ms).toLocaleDateString(language === 'he' ? 'he-IL' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
const monthName = (id: string, language: Language) => {
  const [y, m] = id.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(language === 'he' ? 'he-IL' : 'en-GB', { month: 'long', year: 'numeric' })
}
const seatName = (seat: CupSeat | null | undefined, say: Say) => seat ? seat.name : say('To be decided', 'ייקבע')

/** The cup screen: registration, the player's own match (hours, the proposal, the room) and their table of 16. */
export function MonthlyCupPage({ language, close, play }: { language: Language; close: () => void; play: (room: string) => void }) {
  const he = language === 'he', say: Say = (en, heb) => he ? heb : en
  const t = (text: string) => translate(language, text)
  const { cup, now, set } = useMonthly()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [profile, setProfile] = useState(storedProfile)
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<number[] | null>(null)

  async function send(op: 'join' | 'hours' | 'confirm', payload: Record<string, unknown> = {}) {
    setBusy(true)
    try {
      if (op === 'join') {
        const me = profile ?? makeProfile(name)
        if (!me) throw new Error('name')
        saveProfile(me); setProfile(me)
        payload = { profile: me }
      }
      const res = await fetch(roomsApi + '/api/monthly/' + op, { method: 'POST', headers: headers(), body: JSON.stringify(payload), cache: 'no-store', signal: AbortSignal.timeout(20000) })
      const reply = await res.json().catch(() => ({})) as { cup?: CupView; error?: string }
      if (!res.ok || !reply.cup) throw new Error(reply.error || 'unreachable')
      set(reply.cup)
      setError('')
      if (op === 'hours') setPicked(null)
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : ''
      setError(reason === 'Registration closed' ? say('Registration has closed.', 'ההרשמה נסגרה.')
        : reason === 'name' ? say('Choose a player name first.', 'צריך לבחור שם שחקן קודם.')
        : say('Could not reach the cup. Try again.', 'החיבור לגביע נכשל. אפשר לנסות שוב.'))
    } finally { setBusy(false) }
  }

  const home = <button className="event-home" onClick={close}>{say('Lobby', 'לובי')}</button>
  const shell = (body: React.ReactNode) => <main className="club-event theme-midnight monthly-cup" dir={he ? 'rtl' : 'ltr'}><Symbols />
    <i className="event-glow" aria-hidden="true" />
    <header><span className="event-brand">♠ TOUCH</span>{home}</header>{body}</main>
  if (cup === undefined) return shell(<p className="event-loading">{say('Opening the cup…', 'פותח את הגביע…')}</p>)
  if (!cup || cup.status === 'cancelled') return shell(<section className="event-panel"><h2>{say('No cup right now', 'אין גביע כרגע')}</h2>
    <p>{say('Registration for the monthly cup opens on the 1st of every month.', 'ההרשמה לגביע החודשי נפתחת ב־1 בכל חודש.')}</p></section>)

  const { clock, share } = coinState(cup, now, say, he)
  const m = cup.match
  const stages: [string, string][] = [['Registration', 'הרשמה'], ['Knockout', 'נוקאאוט'], ['Final', 'גמר'], ['Champion', 'אלוף']]
  const finalOn = cup.status === 'running' && cup.round === cup.rounds - 1
  const stage = cup.status === 'registration' ? 0 : cup.status === 'done' ? 3 : finalOn ? 2 : 1
  const chosen = picked ?? m?.mine ?? []
  const toggle = (hour: number) => setPicked(chosen.includes(hour) ? chosen.filter(h => h !== hour) : [...chosen, hour].sort((a, b) => a - b))
  const days = m ? m.hours.reduce<{ day: string; hours: number[] }[]>((list, hour) => {
    const day = dayName(hour, language)
    if (list.at(-1)?.day === day) list.at(-1)!.hours.push(hour); else list.push({ day, hours: [hour] })
    return list
  }, []) : []

  return shell(<>
    <section className="event-hero monthly-hero">
      <span className="monthly-hero-coin"><EventCoin clock={clock} share={share} word={say('MONTHLY', 'החודשי')} kicker={say('TOURNAMENT', 'טורניר')} /></span>
      <small className="event-kicker">{say('MONTHLY CUP · KNOCKOUT', 'גביע החודש · נוקאאוט')}</small>
      <h1>{monthName(cup.id, language)}</h1>
      <p className="event-tagline">{say(`Free entry · ${cup.registered} registered · final on ${time(cup.final, language, true)}`,
        `כניסה חופשית · ${cup.registered} נרשמו · הגמר ב${time(cup.final, language, true)}`)}</p>
      <ol className="event-steps" aria-label={say('Cup stages', 'שלבי הגביע')}>
        {stages.map(([en, heb], i) => <li key={en} className={i < stage ? 'done' : i === stage ? 'now' : ''} aria-current={i === stage ? 'step' : undefined}>
          <i aria-hidden="true">{i < stage ? '✓' : i + 1}</i><span>{say(en, heb)}</span></li>)}
      </ol>
    </section>

    <section className="event-panel monthly-panel">
      {error && <p className="event-error" role="alert">{error}</p>}
      {cup.status === 'registration' && <div className="monthly-register">
        <h2>{cup.joined ? <><i className="event-check" aria-hidden="true">✓</i>{say('You are in', 'נרשמת')}</> : say('Registration is open', 'ההרשמה פתוחה')}</h2>
        <p>{say('Registration closes ', 'ההרשמה נסגרת ')}<b dir="ltr">{time(cup.closes, language, true)}</b>{say('. Then one knockout round a day, in a 24-hour window. You choose the hours that suit you.',
          '. אחר כך סיבוב נוקאאוט אחד ביום, בחלון של 24 שעות. אתם בוחרים את השעות שנוחות לכם.')}</p>
        <p className="monthly-note">{say('No games on Shabbat or Yom Tov: the round clock stops from candle lighting until it ends (Jerusalem times).',
          'אין משחקים בשבת ובחג: שעון הסיבוב עוצר מהכניסה ועד היציאה, לפי זמני ירושלים.')}</p>
        <CupPrize language={language} />
        {!cup.joined && !profile && <label className="event-name">{t('Player name')}
          <input maxLength={20} value={name} onChange={e => setName(e.target.value)} autoComplete="nickname" /></label>}
        {!cup.joined && <button className="gold event-cta" disabled={busy || (!profile && !name.trim())} onClick={() => void send('join')}>{say('Join the cup', 'הצטרפות לגביע')}</button>}
      </div>}

      {cup.status === 'running' && !m && <div className="monthly-match">
        <h2>{cup.joined ? say('Waiting for your next opponent', 'ממתינים ליריב הבא שלך') : say('The cup is under way', 'הגביע בעיצומו')}</h2>
        <p>{cup.joined ? say('Your next match appears here as soon as the match before it ends.', 'המשחק הבא שלך יופיע כאן ברגע שהמשחק שלפניו יסתיים.')
          : say('Registration has closed. Follow the tables below.', 'ההרשמה נסגרה. אפשר לעקוב אחרי השולחנות למטה.')}</p>
      </div>}

      {m && <div className="monthly-match">
        <small className="monthly-round">{m.final ? say('THE FINAL', 'הגמר') : say(`ROUND ${m.round + 1} OF ${cup.rounds}`, `סיבוב ${m.round + 1} מתוך ${cup.rounds}`)}</small>
        <h2>{say('Against ', 'מול ')}<bdi>{seatName(m.opponent, say)}</bdi></h2>
        {m.result ? <p className={'monthly-result' + (m.result.won ? ' won' : '')}>{m.result.won ? say('You won and go through.', 'ניצחת ועלית לשלב הבא.')
          : m.result.reason === 'no-show' ? say('You lost: you did not come to the match.', 'הפסדת: לא הגעת למשחק.')
          : m.result.reason === 'no-time' ? say('You lost: no time was agreed, and your opponent offered more hours.', 'הפסדת: לא נקבעה שעה, והיריב הציע יותר שעות.')
          : say('You lost this match. Thanks for playing!', 'הפסדת במשחק הזה. תודה ששיחקת!')}</p>
        : m.room ? <><p>{say('Your match is ready. A minute per turn; three missed turns lose.', 'המשחק שלך מוכן. דקה לכל תור; שלושה תורות שהוחמצו מפסידים.')}</p>
          <button className="gold event-cta" onClick={() => play(m.room!)}>{t('Play your match')}</button></>
        : m.agreed !== undefined ? <><p>{say('Your match is set for ', 'המשחק שלך נקבע ל')}<b dir="ltr">{time(m.agreed, language, true)}</b>{say(' (your time). It starts in ', ' (לפי השעון שלך). מתחיל בעוד ')}
          <b dir="ltr">{countdown(m.agreed - now, he)}</b>.</p>
          <p className="monthly-note">{say('Come back here on time: a player who has not come 10 minutes after the start loses.', 'חזרו לכאן בזמן: מי שלא הגיע 10 דקות אחרי ההתחלה מפסיד.')}</p></>
        : <>
          <p>{say('Mark every hour you can play, in your own time. We propose the first hour you share; one tap confirms. The window ends ',
            'סמנו כל שעה שבה אתם יכולים לשחק, לפי השעון שלכם. נציע את השעה המשותפת הראשונה, ולחיצה אחת מאשרת. החלון נסגר ')}<b dir="ltr">{time(m.closes, language, true)}</b>.</p>
          {m.proposed !== undefined && <div className="monthly-proposal">
            <span>{say('First shared hour: ', 'השעה המשותפת הראשונה: ')}<b dir="ltr">{time(m.proposed, language, true)}</b></span>
            {m.confirmed[m.seat] ? <small>{say('Confirmed. Waiting for your opponent.', 'אישרת. ממתינים ליריב.')}</small>
              : <button className="gold" disabled={busy} onClick={() => void send('confirm')}>{say('Confirm', 'אישור')}</button>}
          </div>}
          <div className="monthly-hours" role="group" aria-label={say('Hours you can play', 'שעות שבהן אפשר לשחק')}>
            {days.map(d => <div key={d.day} className="monthly-day"><b>{d.day}</b>
              <div>{d.hours.map(h => <button key={h} type="button" aria-pressed={chosen.includes(h)} className={m.common.includes(h) ? 'shared' : ''}
                onClick={() => toggle(h)} dir="ltr">{time(h, language)}</button>)}</div></div>)}
            {!days.length && <p className="monthly-note">{say('No hours are left in this window.', 'לא נשארו שעות בחלון הזה.')}</p>}
          </div>
          <button className="gold event-cta" disabled={busy || picked === null} onClick={() => void send('hours', { hours: chosen })}>
            {say(`Save my hours (${chosen.length})`, `שמירת השעות (${chosen.length})`)}</button>
          <p className="monthly-note">{say('No time agreed by the end of the window: the player who offered more hours goes through.',
            'אם לא נקבעה שעה עד סוף החלון, עולה מי שהציע יותר שעות.')}</p>
        </>}
      </div>}

      {cup.status === 'done' && <div className="monthly-match">
        <h2>{say('Champion: ', 'האלוף: ')}<bdi>{seatName(cup.champion, say)}</bdi></h2>
        {cup.prize && cup.prize.name !== cup.champion?.name && <p>{say('The prize goes to ', 'הפרס עובר ל')}<bdi>{cup.prize.name}</bdi>{say(', who got furthest.', ', שהגיע הכי רחוק.')}</p>}
      </div>}
    </section>

    {cup.table && <section className="event-panel monthly-table" aria-label={say('Your table', 'השולחן שלך')}>
      <h2>{cup.table.final ? say('The final table', 'שולחן הגמר') : say(`Table ${cup.table.index + 1}`, `שולחן ${cup.table.index + 1}`)}
        <small>{cup.table.tables > 1 ? say(` · stage ${cup.table.level + 1} of ${cup.table.tables}`, ` · שלב ${cup.table.level + 1} מתוך ${cup.table.tables}`) : ''}</small></h2>
      <p className="monthly-note">{say('Each table of 16 sends its winner to the next table, up to the final table.', 'כל שולחן של 16 שולח את המנצח שלו לשולחן הבא, עד שולחן הגמר.')}</p>
      <div className="monthly-bracket" style={{ ['--cols' as string]: cup.table.rounds.length }}>
        {cup.table.rounds.map(r => <ol key={r.round} className="monthly-col" aria-label={say(`Round ${r.round + 1}`, `סיבוב ${r.round + 1}`)}>
          {r.matches.map((match, k) => <li key={k} className={'monthly-pair' + (match.live ? ' live' : '')}>
            {[match.a, match.b].map((seat, side) => {
              const who = seat === null ? null : cup.table!.seats[seat]
              return <span key={side} className={(who?.you ? 'you ' : '') + (match.winner !== undefined ? (match.winner === seat ? 'won' : 'lost') : '')}>
                <bdi>{seatName(who, say)}</bdi></span>
            })}
          </li>)}
        </ol>)}
      </div>
    </section>}
  </>)
}
