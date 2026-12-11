import { useEffect, useState } from 'react'
import { translate, type Language } from './language'
import { Coin } from './Skins'
import { claimReward, myInvite, type InviteView, type TodayView } from './wallet'

const MISSION_TEXT: Record<string, string> = { daily: 'Play the daily deal', online: 'Play an online game', win: 'Win an online game' }

/**
 * Today's rewards: a seven-day login calendar (the reward grows each day in a row; day 7 is the week's prize)
 * and three missions the server checks itself. Everything is claimed with a tap; nothing is lost by waiting
 * until the end of the day, but a missed day starts the calendar again.
 */
export function TodaySheet({ language, site, today, change, close }: { language: Language; site: string; today: TodayView; change: (today: TodayView) => void; close: () => void }) {
  const t = (text: string) => translate(language, text)
  const [busy, setBusy] = useState<string | null>(null)
  const [gained, setGained] = useState<string | null>(null)
  const [invite, setInvite] = useState<InviteView | null>(null)
  const [shared, setShared] = useState(false)
  useEffect(() => { void myInvite().then(setInvite) }, [])
  const link = invite ? site + '?invite=' + invite.code : ''
  const share = async () => {
    const text = t('Play TOUCH with me. We both get {n} coins after your first online game.').replace('{n}', String(invite?.reward ?? ''))
    const android = (window as Window & { TouchAndroid?: { share: (url: string) => void } }).TouchAndroid
    try {
      if (android) android.share(link)
      else if (navigator.share) await navigator.share({ title: 'TOUCH', text, url: link })
      else { await navigator.clipboard.writeText(link); setShared(true) }
    } catch { /* Dismissed. */ }
  }
  const claim = async (id: string) => {
    setBusy(id)
    const reply = await claimReward(id)
    setBusy(null)
    if (!reply) { setGained(t('Request failed')); return }
    change(reply.today)
    if (reply.added) setGained('+' + reply.added)
  }
  const { login } = today
  return <div className="settings-backdrop" onClick={close}>
    <section className="settings-sheet today-sheet" role="dialog" aria-modal="true" aria-labelledby="today-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <div className="settings-sheet-heading">
        <div><small>{t('COME BACK EVERY DAY')}</small><h2 id="today-title">{t("Today's rewards")}</h2></div>
        <button aria-label={t('Close dialog')} onClick={close}>×</button>
      </div>
      <h3 className="progress-title">{t('Daily login')}</h3>
      <ol className="today-calendar" aria-label={t('Daily login')}>
        {login.rewards.map((reward, i) => {
          const n = i + 1, state = n < login.day || (n === login.day && login.claimed) ? 'got' : n === login.day ? 'now' : 'later'
          return <li key={n} className={state + (n === 7 ? ' prize' : '')} aria-current={n === login.day ? 'date' : undefined}>
            <small>{t('Day')} {n}</small><Coin /><b>{reward}</b>{state === 'got' && <i aria-hidden="true">✓</i>}
          </li>
        })}
      </ol>
      <button className="settings-done today-claim" disabled={login.claimed || busy !== null} onClick={() => void claim('login')}>
        {login.claimed ? t('Come back tomorrow') : t('Claim') + ' ' + login.rewards[login.day - 1]}</button>
      <h3 className="progress-title">{t("Today's missions")}</h3>
      <ul className="today-missions">
        {today.missions.map(m => <li key={m.id} className={m.claimed ? 'claimed' : m.done ? 'done' : ''}>
          <span><b>{t(MISSION_TEXT[m.id] ?? m.id)}</b><small><Coin /> {m.reward}</small></span>
          {m.claimed ? <i>✓</i> : <button disabled={!m.done || busy !== null} onClick={() => void claim(m.id)}>{m.done ? t('Claim') : t('Not yet')}</button>}
        </li>)}
      </ul>
      {invite && <>
        <h3 className="progress-title">{t('Invite a friend')}</h3>
        <div className="today-invite">
          <p>{t('A friend who joins with your link and plays a first online game: you both get {n} coins.').replace('{n}', String(invite.reward))}</p>
          <code dir="ltr">{link.replace(/^https:\/\//, '')}</code>
          <button className="settings-done gold" onClick={() => void share()}>{shared ? t('Link copied') : t('Share your link')}</button>
          <small>{t('Friends joined: {j} · rewarded: {p} of {l}').replace('{j}', String(invite.joined)).replace('{p}', String(invite.paid)).replace('{l}', String(invite.limit))}</small>
        </div>
      </>}
      <p className="today-note" role="status">{gained ?? t('Missions start again at midnight.')}</p>
    </section>
  </div>
}
