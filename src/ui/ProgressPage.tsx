import { useState } from 'react'
import { translate, type Language } from './language'
import { clock } from './DailyBoard'
import { loadStats, totals } from './progress'
import { achievementProgress, achievements, loadAchievements, loadCorrectCalls, rewards, type Achievement, type Earned } from './achievements'
import { eventLocked } from './cosmetics'
import { Medal } from './medals'
import { cosmeticOf } from './cosmetics'
import { RatingPanel } from './Ratings'
import { ItemPreview } from './Skins'
import { Segments, levels, capital } from './Settings'

type Section = 'overview' | 'achievements' | 'records'

/**
 * Progress: the online rating and a summary, the achievements with their rewards, and the records against
 * the computer, each a tap away. Rewards open the item in Skins; the daily deal lives in Club.
 */
export function ProgressPage({ language, online, openItem }: { language: Language; online: boolean; openItem: (id: string) => void }) {
  const t = (text: string) => translate(language, text)
  const [section, setSection] = useState<Section>('overview')
  const stats = loadStats(), earned = loadAchievements(), sum = totals(stats)
  const done = achievements.filter(a => earned[a.id]).length
  // The three medals closest to being won, by share of the way done.
  const next = achievements.filter(a => !earned[a.id]).map(a => ({ a, p: achievementProgress(a.id) }))
    .filter((x): x is { a: Achievement; p: { now: number; goal: number } } => !!x.p)
    .sort((x, y) => y.p.now / y.p.goal - x.p.now / x.p.goal).slice(0, 3)
  return <div className="progress-page" dir={language === 'he' ? 'rtl' : 'ltr'}>
    <div className="skins-bar">
      <Segments label={t('Progress')} value={section} set={setSection} t={t}
        options={[['overview', 'Overview'], ['achievements', 'Achievements'], ['records', 'Records']]} />
    </div>
    {section === 'overview' && <>
      {online && <RatingPanel language={language} />}
      <h3 className="progress-title">{t('Summary')}</h3>
      <ul className="progress-summary">
        <li><b dir="ltr">{done}/{achievements.length}</b><small>{t('Achievements')}</small>
          <span className="progress-bar" aria-hidden="true"><i style={{ width: `${100 * done / achievements.length}%` }} /></span></li>
        <li><b>{sum.wins}</b><small>{t('Wins vs computer')}</small></li>
        <li><b>{sum.played}</b><small>{t('Games vs computer')}</small></li>
        <li><b>{loadCorrectCalls()}</b><small>{t('Correct TOUCH calls')}</small></li>
      </ul>
      {next.length > 0 && <>
        <h3 className="progress-title">{t('Next medals')}</h3>
        <ul className="medal-next">{next.map(({ a, p }) => <li key={a.id}>
          <Medal id={a.id} earned={false} size={44} />
          <span><strong>{t(a.title)}</strong><Bar now={p.now} goal={p.goal} /></span>
        </li>)}</ul>
      </>}
      <button className="shop-back progress-more" onClick={() => setSection('achievements')}>{t('See all achievements')}</button>
    </>}
    {section === 'achievements' && <ul className="medal-grid">
      {[...achievements].sort((a, b) => Number(!!earned[b.id]) - Number(!!earned[a.id])).map(a => <MedalCard key={a.id} a={a} earned={earned[a.id]} t={t} openItem={openItem} />)}
    </ul>}
    {section === 'records' && <>
      <h3 className="progress-title">{t('Records against the computer')}</h3>
      <ul className="progress-records-list">{levels.map(level => {
        const r = stats[level]
        return <li key={level}><strong>{t(capital(level))}</strong>
          <span><b>{r?.wins ?? 0}</b><small>{t('Wins')}</small></span>
          <span><b>{r?.played ?? 0}</b><small>{t('Games')}</small></span>
          <span><b>{r?.bestTime != null ? clock(r.bestTime) : '–'}</b><small>{t('Best time')}</small></span>
          <span><b>{r?.bestStreak ?? 0}</b><small>{t('Best streak')}</small></span></li>
      })}</ul>
      {sum.played === 0 && <p className="skins-empty">{t('Play the computer to set your first records.')}</p>}
    </>}
  </div>
}

/** A progress bar with its count, for an achievement measured in steps. */
function Bar({ now, goal }: { now: number; goal: number }) {
  return <span className="medal-bar"><span aria-hidden="true"><i style={{ width: `${100 * now / goal}%` }} /></span><b dir="ltr">{now}/{goal}</b></span>
}

/**
 * One achievement as a medal card: the medal, its name and condition, where the player stands (earned on a
 * date, a count toward it, an event to win, or not yet open), and its reward shown as the item itself.
 */
function MedalCard({ a, earned, t, openItem }: { a: Achievement; earned: Earned[keyof Earned]; t: (text: string) => string; openItem: (id: string) => void }) {
  const p = earned ? undefined : achievementProgress(a.id)
  const event = rewards(a).some(u => { const c = cosmeticOf(u.value); return !!c && eventLocked(c) })
  return <li className={'medal-card ' + (earned ? 'earned' : 'locked')}>
    <Medal id={a.id} earned={!!earned} size={56} />
    <strong>{t(a.title)}</strong>
    <small className="medal-detail">{t(a.detail)}</small>
    {earned ? <small className="medal-status earned">✓ {t('Earned')} <span dir="ltr">{earned}</span></small>
      : p ? <Bar now={p.now} goal={p.goal} />
      : <small className="medal-status">{t(a.soon ? 'Coming soon' : event ? 'Event reward' : 'Not yet')}</small>}
    {rewards(a).map(u => {
      const item = cosmeticOf(u.value)
      return item && <button key={u.value} className={'medal-reward ' + item.kind} onClick={() => openItem(item.id)}
        aria-label={`${t('Reward')}: ${t(u.label)} · ${t('Open in Skins')}`}>
        <span className="medal-reward-art" aria-hidden="true"><ItemPreview item={item} /></span>
        <span aria-hidden="true"><small>{t('Reward')}</small>{t(item.label)}</span>
      </button>
    })}
  </li>
}
