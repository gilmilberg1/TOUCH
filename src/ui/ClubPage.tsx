import type { ReactNode } from 'react'
import { EventPoster } from './ClubEvent'
import { DailyStreakPanel } from './DailyStreak'
import { translate, type Language } from './language'
import { loadDaily } from './progress'
import { lastTournament } from './Tournament'
import { LiveGames } from './WatchRoom'

/** A small bracket drawn in gold: four seats meet in two semifinals, then one crown. */
function BracketArt() {
  return <svg className="club-art bracket" viewBox="0 0 120 64" aria-hidden="true">
    {[6, 22, 42, 58].map(y => <rect key={y} x="4" y={y - 4} width="26" height="8" rx="2.5" />)}
    <path d="M30 6h8v16h-8M38 14h12M30 42h8v16h-8M38 50h12M50 14h8v36h-8M58 32h16" />
    <path className="crown" d="M80 40l-3-14 8 6 7-11 7 11 8-6-3 14z" />
    <path className="crown" d="M80 44h27" />
  </svg>
}

/** A Club invitation: a picture, a title, a line and one gold action; smaller and quieter than the event poster. */
function ClubCard({ art, kicker, title, note, action, className }: {
  art: ReactNode; kicker: string; title: string; note: ReactNode; action: { label: string; run: () => void }; className: string }) {
  return <section className={'club-card-invite ' + className}>
    {art}
    <small className="club-kicker">{kicker}</small>
    <h3>{title}</h3>
    <p className="club-note">{note}</p>
    <button className="club-card-action" onClick={action.run}>{action.label}</button>
  </section>
}

/**
 * Club: what is played with and against others beyond a single table. The next scheduled event (or the monthly
 * cup, when none is scheduled) leads as a poster in its own colors, the Daily Streak panel runs full width under it, then the private tournament
 * and a slim strip of live games. Each part shows only when the server offers it and opens the canonical
 * screen for its feature.
 */
export function ClubPage({ language, features, openDaily, openEvent, openCup, openTournament, watch }: {
  language: Language
  features: { daily: boolean; events: boolean; tournaments: boolean; watch: boolean }
  openDaily: () => void; openEvent: (id: string) => void; openCup: () => void; openTournament: () => void; watch: (id: string) => void
}) {
  const t = (text: string) => translate(language, text)
  const cup = lastTournament()
  return <div className="club-page" dir={language === 'he' ? 'rtl' : 'ltr'}>
    {features.events && <div className="club-events"><EventPoster language={language} open={openEvent} openCup={openCup} /></div>}
    {features.daily && <DailyStreakPanel language={language} daily={loadDaily()} play={openDaily} />}
    {features.tournaments && <div className="club-pair">
      <ClubCard className="club-cup" art={<BracketArt />} kicker={t('WITH FRIENDS')} title={t('Private tournament')}
        note={t('With friends, 4 or 8 players. Does not affect your online rating.')}
        action={{ label: t(cup ? 'Back to my tournament' : 'Create a tournament'), run: openTournament }} />
    </div>}
    {features.watch && <section className="club-live">
      <h3><span className="live-dot-mark" aria-hidden="true" />{t('Live games')}</h3>
      <LiveGames language={language} watch={watch} inline />
    </section>}
    {!features.daily && !features.events && !features.tournaments && !features.watch &&
      <p className="club-empty">{t('The club opens again soon.')}</p>}
  </div>
}
