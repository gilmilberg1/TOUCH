import { useEffect, useRef, useState, type ReactNode } from 'react'
import { translate, type Language } from './language'
import { matchToken, roomsApi, storedProfile, type Profile } from './OnlineRoom'
import { makeProfile, saveProfile } from './QuickMatch'

type Format = 'knockout' | 'groups'
type Match = {
  id: string; stage: 'group' | 'knockout'; group?: number; round: number; seats: [number | null, number | null]
  room?: string; result?: { winner: number | null }; bye?: boolean; replays?: number
}
type Standing = { entrant: number; played: number; won: number; drawn: number; lost: number; points: number }
export type TournamentView = {
  id: string; revision: number; size: 4 | 8; format: Format; status: 'lobby' | 'running' | 'done'
  entrants: Profile[]; you?: number; host: number; matches: Match[]; groups?: number[][]; standings?: Standing[][]; champion?: number; yourRoom?: string
}
const LAST = 'touch-last-tournament'
export const lastTournament = () => { try { return localStorage.getItem(LAST) } catch { return null } }
const remember = (id: string) => { try { localStorage.setItem(LAST, id) } catch { /* optional */ } }
const forget = () => { try { localStorage.removeItem(LAST) } catch { /* optional */ } }
export const tournamentLink = (id: string) => new URL('#tournament=' + id, location.href).href

