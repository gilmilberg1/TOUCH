import { useEffect, useState } from 'react'
import { translate, type Language } from './language'
import { recordEarned } from './achievements'
import { matchToken, roomsApi } from './OnlineRoom'
import { useLive } from './live'

export type Tier = 'A' | 'B' | 'C' | 'D'
/** A player's rating after a rated round, and what that round changed. */
export type RatingChange = { rating: number; delta: number; tier: Tier | null }
type Standing = { name: string; tag: string; rating: number; games: number; wins: number; losses: number; draws: number; tier: Tier | null }
type Mine = Standing & { rank: number | null }

const get = async <T,>(path: string, auth = false) => {
  const res = await fetch(roomsApi + path, { cache: 'no-store', signal: AbortSignal.timeout(20_000), headers: auth ? { Authorization: 'Bearer ' + matchToken() } : {} })
  if (!res.ok) throw new Error('Ratings unavailable')
  return await res.json() as T
}
export const signed = (delta: number) => (delta > 0 ? '+' : delta < 0 ? '−' : '±') + Math.abs(delta)

/**
 * The online rating in "My progress": the player's own rating, tier and place, and the leaderboard.
 * Only games found through "Find a player" count.
 */
export function RatingPanel({ language }: { language: Language }) {
  const t = (text: string) => translate(language, text)
  const [mine, setMine] = useState<Mine | null | undefined>()
  const [board, setBoard] = useState<{ players: Standing[]; total: number } | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // A rated game that just ended (here or on another device) refreshes the rating and the table.
  useLive(['rating'], () => setAttempt(n => n + 1))
  useEffect(() => {
    let stopped = false
    setFailed(false)
    Promise.all([get<{ player: Mine | null }>('/api/rating', true), get<{ players: Standing[]; total: number }>('/api/leaderboard')])
      .then(([me, top]) => { if (me.player?.tier === 'A') recordEarned(['tier-a']); if (!stopped) { setMine(me.player); setBoard(top) } })
      .catch(() => { if (!stopped) setFailed(true) })
    return () => { stopped = true }
  }, [attempt])
  const tier = (value: Tier | null) => <span className={'rating-tier' + (value ? ' tier-' + value.toLowerCase() : ' new')}>{t(value ? 'Tier ' + value : 'New')}</span>
  return <>
    <h3 className="progress-title">{t('Online rating')}{board && <small>{board.total} {t('players')}</small>}</h3>
    {failed ? <div className="rating-note rating-retry" role="status"><p>{t('The rating service is waking up. Try again in a moment.')}</p>
        <button className="shop-back" onClick={() => setAttempt(n => n + 1)}>{t('Try again')}</button></div>
      : mine === undefined ? <p className="rating-note" role="status">{t('Connecting to the rating service… (up to a minute when it is waking up)')}</p>
        : <>
          {mine ? <div className="rating-mine">
            <b dir="ltr">{mine.rating}</b>
            <div>{tier(mine.tier)}<small>{t('Place')} {mine.rank} · {t('Wins')} {mine.wins} · {t('Losses')} {mine.losses} · {t('Draws')} {mine.draws}</small></div>
          </div> : <p className="rating-note">{t('Play “Find a player” to get your rating. Everyone starts at 1200.')}</p>}
          {board && board.players.length > 0 && <ol className="rating-board" aria-label={t('Leaderboard')}>
            {board.players.map((p, i) => <li key={p.name + p.tag + i} className={mine && p.name === mine.name && p.tag === mine.tag ? 'me' : ''}>
              <span className="rating-place">{i + 1}</span><bdi>{p.name}#{p.tag}</bdi>{tier(p.tier)}<b>{p.rating}</b></li>)}
          </ol>}
          <p className="rating-note">{t('Tier A 1500+ · B 1300+ · C 1100+ · D below. A tier comes after 5 rated games; games with friends and private tournaments do not count.')}</p>
        </>}
  </>
}
