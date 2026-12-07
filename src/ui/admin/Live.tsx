import { useState } from 'react'
import type { Match } from '../../../server/tournaments'
import { EventBadge, ErrorLine, eventName } from './common'
import { Empty, Sheet, useKit, useNow, usePoll } from './kit'
import { relative } from './time'
import type { LiveEvent } from './types'

const GROUPS = 'ABCD'
type Data = { events: LiveEvent[]; tables: { tables: number; rated: number; events: number; searching: number } }

/** Running events, match by match, with the owner's controls: decide, put a bot in, watch, end. */
export function Live() {
  const kit = useKit()
  const { say, call } = kit
  const { data, error, reload } = usePoll(() => call<Data>('live'), 5_000)
  return <div className="adm-stack">
    <ErrorLine error={error} retry={reload} kit={kit} />
    {data && <div className="adm-row adm-wrap">
      <span className="adm-chip">{say(`${data.tables.tables} tables in play`, `${data.tables.tables} שולחנות במשחק`)}</span>
      <span className="adm-chip">{say(`${data.tables.rated} rated`, `${data.tables.rated} מדורגים`)}</span>
      <span className="adm-chip">{say(`${data.tables.searching} looking for a match`, `${data.tables.searching} מחפשים יריב`)}</span>
    </div>}
    {data && !data.events.length && <Empty title={say('No event in play', 'אין אירוע במשחק')}><p>{say('When an event starts, every match shows up here as it happens.', 'כשאירוע יתחיל, כל משחק יופיע כאן בזמן אמת.')}</p></Empty>}
    {data?.events.map(event => <LiveCard key={event.id} event={event} reload={reload} />)}
  </div>
}

