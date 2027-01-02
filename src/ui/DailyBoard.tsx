import { useEffect, useState, type FormEvent } from 'react'
import { translate, type Language } from './language'
import { matchToken, roomsApi, roomsEnabled, storedProfile, type Profile } from './OnlineRoom'
import { loadDaily, today } from './progress'
import { EARN } from './shopItems'
import type { Stopwatch } from './stopwatch'

type Entry = { rank: number; name: string; tag: string; seconds: number; you?: boolean }
type Board = { date: string; players: number; winners: number; top: Entry[]; you?: Entry & { won: boolean } }

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

async function call(date: string, body?: object): Promise<Board> {
  const response = await fetch(`${roomsApi}/api/daily/${date}`, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: 'Bearer ' + matchToken(), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw new Error('unavailable')
  return response.json() as Promise<Board>
}

/** Post the first finished attempt of a daily deal to the shared leaderboard (only the first one counts there too). */
export function submitDaily(date: string, profile: Profile, won: boolean, seconds: number) {
  return call(date, { name: profile.name, tag: profile.tag, won, seconds })
}

/** The last 35 local dates, oldest first, ending today. */
function weeks(end = new Date()) {
  return Array.from({ length: 35 }, (_, i) => today(new Date(end.getFullYear(), end.getMonth(), end.getDate() - 34 + i)))
}

/** The daily deal's one screen: today's status and result, the streaks, five weeks of results, the coins it pays and the leaderboard. */
export function DailyBoard({ language, date, streak, play, close }: {
  language: Language; date: string; streak: number; play?: () => void; close: () => void
}) {
  const t = (key: string) => translate(language, key)
  const daily = loadDaily(), result = daily.results[date], now = today()
  const [profile, setProfile] = useState(storedProfile)
  const [board, setBoard] = useState<Board>()
  const [failed, setFailed] = useState(false)
  const [draft, setDraft] = useState('')
  useEffect(() => {
    let live = true
    setFailed(false)
    const request = result && profile ? submitDaily(date, profile, result.won, Math.max(20, result.seconds)) : call(date)
    request.then(next => { if (live) setBoard(next) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [date, profile, result?.won, result?.seconds])

  function join(event: FormEvent) {
    event.preventDefault()
    const name = Array.from(draft.normalize('NFKC').trim()).slice(0, 20).join('')
    if (!name) return
    const next = { name, tag: Math.floor(1000 + Math.random() * 9000).toString() }
    try { localStorage.setItem('touch-profile', JSON.stringify(next)) } catch { /* optional */ }
    setProfile(next)
  }

  const you = board?.you
  const yourRow = you?.won && !board?.top.some(e => e.you)
  return <div className="settings-backdrop" onClick={close}>
    <section className="settings-sheet daily-sheet" role="dialog" aria-modal="true" aria-labelledby="daily-title" onClick={e => e.stopPropagation()}>
      <div className="settings-sheet-heading">
        <div><small>{t('THE SAME DEAL FOR EVERYONE')} · {new Date(`${date}T12:00:00Z`).toLocaleDateString(language === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}</small><h2 id="daily-title">{t('Daily deal')}</h2></div>
        <button aria-label={t('Close dialog')} onClick={close}>×</button>
      </div>
      <div className="daily-status">
        <span className="daily-medal-face" aria-hidden="true">{result ? (result.won ? '✓' : '✕') : '◆'}</span>
        <p><span>{result
          ? <>{t(result.won ? 'You won today in' : 'The computer won today')}{result.won && <b> {clock(result.seconds)}</b>}{you?.won && you.rank > 0 && <> · {t('Rank')} <b>#{you.rank}</b></>}</>
          : t('One deal, one attempt that counts. Beat the Expert computer as fast as you can. The clock runs only on your turns.')}</span>
          </p>
      </div>
      <p className="daily-streaks"><span>{t('Day streak')} <b>{streak}</b></span><span>{t('Best')} <b>{daily.bestStreak}</b></span>
        {roomsEnabled && <span className="daily-pay"><span className="coin-mark" aria-hidden="true" />{t('Win {w} · play {p}').replace('{w}', String(EARN.dailyWin)).replace('{p}', String(EARN.dailyPlayed))}</span>}</p>
      <ol className="progress-calendar" aria-label={t('Daily deals of the last five weeks')}>
        {weeks().map(day => {
          const r = daily.results[day]
          const state = r ? (r.won ? 'won' : 'lost') : 'open'
          return <li key={day} className={`day-${state}${day === now ? ' today' : ''}`}
            aria-label={`${day}: ${t(state === 'won' ? 'Won' : state === 'lost' ? 'Lost' : 'Not played')}`}>
            {r?.won ? '✓' : Number(day.slice(8))}
          </li>
        })}
      </ol>
      {result && !profile && <form className="profile-form daily-join" onSubmit={join}>
        <label>{t('Add your name to the leaderboard')}<input maxLength={20} value={draft} onChange={e => setDraft(e.target.value)} autoComplete="nickname" /></label>
        <button className="gold" disabled={!draft.trim()}>{t('Save')}</button>
      </form>}
      <h3 className="daily-board-title">{t('Today’s fastest wins')}{board && <small>{board.players} {t(board.players === 1 ? 'player' : 'players')}</small>}</h3>
      {failed ? <p className="daily-empty">{t('The leaderboard is unavailable right now.')}</p>
        : !board ? <p className="daily-empty">{t('Loading…')}</p>
        : board.top.length === 0 ? <p className="daily-empty">{t('No wins yet today. Be the first!')}</p>
        : <ol className="daily-board">
          {board.top.map(entry => <li key={entry.rank} className={entry.you ? 'you' : ''}>
            <span className="daily-rank">{entry.rank}</span><span className="daily-name"><bdi>{entry.name}</bdi> <small>#{entry.tag}</small></span><span className="daily-time">{clock(entry.seconds)}</span>
          </li>)}
          {yourRow && you && <li className="you gap"><span className="daily-rank">{you.rank}</span><span className="daily-name"><bdi>{you.name}</bdi> <small>#{you.tag}</small></span><span className="daily-time">{clock(you.seconds)}</span></li>}
        </ol>}
      {play && !result ? <button className="settings-done gold" onClick={play}>{t('Play today’s deal')}</button>
        : <button className="settings-done" onClick={close}>{t('Done')}</button>}
    </section>
  </div>
}

/** The daily game's clock, which runs only on the player's turns, next to today's fastest win. */
export function DailyClock({ language, date, clock: watch, running }: { language: Language; date: string; clock: Stopwatch; running: boolean }) {
  const t = (key: string) => translate(language, key)
  const [, tick] = useState(0)
  const [best, setBest] = useState<number>()
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => tick(n => n + 1), 250)
    return () => clearInterval(id)
  }, [running])
  useEffect(() => {
    let live = true
    call(date).then(board => { if (live) setBest(board.top[0]?.seconds) }, () => { /* the clock works offline */ })
    return () => { live = false }
  }, [date])
  const seconds = Math.floor(watch.elapsed / 1000)
  const behind = best !== undefined && seconds > best
  return <div className={`daily-clock${behind ? ' behind' : ''}${running ? '' : ' paused'}`} role="timer" aria-label={`${t('Time')} ${clock(seconds)}`}>
    <span className="daily-clock-face" aria-hidden="true" />
    <b>{clock(seconds)}</b>
    <small>{best !== undefined ? <>{t('Best today')} <bdi>{clock(best)}</bdi></> : t('Fastest win tops the board')}</small>
  </div>
}
