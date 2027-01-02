import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { EventView } from '../../server/events'
import type { Match, TournamentView } from '../../server/tournaments'
import { Back, Symbols } from './Card'
import { RevealCard } from './DeckReveal'
import { Emblem, EventCoin, EventGlyph, Trophy } from './EventArt'
import { matchToken, roomsApi, storedProfile } from './OnlineRoom'
import { makeProfile, saveProfile } from './QuickMatch'
import { recordEarned, revealed } from './achievements'
import type { BackDesign } from './backs'
import { countdown, nextTheme, themeOf, type EventTheme } from './eventPlan'
import nextIvory from './art/next-event-ivory.webp'
import nextMidnight from './art/next-event-midnight.webp'
import nextSapphire from './art/next-event-sapphire.webp'
import { translate, type Language } from './language'
import { EARN } from './shopItems'
import { Coin } from './Skins'
import { onLive } from './live'
import { CupPoster, CupStrip } from './MonthlyCup'

type Say = (en: string, he: string) => string
const headers = () => ({ Authorization: 'Bearer ' + matchToken(), 'Content-Type': 'application/json' })
const GROUP_NAMES = ['A', 'B', 'C', 'D']

/** A ring that drains as `left` runs out of `total`, with the time in the middle. */
function CountdownRing({ left, total, label, he }: { left: number; total: number; label: string; he: boolean }) {
  const clock = countdown(left, he)
  const fraction = Math.max(0, Math.min(1, left / total))
  return <div className={'event-ring' + (left <= 10_000 ? ' closing' : '')} role="timer" aria-label={`${label} ${clock}`}>
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle className="event-ring-track" cx="60" cy="60" r="54" />
      <circle className="event-ring-ticks" cx="60" cy="60" r="45" pathLength="60" />
      <circle className="event-ring-fill" cx="60" cy="60" r="54" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - fraction * 100} />
    </svg>
    <b dir="ltr" aria-hidden="true" className={clock.length > 5 ? 'long' : ''}>{clock}</b><small aria-hidden="true">{label}</small>
  </div>
}
/** The ring's full span: the last hour counts down a full turn; further ahead it drains over a day. */
const ringSpan = (left: number) => left <= 3_600_000 ? 3_600_000 : 86_400_000

/**
 * The next scheduled event from the server (null when none, undefined until the first answer), polled every
 * 30 seconds, with a clock on the server's time so countdowns agree with it.
 */
export function useNextEvent() {
  const [event, setEvent] = useState<EventView | null | undefined>(undefined)
  const [after, setAfter] = useState<string>()
  const [now, setNow] = useState(Date.now)
  const offset = useRef(0)
  useEffect(() => {
    let live = true
    const load = () => fetch(roomsApi + '/api/events/next', { headers: headers(), cache: 'no-store', signal: AbortSignal.timeout(15000) })
      .then(res => res.ok ? res.json() as Promise<{ event: EventView | null; after?: string }> : null)
      .then(reply => { if (live && reply) { setAfter(reply.after); if (reply.event) offset.current = reply.event.now - Date.now(); setEvent(reply.event) } }, () => undefined)
    void load()
    const poll = setInterval(load, 30_000), tick = setInterval(() => setNow(Date.now() + offset.current), 500)
    const off = onLive(kind => { if (kind === 'events') void load() })
    return () => { live = false; clearInterval(poll); clearInterval(tick); off() }
  }, [])
  return { event: event && event.status !== 'cancelled' ? event : event === undefined ? undefined : null, now, next: nextTheme(after) }
}

/**
 * The Club's poster of the next event, in the event's own colors: its crest and name, a large countdown, the
 * prize (the event's card back, coins and a Champion coin), the seats taken, and one action. With no event
 * scheduled the monthly cup leads and the next event's picture waits under it; while an event is on (or its results
 * are still up) the cup stays within reach as a small card under the poster.
 */
