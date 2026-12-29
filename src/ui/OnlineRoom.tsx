import { RulingWhy } from './RulingWhy'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TouchCalls } from './TouchCalls'
import { canMove, movePublic, type Move, type Player } from '../engine'
import { recordEarned } from './achievements'
import { Coin } from './Skins'
import { GoalLine } from './goal'
import { EARN } from './shopItems'
import { refreshWallet } from './wallet'
import { Board } from './Board'
import { Symbols } from './Card'
import { translate, type Language } from './language'
import { makeProfile, saveProfile } from './QuickMatch'
import { signed, type RatingChange } from './Ratings'
import type { Command, Screen } from './session'
import { RoundAction, WaitingRoom, type SeatPlate } from './WaitingRoom'
import { useTableClass } from './Settings'
import { reducedMotion } from './motion'

const hostedRooms = !!document.querySelector('meta[name="touch-rooms"]')
export const roomsEnabled = hostedRooms || ['gilmilberg1.github.io', 'touch.gilmilberg1.workers.dev'].includes(location.hostname)
export const roomsApi = hostedRooms ? '' : 'https://touch-game-eu.onrender.com' // Frankfurt; the older Oregon service stays up as a fallback
const hex = (n:number) => Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('')
export const matchToken=()=>{const saved=localStorage.getItem('touch-match-token');if(saved && /^[a-f0-9]{64}$/.test(saved))return saved;const token=hex(32);localStorage.setItem('touch-match-token',token);return token}
type Seat = { token:string; operation:'create'|'join'|'state' }
export type Profile = {name:string;tag:string}
type Score = {wins:[number,number];draws:number}
type Update = {revision:number;self:Player;view:Screen|null;message?:string;players?:[Profile|null,Profile|null]
  round?:number;score?:Score;rematch?:[boolean,boolean];departed?:[boolean,boolean];tournament?:string
  /** The other seat is a computer player filling an event. */
  bot?:boolean
  /** A "Find a player" table: rounds change ratings; `rating` holds both after this round, once recorded. */
  rated?:boolean;rating?:[RatingChange,RatingChange]
  /** Both players' current ratings at a rated table (host first), once the server has read them. */
  standings?:[{rating:number;tier:RatingChange['tier']},{rating:number;tier:RatingChange['tier']}]
  /** While the active player has not acted yet this turn: milliseconds left to start, and turns each player let run out in a row. */
  turnClock?:{remaining:number;missed:[number,number]}
  /** When this update arrived (local clock), so the turn countdown can run between updates. */
  received?:number}
/** The time to start a turn at an online table (the server holds the real clock). */
const TURN_SECONDS = 60
/** How long the arrival holds the two names at the table before the deal. */
const ARRIVAL_MS = 1300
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
/** The address a player shares so others can watch the table. */
export const watchLink=(id:string)=>new URL('#watch='+id,location.href).href
const shareBridge=()=>(window as Window & {TouchAndroid?: {share:(url:string)=>void}}).TouchAndroid
const canShare=()=>!!shareBridge() || typeof navigator.share==='function'

