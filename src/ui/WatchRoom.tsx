import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Board } from './Board'
import { Symbols } from './Card'
import { translate, type Language } from './language'
import { roomsApi, type Profile } from './OnlineRoom'
import type { Screen } from './session'

type Score = { wins: [number, number]; draws: number }
type Watched = { revision: number; view?: Screen | null; message?: string; players?: [Profile | null, Profile | null]; round?: number; score?: Score }
export type LiveGame = { id: string; players: [Profile | null, Profile | null]; round: number; score: Score }
const named = (p: Profile | null | undefined, fallback: string) => (p ? `${p.name}#${p.tag}` : fallback)

/**
 * Watching a table: the same public board both players see (no hidden card), read-only, kept up to date
 * with the room's long poll. A spectator holds no seat and does not keep the room alive.
 */
export function WatchRoom({ id, language, picker, exit }: { id: string; language: Language; picker: ReactNode; exit: () => void }) {
  const t = (text: string) => translate(language, text)
  const [data, setData] = useState<Watched | null>(null)
  const [notice, setNotice] = useState('Connecting…')
  const revision = useRef(-1)
  useEffect(() => {
    let stopped = false, timer: ReturnType<typeof setTimeout>
    const lifecycle = new AbortController()
    async function poll() {
      let delay = 1500
      try {
        const timeout = AbortSignal.timeout(25_000)
        const res = await fetch(`${roomsApi}/api/rooms/${id}/watch?wait=1&since=${revision.current}`, {
          cache: 'no-store', signal: typeof AbortSignal.any === 'function' ? AbortSignal.any([lifecycle.signal, timeout]) : timeout,
        })
        const next = await res.json() as Watched & { error?: string }
        if (stopped) return
        if (!res.ok) {
          setNotice(next.error === 'Room expired' ? 'This game has ended' : next.error === 'Too many spectators' ? 'Too many spectators' : 'Reconnecting…')
          if (next.error === 'Room expired') return
        } else {
          delay = 0
          setNotice('')
          if ('view' in next && next.revision >= revision.current) { revision.current = next.revision; setData(next) }
        }
      } catch { if (!stopped) setNotice('Reconnecting…') }
      timer = setTimeout(poll, delay)
    }
    void poll()
    return () => { stopped = true; lifecycle.abort(); clearTimeout(timer) }
  }, [id])
  const view = data?.view
  const names = data?.players ? [named(data.players[0], t('Partner')), named(data.players[1], t('Partner'))] as [string, string] : undefined
  const score = data?.score
  const end = view?.end
  const status = !view ? t(notice || 'Waiting for partner')
    : end ? (end.kind === 'win' ? t('{name} wins').replace('{name}', names?.[end.player] ?? '') : t('Round drawn'))
      : view.proof ? `${t('TOUCH proof')} · ${names?.[view.proof.challenger] ?? ''}`
        : `${names?.[view.position.active] ?? ''} · ${t('playing')}`
  return <main className="room orientation-auto table-emerald watching">
    <Symbols />
    <header><div className="brand">♠ TOUCH</div>{picker}<nav><button onClick={exit}>{t('Leave')}</button></nav></header>
    {view ? <Board key={data?.round ?? 1} language={language} view={view} self={0} names={names} busy spectator send={() => {}} />
      : <section className="watch-empty"><p>{t(notice || 'Waiting for partner')}</p></section>}
    <footer dir={language === 'he' ? 'rtl' : 'ltr'}><div className="status" role="status">
      <strong>{t('Watching')}{names ? ` · ${names[0]} ${t('vs')} ${names[1]}` : ''}</strong>
      <small>{status}{score && (score.wins[0] || score.wins[1] || score.draws) ? ` · ${score.wins[0]}–${score.wins[1]}` : ''}{notice && view ? ` · ${t(notice)}` : ''}</small>
    </div></footer>
  </main>
}

/** The lobby's list of games found through "Find a player", each with a Watch button. */
export function LiveGames({ language, close, watch, inline }: { language: Language; close?: () => void; watch: (id: string) => void
  /** Inside the Club page: the list alone, without its own sheet. */
  inline?: boolean }) {
  const t = (text: string) => translate(language, text)
  const [games, setGames] = useState<LiveGame[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let stopped = false
    const load = () => fetch(roomsApi + '/api/live', { cache: 'no-store', signal: AbortSignal.timeout(20_000) })
      .then(res => res.json()).then((body: { games: LiveGame[] }) => { if (!stopped) { setGames(body.games); setFailed(false) } })
      .catch(() => { if (!stopped) setFailed(true) })
    void load()
    const timer = setInterval(load, 10_000)
    return () => { stopped = true; clearInterval(timer) }
  }, [])
  const list = <>
      {games === null ? <p className="live-empty">{t(failed ? 'Reconnecting…' : 'Connecting…')}</p>
        : games.length === 0 ? <p className="live-empty">{t('No games right now. Games found through “Find a player” show here while they are played.')}</p>
          : <ul className="live-list">{games.map(game => <li key={game.id}>
            <span><b>{named(game.players[0], '?')}</b> {t('vs')} <b>{named(game.players[1], '?')}</b>
              <small>{t('Round')} {game.round} · {game.score.wins[0]}–{game.score.wins[1]}</small></span>
            <button className="gold" aria-label={`${t('Watch')}: ${named(game.players[0], '?')} ${t('vs')} ${named(game.players[1], '?')}`} onClick={() => watch(game.id)}>{t('Watch')}</button>
          </li>)}</ul>}
  </>
  if (inline) return <div className="live-inline">{list}</div>
  return <div className="settings-backdrop" onClick={close}>
    <section className="settings-sheet live-sheet" role="dialog" aria-modal="true" aria-labelledby="live-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <div className="settings-sheet-heading">
        <div><small>{t('ONLINE NOW')}</small><h2 id="live-title">{t('Live games')}</h2></div>
        <button aria-label={t('Close dialog')} onClick={close}>×</button>
      </div>
      {list}
    </section>
  </div>
}
