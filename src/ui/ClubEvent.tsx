import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { ClubEventView } from '../../server/club-event'
import { Board } from './Board'
import { Back, Symbols } from './Card'
import { RevealCard } from './DeckReveal'
import { Emblem, EventGlyph, Trophy } from './EventArt'
import { matchToken, roomsApi } from './OnlineRoom'
import { recordEarned, revealed } from './achievements'
import type { BackDesign } from './backs'
import { HEAT_MS, REVEAL, countdown, drawFor, nextHeat, themeFor, type Draw, type Entrant, type Group, type Match } from './eventPlan'
import { translate, type Language } from './language'
import type { Command } from './session'

const LAST = 'touch-midnight-heat'
type Say = (en: string, he: string) => string

/** A ring that drains as `left` runs out of `total`, with the time in the middle. */
function CountdownRing({ left, total, label }: { left: number; total: number; label: string }) {
  const fraction = Math.max(0, Math.min(1, left / total))
  return <div className={'event-ring' + (left <= 10_000 ? ' closing' : '')} role="timer" aria-label={`${label} ${countdown(left)}`}>
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle className="event-ring-track" cx="60" cy="60" r="54" />
      <circle className="event-ring-ticks" cx="60" cy="60" r="45" pathLength="60" />
      <circle className="event-ring-fill" cx="60" cy="60" r="54" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - fraction * 100} />
    </svg>
    <b dir="ltr" aria-hidden="true">{countdown(left)}</b><small aria-hidden="true">{label}</small>
  </div>
}

/** The lobby medallion of the next scheduled event: its glyph, a draining ring and the time left to register. */
export function EventMedallion({ language, open }: { language: Language; open: () => void }) {
  const t = (text: string) => translate(language, text)
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer) }, [])
  const starts = nextHeat(now), theme = themeFor(starts), left = starts - now
  return <button className={'event-medal theme-' + theme.id + (left <= 10_000 ? ' closing' : '')} onClick={open}
    aria-label={`${t('Event')} · ${t(theme.name)} · ${t('Registration closes in')} ${countdown(left)}`}>
    <span className="event-medal-face" aria-hidden="true">
      <svg className="event-medal-ring" viewBox="0 0 64 64">
        <circle className="track" cx="32" cy="32" r="31" />
        <circle className="fill" cx="32" cy="32" r="31" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - 100 * left / HEAT_MS} />
      </svg>
      <EventGlyph theme={theme.id} />
      <b dir="ltr">{countdown(left)}</b>
    </span>
    <small aria-hidden="true">{t(theme.short)}</small>
  </button>
}

const hue = (name: string) => [...name].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 360
const crest = (e: Entrant) => <span className={'event-crest' + (e.me ? ' me' : '')} style={{ '--hue': hue(e.name) } as CSSProperties} aria-hidden="true">{e.me ? '♠' : e.name[0]}</span>

/** A World Cup style group table: the top two go through. */
function GroupTable({ group, say, played }: { group: Group; say: Say; played: boolean }) {
  return <figure className={'event-group' + (played ? ' played' : '')}>
    <figcaption><b>{say('Group', 'בית')} {group.name}</b><small>{played ? say('Final standings', 'דירוג סופי') : say('The draw', 'ההגרלה')}</small></figcaption>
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
      <tbody key={String(played)}>{group.rows.map((row, i) =>
        <tr key={row.name} className={(i < 2 ? 'through' : 'out') + (row.me ? ' me' : '')} style={{ '--i': i } as CSSProperties}>
          <td className="pos">{i + 1}</td>
          <th scope="row" className="team"><span>{crest(row)}<bdi>{row.name}</bdi>{row.bot && <small>{say('BOT', 'בוט')}</small>}</span></th>
          <td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td className="pts">{row.points}</td>
        </tr>)}</tbody>
    </table>
    <p className="event-group-key"><i aria-hidden="true" />{say('Top two reach the semifinals', 'שני הראשונים עולים לחצי הגמר')}</p>
  </figure>
}