export function EventPoster({ language, open, openCup }: { language: Language; open: (id: string) => void; openCup: () => void }) {
  const t = (text: string) => translate(language, text)
  const { event, now, next } = useNextEvent()
  // Until the server answers nobody knows which of the two leads, so the place is held and nothing jumps.
  if (event === undefined) return <section className="event-poster empty loading" aria-busy="true" />
  if (!event) return <><CupPoster language={language} open={openCup} /><NextEventCard language={language} theme={next.id} /></>
  const theme = themeOf(event.theme), left = event.starts - now
  const scheduled = event.status === 'scheduled' && left > 0
  const action = event.status === 'done' ? 'Results' : scheduled && !event.joined ? 'Register' : 'Open'
  return <><section className={'event-poster theme-' + theme.id + (scheduled ? '' : ' live') + (scheduled && left <= 10_000 ? ' closing' : '')}
    aria-label={`${t('Event')} · ${t(theme.name)}`}>
    <Emblem theme={theme.id} className="event-poster-crest" />
    <small className="event-poster-kicker">{scheduled ? `${t('EVENT')} · ${event.size} ${t('players')}` : event.status === 'done' ? t('Results') : t('LIVE NOW')}</small>
    <h3>{event.title || t(theme.name)}</h3>
    <p className="event-poster-tagline">{t(theme.tagline)}</p>
    {event.status === 'done' && event.tournament?.champion !== undefined && <div className="event-poster-winner">
      <small>{t('Champion')}</small><b><bdi>{event.tournament.entrants[event.tournament.champion].name}</bdi></b></div>}
    {scheduled && <div className="event-poster-clock" role="timer" aria-label={`${t('Registration closes in')} ${countdown(left, language === 'he')}`}>
      <b dir="ltr" aria-hidden="true">{countdown(left, language === 'he')}</b><small aria-hidden="true">{t('Registration closes in')}</small></div>}
    <div className="event-poster-prize">
      <span className="event-poster-card" aria-hidden="true"><Back player={0} design={theme.back as BackDesign} /></span>
      <div><small>{t('Champion’s prize')}</small>
        <b>{t(theme.deck)}</b>
        <span className="event-poster-coins"><Coin />{EARN.eventChampion} · <Coin kind="champion" />{EARN.championCoin}</span></div>
    </div>
    <div className="event-poster-foot">
      <span className="event-poster-seats"><b dir="ltr">{event.registered}/{event.size}</b> {t('registered')}{event.joined && <> · <em>{t('You are in')}</em></>}</span>
      <button className="event-poster-go" onClick={() => open(event.id)}>{t(action)}</button>
    </div>
  </section><CupStrip language={language} open={openCup} /></>
}

const NEXT_PICTURES: Record<EventTheme['id'], string> = { midnight: nextMidnight, sapphire: nextSapphire, ivory: nextIvory }
/** The picture that holds the place of the next event, one for each theme. It promises no date: none is set yet. */
export function NextEventCard({ language, theme }: { language: Language; theme: EventTheme['id'] }) {
  const t = (text: string) => translate(language, text)
  return <section className={'next-event theme-' + theme} aria-label={t('The next event')}>
    <img src={NEXT_PICTURES[theme]} width="906" height="540" alt="" draggable={false} decoding="async" />
    <div><h3>{t('The next event')}</h3><p>{t('A tournament for everyone, with a prize for the champion. The date will show here.')}</p></div>
  </section>
}

/**
 * The lobby medallion of the next scheduled event, shown only when the owner has scheduled one: a brushed gold coin
 * about the Daily circle's size, with EVENT engraved along its rim, a raised spade behind a trophy, and a dark plate
 * holding the time left to register. A glowing ring around the coin shrinks as that time runs out.
 */
