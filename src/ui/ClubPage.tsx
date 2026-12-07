import type { ReactNode } from 'react'
import { EventPoster } from './ClubEvent'
import { translate, type Language } from './language'
import { liveStreak, loadDaily, today } from './progress'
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

/** The week's streak as a ring of seven beads: won days filled in gold, the streak in the middle. */
function StreakRing({ streak }: { streak: number }) {
  return <svg className="club-art streak" viewBox="0 0 64 64" aria-hidden="true">
    {Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 - Math.PI / 2
      return <circle key={i} cx={32 + 24 * Math.cos(a)} cy={32 + 24 * Math.sin(a)} r="4.6" className={i < Math.min(streak, 7) ? 'on' : ''} />
    })}
    <text x="32" y="39" textAnchor="middle">{streak}</text>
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
 * Club: what is played with and against others beyond a single table. The next scheduled event leads as a
 * poster in its own colors; under it two smaller invitations side by side (a private tournament and the daily
 * deal), then a slim strip of live games. Each part shows only when the server offers it and
 * opens the canonical screen for its feature.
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
    {features.events && <div className="club-events"><EventPoster language={language} open={openEvent} /></div>}
    {(features.tournaments || features.daily) && <div className="club-pair">
      {features.tournaments && <ClubCard className="club-cup" art={<BracketArt />} kicker={t('WITH FRIENDS')} title={t('Private tournament')}
        note={t('With friends, 4 or 8 players. Does not affect your online rating.')}
        action={{ label: t(cup ? 'Back to my tournament' : 'Create a tournament'), run: openTournament }} />}
      {features.daily && <ClubCard className={'club-daily' + (result ? ' done' : '')} art={<StreakRing streak={streak} />} kicker={t('EVERY DAY')} title={t('Daily deal')}
        note={<>{result ? t(result.won ? 'Completed today: you won' : 'Completed today') : t('Available: today’s deal is waiting')}
          <span className="club-daily-streak"> · {t('Day streak')} {streak} · {t('Best')} {daily.bestStreak}</span></>}
        action={{ label: t(result ? 'Results' : 'Play'), run: openDaily }} />}
    </div>}
    {features.watch && <section className="club-live">
      <h3><span className="live-dot-mark" aria-hidden="true" />{t('Live games')}</h3>
      <LiveGames language={language} watch={watch} inline />
    </section>}
    {!features.daily && !features.events && !features.tournaments && !features.watch &&
      <p className="club-empty">{t('The club opens again soon.')}</p>}
  </div>
}