/** The playoff map: two semifinals feeding the final, and the cup at the end. */
function Bracket({ draw, say, live }: { draw: Draw; say: Say; live: 'semis' | 'final' | undefined }) {
  const [sf1, sf2] = draw.semis
  const slot = (entrant: Entrant | undefined, placeholder: string, state?: 'won' | 'lost') =>
    <li className={(state ?? 'open') + (entrant?.me ? ' me' : '') + (entrant ? '' : ' tbd')}>
      {entrant ? <>{crest(entrant)}<bdi>{entrant.name}</bdi><span className="seed">{entrant.seed}</span></> : <bdi>{placeholder}</bdi>}
      {state === 'won' && <b className="tick" title={say('Winner', 'מנצח')}>✓</b>}
    </li>
  const match = (m: Match, label: string, className: string, playing: boolean, names?: [string, string]) =>
    <div className={'bracket-match ' + className + (playing ? ' playing' : '')}>
      <small>{label}{playing && <i className="live-dot">{say('LIVE', 'חי')}</i>}</small>
      <ol>
        {slot(names ? undefined : m.home, names?.[0] ?? '', m.winner ? m.winner === 'home' ? 'won' : 'lost' : undefined)}
        {slot(names ? undefined : m.away, names?.[1] ?? '', m.winner ? m.winner === 'away' ? 'won' : 'lost' : undefined)}
      </ol>
    </div>
  const semisDone = !!sf1.winner
  return <figure className="event-bracket" aria-label={say('Playoff bracket', 'מפת הפלייאוף')}>
    <div className="bracket-semis">
      {match(sf1, say('Semifinal 1', 'חצי גמר 1'), 'semi', live === 'semis')}
      {match(sf2, say('Semifinal 2', 'חצי גמר 2'), 'semi', live === 'semis')}
    </div>
    <svg className="bracket-lines" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <path className={semisDone ? 'lit' : ''} d="M25 0V13H50V28" />
      <path className={semisDone ? 'lit' : ''} d="M75 0V13H50" />
    </svg>
    {match(draw.final, say('Final', 'גמר'), 'final', live === 'final',
      semisDone ? undefined : [say('Winner SF1', 'מנצח חצי 1'), say('Winner SF2', 'מנצח חצי 2')])}
    <svg className="bracket-lines stem" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
      <path className={draw.champion ? 'lit' : ''} d="M50 0V16" />
    </svg>
    <div className={'bracket-champion' + (draw.champion ? ' crowned' : '')}>
      <Trophy />
      <small>{say('Champion', 'אלוף')}</small>
      <b>{draw.champion ? <bdi>{draw.champion.name}</bdi> : '?'}</b>
    </div>
  </figure>
}

/**
 * A scheduled public event. Registration closes when the heat starts; the group stage and semifinals are
 * simulated in the first seconds; the player plays the final against the server's bot for the event's deck.
 */
