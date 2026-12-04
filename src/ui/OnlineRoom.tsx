import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { canMove, movePublic, type Move, type Player } from '../engine'
import { Board } from './Board'
import { Symbols } from './Card'
import { translate, type Language } from './language'
import type { Command, Screen } from './session'

const hostedRooms = !!document.querySelector('meta[name="touch-rooms"]')
export const roomsEnabled = hostedRooms || location.hostname === 'gilmilberg1.github.io'
export const roomsApi = hostedRooms ? '' : 'https://touch-game-eu.onrender.com' // Frankfurt; the older Oregon service stays up as a fallback
const hex = (n:number) => Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('')
export const matchToken=()=>{const saved=localStorage.getItem('touch-match-token');if(saved && /^[a-f0-9]{64}$/.test(saved))return saved;const token=hex(32);localStorage.setItem('touch-match-token',token);return token}
type Seat = { token:string; operation:'create'|'join'|'state' }
export type Profile = {name:string;tag:string}
type Update = {revision:number;self:Player;view:Screen|null;message?:string;players?:[Profile|null,Profile|null]}
/**
 * What the table will look like once the server accepts a placement or a discard. Both use only
 * public cards, so the player sees the card land at once instead of after a round trip.
 * Draws reveal a hidden card and wait for the server.
 */
export function predict(view:Screen,command:Command):Screen|undefined {
  if (command.kind!=='play' || view.proof || view.phase==='ended') return
  const {position}=view, active=position.active
  const move:Move|undefined=command.action.kind==='move' ? command.action.move
    : command.action.kind==='discard' && position.players[active].drawn!==null ? {from:{kind:'drawn',player:active},to:{kind:'waste',player:active}} : undefined
  if (!move || (command.action.kind==='move' && !canMove(position,move))) return
  const next=movePublic(position,move).position
  const settled=move.from.kind==='drawn' ? {...next,phase:'preDraw' as const} : next
  return {...view,position:settled,phase:settled.phase}
}
export const storedProfile=():Profile|null=>{try{return JSON.parse(localStorage.getItem('touch-profile') || 'null')}catch{return null}}