export function OnlineRoom({language,picker,exit,findAnother,arriving,highlightLastMove,tournament,tableColor,preferences,customize}:{language:Language;picker:ReactNode;exit:()=>void;findAnother?:()=>void;arriving?:boolean;highlightLastMove:boolean
  /** The player's chosen table, as at a game against the computer. */
  tableColor:string
  /** The table menu's preference rows (sound, card marks, graphics) and the "Customize table" skins list, from the app. */
  preferences:ReactNode;customize:ReactNode
  /** Goes back to the private tournament this table's match belongs to. */
  tournament?:(id:string)=>void}) {
  const t = (key:string) => translate(language,key)
  const roomTable = useTableClass(tableColor)
  // The table menu (a modal dialog, as at a game against the computer).
  const [menu,setMenu] = useState<'controls'|'customize'>()
  const menuDialog = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=menuDialog.current
    if (!dialog) return
    if (menu && !dialog.open) dialog.showModal()
    else if (!menu && dialog.open) dialog.close()
  },[menu])
  const [id] = useState(()=>location.hash.match(/^#room=([a-f0-9]{32})$/)?.[1] ?? hex(16))
  const [profile,setProfile]=useState<Profile|null>(storedProfile)
  const [seat,setSeat] = useState<Seat|null>(() => {
    const saved = localStorage.getItem('touch-seat-'+id)
    return saved ? JSON.parse(saved) : location.hash || !storedProfile() ? null : {token:hex(32),operation:'create'}
  })
  // A friend opening the link sees who is waiting before taking the seat.
  const invited=!seat && !!location.hash
  const [invitation,setInvitation]=useState<{host:Profile|null;open:boolean}|'expired'|null>(null)
  const [draft,setDraft]=useState('')
  const [data,setData] = useState<Update|null>(null)
  const revision = useRef(-1)
  const [notice,setNotice] = useState('')
  const [connected,setConnected] = useState(false)
  const [busy,setBusy] = useState(false)
  const [guess,setGuess] = useState<Screen|null>(null)
  // The turn countdown on the active seat's plate ticks each second while a turn clock runs.
  const [now,setNow]=useState(Date.now())
  const ticking=!!data?.turnClock
  useEffect(()=>{ if (!ticking) return; const timer=setInterval(()=>setNow(Date.now()),1000); return ()=>clearInterval(timer) },[ticking])
  // The arrival plays when the table fills while this screen is open (or right after a quick match).
  const waited=useRef(!!arriving)
  const [arrival,setArrival]=useState<'idle'|'playing'|'done'>('idle')
  const sending = useRef(false)
  const invite = new URL('#room='+id,location.href).href
  function update(next:Update) {
    if ('view' in next && next.revision >= revision.current) {
      revision.current = next.revision
      setData({...next,received:Date.now()})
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
    if (!invited) return
    let stopped=false
    fetch(roomsApi+'/api/rooms/'+id+'/info',{cache:'no-store',signal:AbortSignal.timeout(20_000)})
      .then(async res=>{ const body=await res.json(); if (!stopped) setInvitation(res.ok ? body : 'expired') })
      .catch(()=>{ if (!stopped) setInvitation({host:null,open:true}) })
    return ()=>{stopped=true}
  },[invited,id])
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
        const first=seat!.operation
        const next=await api(initialized?'state':first,first==='state'||initialized?undefined:{profile:storedProfile()},lifecycle.signal)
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
  const view=data?.view
  useEffect(()=>{
    if (data && !view) waited.current=true
    if (view && arrival==='idle') setArrival(waited.current ? 'playing' : 'done')
  },[data,view,arrival])
  useEffect(()=>{
    if (arrival!=='playing') return
    const timer=setTimeout(()=>setArrival('done'),reducedMotion() ? 500 : ARRIVAL_MS)
    return ()=>clearTimeout(timer)
  },[arrival])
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
      setNotice(key==='TOUCH window closed' ? 'The turn already passed. Call TOUCH during your opponent’s turn.'
        : ['Board updated','Wait for your turn.','Room expired'].includes(key)?key:'Reconnecting…')
    } finally {sending.current=false;setBusy(false);setGuess(null)}
  }
  /** Asks for another round. The server keeps it idempotent, so a double tap or a refresh deals once. */
  async function rematch() {
    if (sending.current) return
    sending.current=true
    setBusy(true)
    try { update(await api('rematch',{round:data?.round ?? 1})) }
    catch(error) { setNotice(error instanceof Error && error.message==='Partner left' ? '' : 'Reconnecting…') }
    finally { sending.current=false; setBusy(false) }
  }
  function leave() {
    history.replaceState(null,'',location.pathname+location.search)
    exit()
  }
  /** Leaves a finished table: the other player is told at once, then this screen closes. */
  function depart(next:()=>void=exit) {
    void api('leave').catch(()=>{ /* Otherwise the server notices the absence after the grace period. */ })
    try { localStorage.removeItem('touch-last-room') } catch { /* optional */ }
    history.replaceState(null,'',location.pathname+location.search)
    next()
  }
  async function share() {
    try {
      const android = shareBridge()
      if (android) android.share(invite)
      else if (navigator.share) await navigator.share({title:'TOUCH',url:invite})
      else await copy()
    } catch { /* Dismissed: the copy button stays available. */ }
  }
  /** Shares this table's watch link: anyone with it sees the public board, without a seat. */
  async function inviteWatchers() {
    const link=watchLink(id)
    try {
      const android = shareBridge()
      if (android) android.share(link)
      else if (navigator.share) await navigator.share({title:'TOUCH',url:link})
      else { await navigator.clipboard.writeText(link); setNotice('Watch link copied') }
    } catch { /* Dismissed. */ }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(invite); setNotice('Link copied') } catch { setNotice('Copy this invitation link') }
  }
  function join() {
    waited.current=true
    if (!profile) { const next=makeProfile(draft); if (next) { saveProfile(next); setProfile(next) } }
    setSeat({operation:'join',token:hex(32)})
  }
  const self=data?.self ?? 0
  const other:Player=self ? 0 : 1
  const players=data?.players
  const opponent=players?.[other] ?? null
  const opponentName=opponent?.name ?? t('Partner')
  const actor=view?.proof?.challenger ?? view?.position.active
  const blocked=busy || !connected
  const dir=language==='he'?'rtl':'ltr'
  const top=<header className="entry-topbar"><button className="waiting-back" onClick={leave}>{t('‹ Home')}</button>{picker}</header>
  const plate=(p:Profile|null|undefined,waiting:string):SeatPlate=>p ? {name:p.name,tag:p.tag,state:'seated'} : {waiting,state:'empty'}
  const me=players?.[self] ?? profile

  // A friend opening an invitation: who is waiting, and one action to sit down.
  if (!seat && invited) {
    const host=invitation && invitation!=='expired' ? invitation.host : null
    const closed=invitation==='expired' || (invitation && !invitation.open)
    const title=invitation==='expired' ? t('This invitation has expired') : invitation && !invitation.open ? t('This table is already full')
      : host ? t('{name} is waiting for you at the table').replace('{name}',host.name) : t('You’re invited to the table')
    return <WaitingRoom dir={dir} top={top} eyebrow={t('PRIVATE INVITATION')} title={title}
      near={plate(profile,t('Your seat'))} far={host ? plate(host,'') : {waiting:t(invitation ? 'Your friend' : 'Connecting…'),state:'empty'}}
      notice={closed ? t('Ask your friend for a new invitation.') : t('The game begins as soon as you sit down.')}>
      {!closed && !profile && <label className="waiting-field">{t('Your name (optional)')}<input maxLength={20} value={draft} onChange={e=>setDraft(e.target.value)} autoComplete="nickname"/></label>}
      <div className="waiting-actions">
        {closed ? <RoundAction icon="home" label={t('Back to home')} onClick={leave} />
          : <RoundAction primary icon="cards" label={t('Join the game')} onClick={join} />}
      </div>
    </WaitingRoom>
  }
  // A host without a name yet: the friend will see it on the invitation.
  if (!seat) {
    const start=()=>{ const next=makeProfile(draft); if (next) { saveProfile(next); setProfile(next); setSeat({token:hex(32),operation:'create'}) } }
    return <WaitingRoom dir={dir} top={top} eyebrow={t('PRIVATE TABLE')} title={t('Choose your player name')}
      near={{waiting:t('Your seat'),state:'empty'}} far={{waiting:t('Your friend'),state:'empty'}} notice={t('Your friend will see it on the invitation.')}>
      <form onSubmit={e=>{e.preventDefault();start()}}>
        <label className="waiting-field">{t('Player name')}<input autoFocus maxLength={20} value={draft} onChange={e=>setDraft(e.target.value)} autoComplete="nickname"/></label>
        <div className="waiting-actions"><RoundAction primary icon="arrow" label={t('Open the table')} disabled={!draft.trim()} /></div>
      </form>
    </WaitingRoom>
  }
  // The host waiting for a friend, a room that expired, or the moment the other player sits down.
  if (!view || arrival!=='done') {
    const arrived=!!view
    const expired=notice==='Room expired' || notice==='Seat unavailable'
    const share_=canShare()
    return <WaitingRoom dir={dir} top={top} eyebrow={t(arrived ? 'TABLE READY' : 'PRIVATE TABLE')} arrived={arrived}
      title={expired ? t(notice) : arrived ? t('{name} sat down at the table').replace('{name}',opponentName) : data ? t('Invite a friend to your table') : t('Preparing your table…')}
      near={plate(me,t('Your seat'))} far={arrived ? {name:opponent?.name ?? t('Partner'),tag:opponent?.tag,state:'seated'} : {waiting:t('Waiting for your friend…'),state:'empty'}}
      notice={expired ? '' : arrived ? t('Dealing the cards…') : t(notice || (!connected ? (data ? 'Reconnecting…' : 'Waking the table and securing your seat.') : 'The game begins when your friend sits down.'))}>
      {expired ? <div className="waiting-actions"><RoundAction icon="home" label={t('Back to home')} onClick={leave} /></div>
        : !arrived && data && <div className="waiting-actions">
          <RoundAction primary icon={share_ ? 'share' : 'link'} label={t(share_ ? 'Invite a friend' : 'Copy invitation link')} onClick={share_ ? share : copy} />
          {share_ && <RoundAction icon="link" label={t('Copy link')} onClick={copy} />}
        </div>}
    </WaitingRoom>
  }
  const proof=view.proof
  const names=players?.map(p=>p ? `${p.name}#${p.tag}` : undefined) as [string|undefined,string|undefined]|undefined
  const end=view.end
  const standing=(who:Player)=>{ const s=data?.standings?.[who]; return s ? (s.tier ? t('Tier '+s.tier)+' · ' : '')+s.rating : undefined }
  const clock=!proof && !end && data?.turnClock && data.received ? data.turnClock : undefined
  const notes=data?.rated && data.standings ? [standing(0),standing(1)] as [string|undefined,string|undefined] : undefined
  const active=view.position.active
  const turnClock=clock ? {who:active,total:TURN_SECONDS,missed:clock.missed[active],
    seconds:Math.max(0,Math.ceil((data!.received!+clock.remaining-now)/1000))} : undefined
  return <main className={'room orientation-auto ' + roomTable}>
    {/* The same header as a game against the computer: the brand and the round table-menu icon. */}
    <Symbols/><header><div className="brand"><span aria-hidden="true">♠</span> TOUCH</div><nav>
      <button className="table-menu" aria-haspopup="dialog" aria-label={t('Table menu')} onClick={()=>setMenu('controls')}><span aria-hidden="true">⚙</span></button></nav></header>
    <dialog className={`game-dialog${menu ? ` game-dialog-${menu}` : ''}`} dir={dir} ref={menuDialog} onCancel={e=>{ e.preventDefault(); setMenu(undefined) }} aria-labelledby="online-menu-title">
      <div className="dialog-heading"><div><p className="dialog-kicker">{t(menu==='customize' ? 'Your skins' : 'Round options')}</p>
        <h2 id="online-menu-title">{t(menu==='customize' ? 'Customize table' : 'Table menu')}</h2></div>
        <button className="dialog-close" type="button" aria-label={t('Close dialog')} onClick={()=>setMenu(undefined)}>×</button></div>
      {menu==='customize' ? customize : menu==='controls' ? <div className="table-menu-body">
        <button className="menu-resume gold" onClick={()=>setMenu(undefined)}>{t('Resume game')}</button>
        <div className="settings-list table-menu-list">{preferences}</div>
        <div className="menu-options">
          <button onClick={()=>setMenu('customize')}>{t('Customize table')}</button>
          <button onClick={()=>{ setMenu(undefined); void inviteWatchers() }}>{t('Invite to watch')}</button>
          <button onClick={()=>{ setMenu(undefined); if (end) depart(); else leave() }}>{t('Leave table')}</button>
        </div></div> : null}
      {menu==='customize' && <div className="controls"><button onClick={()=>setMenu('controls')}>{t('Back')}</button></div>}
    </dialog>
    {view && view.phase !== 'proof' && <RulingWhy language={language} history={view.history} names={[names?.[0] ?? t('Opponent'), names?.[1] ?? t('Opponent')]} />}
    <Board highlightLastMove={highlightLastMove} key={data?.round ?? 1} language={language} view={guess ?? view} self={self} names={names} notes={notes} turnClock={turnClock} busy={blocked || actor!==self || !!end} send={send}/>
    {end ? <RoundEnd language={language} data={data!} self={self} opponentName={opponentName} busy={blocked}
      again={()=>void rematch()} leave={()=>depart()} findAnother={findAnother && (()=>depart(findAnother))}
      toTournament={data?.tournament && tournament ? ()=>depart(()=>tournament(data.tournament!)) : undefined}/>
    : <footer dir={dir} className={proof?'proof':''}><div className={proof ? "status" : "status turn-announcement"} role="status">
      <strong>{proof?t('TOUCH proof')+' · '+(actor===self?t('Me'):opponent?`${opponent.name}#${opponent.tag}`:t('Partner')):actor===self?t('Your turn'):`${opponent?.name || t('Partner')}${opponent ? '#'+opponent.tag : ''} · ${t('Partner’s turn')}`}</strong>
      <small>{t(!connected?'Reconnecting…':notice || (proof && actor===self ? 'Demonstrate your route, then submit.' : data?.message) || '')}</small></div>
      <div className="controls">{proof ? actor===self && <>
        <label className="baseline">{t('Before move')}{' '}
        <select aria-label={t('Disputed move')} value={proof.baseline} disabled={blocked}
          onChange={e=>send({kind:'call',baseline:Number(e.target.value)})}>
          {view.decisions.map(d=><option key={d.index} value={d.index}>{d.index+1} · {t(d.action.kind)}</option>)}</select></label>
        <button disabled={blocked} onClick={()=>send({kind:'call',baseline:proof.baseline})}>{t('Reset proof')}</button>
        <button disabled={blocked} onClick={()=>send({kind:'finish'})}>{t('Submit proof')}</button></> : <>
        {actor===self && view.phase==='drawn' && <button disabled={blocked} onClick={()=>send({kind:'play',action:{kind:'discard'}})}>{t('Discard')}</button>}
        {actor===self && view.phase!=='drawn' && !view.position.players[self].stockCount && !view.position.players[self].wasteCount &&
          <button disabled={blocked} onClick={()=>send({kind:'play',action:{kind:'pass'}})}>{t('Pass turn')}</button>}
        <button className="gold touch" disabled={blocked || self!==view.challenger || view.wrongCalls[self]>=3 || !view.decisions.length}
          onClick={()=>send({kind:'call'})}><TouchCalls left={3-view.wrongCalls[self]} />{t('Call TOUCH')}</button></>}</div></footer>}
  </main>
}