export function ClubEvent({ language, table, close, equip }: { language: Language; table: string; close: () => void; equip: (back: BackDesign) => void }) {
  const he = language === 'he'
  const say: Say = (en, heb) => he ? heb : en
  const t = (value: string) => translate(language, value)
  const [data, setData] = useState<ClubEventView>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [wearing, setWearing] = useState(false)
  const lock = useRef(false)
  const mounted = useRef(true)
  const heat = useRef(Number(location.hash.match(/&heat=(\d+)/)?.[1] || localStorage.getItem(LAST)) || undefined)
  const [clock, setClock] = useState(Date.now())
  const offset = useRef(0)

  async function request(op?: 'join' | 'play' | 'bot', command?: Command) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      const path = roomsApi + '/api/club-event' + (heat.current ? '/' + heat.current : '')
      const headers = { Authorization: 'Bearer ' + matchToken(), 'Content-Type': 'application/json' }
      const get = () => fetch(path, { headers, cache: 'no-store', signal: AbortSignal.timeout(20000) })
      let res = op ? await fetch(path + '/' + op, { method: 'POST', headers, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ revision: data?.revision, command }) }) : await get()
      if (res.status === 409) res = await get()
      if (!res.ok) throw new Error()
      const next: ClubEventView = await res.json()
      if (!mounted.current) return
      offset.current = next.now - Date.now()
      setClock(next.now)
      heat.current = next.starts
      history.replaceState(null, '', '#event=club&heat=' + next.starts)
      if (next.joined) localStorage.setItem(LAST, String(next.starts))
      if (next.winner === 'player') recordEarned([themeFor(next.starts).achievement])
      setError('')
      setData(next)
    } catch {
      if (mounted.current) setError(say('Could not reach the event. Try again.', 'החיבור לאירוע נכשל. אפשר לנסות שוב.'))
    } finally { lock.current = false; if (mounted.current) setBusy(false) }
  }
  useEffect(() => {
    mounted.current = true
    void request()
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    if (!data || (data.phase !== 'registration' && data.phase !== 'semis')) return
    const timer = setInterval(() => setClock(Date.now() + offset.current), 250)
    return () => clearInterval(timer)
  }, [data?.phase])
  useEffect(() => {
    if (!data || busy || error) return
    const deadline = data.phase === 'semis' ? data.starts + REVEAL.board : data.starts
    if ((data.phase === 'registration' || data.phase === 'semis') && clock >= deadline) void request()
    if (data.phase !== 'final') return
    const bot = data.board?.position.active === 1 && !data.board.proof
    const timer = setTimeout(() => void request(bot ? 'bot' : undefined), bot ? 1300 : 20000)
    return () => clearTimeout(timer)
  }, [data, busy, error, clock])
  const theme = themeFor(data?.starts ?? nextHeat(Date.now()))
  const won = data?.winner === 'player'
  // The champion's screen is the reveal of the deck, so the lobby does not show it again.
  useEffect(() => { if (won) revealed(theme.back) }, [won, theme.back])
  const board = data?.board
  const retry = error && <p className="event-error" role="alert">{error} <button onClick={() => void request()}>{say('Retry', 'נסה שוב')}</button></p>
  const home = <button className="event-home" onClick={close}>{say('Lobby', 'לובי')}</button>
  if (data?.phase === 'final' && board) {
    const send = (command: Command) => void request('play', command)
    return <main className={'room orientation-auto ' + table}><Symbols/>
      <header><div className="brand">♠ TOUCH</div><strong>{t(theme.name)} · {say('Final', 'גמר')}</strong>{home}</header>
      <Board language={language} view={board} send={send} names={[t('Me'), data.opponent + ' · ' + t('Bot')]}
        busy={busy || (!board.proof && board.position.active !== 0)} />
      <footer className={board.proof ? 'proof' : ''} dir={he ? 'rtl' : 'ltr'}>
        {retry || (data.message && <small role="status">{t(data.message)}</small>)}
        <div className="controls">
          {board.proof ? <>
            <select aria-label={t('Disputed move')} value={board.proof.baseline} disabled={busy}
              onChange={e=>send({kind:'call',baseline:Number(e.target.value)})}>{board.decisions.map(d=><option key={d.index} value={d.index}>{d.index+1}</option>)}</select>
            <button disabled={busy} onClick={()=>send({kind:'call',baseline:board.proof!.baseline})}>{t('Reset proof')}</button>
            <button disabled={busy} onClick={()=>send({kind:'finish'})}>{t('Submit proof')}</button></> : <>
            {board.position.active === 0 && board.phase === 'drawn' && <button disabled={busy} onClick={()=>send({kind:'play',action:{kind:'discard'}})}>{t('Discard')}</button>}
            {board.position.active === 0 && board.phase === 'preDraw' && !board.position.players[0].stockCount && !board.position.players[0].wasteCount &&
              <button disabled={busy} onClick={()=>send({kind:'play',action:{kind:'pass'}})}>{t('Pass turn')}</button>}
            <button className="gold touch" disabled={busy || board.challenger !== 0 || !board.decisions.length || board.wrongCalls[0]>=3} onClick={()=>send({kind:'call'})}>{t('Call TOUCH')}</button></>}
        </div>
      </footer></main>
  }
  const nextEvent = () => { localStorage.removeItem(LAST); heat.current = undefined; setWearing(false); void request() }
  const elapsed = data ? clock - data.starts : -1
  const phase = data?.phase
  const playing = phase === 'semis' || phase === 'final' || phase === 'finished'
  const stage = !data || phase === 'registration' || phase === 'closed' ? 0 : phase === 'finished' ? 4
    : elapsed < REVEAL.groups ? 1 : elapsed < REVEAL.semis ? 2 : 3
  const draw = drawFor(data?.starts ?? nextHeat(Date.now()), data?.opponent ?? '—',
    data?.joined ? t('Me') : phase === 'closed' ? say('Guest', 'אורח') : say('Your seat', 'המקום שלך'),
    playing ? (phase === 'semis' ? elapsed : REVEAL.board) : -1, data?.winner)
  const steps: [string, string][] = [['Registration', 'הרשמה'], ['Groups', 'בתים'], ['Semifinals', 'חצי גמר'], ['Final', 'גמר'], ['Champion', 'אלוף']]
  const title = stage === 1 ? say('Group stage', 'שלב הבתים') : stage === 2 ? say('Semifinals', 'חצי הגמר') : say('You reached the final', 'עלית לגמר')
  const pack = <div className={'event-pack' + (won ? ' opened' : '')} aria-hidden="true">
    <Back player={0} design={theme.back} /><Back player={0} design={theme.back} /><Back player={0} design={theme.back} /><i className="event-pack-sheen" /></div>
  return <main className={'club-event theme-' + theme.id} dir={he ? 'rtl' : 'ltr'} data-theme={theme.id}><Symbols/>
    <i className="event-glow" aria-hidden="true" />
    <header><span className="event-brand">♠ TOUCH</span>{home}</header>
    <section className="event-hero">
      <Emblem theme={theme.id} />
      <small className="event-kicker">{say('SCHEDULED EVENT · 8 PLAYERS', 'אירוע מתוזמן · 8 שחקנים')}</small>
      <h1>{t(theme.name)}</h1>
      <p className="event-tagline">{t(theme.tagline)}</p>
      <ol className="event-steps" aria-label={say('Event stages', 'שלבי האירוע')}>
        {steps.map(([en, heb], i) => <li key={en} className={i < stage ? 'done' : i === stage ? 'now' : ''} aria-current={i === stage ? 'step' : undefined}>
          <i aria-hidden="true">{i < stage ? '✓' : i + 1}</i><span>{say(en, heb)}</span></li>)}
      </ol>
    </section>

    <section className="event-panel">
      {!data && !error && <p className="event-loading">{say('Opening event…', 'פותח אירוע…')}</p>}
      {phase === 'registration' && <div className="event-register">
        <CountdownRing left={data!.starts - clock} total={HEAT_MS} label={say('Registration closes', 'ההרשמה נסגרת')} />
        <div className="event-register-side">
          <h2>{data!.joined ? <><i className="event-check" aria-hidden="true">✓</i>{say('Your seat is reserved', 'המקום שלך שמור')}</> : say('Registration', 'הרשמה')}</h2>
          <p>{data!.joined ? say('Stay here. The group stage starts at ', 'הישארו כאן. שלב הבתים מתחיל ב־') : say('One seat for a player. Starts at ', 'מקום אחד לשחקן. מתחיל ב־')}
            <b dir="ltr">{new Date(data!.starts).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })}</b></p>
          {!data!.joined && <button className="gold event-cta" disabled={busy || data!.full || clock >= data!.starts} onClick={() => void request('join')}>
            {data!.full ? say('Heat full', 'המקצה מלא') : say('Reserve my seat', 'הרשמה לאירוע')}</button>}
        </div>
      </div>}
      {phase === 'semis' && <div className="event-live"><h2>{title}</h2>
        <p>{stage === 1 ? say('Twelve group games are being played…', 'שנים־עשר משחקי בתים מתנהלים…')
          : stage === 2 ? say('Group winners meet the runners-up.', 'מנצחי הבתים פוגשים את המקומות השניים.')
          : <>{say('Your final against ', 'הגמר שלך מול ')}<b>{data!.opponent}</b>{say(' starts now.', ' מתחיל עכשיו.')}</>}</p></div>}
      {phase === 'closed' && <div className="event-live"><h2>{say('Registration has closed', 'ההרשמה נסגרה')}</h2>
        <p>{say('This heat started without you. A new event opens every minute.', 'המקצה הזה התחיל בלעדיך. אירוע חדש נפתח בכל דקה.')}</p></div>}
      {phase === 'finished' && (won ? <div className="event-champion">
        <RevealCard design={theme.back} />
        <h2>{say(`You won the ${theme.name}`, `זכית ב${t(theme.name)}`)}</h2>
        <p>{say(`${theme.deck} deck unlocked`, `חפיסת ${t(theme.deck)} נפתחה עבורך`)}</p>
        <button className="gold event-cta" disabled={wearing} onClick={() => { equip(theme.back); setWearing(true) }}>{wearing ? say('Equipped', 'החפיסה נבחרה') : say('Use this deck', 'בחר בחפיסה')}</button>
      </div> : <div className="event-live"><Trophy className="lost" /><h2>{data!.opponent + say(' (bot) wins', ' (בוט) ניצח')}</h2>
        <p>{say('So close. A new event opens every minute.', 'כמעט. אירוע חדש נפתח בכל דקה.')}</p></div>)}
      {(phase === 'closed' || phase === 'finished') && <button className="event-next" disabled={busy} onClick={nextEvent}>{say('Next event', 'לאירוע הבא')}</button>}
      {retry}
      {phase !== 'finished' && <div className="event-prize">
        {pack}
        <div><small>{say("CHAMPION'S PRIZE", 'הפרס לאלוף')}</small><b>{t(theme.deck)}</b><span>{say('A card back of your own', 'גב קלפים משלך')}</span></div>
      </div>}
      {phase !== 'finished' && <ul className="event-format" aria-label={say('Format', 'מבנה')}>
        <li>{say('8 players', '8 שחקנים')}</li><li>{say('2 groups of 4', '2 בתים של 4')}</li>
        <li>{say('Top 2 advance', '2 עולים מכל בית')}</li><li>{say('Short final · tens down', 'גמר מקוצר · העשיריות כבר על היסוד')}</li>
      </ul>}
    </section>

    <section className="event-tables" aria-label={say('Groups and playoff', 'בתים ופלייאוף')}>
      <h3>{say('The groups', 'הבתים')}</h3>
      <div className="event-groups">
        {draw.groups.map(group => <GroupTable key={group.name} group={group} say={say} played={playing && (phase !== 'semis' || elapsed >= REVEAL.groups)} />)}
      </div>
      <h3>{say('Playoff', 'פלייאוף')}</h3>
      <Bracket draw={draw} say={say} live={phase === 'semis' ? stage === 2 ? 'semis' : stage === 3 ? 'final' : undefined : undefined} />
    </section>
  </main>
}