export function EventMedallion({ language, open, empty = null }: { language: Language; open: (id: string) => void
  /** What to show while no event is scheduled (nothing in the lobby). */
  empty?: ReactNode }) {
  const t = (text: string) => translate(language, text)
  const { event, now } = useNextEvent()
  // A finished event leaves the lobby at once; its result stays a short while in the Club.
  if (!event || event.status === 'done') return <>{empty}</>
  const theme = themeOf(event.theme), left = event.starts - now
  const scheduled = event.status === 'scheduled' && left > 0
  const state = scheduled ? `${t('Registration closes in')} ${countdown(left, language === 'he')}` : t('Live')
  const clock = scheduled ? countdown(left, language === 'he') : t('LIVE')
  const share = scheduled ? Math.min(1, left / ringSpan(left)) : 1
  return <button className={'event-medal theme-' + theme.id + (scheduled && left <= 10_000 ? ' closing' : '') + (scheduled ? '' : ' live')}
    onClick={() => open(event.id)} aria-label={`${t('Event')} · ${t(theme.name)} · ${state}`}>
    <EventCoin clock={clock} share={share} word={t('EVENT')} kicker={t('TOURNAMENT')} />
  </button>
}

const hue = (name: string) => [...name].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 360
type Seat = { name: string; me: boolean; bot: boolean }
const crest = (e: Seat) => <span className={'event-crest' + (e.me ? ' me' : '')} style={{ '--hue': hue(e.name) } as CSSProperties} aria-hidden="true">{e.me ? '♠' : e.name[0]}</span>

/** A World Cup style group table: the top two go through. Before the draw the seats are empty. */
function GroupTable({ name, rows, say, drawn, games }: { name: string; say: Say; drawn: boolean; games?: ReactNode
  rows: (Seat & { played: number; won: number; drawn: number; lost: number; points: number })[] }) {
  return <figure className={'event-group' + (drawn ? ' played' : ' undrawn')}>
    <figcaption><b>{say('Group', 'בית')} {name}</b><small>{drawn ? say('Standings', 'טבלה') : say('Drawn at closing', 'ההגרלה בסגירה')}</small></figcaption>
    <table>
      <thead><tr>
        <th scope="col" className="pos"><span className="screen-reader">{say('Place', 'מקום')}</span></th>
        <th scope="col" className="team">{say('Player', 'שחקן')}</th>
        <th scope="col" title={say('Played', 'משחקים')}>{say('P', "מש'")}</th>
        <th scope="col" title={say('Won', 'ניצחונות')}>{say('W', "נ'")}</th>
        <th scope="col" title={say('Drawn', 'תיקו')}>{say('D', "ת'")}</th>
        <th scope="col" title={say('Lost', 'הפסדים')}>{say('L', "ה'")}</th>
        <th scope="col" className="pts" title={say('Points', 'נקודות')}>{say('Pts', "נק'")}</th>
      </tr></thead>
      <tbody>{drawn ? rows.map((row, i) =>
        <tr key={row.name + i} className={(i < 2 ? 'through' : 'out') + (row.me ? ' me' : '')} style={{ '--i': i } as CSSProperties}>
          <td className="pos">{i + 1}</td>
          <th scope="row" className="team"><span>{crest(row)}<bdi>{row.name}</bdi>{row.bot && <small>{say('BOT', 'בוט')}</small>}</span></th>
          <td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td className="pts">{row.points}</td>
        </tr>) : [0, 1, 2, 3].map(i => <tr key={i} className="empty"><td className="pos">{i + 1}</td>
          <th scope="row" className="team"><span><i className="event-crest blank" aria-hidden="true" /><bdi>{say('Seat', 'מקום')} {name}{i + 1}</bdi></span></th>
          <td>–</td><td>–</td><td>–</td><td>–</td><td className="pts">–</td></tr>)}</tbody>
    </table>
    <p className="event-group-key"><i aria-hidden="true" />{say('Top two reach the playoff', 'שני הראשונים עולים לפלייאוף')}</p>
    {games}
  </figure>
}