export function OnlineRoom({language,picker,exit}:{language:Language;picker:ReactNode;exit:()=>void}) {
  const t = (key:string) => translate(language,key)
  const [id] = useState(()=>location.hash.match(/^#room=([a-f0-9]{32})$/)?.[1] ?? hex(16))
  const [seat,setSeat] = useState<Seat|null>(() => {
    const saved = localStorage.getItem('touch-seat-'+id)
    return saved ? JSON.parse(saved) : location.hash ? null : {token:hex(32),operation:'create'}
  })
  const [data,setData] = useState<Update|null>(null)
  const revision = useRef(-1)
  const [notice,setNotice] = useState('')
  const [connected,setConnected] = useState(false)
  const [busy,setBusy] = useState(false)
  const [guess,setGuess] = useState<Screen|null>(null)
  const sending = useRef(false)
  const invite = new URL('#room='+id,location.href).href
  function update(next:Update) {
    if ('view' in next && next.revision >= revision.current) {
      revision.current = next.revision
      setData(next)
    }
  }
  async function api(op:string, payload?:object, lifecycle?:AbortSignal) {
    const get = op === 'state'
    const timeout=AbortSignal.timeout(get?25_000:9000)
    const res = await fetch(roomsApi+'/api/rooms/'+id+'/'+op+(get?'?wait=1&since='+revision.current:''), {
      method:get?'GET':'POST',headers:{Authorization:'Bearer '+seat!.token,'Content-Type':'application/json'},
      body:get ? undefined : JSON.stringify(payload ?? {}),signal:lifecycle && typeof AbortSignal.any==='function'?AbortSignal.any([lifecycle,timeout]):timeout,cache:'no-store'
    })
    const result = await res.json()
    if (!res.ok) throw new Error(result.error || 'Room service unavailable')
    return result as Update & {waitSupported?:boolean}
  }
  useEffect(()=>{
    if (!seat) return
    localStorage.setItem('touch-seat-'+id,JSON.stringify(seat))
    history.replaceState(null,'','#room='+id)
    let stopped=false, initialized=false
    const lifecycle=new AbortController()
    let timer:ReturnType<typeof setTimeout>
    async function poll() {
      let delay=1500
      try {
        const next=await api(initialized?'state':seat!.operation,undefined,lifecycle.signal)
        delay=next.waitSupported?0:650
        if (stopped) return
        initialized=true
        if (seat!.operation!=='state') localStorage.setItem('touch-seat-'+id,JSON.stringify({...seat,operation:'state'}))
        localStorage.setItem('touch-last-room',id)
        update(next)
        setConnected(true)
      } catch(error) {
        if (stopped) return
        const key=error instanceof Error ? error.message : ''
        if (key==='Seat unavailable' || key==='Room expired') {
          if (key==='Room expired') {
            setData(null)
            localStorage.removeItem('touch-last-room')
            localStorage.removeItem('touch-seat-'+id)
          }
          setConnected(false)
          setNotice(key)
          return
        }
        setConnected(false)
      }
      timer=setTimeout(poll,delay)
    }
    void poll()
    return ()=>{stopped=true;lifecycle.abort();clearTimeout(timer)}
  },[seat,id])
  async function send(command:Command) {
    const current=data?.view
    if (sending.current || !connected || !current) return
    // The board is public, so an impossible placement is refused here at once, as the server would.
    if (command.kind==='play' && command.action.kind==='move' && !current.proof && !canMove(current.position,command.action.move)) {
      setNotice('That move cannot be made.')
      return
    }
    sending.current=true
    setBusy(true)
    setGuess(predict(current,command) ?? null)
    try {
      const next=await api('command',{revision:revision.current,command})
      update(next)
      setNotice(next.message || '')
    } catch(error) {
      const key=error instanceof Error ? error.message : ''
      setNotice(['Board updated','Wait for your turn.','Room expired'].includes(key)?key:'Reconnecting…')
    } finally {sending.current=false;setBusy(false);setGuess(null)}
  }
  function leave() {
    history.replaceState(null,'',location.pathname+location.search)
    exit()
  }
  async function share() {
    try {
      const android = (window as Window & {TouchAndroid?: {share:(url:string)=>void}}).TouchAndroid
      if (android) android.share(invite)
      else if (navigator.share) await navigator.share({title:'TOUCH',url:invite})
      else {await navigator.clipboard.writeText(invite);setNotice('Link copied')}
    } catch { /* The selectable invitation remains available. */ }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(invite); setNotice('Link copied') } catch { setNotice('Copy this invitation link') }
  }
  const view=data?.view, self=data?.self ?? 0
  const opponent=data?.players?.[self ? 0 : 1]
  const actor=view?.proof?.challenger ?? view?.position.active
  const blocked=busy || !connected
  const dir=language==='he'?'rtl':'ltr'
  if (!view || view.end) return <main className="online-lobby invite-lobby" dir={dir}>
    <header className="entry-topbar"><div className="entry-brand"><span>♠</span> TOUCH</div>{picker}</header>
    <div className="invite-table" aria-hidden="true"><i/><i/><span>♠</span><i/><i/></div>
    <section className="invite-panel">
      <div className="invite-status-dot" data-connected={connected}/>
      <small>{t(!seat?'PRIVATE INVITATION':view?.end?'ROUND COMPLETE':'PRIVATE TABLE')}</small>
      <h1>{t(notice==='Room expired' ? notice : view?.end ? view.end.kind==='win' ? view.end.player===self?'You win':'Partner wins':'Round drawn' : !seat?'You’re invited to the table':data?'Your table is ready':'Preparing your table…')}</h1>
      <p>{t(view?.end ? data?.message || '' : !seat?'Join your friend at the shared TOUCH table.':data&&!view?'Send the invitation. The game begins when your partner joins.':'Waking the table and securing your seat.')}</p>
      {!seat && <button className="invite-primary" onClick={()=>setSeat({operation:'join',token:hex(32)})}>{t('Join the table')}</button>}
      {data && !view && <div className="invite-actions"><button className="invite-primary" onClick={share}>{t('Share invitation')}</button><button className="invite-secondary" onClick={copy}>{t('Copy link')}</button></div>}
      <p className="invite-notice" role="status">{t(notice || (seat&&!connected?'Reconnecting…':data&&!view?'Waiting for partner':''))}</p>
      <button className="invite-leave" onClick={leave}>{t('Back to home')}</button>
    </section>
  </main>
  const proof=view.proof
  return <main className="room orientation-auto table-emerald">
    <Symbols/><header><div className="brand">♠ TOUCH</div>{picker}<nav><button onClick={leave}>{t('Menu')}</button></nav></header>
    <Board language={language} view={guess ?? view} self={self} names={data?.players?.map(p=>p ? `${p.name}#${p.tag}` : undefined) as [string|undefined,string|undefined]|undefined} busy={blocked || actor!==self} send={send}/>
    <footer dir={dir} className={proof?'proof':''}><div className="status" role="status">
      <strong>{proof?t('TOUCH proof')+' · '+(actor===self?t('Me'):opponent?`${opponent.name}#${opponent.tag}`:t('Partner')):actor===self?t('Your turn'):`${opponent?.name || t('Partner')}${opponent ? '#'+opponent.tag : ''} · ${t('Partner’s turn')}`}</strong>
      <small>{t(!connected?'Reconnecting…':notice || data?.message || '')}</small></div>
      <div className="controls">{proof ? actor===self && <>
        <select aria-label={t('Disputed move')} value={proof.baseline} disabled={blocked}
          onChange={e=>send({kind:'call',baseline:Number(e.target.value)})}>
          {view.decisions.map(d=><option key={d.index} value={d.index}>{d.index+1} · {t(d.action.kind)}</option>)}</select>
        <button disabled={blocked} onClick={()=>send({kind:'call',baseline:proof.baseline})}>{t('Reset proof')}</button>
        <button disabled={blocked} onClick={()=>send({kind:'finish'})}>{t('Submit proof')}</button></> : <>
        {actor===self && view.phase==='drawn' && <button disabled={blocked} onClick={()=>send({kind:'play',action:{kind:'discard'}})}>{t('Discard')}</button>}
        {actor===self && view.phase!=='drawn' && !view.position.players[self].stockCount && !view.position.players[self].wasteCount &&
          <button disabled={blocked} onClick={()=>send({kind:'play',action:{kind:'pass'}})}>{t('Pass turn')}</button>}
        <button className="gold touch" disabled={blocked || self!==view.challenger || view.wrongCalls[self]>=3}
          onClick={()=>send({kind:'call'})}>{t('Call TOUCH')}</button></>}</div></footer></main>
}

export function Matchmaking({language,picker,matched,exit}:{language:Language;picker:ReactNode;matched:()=>void;exit:()=>void}) {
  const t=(key:string)=>translate(language,key)
  const [token]=useState(matchToken)
  const [profile,setProfile]=useState<Profile|null>(()=>storedProfile())
  const [draft,setDraft]=useState('')
  const [notice,setNotice]=useState('Looking for another player…')
  useEffect(()=>{
    if (!profile) return
    let stopped=false,timer:ReturnType<typeof setTimeout>
    async function find() {
      try {
        const response=await fetch(roomsApi+'/api/matchmaking',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({profile}),signal:AbortSignal.timeout(9000),cache:'no-store'})
        const result=await response.json() as {room?:string|null;operation?:'create'|'join';error?:string}
        if (!response.ok) throw new Error(result.error)
        if (stopped) return
        if (result.room && result.operation) {
          localStorage.setItem('touch-seat-'+result.room,JSON.stringify({token,operation:result.operation}))
          history.replaceState(null,'','#room='+result.room)
          matched()
          return
        }
        setNotice('Looking for another player…')
      } catch { if (!stopped) setNotice('Reconnecting…') }
      timer=setTimeout(find,1200)
    }
    void find()
    return()=>{stopped=true;clearTimeout(timer)}
  },[token,matched,profile])
  function saveProfile(event:FormEvent) {
    event.preventDefault()
    const name=draft.normalize('NFKC').trim()
    if (!name) return
    const next={name:Array.from(name).slice(0,20).join(''),tag:Math.floor(1000+Math.random()*9000).toString()}
    localStorage.setItem('touch-profile',JSON.stringify(next))
    setProfile(next)
  }
  return <main className="online-lobby invite-lobby" dir={language==='he'?'rtl':'ltr'}>
    <header className="entry-topbar"><div className="entry-brand"><span>♠</span> TOUCH</div>{picker}</header>
    <div className="invite-table matchmaking-table" aria-hidden="true"><i/><i/><span>♠</span><i/><i/></div>
    <section className="invite-panel"><div className={'invite-status-dot'+(profile?' searching':'')}/><small>{t('QUICK MATCH')}</small><h1>{t(profile?'Finding a player':'Choose your player name')}</h1>
      {profile ? <><p className="player-identity">{profile.name}<b>#{profile.tag}</b></p><p>{t('Keep this screen open. The match starts automatically when another player joins.')}</p>
      <p className="invite-notice" role="status">{t(notice)}</p></> : <form className="profile-form" onSubmit={saveProfile}><label>{t('Player name')}<input autoFocus maxLength={20} value={draft} onChange={e=>setDraft(e.target.value)} autoComplete="nickname"/></label><button className="invite-primary" disabled={!draft.trim()}>{t('Start searching')}</button></form>}
      <button className="invite-leave" onClick={exit}>{t('Cancel')}</button>
    </section>
  </main>
}