async function call(path: string, body?: object) {
  const res = await fetch(roomsApi + '/api/tournaments' + path, {
    method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(body ? 15_000 : 25_000),
    headers: { Authorization: 'Bearer ' + matchToken(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  })
  const result = await res.json()
  if (!res.ok) throw new Error(result.error || 'Room service unavailable')
  return result as TournamentView
}

/** The lobby sheet: open a private tournament (size and format), or go back to the one already joined. */
export function TournamentSheet({ language, close, open }: { language: Language; close: () => void; open: (id: string) => void }) {
  const t = (text: string) => translate(language, text)
  const [profile] = useState(storedProfile)
  const [name, setName] = useState('')
  const [size, setSize] = useState<4 | 8>(4)
  const [format, setFormat] = useState<Format>('knockout')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const last = lastTournament()
  async function create() {
    const me = profile ?? makeProfile(name)
    if (!me) return
    setBusy(true); setError('')
    try {
      const view = await call('', { size, format, profile: me })
      saveProfile(me); remember(view.id); open(view.id)
    } catch { setError('The table service is waking up. Try again in a moment.') } finally { setBusy(false) }
  }
  const segment = <T extends string | number>(label: string, value: T, set: (v: T) => void, options: [T, string][]) =>
    <div className="preference-field"><span>{t(label)}</span><div className="preference-segments" role="group" aria-label={t(label)}>
      {options.map(([v, text]) => <button key={String(v)} aria-pressed={value === v} onClick={() => set(v)}>{t(text)}</button>)}</div></div>
  return <div className="settings-backdrop" onClick={close}>
    <section className="settings-sheet tournament-sheet" role="dialog" aria-modal="true" aria-labelledby="cup-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <div className="settings-sheet-heading">
        <div><small>{t('WITH FRIENDS · NO RANKING')}</small><h2 id="cup-title">{t('Private tournament')}</h2></div>
        <button aria-label={t('Close dialog')} onClick={close}>×</button>
      </div>
      {last && <button className="waiting-secondary cup-back" onClick={() => open(last)}>{t('Back to my tournament')}</button>}
      <div className="preference-group">
        {!profile && <label className="waiting-field cup-name">{t('Player name')}<input maxLength={20} value={name} onChange={e => setName(e.target.value)} autoComplete="nickname" /></label>}
        {segment('Players', size, setSize, [[4, 'Up to 4'], [8, 'Up to 8']])}
        {segment('Format', format, setFormat, [['knockout', 'Knockout'], ['groups', 'Groups + playoff']])}
        <p className="cup-note">{t(format === 'knockout' ? 'Random draw, one round per match, the winner goes through.' : 'Everyone plays everyone in the group; the top two go to the playoff.')}</p>
      </div>
      <button className="waiting-primary cup-create" disabled={busy || (!profile && !name.trim())} onClick={() => void create()}>{t('Create tournament')}</button>
      {error && <p className="cup-error" role="status">{t(error)}</p>}
    </section>
  </div>
}

const stageName = (matches: number) => matches === 1 ? 'Final' : matches === 2 ? 'Semifinals' : 'Quarterfinals'

/**
 * A private tournament: the invitation and the players before the start, then the groups, the bracket and
 * the player's own match, kept up to date with a long poll.
 */
export function TournamentRoom({ id, language, picker, exit, play, watch }: {
  id: string; language: Language; picker: ReactNode; exit: () => void; play: (room: string) => void; watch: (room: string) => void
}) {
  const t = (text: string) => translate(language, text)
  const [view, setView] = useState<TournamentView | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [profile, setProfile] = useState(storedProfile)
  const [name, setName] = useState('')
  const revision = useRef(-1)
  useEffect(() => {
    let stopped = false, timer: ReturnType<typeof setTimeout>
    async function poll() {
      let delay = 1500
      try {
        const next = await call('/' + id + '?wait=1&since=' + revision.current)
        if (stopped) return
        setNotice(''); delay = 0
        if ('entrants' in next && next.revision >= revision.current) {
          revision.current = next.revision
          setView(next)
          if (next.you !== undefined) remember(id)
        }
      } catch (error) {
        if (stopped) return
        if (error instanceof Error && error.message === 'Tournament expired') { forget(); setNotice('This tournament has ended'); return }
        setNotice('Reconnecting…')
      }
      timer = setTimeout(poll, delay)
    }
    void poll()
    return () => { stopped = true; clearTimeout(timer) }
  }, [id])
  async function act(path: string, body: object = {}) {
    setBusy(true)
    try { const next = await call('/' + id + path, body); revision.current = next.revision; setView(next); setNotice('') }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Reconnecting…') }
    finally { setBusy(false) }
  }
  async function join() {
    const me = profile ?? makeProfile(name)
    if (!me) return
    saveProfile(me); setProfile(me)
    await act('/join', { profile: me })
  }
  async function share() {
    const link = tournamentLink(id)
    try {
      const android = (window as Window & { TouchAndroid?: { share: (url: string) => void } }).TouchAndroid
      if (android) android.share(link)
      else if (navigator.share) await navigator.share({ title: 'TOUCH', url: link })
      else { await navigator.clipboard.writeText(link); setNotice('Link copied') }
    } catch { /* Dismissed. */ }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(tournamentLink(id)); setNotice('Link copied') } catch { setNotice('Copy this invitation link') }
  }
  const dir = language === 'he' ? 'rtl' : 'ltr'
  const who = (i: number | null | undefined) => i === null || i === undefined ? t('To be decided') : view ? `${view.entrants[i].name}#${view.entrants[i].tag}` : ''
  const mine = (m: Match) => view?.you !== undefined && m.seats.includes(view.you)
  const top = <header className="entry-topbar"><button className="waiting-back" onClick={exit}>{t('‹ Home')}</button>{picker}</header>
  if (!view) return <main className="tournament-page" dir={dir}>{top}<section className="cup-body"><p className="cup-note">{t(notice || 'Connecting…')}</p></section></main>
  const host = view.entrants[view.host]
  const joined = view.you !== undefined
  const yourMatch = view.matches.find(m => m.room === view.yourRoom)
  const opponent = yourMatch && view.you !== undefined ? who(yourMatch.seats[0] === view.you ? yourMatch.seats[1] : yourMatch.seats[0]) : ''
  const matchRow = (m: Match) => {
    const [a, b] = m.seats
    const state = m.bye ? t('Bye') : m.result ? (m.result.winner === null ? t('Draw') : `${t('Winner')}: ${who(m.result.winner)}`)
      : m.room ? t(m.replays ? 'Replay in progress' : 'In progress') : t('Waiting')
    return <li key={m.id} className={'cup-match' + (mine(m) ? ' mine' : '') + (m.result ? ' done' : m.room ? ' live' : '')}>
      <span className="cup-players"><b className={m.result?.winner === a && a !== null ? 'won' : ''}>{who(a)}</b>
        <i>{t('vs')}</i><b className={m.result?.winner === b && b !== null ? 'won' : ''}>{m.bye && b === null ? '—' : who(b)}</b></span>
      <small>{state}</small>
      {m.room && !m.result && !mine(m) && <button className="cup-watch" onClick={() => watch(m.room!)} aria-label={`${t('Watch')}: ${who(a)} ${t('vs')} ${who(b)}`}>{t('Watch')}</button>}
    </li>
  }
  const rounds = [...new Set(view.matches.filter(m => m.stage === 'knockout').map(m => m.round))]
  return <main className="tournament-page" dir={dir}>
    {top}
    <section className="cup-body">
      <small className="cup-eyebrow">{t('PRIVATE TOURNAMENT')} · {t(view.format === 'knockout' ? 'Knockout' : 'Groups + playoff')}</small>
      <h1>{view.status === 'done' ? `🏆 ${t('{name} wins the tournament').replace('{name}', who(view.champion))}`
        : view.status === 'running' ? t('The tournament is on')
          : joined ? t('Invite your friends') : t('{name} invites you to a tournament').replace('{name}', host.name)}</h1>
      {notice && <p className="cup-notice" role="status">{t(notice)}</p>}
      {view.status === 'lobby' && <>
        <ol className="cup-entrants" aria-label={t('Players')}>
          {Array.from({ length: view.size }, (_, i) => <li key={i} className={view.entrants[i] ? 'taken' : ''}>
            {view.entrants[i] ? <><b>{who(i)}</b>{i === view.host && <small>{t('Organizer')}</small>}{i === view.you && <small>{t('You')}</small>}</> : <span>{t('Free seat')}</span>}
          </li>)}
        </ol>
        {!joined ? <>
          {!profile && <label className="waiting-field">{t('Player name')}<input maxLength={20} value={name} onChange={e => setName(e.target.value)} autoComplete="nickname" /></label>}
          <button className="waiting-primary" disabled={busy || (!profile && !name.trim()) || view.entrants.length >= view.size} onClick={() => void join()}>
            {t(view.entrants.length >= view.size ? 'The tournament is full' : 'Join the tournament')}</button>
        </> : <div className="cup-actions">
          <button className="waiting-secondary" onClick={() => void share()}>{t('Invite friends')}</button>
          <button className="waiting-secondary" onClick={() => void copy()}>{t('Copy link')}</button>
          {view.you === view.host
            ? <button className="waiting-primary" disabled={busy || view.entrants.length < (view.format === 'groups' ? 3 : 2)} onClick={() => void act('/start')}>
              {t('Start the tournament')}</button>
            : <><p className="cup-note">{t('Waiting for the organizer to start.')}</p>
              <button className="waiting-secondary" disabled={busy} onClick={() => void act('/leave').then(() => { forget(); exit() })}>{t('Leave the tournament')}</button></>}
        </div>}
      </>}
      {view.yourRoom && <button className="waiting-primary cup-play" onClick={() => play(view.yourRoom!)}>{t('Play your match')} · {opponent}</button>}
      {view.status !== 'lobby' && view.standings?.map((table, g) => <section key={g} className="cup-group" aria-label={`${t('Group')} ${'AB'[g]}`}>
        <h2>{t('Group')} {'AB'[g]}</h2>
        <table><thead><tr><th>{t('Player')}</th><th>{t('Played')}</th><th>{t('Points')}</th></tr></thead>
          <tbody>{table.map((row, place) => <tr key={row.entrant} className={(place < 2 ? 'through' : '') + (row.entrant === view.you ? ' you' : '')}>
            <td>{who(row.entrant)}</td><td>{row.played}</td><td>{row.points}</td></tr>)}</tbody></table>
        <ul className="cup-matches">{view.matches.filter(m => m.stage === 'group' && m.group === g).map(matchRow)}</ul>
      </section>)}
      {rounds.map(round => {
        const list = view.matches.filter(m => m.stage === 'knockout' && m.round === round)
        return <section key={round} className="cup-round"><h2>{t(stageName(list.length))}</h2><ul className="cup-matches">{list.map(matchRow)}</ul></section>
      })}
    </section>
  </main>
}