/** The end of an online round: both names stay in their seats, with the result, the score and a rematch. */
function RoundEnd({language,data,self,opponentName,busy,again,leave,findAnother,toTournament}:{language:Language;data:Update;self:Player;opponentName:string;busy:boolean
  again:()=>void;leave:()=>void;findAnother?:()=>void;toTournament?:()=>void}) {
  const t=(key:string)=>translate(language,key)
  const other:Player=self ? 0 : 1
  const end=data.view!.end!
  const score=data.score ?? {wins:[0,0],draws:0}
  const rematch=data.rematch ?? [false,false]
  const departed=data.departed ?? [false,false]
  const me=data.players?.[self]?.name ?? t('Me')
  const title=end.kind==='win' ? end.player===self ? t('You win') : t('{name} wins').replace('{name}',opponentName) : t('Round drawn')
  const named=(key:string)=>t(key).replace('{name}',opponentName)
  const rating=data.rating?.[self]
  // The rating is recorded a moment after the round; if that never comes, the line goes away.
  const [waited,setWaited]=useState(false)
  useEffect(()=>{ const timer=setTimeout(()=>setWaited(true),20_000); return ()=>clearTimeout(timer) },[data.round])
  // Reaching tier A unlocks the amethyst TOUCH button.
  useEffect(()=>{ if (rating?.tier==='A') recordEarned(['tier-a']) },[rating?.tier])
  // A round won against a real player unlocks the Aurora card back.
  useEffect(()=>{ if (end.kind==='win' && end.player===self && !data.bot) recordEarned(['online-win']) },[data.round])
  // The server pays coins for a rated round only (both players, up to a daily limit); the lobby shows the new balance.
  const won=end.kind==='win' && end.player===self
  const coins=data.tournament || data.bot || !data.rated ? 0 : won ? EARN.ratedWin : EARN.ratedOther
  useEffect(()=>{ const timer=setTimeout(()=>{ void refreshWallet() },2500); return ()=>clearTimeout(timer) },[data.round])
  const status=data.tournament ? t('The result is in the tournament.') : departed[other] ? named('{name} left the table') : rematch[self] ? t('A new deal starts when you both agree.') : rematch[other] ? named('{name} wants another round') : t(data.message || '')
  return <section className="round-end" dir={language==='he'?'rtl':'ltr'} aria-labelledby="round-end-title">
    <small>{t('ROUND')} {data.round ?? 1}</small>
    <h2 id="round-end-title">{title}</h2>
    <p className="round-score">
      <span className="screen-reader">{`${t('Score at this table')}: ${me} ${score.wins[self]}, ${opponentName} ${score.wins[other]}`}</span>
      <bdi aria-hidden="true">{me}</bdi><b aria-hidden="true">{score.wins[self]}</b><span aria-hidden="true">–</span><b aria-hidden="true">{score.wins[other]}</b><bdi aria-hidden="true">{opponentName}</bdi>
      {score.draws > 0 && <small>{score.draws} {t(score.draws===1 ? 'drawn round' : 'drawn rounds')}</small>}</p>
    {data.rated && (rating || !waited) && <p className="round-rating" aria-live="polite">{rating ? <>
      {t('Rating')} <b dir="ltr">{rating.rating}</b> <span dir="ltr" className={rating.delta>0?'up':rating.delta<0?'down':''}>{signed(rating.delta)}</span>
      {rating.tier && <small>{t('Tier '+rating.tier)}</small>}</> : t('Updating rating…')}</p>}
    {coins>0 && <p className="round-coins"><Coin />+{coins} {t('coins')}</p>}
    <GoalLine language={language} gained={coins} className="result-goal" />
    <p className="round-status" role="status">{status}</p>
    <div className="waiting-actions">
      {data.tournament ? <button className="waiting-primary" onClick={toTournament ?? leave}>{t('Back to the tournament')}</button>
      : departed[other] ? <>
        {findAnother && <button className="waiting-primary" onClick={findAnother}>{t('Find another player')}</button>}
        <button className="waiting-secondary" onClick={leave}>{t('Back to home')}</button>
      </> : <>
        <button className="waiting-primary" disabled={busy || rematch[self]} onClick={again}>
          {rematch[self] ? named('Waiting for {name}…') : rematch[other] ? t('Play again') : named('Another round with {name}?')}</button>
        <button className="waiting-secondary" onClick={leave}>{t('Leave table')}</button>
      </>}
    </div>
  </section>
}
