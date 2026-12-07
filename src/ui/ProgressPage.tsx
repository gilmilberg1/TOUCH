import { useState } from 'react'
import { translate, type Language } from './language'
import { clock } from './DailyBoard'
import { loadStats, totals } from './progress'
import { achievements, loadAchievements, loadCorrectCalls, rewards } from './achievements'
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
      <button className="shop-back progress-more" onClick={() => setSection('achievements')}>{t('See all achievements')}</button>
    </>}
    {section === 'achievements' && <ul className="progress-achievements">
      {[...achievements].sort((a, b) => Number(!!earned[b.id]) - Number(!!earned[a.id])).map(a => <li key={a.id} className={earned[a.id] ? 'earned' : 'locked'}>
        <span className="achievement-seal" aria-hidden="true">{earned[a.id] ? '★' : '🔒'}</span>
        <div><strong>{t(a.title)}</strong><small>{t(a.detail)}</small>
          {earned[a.id] && <small className="achievement-date">{t('Earned')} {earned[a.id]}</small>}</div>
        {rewards(a).map(u => {
          const item = cosmeticOf(u.value)
          return item && <button key={u.value} className="achievement-reward-item" onClick={() => openItem(item.id)}
            aria-label={`${t('Reward')}: ${t(u.label)} · ${t('Open in Skins')}`}><ItemPreview item={item} /></button>
        })}
      </li>)}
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
