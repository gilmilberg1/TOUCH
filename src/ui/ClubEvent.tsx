import { useEffect, useRef, useState } from 'react'
import type { ClubEventView } from '../../server/club-event'
import { Board } from './Board'
import { Back, Symbols } from './Card'
import { matchToken, roomsApi } from './OnlineRoom'
import { recordEarned } from './achievements'
import { translate, type Language } from './language'
import type { Command } from './session'

const LAST = 'touch-midnight-heat'
export function ClubEvent({ language, table, close, equip }: { language: Language; table: string; close: () => void; equip: () => void }) {
  const he = language === 'he'
  const say = (en: string, heb: string) => he ? heb : en
  const t = (value: string) => translate(language, value)
  const [data, setData] = useState<ClubEventView>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [wearing, setWearing] = useState(false)
  const lock = useRef(false)
  const mounted = useRef(true)
  const heat = useRef(Number(location.hash.match(/&heat=(\d+)/)?.[1] || localStorage.getItem(LAST)) || undefined)
  const [clock, setClock] = useState(Date.now())
  const offset = useRef(0)

  async function request(op?: 'join' | 'play' | 'bot', command?: Command) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      const path = roomsApi + '/api/club-event' + (heat.current ? '/' + heat.current : '')
      const headers = { Authorization: 'Bearer ' + matchToken(), 'Content-Type': 'application/json' }
      const get = () => fetch(path, { headers, cache: 'no-store', signal: AbortSignal.timeout(20000) })
      let res = op ? await fetch(path + '/' + op, { method: 'POST', headers, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ revision: data?.revision, command }) }) : await get()
      if (res.status === 409) res = await get()
      if (!res.ok) throw new Error()
      const next: ClubEventView = await res.json()
      if (!mounted.current) return
      offset.current = next.now - Date.now()
      setClock(next.now)
      heat.current = next.starts
      history.replaceState(null, '', '#event=midnight&heat=' + next.starts)
      if (next.joined) localStorage.setItem(LAST, String(next.starts))
      if (next.winner === 'player') recordEarned(['midnight-cup'])
      setError('')
      setData(next)
    } catch {
      if (mounted.current) setError(say('Could not reach the event. Try again.', 'החיבור לאירוע נכשל. אפשר לנסות שוב.'))
    } finally { lock.current = false; if (mounted.current) setBusy(false) }
  }
  useEffect(() => {
    mounted.current = true
    void request()
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    if (!data || (data.phase !== 'registration' && data.phase !== 'semis')) return
    const timer = setInterval(() => setClock(Date.now() + offset.current), 250)
    return () => clearInterval(timer)
  }, [data?.phase])
  useEffect(() => {
    if (!data || busy || error) return
    const deadline = data.phase === 'semis' ? data.starts + 8000 : data.starts
    if ((data.phase === 'registration' || data.phase === 'semis') && clock >= deadline) void request()
    if (data.phase !== 'final') return
    const bot = data.board?.position.active === 1 && !data.board.proof
    const timer = setTimeout(() => void request(bot ? 'bot' : undefined), bot ? 1300 : 20000)
    return () => clearTimeout(timer)
  }, [data, busy, error, clock])
  const board = data?.board
  const retry = error && <p role="alert">{error} <button onClick={() => void request()}>{say('Retry','נסה שוב')}</button></p>
  const home = <button onClick={close}>{say('Lobby','לובי')}</button>
  if (data?.phase === 'final' && board) {
    const send = (command: Command) => void request('play', command)
    return <main className={'room orientation-auto ' + table}><Symbols/>
      <header><div className="brand">♠ TOUCH</div><strong>{say('Midnight Cup · Final','גביע חצות · גמר')}</strong>{home}</header>
      <Board language={language} view={board} send={send} names={[t('Me'), data.opponent + ' · ' + t('Bot')]}
        busy={busy || (!board.proof && board.position.active !== 0)} />
      <footer className={board.proof ? 'proof' : ''} dir={he ? 'rtl' : 'ltr'}>
        {retry || (data.message && <small role="status">{t(data.message)}</small>)}
        <div className="controls">
          {board.proof ? <>
            <select aria-label={t('Disputed move')} value={board.proof.baseline} disabled={busy}
              onChange={e=>send({kind:'call',baseline:Number(e.target.value)})}>{board.decisions.map(d=><option key={d.index} value={d.index}>{d.index+1}</option>)}</select>
            <button disabled={busy} onClick={()=>send({kind:'call',baseline:board.proof!.baseline})}>{t('Reset proof')}</button>
            <button disabled={busy} onClick={()=>send({kind:'finish'})}>{t('Submit proof')}</button></> : <>
            {board.position.active === 0 && board.phase === 'drawn' && <button disabled={busy} onClick={()=>send({kind:'play',action:{kind:'discard'}})}>{t('Discard')}</button>}
            {board.position.active === 0 && board.phase === 'preDraw' && !board.position.players[0].stockCount && !board.position.players[0].wasteCount &&
              <button disabled={busy} onClick={()=>send({kind:'play',action:{kind:'pass'}})}>{t('Pass turn')}</button>}
            <button className="gold touch" disabled={busy || board.challenger !== 0 || !board.decisions.length || board.wrongCalls[0]>=3} onClick={()=>send({kind:'call'})}>{t('Call TOUCH')}</button></>}
        </div>
      </footer></main>
  }
  const won = data?.winner === 'player'
  const nextHeat = () => { localStorage.removeItem(LAST); heat.current = undefined; void request() }
  return <main className="club-event" dir={he ? 'rtl' : 'ltr'}><Symbols/><header><span>♠ TOUCH</span>{home}</header>
    <section><small>{say('PUBLIC EVENT · BOT EXHIBITION','אירוע פתוח · טורניר הדגמה עם בוטים')}</small>
      <h1>{say('Midnight Cup','גביע חצות')}</h1>
      <div className={'event-pack' + (won ? ' opened' : '')} aria-hidden="true"><Back player={0}/><Back player={0}/><Back player={0}/></div>
      {data?.phase === 'registration' && <>
        <h2>{data.joined ? say('Your seat is reserved','המקום שלך שמור') : say('Registration','הרשמה')}</h2>
        <p>{say('One player and three bots. The semifinals are simulated. Play the final yourself to win the Midnight Laurel deck.',
          'שחקן אחד ושלושה בוטים. חצאי הגמר מדומים. בגמר משחקים מול הבוט על חפיסת זר חצות.')}</p>
        <p>{say('Short final: both decks start with tens on the foundations. Finish within one hour.', 'גמר מקוצר: בכל ערימות היסוד כבר מונח עשר. לרשותך שעה לסיים.')}</p>
        <p>{say('Starts at ','שעת פתיחה ')}<b>{new Date(data.starts).toLocaleTimeString(language,{hour:'2-digit', minute:'2-digit'})}</b> · {Math.max(0,Math.ceil((data.starts-clock)/1000))} {say('seconds','שניות')}</p>
        {!data.joined && <button className="gold" disabled={busy || data.full || clock>=data.starts} onClick={()=>void request('join')}>{data.full ? say('Heat full','המקצה מלא') : say('Reserve my seat','הרשמה לאירוע')}</button>}
      </>}
      {data?.phase === 'semis' && <><h2>{say('Semifinals','חצי הגמר')}</h2><p>{say('You vs Ember (bot)','אתה מול אמבר (בוט)')} · {clock-data.starts >= 2500 ? say('You advance','עלית לגמר') : say('Simulating…','בהדמיה…')}</p>
        <p>Onyx × Jade · {say('Bots','בוטים')} · {clock-data.starts >= 5000 ? data.opponent + ' ✓' : '…'}</p></>}
      {data?.phase === 'closed' && <h2>{say('Registration has closed','ההרשמה נסגרה')}</h2>}
      {data?.phase === 'finished' && <><h2>{won ? say('You won the Midnight Cup','זכית בגביע חצות') : data.opponent + say(' (bot) wins',' (בוט) ניצח')}</h2>
        {won && <><p>{say('Midnight Laurel deck unlocked','חפיסת זר חצות נפתחה עבורך')}</p><button className="gold" disabled={wearing} onClick={()=>{equip();setWearing(true)}}>{wearing ? say('Equipped','החפיסה נבחרה') : say('Use this deck','בחר בחפיסה')}</button></>}</>}
      {(data?.phase === 'closed' || data?.phase === 'finished') && <button disabled={busy} onClick={nextHeat}>{say('Next event','לאירוע הבא')}</button>}
      {!data && !error && <p>{say('Opening event…','פותח אירוע…')}</p>}{retry}
    </section></main>
}
