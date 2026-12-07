import type { ReactNode } from 'react'
import { EventMedallion } from './ClubEvent'
import { translate, type Language } from './language'
import { liveStreak, loadDaily, today } from './progress'
import { lastTournament } from './Tournament'
import { LiveGames } from './WatchRoom'

/** One block of the Club page: a title, a line under it and its content or action. */
function ClubCard({ title, note, children, className = '' }: { title: string; note?: ReactNode; children?: ReactNode; className?: string }) {
  return <section className={'club-card ' + className}>
    <header><h3>{title}</h3>{note && <small>{note}</small>}</header>
    {children}
  </section>
}

/**
 * Club: what is played with and against others beyond a single table. The daily deal, scheduled events,
 * private tournaments and live games, each shown only when the server offers it. Every card opens the
 * canonical screen for its feature (the same ones the lobby's shortcuts open).
 */
export function ClubPage({ language, features, openDaily, openEvent, openTournament, watch }: {
  language: Language
  features: { daily: boolean; events: boolean; tournaments: boolean; watch: boolean }
  openDaily: () => void; openEvent: (id: string) => void; openTournament: () => void; watch: (id: string) => void
}) {
  const t = (text: string) => translate(language, text)
  const daily = loadDaily(), result = daily.results[today()], streak = liveStreak(daily)
  const cup = lastTournament()
  return <div className="club-page" dir={language === 'he' ? 'rtl' : 'ltr'}>
    {features.daily && <ClubCard className="club-daily" title={t('Daily deal')}
      note={result ? t(result.won ? 'Completed today: you won' : 'Completed today') : t('Available: today’s deal is waiting')}>
      <div className="club-daily-row">
        <span className={'daily-medal-face' + (result ? ' done' : '')} aria-hidden="true">{result ? (result.won ? '✓' : '✕') : '◆'}</span>
        <span className="club-daily-streak">{t('Day streak')} <b>{streak}</b> · {t('Best')} <b>{daily.bestStreak}</b></span>
        <button className="club-open gold" onClick={openDaily}>{t(result ? 'Results' : 'Play')}</button>
      </div>
    </ClubCard>}
    {features.events && <ClubCard className="club-events" title={t('Events')} note={t('Scheduled tournaments for everyone, with a real prize for the champion.')}>
      <div className="club-event-slot"><EventMedallion language={language} open={openEvent}
        empty={<p className="skins-empty">{t('No event is scheduled right now.')}</p>} /></div>
    </ClubCard>}
    {features.tournaments && <ClubCard className="club-cup" title={t('Private tournament')} note={t('With friends, 4 or 8 players. Does not affect your online rating.')}>
      <button className="club-open" onClick={openTournament}>{t(cup ? 'Back to my tournament' : 'Create a tournament')}</button>
    </ClubCard>}
    {features.watch && <ClubCard className="club-live" title={t('Live games')} note={t('Watch games found through “Find a player”.')}>
      <LiveGames language={language} watch={watch} inline />
    </ClubCard>}
    {!features.daily && !features.events && !features.tournaments && !features.watch &&
      <p className="skins-empty">{t('The club opens again soon.')}</p>}
  </div>
}