/** A group's matches in playing order: live ones can be watched, finished ones show the winner. */
function GroupMatches({ tournament, group, say, watch }: { tournament: TournamentView; group: number; say: Say; watch: (room: string) => void }) {
  const list = tournament.matches.filter(m => m.stage === 'group' && m.group === group)
  if (!list.length) return null
  const seat = (i: number | null): Seat => ({ name: i === null ? '?' : tournament.entrants[i].name, me: tournament.you === i, bot: i !== null && !!tournament.bots?.includes(i) })
  return <div className="group-games">
    <small>{say('Group matches', 'משחקי הבית')}</small>
    <ul>{list.map(m => {
      const [a, b] = m.seats, mine = tournament.you !== undefined && m.seats.includes(tournament.you)
      const live = !m.result && !!m.room
      const side = (i: number | null) => { const who = seat(i); const won = m.result && m.result.winner === i
        return <span className={'gg-side' + (won ? ' won' : m.result && m.result.winner !== null ? ' lost' : '')}>{crest(who)}<bdi>{who.name}</bdi>{who.bot && <em>{say('BOT', 'בוט')}</em>}</span> }
      return <li key={m.id} className={(mine ? 'me ' : '') + (live ? 'live' : m.result ? 'done' : 'next')}>
        {side(a)}
        <span className="gg-mid">{m.result ? (m.result.winner === null ? say('Draw', 'תיקו') : '✓')
          : live && m.room !== tournament.yourRoom ? <button type="button" className="gg-watch" aria-label={say('Watch: ', 'צפייה: ') + seat(a).name + say(' v ', ' נגד ') + seat(b).name} onClick={() => watch(m.room!)}><i className="live-dot" />{say('Watch', 'צפייה')}</button>
          : live ? <i className="live-dot">{say('LIVE', 'חי')}</i> : say('Next', 'בהמשך')}</span>
        {side(b)}
      </li>})}</ul>
  </div>
}

