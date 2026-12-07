import { translate, type Language } from './language'
import { clock } from './DailyBoard'
import { liveStreak, loadDaily, loadStats, today } from './progress'
import { achievements, available, loadAchievements, rewards, unlockedBy } from './achievements'
import { Back } from './Card'
import { cardBacks, type CardBack } from './Settings'
import { RatingPanel } from './Ratings'
import { Coin } from './Shop'
import { forSale } from './shopItems'

const levels = ['easy', 'normal', 'hard', 'expert'] as const

/** The last 35 local dates, oldest first, ending today. */
function weeks(end = new Date()) {
  return Array.from({ length: 35 }, (_, i) => today(new Date(end.getFullYear(), end.getMonth(), end.getDate() - 34 + i)))
}

/** "My progress": the online rating (from the server), then the daily-deal calendar, records per level and achievements, stored on this device. */
export function ProgressSheet({ language, close, online, cardBack, equip }: { language: Language; close: () => void; online?: boolean
  cardBack?: CardBack; equip?: (back: CardBack) => void }) {
  const t = (text: string) => translate(language, text)
  const daily = loadDaily(), stats = loadStats(), earned = loadAchievements(), now = today()
  const owned = cardBacks.map(([value]) => value).filter(value => available(value, earned))
  return <div className="settings-backdrop" onClick={close}>
    <section className="settings-sheet progress-sheet" role="dialog" aria-modal="true" aria-labelledby="progress-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <div className="settings-sheet-heading">
        <div><small>{t('ON THIS DEVICE')}</small><h2 id="progress-title">{t('My progress')}</h2></div>
        <button aria-label={t('Close dialog')} onClick={close}>×</button>
      </div>
      {online && <RatingPanel language={language} />}
      <h3 className="progress-title">{t('Daily deal')}<small>{t('Day streak')} <b>{liveStreak(daily)}</b> · {t('Best')} <b>{daily.bestStreak}</b></small></h3>
      <ol className="progress-calendar" aria-label={t('Daily deals of the last five weeks')}>
        {weeks().map(date => {
          const result = daily.results[date]
          const state = result ? (result.won ? 'won' : 'lost') : 'open'
          return <li key={date} className={`day-${state}${date === now ? ' today' : ''}`}
            aria-label={`${date}: ${t(state === 'won' ? 'Won' : state === 'lost' ? 'Lost' : 'Not played')}`}>
            {result?.won ? '✓' : Number(date.slice(8))}
          </li>
        })}
      </ol>
      <h3 className="progress-title">{t('Records')}</h3>
      <table className="progress-records">
        <thead><tr><th>{t('Level')}</th><th>{t('Wins')}</th><th>{t('Games')}</th><th>{t('Best time')}</th><th>{t('Best streak')}</th></tr></thead>
        <tbody>{levels.map(level => {
          const r = stats[level]
          return <tr key={level}><th>{t(level[0].toUpperCase() + level.slice(1))}</th><td>{r?.wins ?? 0}</td><td>{r?.played ?? 0}</td>
            <td>{r?.bestTime != null ? clock(r.bestTime) : '–'}</td><td>{r?.bestStreak ?? 0}</td></tr>
        })}</tbody>
      </table>
      <h3 className="progress-title">{t('Card backs')}<small dir="ltr"><b>{owned.length}</b> / {cardBacks.length}</small></h3>
      <ul className="progress-backs">
        {cardBacks.map(([value, label]) => {
          const mine = owned.includes(value), by = unlockedBy(value), sale = forSale(value)
          return <li key={value} className={(mine ? 'owned' : 'locked') + (cardBack === value ? ' current' : '')}>
            <button disabled={!mine || !equip} aria-pressed={cardBack === value} onClick={() => equip?.(value)}
              aria-label={mine ? t(label) : `${t(label)} · ${t('Locked')}: ${by ? t(by.detail) : sale ? `${sale.price} ${t('coins')}` : ''}`}>
              <Back player={0} design={value} />{!mine && <span className="progress-lock" aria-hidden="true">🔒</span>}
              {cardBack === value && <span className="progress-in-use" aria-hidden="true">{t('In use')}</span>}
            </button>
            <strong>{t(label)}</strong>{!mine && (by ? <small>{t(by.title)}</small> : sale && <small className="progress-price"><Coin />{sale.price}</small>)}
          </li>
        })}
      </ul>
      <h3 className="progress-title">{t('Achievements')}<small dir="ltr"><b>{Object.keys(earned).length}</b> / {achievements.length}</small></h3>
      <ul className="progress-achievements">
        {achievements.map(a => <li key={a.id} className={earned[a.id] ? 'earned' : 'locked'}>
          <span className="achievement-seal" aria-hidden="true">{earned[a.id] ? '★' : '🔒'}</span>
          <div><strong>{t(a.title)}</strong><small>{t(a.detail)}</small>
            {rewards(a).map(u => <small key={u.value} className="achievement-reward">{earned[a.id] ? '✓ ' : '🎁 '}{t('Reward')}: {t(u.label)}</small>)}</div>
        </li>)}
      </ul>
      <button className="settings-done" onClick={close}>{t('Done')}</button>
    </section>
  </div>
}