function LiveCard({ event, reload }: { event: LiveEvent; reload: () => void }) {
  const { say, he, language, call, toast, confirm, changed } = useKit()
  const now = useNow()
  const [deciding, setDeciding] = useState<Match>()
  const cup = event.tournament
  const bots = new Set(cup.bots ?? [])
  const name = (i: number | null) => i === null ? say('to be decided', 'ייקבע') : cup.entrants[i].name + (bots.has(i) ? ' 🤖' : '')
  const groupOf = (m: Match) => m.stage === 'group' ? say('Group ', 'בית ') + GROUPS[m.group ?? 0] : m.id.startsWith('k2') || (cup.size === 8 && m.id.startsWith('k1')) ? say('Final', 'גמר')
    : m.round === 0 && cup.size === 16 ? say('Quarterfinal', 'רבע גמר') : say('Semifinal', 'חצי גמר')
  const playing = cup.matches.filter(m => m.room && !m.result)
  const simulated = cup.matches.filter(m => m.due !== undefined && !m.result)
  const waiting = cup.matches.filter(m => !m.result && !m.room && m.due === undefined && !m.bye)
  const done = cup.matches.filter(m => m.result && !m.bye).length
  const total = cup.size / 4 * 6 + (cup.size === 16 ? 7 : 3)
  async function replace(entrant: number) {
    if (!await confirm({ title: say(`Replace ${cup.entrants[entrant].name} with a bot?`, `להחליף את ${cup.entrants[entrant].name} בבוט?`), danger: true, action: say('Replace', 'החלף'),
      body: say('A bot takes the seat for the rest of the event, from the current position. The player cannot come back.', 'בוט יתפוס את המקום עד סוף האירוע, מהמצב הנוכחי. השחקן לא יוכל לחזור.') })) return
    try { await call(`live/${event.id}/replace`, { entrant }); toast(say('A bot took the seat', 'בוט תפס את המקום')); reload() }
    catch (e) { toast((e as Error).message, { tone: 'error' }) }
  }
  async function end() {
    if (!await confirm({ title: say('End the event now?', 'לסיים את האירוע עכשיו?'), danger: true, action: say('End and crown', 'סיים והכתר'),
      body: say('The player with the most points (3 per win, 1 per draw) becomes champion. Tables in play end in a draw.', 'השחקן עם הכי הרבה נקודות (3 לניצחון, 1 לתיקו) יוכתר. שולחנות פעילים יסתיימו בתיקו.') })) return
    try { const result = await call<{ champion: number }>(`live/${event.id}/end`, {}); toast(say(`Champion: ${cup.entrants[result.champion].name}`, `האלוף: ${cup.entrants[result.champion].name}`)); changed() }
    catch (e) { toast((e as Error).message, { tone: 'error' }) }
  }
  const humans = cup.entrants.map((_, i) => i).filter(i => !bots.has(i))
  const matchRow = (m: Match, extra?: string) => <li key={m.id}>
    <span className="adm-match-stage">{groupOf(m)}</span>
    <span className="adm-match-players"><bdi>{name(m.seats[0])}</bdi><em>{say('vs', 'נגד')}</em><bdi>{name(m.seats[1])}</bdi></span>
    {extra && <small className="adm-muted">{extra}</small>}
    <span className="adm-row">
      {m.room && <a className="adm-btn small" href={location.pathname + location.search + '#watch=' + m.room} target="_blank" rel="noreferrer">{say('Watch', 'צפייה')}</a>}
      {!m.seats.includes(null) && <button className="adm-btn small" onClick={() => setDeciding(m)}>{say('Decide', 'הכרע')}</button>}
    </span>
  </li>
  return <section className="adm-card adm-live">
    <header className="adm-card-head">
      <div className="adm-row"><EventBadge theme={event.theme} size={44} /><div><h3>{eventName(event, language)}</h3>
        <small className="adm-muted">{say(`${humans.length} players · ${bots.size} bots · ${done}/${total} matches`, `${humans.length} שחקנים · ${bots.size} בוטים · ${done}/${total} משחקים`)}</small></div></div>
      <button className="adm-btn small danger-text" onClick={() => void end()}>{say('End now', 'סיים עכשיו')}</button>
    </header>
    <div className="adm-meter big"><i style={{ width: `${100 * done / Math.max(1, total)}%` }} /></div>
    <h4>{say(`At the tables · ${playing.length}`, `על השולחנות · ${playing.length}`)}</h4>
    {playing.length ? <ul className="adm-matches live">{playing.map(m => matchRow(m))}</ul> : <p className="adm-muted">{say('No table in play right now.', 'אין שולחן פעיל כרגע.')}</p>}
    {!!simulated.length && <><h4>{say(`Bot matches · ${simulated.length}`, `משחקי בוטים · ${simulated.length}`)}</h4>
      <ul className="adm-matches">{simulated.map(m => matchRow(m, say('result ', 'תוצאה ') + relative(m.due!, now, he)))}</ul></>}
    {!!waiting.length && <details><summary>{say(`Waiting · ${waiting.length}`, `ממתינים · ${waiting.length}`)}</summary>
      <ul className="adm-matches">{waiting.map(m => matchRow(m))}</ul></details>}
    <details><summary>{say('Players', 'שחקנים')}</summary>
      <ul className="adm-people">{humans.map(i => { const busy = playing.find(m => m.seats.includes(i))
        return <li key={i}><span className="adm-avatar" aria-hidden="true">{cup.entrants[i].name[0]}</span><b><bdi>{cup.entrants[i].name}</bdi><small>#{cup.entrants[i].tag}</small></b>
          <span className="adm-muted">{busy ? say('at a table', 'ליד שולחן') : say('waiting', 'ממתין')}</span>
          <button className="adm-btn small danger-text" onClick={() => void replace(i)}>{say('Bot takes over', 'בוט במקומו')}</button></li> })}</ul>
    </details>
    {deciding && <Sheet small title={say('Decide the match', 'הכרעת המשחק')} close={() => setDeciding(undefined)}>
      <p className="adm-muted">{deciding.room ? say('The table ends now with this result.', 'השולחן יסתיים עכשיו בתוצאה הזו.') : say('The result is entered now.', 'התוצאה תיכנס עכשיו.')}</p>
      <div className="adm-stack tight">
        {[0, 1].map(seat => <button key={seat} className="adm-btn wide" onClick={async () => {
          try { await call(`live/${event.id}/decide`, { match: deciding.id, seat }); toast(say(`${name(deciding.seats[seat])} wins`, `${name(deciding.seats[seat])} ניצח`)); setDeciding(undefined); reload() }
          catch (e) { toast((e as Error).message, { tone: 'error' }) }
        }}>🏆 <bdi>{name(deciding.seats[seat])}</bdi> {say('wins', 'מנצח')}</button>)}
        {deciding.stage === 'group' && <button className="adm-btn wide" onClick={async () => {
          try { await call(`live/${event.id}/decide`, { match: deciding.id, seat: 'draw' }); toast(say('Draw', 'תיקו')); setDeciding(undefined); reload() }
          catch (e) { toast((e as Error).message, { tone: 'error' }) }
        }}>{say('Draw', 'תיקו')}</button>}
      </div>
    </Sheet>}
  </section>
}
