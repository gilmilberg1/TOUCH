import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { translate, type Language } from './language'
import type { Profile } from './OnlineRoom'
import type { Offer, Search, SearchNotice } from './search'
import { RoundAction, WaitingRoom } from './WaitingRoom'

/** A new player name with a random four-digit tag, as the server expects. */
export function makeProfile(raw: string): Profile | null {
  const name = Array.from(raw.normalize('NFKC').trim()).slice(0, 20).join('')
  return name ? { name, tag: Math.floor(1000 + Math.random() * 9000).toString() } : null
}
export function saveProfile(profile: Profile) {
  try { localStorage.setItem('touch-profile', JSON.stringify(profile)) } catch { /* Storage is optional. */ }
}

/** Seconds left to answer an invitation. */
function useCountdown(search: Search) {
  const [now, setNow] = useState(Date.now())
  const open = search.status === 'offer'
  useEffect(() => {
    if (!open) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [open])
  if (search.status !== 'offer') return 0
  return Math.max(0, Math.ceil((search.offer.expiresIn - (now - search.receivedAt)) / 1000))
}

function noticeText(t: (key: string) => string, notice: SearchNotice | undefined, name: string) {
  if (!notice) return ''
  const text = { declined: '{name} declined. Still looking…', expired: '{name} did not answer in time. Still looking…', left: '{name} left. Still looking…', busy: 'The tables are busy. Still looking…' }[notice]
  return t(text).replace('{name}', name)
}

/** Seconds since the search started looking (it restarts when the search starts again). */
function useSearchClock(searching: boolean) {
  const [since, setSince] = useState(() => Date.now())
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!searching) return
    const start = Date.now(); setSince(start); setNow(start)
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [searching])
  return searching ? Math.max(0, Math.floor((now - since) / 1000)) : 0
}
/** After this long with no player found, the waiting room suggests a game against the computer. */
export const QUIET_SEARCH_SECONDS = 20

/** The quick match waiting room: searching, an invitation to answer, or a paused search. */
export function QuickMatch({ language, picker, profile, setProfile, search, lastOpponent, answer, practice, again, exit }: {
  language: Language; picker: ReactNode; profile: Profile | null; setProfile: (profile: Profile) => void
  search: Search; lastOpponent?: Profile; answer: (accept: boolean) => void; practice: () => void; again: () => void; exit: () => void
}) {
  const t = (key: string) => translate(language, key)
  const [draft, setDraft] = useState('')
  const seconds = useCountdown(search)
  const waited = useSearchClock(!!profile && search.status === 'searching')
  const dir = language === 'he' ? 'rtl' : 'ltr'
  const top = <header className="entry-topbar"><button className="waiting-back" onClick={exit}>{t('‹ Home')}</button>{picker}</header>
  const near = profile ? { name: profile.name, tag: profile.tag, state: 'seated' as const } : { waiting: t('Your seat'), state: 'empty' as const }
  if (!profile) {
    const submit = (event: FormEvent) => { event.preventDefault(); const next = makeProfile(draft); if (next) { saveProfile(next); setProfile(next) } }
    return <WaitingRoom dir={dir} top={top} eyebrow={t('QUICK MATCH')} title={t('Choose your player name')} near={near} far={{ waiting: t('Free seat'), state: 'empty' }}>
      <form onSubmit={submit}>
        <label className="waiting-field">{t('Player name')}<input autoFocus maxLength={20} value={draft} onChange={e => setDraft(e.target.value)} autoComplete="nickname" /></label>
        <div className="waiting-actions"><RoundAction primary icon="arrow" label={t('Start searching')} disabled={!draft.trim()} /></div>
      </form>
    </WaitingRoom>
  }
  if (search.status === 'offer' || search.status === 'matched') {
    const offer: Offer | undefined = search.status === 'offer' ? search.offer : undefined
    const them = offer?.opponent ?? (search.status === 'matched' ? search.opponent : undefined) ?? lastOpponent
    const name = them?.name ?? t('Opponent')
    const accepted = !offer || offer.accepted
    return <WaitingRoom dir={dir} top={top} eyebrow={t('QUICK MATCH')} near={near}
      title={t(accepted ? 'Waiting for {name}…' : '{name} is ready to play').replace('{name}', name)}
      far={{ name: them?.name, tag: them?.tag, state: search.status === 'matched' ? 'seated' : 'pending' }}
      notice={accepted ? t('The game starts when you both accept.') : t('Accept to sit down together. The game starts when you both accept.')}>
      {offer && <span className="waiting-countdown">{t('Answer within')} 0:{String(seconds).padStart(2, '0')}</span>}
      <div className="waiting-actions">
        {!accepted && <RoundAction primary icon="check" label={t('Play {name}').replace('{name}', name)} onClick={() => answer(true)} />}
        <RoundAction icon="close" label={t(accepted ? 'Cancel search' : 'Not now')} onClick={() => accepted ? exit() : answer(false)} />
      </div>
    </WaitingRoom>
  }
  if (search.status === 'stopped' && search.refused) {
    return <WaitingRoom dir={dir} top={top} eyebrow={t('QUICK MATCH')} title={t('Rated play is closed for you')} near={near} far={{ waiting: t('Free seat'), state: 'empty' }}
      notice={t('You cannot play rated matches right now. The computer and friends are still open.')}>
      <div className="waiting-actions">
        <RoundAction primary icon="home" label={t('Back to home')} onClick={exit} />
      </div>
    </WaitingRoom>
  }
  if (search.status === 'stopped') {
    return <WaitingRoom dir={dir} top={top} eyebrow={t('QUICK MATCH')} title={t('Search paused')} near={near} far={{ waiting: t('Free seat'), state: 'empty' }}
      notice={t('Search again whenever you are ready.')}>
      <div className="waiting-actions">
        <RoundAction primary icon="again" label={t('Search again')} onClick={again} />
        <RoundAction icon="home" label={t('Back to home')} onClick={exit} />
      </div>
    </WaitingRoom>
  }
  const quiet = waited >= QUIET_SEARCH_SECONDS
  const notice = search.status === 'searching' ? search.offline ? t('Reconnecting…')
    : search.notice ? noticeText(t, search.notice, lastOpponent?.name ?? t('Opponent'))
    : quiet ? t('Nobody else is looking right now. Play the computer meanwhile: the search goes on, and you are called when a player arrives.') : '' : ''
  return <WaitingRoom dir={dir} top={top} eyebrow={t('QUICK MATCH')} title={t('Finding a player')} quiet near={near}
    far={{ waiting: t('Looking for a player…'), state: 'empty' }} notice={notice}>
    <span className="waiting-countdown" data-testid="search-clock">{t('Searching')} {Math.floor(waited / 60)}:{String(waited % 60).padStart(2, '0')}</span>
    <div className={'waiting-actions' + (quiet ? ' quiet-search' : '')}>
      <RoundAction primary icon="cards" label={t('Play the computer meanwhile')} onClick={practice} />
      <RoundAction icon="close" label={t('Cancel search')} onClick={exit} />
    </div>
  </WaitingRoom>
}

