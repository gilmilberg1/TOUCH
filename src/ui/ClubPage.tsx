import type { ReactNode } from 'react'
import { EventMedallion } from './ClubEvent'
import { translate, type Language } from './language'
import { liveStreak, loadDaily, today } from './progress'
import { lastTournament } from './Tournament'
import { LiveGames } from './WatchRoom'

const ICONS = {
  events: <path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 13v4M8.5 20h7M9.5 17h5" />,
  cup: <><path d="M4 17.5L3 7.5l5 4 4-6.5 4 6.5 5-4-1 10z" /><path d="M5 20.5h14" /></>,
}

/** A compact Club tile: an engraved icon, a title, a line under it and its action. */
function ClubTile({ icon, title, note, children, className = '' }: { icon: keyof typeof ICONS; title: string; note?: ReactNode; children?: ReactNode; className?: string }) {
  return <section className={'club-tile ' + className}>
    <header><svg className="club-icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[icon]}</svg><h3>{title}</h3></header>
    {note && <p className="club-note">{note}</p>}
    {children}
  </section>
}

/** The week's streak as a ring of seven beads: won days filled in gold. */
function StreakRing({ streak }: { streak: number }) {
  const days = Array.from({ length: 7 }, (_, i) => i)
  return <svg className="club-streak-ring" viewBox="0 0 64 64" aria-hidden="true">
    {days.map(i => {
      const a = (i / 7) * Math.PI * 2 - Math.PI / 2
      return <circle key={i} cx={32 + 25 * Math.cos(a)} cy={32 + 25 * Math.sin(a)} r="4.2" className={i < Math.min(streak, 7) ? 'on' : ''} />
    })}
    <text x="32" y="38" textAnchor="middle">{streak}</text>
  </svg>
}

/**
 * Club: what is played with and against others beyond a single table. The daily deal leads as a wide hero
 * card; scheduled events and private tournaments sit side by side as tiles; live games follow as a plain
 * list. Each part shows only when the server offers it and opens the canonical screen for its feature.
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
    {features.daily && <section className={'club-daily' + (result ? ' done' : '')}>
      <span className={'daily-medal-face' + (result ? ' done' : '')} aria-hidden="true">{result ? (result.won ? '✓' : '✕') : '◆'}</span>
      <div className="club-daily-text">
        <small className="club-kicker">{t('TODAY')}</small>
        <h3>{t('Daily deal')}</h3>
        <p className="club-note">{result ? t(result.won ? 'Completed today: you won' : 'Completed today') : t('Available: today’s deal is waiting')}</p>
        <p className="club-daily-streak">{t('Day streak')} <b>{streak}</b> · {t('Best')} <b>{daily.bestStreak}</b></p>
      </div>
      <StreakRing streak={streak} />
      <button className="club-open" onClick={openDaily}>{t(result ? 'Results' : 'Play')}</button>
    </section>}
    {(features.events || features.tournaments) && <div className="club-tiles">
      {features.events && <ClubTile icon="events" className="club-events" title={t('Events')} note={t('Scheduled tournaments for everyone, with a real prize for the champion.')}>
        <div className="club-event-slot"><EventMedallion language={language} open={openEvent}
          empty={<p className="club-empty">{t('No event is scheduled right now.')}</p>} /></div>
      </ClubTile>}
      {features.tournaments && <ClubTile icon="cup" className="club-cup" title={t('Private tournament')} note={t('With friends, 4 or 8 players. Does not affect your online rating.')}>
        <button className="club-tile-action" onClick={openTournament}>{t(cup ? 'Back to my tournament' : 'Create a tournament')}</button>
      </ClubTile>}
    </div>}
    {features.watch && <section className="club-live">
      <h3 className="club-divider"><span>{t('Live games')}</span></h3>
      <p className="club-note">{t('Watch games found through “Find a player”.')}</p>
      <LiveGames language={language} watch={watch} inline />
    </section>}
    {!features.daily && !features.events && !features.tournaments && !features.watch &&
      <p className="club-empty">{t('The club opens again soon.')}</p>}
  </div>
}