/** The playoff map, from the tournament's knockout matches (placeholders before the groups end). */
function Bracket({ size, tournament, say, watch }: { size: 8 | 16; tournament?: TournamentView; say: Say; watch: (room: string) => void }) {
  const sixteen = size === 16
  const knockout = tournament?.matches.filter(m => m.stage === 'knockout') ?? []
  const byId = (id: string) => knockout.find(m => m.id === id)
  const seat = (i: number | null | undefined): Seat | undefined => i === null || i === undefined || !tournament ? undefined
    : { name: tournament.entrants[i].name, me: tournament.you === i, bot: !!tournament.bots?.includes(i) }
  const places: Record<string, [string, string]> = sixteen
    ? { 'k0-0': ['A1', 'B2'], 'k0-1': ['B1', 'A2'], 'k0-2': ['C1', 'D2'], 'k0-3': ['D1', 'C2'],
      'k1-0': [say('Winner QF1', 'מנצח רבע 1'), say('Winner QF3', 'מנצח רבע 3')], 'k1-1': [say('Winner QF2', 'מנצח רבע 2'), say('Winner QF4', 'מנצח רבע 4')],
      'k2-0': [say('Winner SF1', 'מנצח חצי 1'), say('Winner SF2', 'מנצח חצי 2')] }
    : { 'k0-0': ['A1', 'B2'], 'k0-1': ['B1', 'A2'], 'k1-0': [say('Winner SF1', 'מנצח חצי 1'), say('Winner SF2', 'מנצח חצי 2')] }
  const label: Record<string, string> = sixteen
    ? { 'k0-0': say('Quarterfinal 1', 'רבע גמר 1'), 'k0-1': say('Quarterfinal 2', 'רבע גמר 2'), 'k0-2': say('Quarterfinal 3', 'רבע גמר 3'),
      'k0-3': say('Quarterfinal 4', 'רבע גמר 4'), 'k1-0': say('Semifinal 1', 'חצי גמר 1'), 'k1-1': say('Semifinal 2', 'חצי גמר 2'), 'k2-0': say('Final', 'גמר') }
    : { 'k0-0': say('Semifinal 1', 'חצי גמר 1'), 'k0-1': say('Semifinal 2', 'חצי גמר 2'), 'k1-0': say('Final', 'גמר') }
  const finalId = sixteen ? 'k2-0' : 'k1-0'
  const match = (id: string, className = '') => {
    const m: Match | undefined = byId(id)
    const playing = !!m && !m.result && (!!m.room || m.due !== undefined)
    const slot = (index: 0 | 1) => {
      const who = seat(m?.seats[index]), winner = m?.result?.winner
      const state = winner === undefined || winner === null || !m ? 'open' : winner === m.seats[index] ? 'won' : 'lost'
      return <li className={state + (who?.me ? ' me' : '') + (who ? '' : ' tbd')}>
        {who ? <>{crest(who)}<bdi>{who.name}</bdi>{who.bot && <span className="seed">{say('BOT', 'בוט')}</span>}</> : <bdi>{places[id][index]}</bdi>}
        {state === 'won' && <b className="tick" title={say('Winner', 'מנצח')}>✓</b>}
      </li>
    }
    const room = m && !m.result && m.room && m.room !== tournament?.yourRoom ? m.room : undefined
    const names = m ? m.seats.map(s => seat(s)?.name ?? '?').join(say(' v ', ' נגד ')) : ''
    const body = <><small>{label[id]}{playing && <i className="live-dot">{say('LIVE', 'חי')}</i>}</small>
      <ol>{slot(0)}{slot(1)}</ol>
      {room && <span className="bracket-watch" aria-hidden="true">👁 {say('Tap to watch', 'לחצו לצפייה')}</span>}</>
    return room
      ? <button type="button" className={'bracket-match watchable ' + className + ' playing'} aria-label={say('Watch: ', 'צפייה: ') + names} onClick={() => watch(room)}>{body}</button>
      : <div className={'bracket-match ' + className + (playing ? ' playing' : '')}>{body}</div>
  }
  const lit = (...ids: string[]) => ids.every(id => byId(id)?.result) ? 'lit' : ''
  const final = byId(finalId)
  const champion = tournament?.champion !== undefined ? seat(tournament.champion) : undefined
  return <figure className={'event-bracket' + (sixteen ? ' sixteen' : '')} aria-label={say('Playoff bracket', 'מפת הפלייאוף')}>
    {sixteen && <>
      <div className="bracket-semis">{match('k0-0', 'semi')}{match('k0-1', 'semi')}</div>
      <svg className="bracket-lines stem" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
        <path className={lit('k0-0')} d="M25 0V16" /><path className={lit('k0-1')} d="M75 0V16" /></svg>
      <div className="bracket-semis">{match('k0-2', 'semi')}{match('k0-3', 'semi')}</div>
      <svg className="bracket-lines stem" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
        <path className={lit('k0-2', 'k0-0')} d="M25 0V16" /><path className={lit('k0-3', 'k0-1')} d="M75 0V16" /></svg>
    </>}
    <div className="bracket-semis">{match(sixteen ? 'k1-0' : 'k0-0', 'semi')}{match(sixteen ? 'k1-1' : 'k0-1', 'semi')}</div>
    <svg className="bracket-lines" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <path className={lit(sixteen ? 'k1-0' : 'k0-0')} d="M25 0V13H50V28" />
      <path className={lit(sixteen ? 'k1-1' : 'k0-1')} d="M75 0V13H50" />
    </svg>
    {match(finalId, 'final')}
    <svg className="bracket-lines stem" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
      <path className={final?.result ? 'lit' : ''} d="M50 0V16" />
    </svg>
    <div className={'bracket-champion' + (champion ? ' crowned' : '')}>
      <Trophy />
      <small>{say('Champion', 'אלוף')}</small>
      <b>{champion ? <bdi>{champion.name}</bdi> : '?'}</b>
    </div>
  </figure>
}

/**
 * A public event the owner scheduled. Players register until the start; then the server draws balanced groups,
 * fills the empty seats with bots and runs the groups and the playoff. Each player's match opens in a room.
 */
