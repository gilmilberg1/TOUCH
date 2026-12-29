import { useEffect, useState } from 'react'
import { translate, type Language } from './language'
import { openNextPack } from './packs'
import { Coin } from './Skins'
import { claimReward, myInvite, type InviteView, type TodayView } from './wallet'

/** Since 2.0.169 a game against the computer counts too (a win at Normal or above). */
const MISSION_TEXT: Record<string, string> = { daily: 'Play the daily deal', play: 'Play a game, online or against the computer', win: 'Win a game, online or against the computer' }

/**
 * The Rewards tab: a seven-day login calendar (the reward grows each day in a row; day 7 is the week's prize)
 * and three missions the server checks itself. Everything is claimed with a tap; nothing is lost by waiting
 * until the end of the day, but a missed day starts the calendar again.
 */
export function RewardsPage({ language, site, today, change, packs = 0 }: { language: Language; site: string; today: TodayView | null; change: (today: TodayView) => void; packs?: number }) {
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
  // TOUCH packs put away unopened wait here, and open one after another.
  const waitingPacks = packs > 0 && <div className="rewards-packs">
    <span className="rewards-packs-art" aria-hidden="true" />
    <div><strong>{t('Unopened TOUCH packs')}</strong><small>{packs}</small></div>
    <button className="settings-done" onClick={openNextPack}>{t('Open')}</button>
  </div>
  if (!today) return <>{waitingPacks}<p className="rewards-page today-note" role="status">{t('Rewards need a connection. Try again in a moment.')}</p></>
  const { login } = today
  return <div className="rewards-page">
      {waitingPacks}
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
      {today.week && <>
        <h3 className="progress-title">{t('Weekly goal')}</h3>
        <div className="week-goal" role="group" aria-label={t('Weekly goal')}>
          <ol className="week-days" aria-label={t('{n} of 7 days played this week').replace('{n}', String(today.week.days))}>
            {Array.from({ length: 7 }, (_, i) => <li key={i} className={(i < today.week!.days ? 'got' : '') + (i === 2 || i === 4 ? ' step' : '')} />)}
          </ol>
          <ul className="today-missions">
            {today.week.goals.map(g => {
              const ready = today.week!.days >= g.days
              return <li key={g.id} className={g.claimed ? 'claimed' : ready ? 'done' : ''}>
                <span><b>{t('Play on {n} days this week').replace('{n}', String(g.days))}</b><small><Coin /> {g.reward} · {Math.min(today.week!.days, g.days)}/{g.days}</small></span>
                {g.claimed ? <i>✓</i> : <button disabled={!ready || busy !== null} onClick={() => void claim(g.id)}>{ready ? t('Claim') : t('Not yet')}</button>}
              </li>
            })}
          </ul>
          <small className="week-note">{t('The week starts on Sunday. Shabbat and holidays do not break your streaks.')}</small>
        </div>
      </>}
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
  </div>
}