/** The search, kept visible above a practice game: status, the invitation and its answer. */
export function PracticeSearch({ language, search, lastOpponent, answer, cancel, again }: {
  language: Language; search: Search; lastOpponent?: Profile; answer: (accept: boolean) => void; cancel: () => void; again: () => void
}) {
  const t = (key: string) => translate(language, key)
  const seconds = useCountdown(search)
  const dir = language === 'he' ? 'rtl' : 'ltr'
  if (search.status === 'offer' && !search.offer.accepted) {
    const { opponent } = search.offer
    return <section className="practice-search invitation" dir={dir} role="alertdialog" aria-labelledby="practice-invite">
      <p id="practice-invite"><strong dir="auto"><bdi>{opponent.name}</bdi><b dir="ltr">#{opponent.tag}</b></strong> {t('is ready to play')}</p>
      <small>{t('Finish your move, then sit down together.')} · 0:{String(seconds).padStart(2, '0')}</small>
      <div><button className="waiting-primary" onClick={() => answer(true)}>{t('Play {name}').replace('{name}', opponent.name)}</button>
        <button className="waiting-secondary" onClick={() => answer(false)}>{t('Not now')}</button></div>
    </section>
  }
  const offer = search.status === 'offer' ? search.offer : undefined
  const text = offer ? t('Waiting for {name}…').replace('{name}', offer.opponent.name)
    : search.status === 'matched' ? t('Taking your seat…')
    : search.status === 'stopped' ? t(search.refused ? 'Rated play is closed for you' : 'Search paused')
    : search.status === 'searching' && search.notice ? noticeText(t, search.notice, lastOpponent?.name ?? t('Opponent'))
    : t('Looking for a player…')
  return <section className="practice-search" dir={dir} role="status">
    {search.status !== 'stopped' && <i aria-hidden="true" />}<span>{text}</span>
    {search.status === 'stopped'
      ? search.refused ? <button onClick={cancel}>{t('Close')}</button> : <button onClick={again}>{t('Search again')}</button>
      : search.status !== 'matched' && <button onClick={cancel}>{t('Cancel search')}</button>}
  </section>
}