export function ClubEvent({ language, id, close, equip, play, watch }: { language: Language; id: string; close: () => void
  equip: (back: BackDesign) => void; play: (room: string) => void; watch: (room: string) => void }) {
  const he = language === 'he'
  const say: Say = (en, heb) => he ? heb : en
  const t = (value: string) => translate(language, value)
  const [data, setData] = useState<EventView>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [wearing, setWearing] = useState(false)
  const [profile, setProfile] = useState(storedProfile)
  const [name, setName] = useState('')
  const [clock, setClock] = useState(Date.now())
  const offset = useRef(0)
  const mounted = useRef(true)

  async function request(op?: 'join') {
    if (op) setBusy(true)
    try {
      let body: string | undefined
      if (op) {
        const me = profile ?? makeProfile(name)
        if (!me) throw new Error()
        saveProfile(me); setProfile(me)
        body = JSON.stringify({ profile: me })
      }
      const res = await fetch(roomsApi + '/api/events/' + id + (op ? '/' + op : ''), { method: op ? 'POST' : 'GET', headers: headers(), body,
        cache: 'no-store', signal: AbortSignal.timeout(20000) })
      if (!res.ok) {
        const reason = (await res.json().catch(() => ({})) as { error?: string }).error
        throw new Error(reason || 'unreachable')
      }
      const next: EventView = await res.json()
      if (!mounted.current) return
      offset.current = next.now - Date.now()
      setClock(next.now)
      setError('')
      setData(next)
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : ''
      if (mounted.current) setError(reason === 'Registration closed' ? say('Registration has closed.', 'ההרשמה נסגרה.')
        : reason === 'The event is full' ? say('The event is full.', 'האירוע מלא.')
        : say('Could not reach the event. Try again.', 'החיבור לאירוע נכשל. אפשר לנסות שוב.'))
    } finally { if (op && mounted.current) setBusy(false) }
  }
  useEffect(() => {
    mounted.current = true
    void request()
    const tick = setInterval(() => setClock(Date.now() + offset.current), 250)
    return () => { mounted.current = false; clearInterval(tick) }
  }, [id])
  // Poll faster around the draw and while the event is in play.
  const closing = data?.status === 'scheduled' && clock >= data.starts - 2000
  useEffect(() => {
    if (!data || data.status === 'done' || data.status === 'cancelled') return
    const timer = setInterval(() => void request(), closing ? 1500 : data.status === 'running' ? 3000 : 10000)
    return () => clearInterval(timer)
  }, [data?.status, closing, id])

  const theme = themeOf(data?.theme ?? 'midnight')
  const tournament = data?.tournament
  const you = tournament?.you
  const won = data?.status === 'done' && tournament?.champion !== undefined && tournament.champion === you
  useEffect(() => {
    if (!won) return
    recordEarned([theme.achievement])
    // The champion's screen is the reveal of the deck, so the lobby does not show it again.
    revealed(theme.back)
  }, [won, theme.achievement, theme.back])

  const home = <button className="event-home" onClick={close}>{say('Lobby', 'לובי')}</button>
  const retry = error && <p className="event-error" role="alert">{error} <button onClick={() => void request()}>{say('Retry', 'נסה שוב')}</button></p>
  const status = data?.status
  const knockout = tournament?.matches.filter(m => m.stage === 'knockout') ?? []
  const finalMatch = knockout.at(-1)
  const finalOn = !!finalMatch && finalMatch.seats.every(s => s !== null) && knockout.length === (data?.size === 16 ? 7 : 3)
  const stage = !data || status === 'scheduled' || status === 'cancelled' ? 0 : status === 'done' ? 4 : finalOn ? 3 : knockout.length ? 2 : 1
  const steps: [string, string][] = [['Registration', 'הרשמה'], ['Groups', 'בתים'], ['Playoff', 'פלייאוף'], ['Final', 'גמר'], ['Champion', 'אלוף']]
  const yourMatch = tournament?.matches.find(m => m.room && m.room === tournament.yourRoom)
  const opponent = yourMatch && you !== undefined ? tournament!.entrants[yourMatch.seats[0] === you ? yourMatch.seats[1]! : yourMatch.seats[0]!]?.name : undefined
  // Still in: the groups are on, or the player holds a playoff seat and has lost no playoff match.
  const alive = you !== undefined && tournament?.status === 'running' && (!knockout.length
    || (knockout.some(m => m.seats.includes(you)) && !knockout.some(m => m.result && m.seats.includes(you) && m.result.winner !== you)))
  const pack = <div className="event-pack" aria-hidden="true">
    <Back player={0} design={theme.back} /><Back player={0} design={theme.back} /><Back player={0} design={theme.back} /></div>
  const groups = Array.from({ length: (data?.size ?? 8) / 4 }, (_, g) => {
    const rows = tournament?.standings?.[g]?.map(r => ({ ...r, name: tournament.entrants[r.entrant].name, me: r.entrant === you, bot: !!tournament.bots?.includes(r.entrant) })) ?? []
    return { name: GROUP_NAMES[g], rows }
  })

  return <main className={'club-event theme-' + theme.id} dir={he ? 'rtl' : 'ltr'} data-theme={theme.id}><Symbols/>
    <i className="event-glow" aria-hidden="true" />
    <header><span className="event-brand">♠ TOUCH</span>{home}</header>
    <section className="event-hero">
      <Emblem theme={theme.id} />
      <small className="event-kicker">{say(`SCHEDULED EVENT · ${data?.size ?? 8} PLAYERS`, `אירוע מתוזמן · ${data?.size ?? 8} שחקנים`)}</small>
      <h1>{t(theme.name)}</h1>
      <p className="event-tagline">{t(theme.tagline)}</p>
      <ol className="event-steps" aria-label={say('Event stages', 'שלבי האירוע')}>
        {steps.map(([en, heb], i) => <li key={en} className={i < stage ? 'done' : i === stage ? 'now' : ''} aria-current={i === stage ? 'step' : undefined}>
          <i aria-hidden="true">{i < stage ? '✓' : i + 1}</i><span>{say(en, heb)}</span></li>)}
      </ol>
    </section>

    <section className="event-panel">
      {!data && !error && <p className="event-loading">{say('Opening event…', 'פותח אירוע…')}</p>}
      {status === 'scheduled' && <div className="event-register">
        <CountdownRing he={language === 'he'} left={data!.starts - clock} total={ringSpan(data!.starts - clock)} label={say('Registration closes', 'ההרשמה נסגרת')} />
        <div className="event-register-side">
          {clock >= data!.starts ? <><h2>{say('Drawing the groups', 'מגרילים את הבתים')}</h2>
            <p>{say('Players are spread by rating; bots fill the empty seats.', 'השחקנים מפוזרים לפי דירוג, ובוטים משלימים את המקומות הפנויים.')}</p></>
          : <><h2>{data!.joined ? <><i className="event-check" aria-hidden="true">✓</i>{say('Your seat is reserved', 'המקום שלך שמור')}</> : say('Registration', 'הרשמה')}</h2>
            <p>{data!.joined ? say('Your group is drawn when registration closes, at ', 'הבית שלך יוגרל כשההרשמה תיסגר, ב־') : say('Registration closes when the event starts, at ', 'ההרשמה נסגרת כשהאירוע מתחיל, ב־')}
              <b dir="ltr">{new Date(data!.starts).toLocaleString(language, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</b></p>
            <p className="event-count">{say(`${data!.registered} of ${data!.size} registered`, `${data!.registered} מתוך ${data!.size} נרשמו`)}</p>
            {!data!.joined && !profile && <label className="event-name">{t('Player name')}
              <input maxLength={20} value={name} onChange={e => setName(e.target.value)} autoComplete="nickname" /></label>}
            {!data!.joined && <button className="gold event-cta" disabled={busy || data!.registered >= data!.size || (!profile && !name.trim())} onClick={() => void request('join')}>
              {data!.registered >= data!.size ? say('Event full', 'האירוע מלא') : say('Reserve my seat', 'הרשמה לאירוע')}</button>}</>}
        </div>
      </div>}
      {status === 'running' && <div className="event-live">
        {you === undefined ? <><h2>{say('The event is under way', 'האירוע בעיצומו')}</h2>
          <p>{say('Registration has closed. Follow the groups and the playoff live.', 'ההרשמה נסגרה. אפשר לעקוב אחרי הבתים והפלייאוף בשידור חי.')}</p></>
        : tournament?.yourRoom ? <><h2>{say('Your match is ready', 'המשחק שלך מוכן')}</h2>
          <p>{say('Against ', 'מול ')}<b><bdi>{opponent}</bdi></b>{say('. A minute per turn; three missed turns lose.', '. דקה לכל תור; שלושה תורות שהוחמצו מפסידים.')}</p>
          <button className="gold event-cta" onClick={() => play(tournament.yourRoom!)}>{t('Play your match')}</button></>
        : alive ? <><h2>{say('Waiting for your next match', 'ממתינים למשחק הבא שלך')}</h2>
          <p>{say('It opens here as soon as your opponent is free.', 'הוא ייפתח כאן ברגע שהיריב שלך יתפנה.')}</p></>
        : <><h2>{say('Your event is over', 'האירוע שלך הסתיים')}</h2>
          <p>{say('Follow the rest of the playoff below.', 'אפשר לעקוב אחרי המשך הפלייאוף למטה.')}</p></>}
      </div>}
      {status === 'done' && (won ? <div className="event-champion">
        <RevealCard design={theme.back} />
        <h2>{say(`You won the ${theme.name}`, `זכית ב${t(theme.name)}`)}</h2>
        <p>{say(`${theme.deck} deck unlocked`, `חפיסת ${t(theme.deck)} נפתחה עבורך`)}</p>
        <button className="gold event-cta" disabled={wearing} onClick={() => { equip(theme.back); setWearing(true) }}>{wearing ? say('Equipped', 'החפיסה נבחרה') : say('Use this deck', 'בחר בחפיסה')}</button>
      </div> : <div className="event-live"><Trophy className="lost" />
        <h2>{tournament?.champion !== undefined ? <><bdi>{tournament.entrants[tournament.champion].name}</bdi>{say(' is the champion', ' הוא האלוף')}</> : say('The event has ended', 'האירוע הסתיים')}</h2>
        <p>{say('Watch the lobby for the next event.', 'האירוע הבא יופיע בלובי.')}</p></div>)}
      {status === 'cancelled' && <div className="event-live"><h2>{say('This event was cancelled', 'האירוע בוטל')}</h2></div>}
      {retry}
      {status !== 'done' && <div className="event-prize">
        {pack}
        <div><small>{say("CHAMPION'S PRIZE", 'הפרס לאלוף')}</small><b>{t(theme.deck)}</b><span>{say('A card back of your own', 'גב קלפים משלך')}</span></div>
      </div>}
      {status !== 'done' && <ul className="event-format" aria-label={say('Format', 'מבנה')}>
        <li>{say(`${data?.size ?? 8} players`, `${data?.size ?? 8} שחקנים`)}</li><li>{say(`${(data?.size ?? 8) / 4} groups of 4`, `${(data?.size ?? 8) / 4} בתים של 4`)}</li>
        <li>{say('Top 2 advance', '2 עולים מכל בית')}</li><li>{say('Groups balanced by rating', 'בתים מאוזנים לפי דירוג')}</li>
      </ul>}
    </section>

    <section className="event-tables" aria-label={say('Groups and playoff', 'בתים ופלייאוף')}>
      <h3>{say('The groups', 'הבתים')}</h3>
      <div className={'event-groups' + ((data?.size ?? 8) === 16 ? ' four' : '')}>
        {groups.map((group, g) => <GroupTable key={group.name} name={group.name} rows={group.rows} say={say} drawn={!!tournament}
          games={tournament && <GroupMatches tournament={tournament} group={g} say={say} watch={watch} />} />)}
      </div>
      <h3>{say('Playoff', 'פלייאוף')}</h3>
      <Bracket size={data?.size ?? 8} tournament={tournament} say={say} watch={watch} />
    </section>
  </main>
}
