import { useEffect } from 'react'
import { loadAchievements } from './achievements'
import { cosmetic } from './cosmetics'
import { translate, type Language } from './language'
import { ACHIEVEMENT_COINS, EARN } from './shopItems'
import { Coin } from './Skins'
import { refreshWallet, useWallet } from './wallet'

export { Coin }
const REASONS: Record<string, string> = {
  welcome: 'Welcome gift', computer: 'Game vs computer', achievement: 'Achievement', daily: 'Daily deal', rated: 'Rated game',
  friend: 'Win with a friend', event: 'Event', 'event-champion': 'Event champion', champion: 'Event champion', cup: 'Tournament champion', buy: 'Bought', grant: 'From TOUCH', login: 'Daily login', mission: 'Daily mission', week: 'Weekly goal', invite: 'Friend invited',
}

/**
 * The wallet: the balance, how coins are earned and the latest entries. The items coins buy are in Skins,
 * one tap away.
 */
export function WalletSheet({ language, close, browse }: { language: Language; close: () => void; browse: () => void }) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  useEffect(() => { void refreshWallet(Object.keys(loadAchievements())) }, [])
  const coins = wallet.coins
  return <div className="settings-backdrop" onClick={close}>
    <section className="settings-sheet shop-sheet" role="dialog" aria-modal="true" aria-labelledby="wallet-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <div className="settings-sheet-heading">
        <div><small>{t('COIN WALLET')}</small><h2 id="wallet-title">{t('Wallet')}</h2></div>
        <button aria-label={t('Close dialog')} onClick={close}>×</button>
      </div>
      <div className="shop-balance">
        <Coin big />
        <div><small>{t('Your coins')}</small><b data-testid="wallet-coins">{coins ?? '–'}</b></div>
        {coins === null && <p>{t('Connect to the internet to see your coins.')}</p>}
      </div>
      <ul className="wallet-special">
        <li className="champion">
          <Coin kind="champion" big />
          <div><small>{t('Champion coins')}</small><b data-testid="wallet-champion">{coins === null ? '–' : wallet.champion}</b>
            <p>{t('One for each official event you win. Buys items marked with it.')}</p></div>
        </li>
        {/* No play gives an Ace coin yet, so it shows only to a player who has one. */}
        {wallet.ace > 0 && <li className="ace">
          <Coin kind="ace" big />
          <div><small>{t('Ace coins')}</small><b data-testid="wallet-ace">{wallet.ace}</b>
            <p>{t('For very special cards.')}</p></div>
        </li>}
      </ul>
      <button className="settings-done wallet-browse" onClick={browse}>{t('Open the store')}</button>
      <h3 className="progress-title">{t('How to earn coins')}</h3>
      <ul className="shop-earn-list">
        <li><span>{t('Win a rated game')}</span><b>{EARN.ratedWin}</b></li>
        <li><span>{t('Play a rated game')}</span><b>{EARN.ratedOther}</b></li>
        <li><span>{t('Win the daily deal')}</span><b>{EARN.dailyWin}</b></li>
        <li><span>{t('Play in an event')}</span><b>{EARN.eventSeat}</b></li>
        <li><span>{t('Win an event')}</span><b>{EARN.eventChampion}</b></li>
        <li><span>{t('Beat the Expert computer')}</span><b>{EARN.computer.expert}</b></li>
        <li><span>{t('Earn an achievement')}</span><b dir="ltr">{Math.min(...Object.values(ACHIEVEMENT_COINS))}–{Math.max(...Object.values(ACHIEVEMENT_COINS))}</b></li>
      </ul>
      <small className="shop-earn-note">{t('Rated games pay up to {n} a day. Games with a friend and private tournaments pay nothing.').replace('{n}', String(EARN.ratedCap))}</small>
      <h3 className="progress-title">{t('Recent')}</h3>
      {wallet.recent.length ? <ul className="shop-recent">{wallet.recent.map(e => {
        const item = e.reason === 'buy' ? cosmetic(e.ref) : undefined
        return <li key={e.reason + e.ref}><span>{t(REASONS[e.reason] ?? e.reason)}{item && <> · {t(item.label)}</>}</span>
          <b dir="ltr" className={e.delta < 0 ? 'spent' : ''}>{e.delta > 0 ? '+' : ''}{e.delta}<Coin kind={e.currency} /></b></li>
      })}</ul> : <p className="skins-empty">{t(coins === null ? 'Your entries show once you are online.' : 'No entries yet.')}</p>}
    </section>
  </div>
}
