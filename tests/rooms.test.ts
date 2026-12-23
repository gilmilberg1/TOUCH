import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import { Rooms } from '../server/rooms'
import { createGame, listMoves, publicPosition, type GameState } from '../src/engine'

describe('private rooms', () => {
  const id='a'.repeat(32), host='1'.repeat(64),guest='2'.repeat(64)
  function setup() {
    const db = new DatabaseSync(':memory:')
    const rooms = new Rooms(db,()=>createGame(3))
    expect(rooms.request(id,host,'create',{},-1).view).toBeNull()
    const start=rooms.request(id,guest,'join',{},-1)
    return {db,rooms,start}
  }
  it('stops a round with no result when Shabbat begins for a player in Israel, and only then',()=>{
    vi.useFakeTimers()
    try {
      // Friday 25 December: Shabbat begins in Jerusalem at 16:01 (14:01 UTC); online play closes half an hour before.
      vi.setSystemTime(new Date('2026-12-25T13:30:00Z'))
      const {rooms}=setup()
      expect(()=>rooms.request(id,host,'rest',{},-1)).toThrow('Online play is open')
      vi.advanceTimersByTime(80_000)
      rooms.request(id,guest,'state',{},-1)
      rooms.request(id,host,'state',{},-1)
      vi.advanceTimersByTime(80_000)
      const stopped=rooms.request(id,host,'rest',{},-1)
      expect(stopped.view?.end).toEqual({kind:'draw'})
      expect(stopped.message).toBe('Stopped for Shabbat · no result')
    } finally { vi.useRealTimers() }
  })
  it('allows reconnect before 90s, awards the present player at timeout and releases after their exit',()=>{
    vi.useFakeTimers()
    try {
      const {rooms,db}=setup()
      vi.advanceTimersByTime(89_999)
      expect(rooms.request(id,guest,'state',{},1)).toEqual({revision:1})
      rooms.request(id,host,'state',{},1)
      vi.advanceTimersByTime(80_000)
      rooms.request(id,guest,'state',{},1)
      vi.advanceTimersByTime(10_000)
      expect(rooms.request(id,host,'state',{},1).view?.end).toEqual({kind:'win',player:1})
      rooms.request(id,guest,'state',{},1)
      vi.advanceTimersByTime(89_999)
      rooms.request(id,host,'state',{},2)
      vi.advanceTimersByTime(1)
      rooms.sweep()
      expect(db.prepare('SELECT id FROM rooms').get()).toBeUndefined()
    } finally {vi.useRealTimers()}
  })
  it('coalesces unchanged authenticated polls and persists the latest heartbeat',()=>{
    vi.useFakeTimers()
    try {
      const {rooms,db}=setup()
      const changes=()=>db.prepare('SELECT total_changes() AS n').get()?.n
      const before=changes()
      for(let i=0;i<8;i++) {
        vi.advanceTimersByTime(650)
        expect(rooms.request(id,guest,'state',{},1)).toEqual({revision:1})
      }
      expect(changes()).toBe(before)
      expect(()=>rooms.request(id,'3'.repeat(64),'state',{},1)).toThrow('Seat unavailable')
      rooms.sweep()
      expect(db.prepare('SELECT guestSeen FROM rooms WHERE id=?').get(id)?.guestSeen).toBe(Date.now())
    } finally {vi.useRealTimers()}
  })
  it('assigns two stable seats and never serves the concealed position',()=>{
    const {rooms,start}=setup()
    expect(start.self).toBe(1)
    const {turnClock:_, ...again}=rooms.request(id,guest,'join',{},-1)
    expect(again).toEqual({...start,turnClock:undefined})
    expect(rooms.request(id,host,'create',{},-1).self).toBe(0)
    expect(()=>rooms.request(id,'3'.repeat(64),'join',{},-1)).toThrow('Seat unavailable')
    expect(()=>rooms.request(id,'3'.repeat(64),'state',{},-1)).toThrow('Seat unavailable')
    expect(JSON.stringify(start)).not.toMatch(/"stock":|"before":|"seed":|"snapshot":/)
    expect(rooms.request(id,host,'state',{},1)).toEqual({revision:1})
  })
  it('passes the turn after a minute without an action, and three missed turns in a row lose the round',()=>{
    vi.useFakeTimers()
    try {
      const {rooms,start}=setup()
      const first=start.view!.position.active
      const seat=(p:number)=>p===0?host:guest
      const wait=(ms:number)=>{ vi.advanceTimersByTime(ms); rooms.request(id,host,'state',{},-1); rooms.request(id,guest,'state',{},-1); rooms.sweep() }
      expect(start.turnClock).toEqual({remaining:60_000,missed:[0,0]})
      wait(59_000)
      expect(rooms.request(id,host,'state',{},-1).view!.position.active).toBe(first)
      wait(1_000)
      let now=rooms.request(id,host,'state',{},-1)
      expect(now.view!.position.active).toBe(1-first)
      expect(now.message).toBe('Time ran out: the turn passed')
      expect(now.turnClock).toEqual({remaining:60_000,missed:first===0?[1,0]:[0,1]})
      // Both keep letting their turns run out: the first player's third miss in a row loses the round.
      for (const missed of [[1,1],[2,1],[2,2]]) {
        wait(60_000)
        expect(rooms.request(id,host,'state',{},-1).turnClock?.missed).toEqual(first===0?missed:[missed[1],missed[0]])
      }
      wait(60_000)
      now=rooms.request(id,host,'state',{},-1)
      expect(now.view!.end).toEqual({kind:'win',player:1-first})
      expect(now.message).toBe('Three turns ran out in a row: technical win')
      expect(now.score?.wins[1-first]).toBe(1)
      expect(now.turnClock).toBeUndefined()
    } finally {vi.useRealTimers()}
  })
  it('stops the turn clock once the active player acts',()=>{
    const {rooms,start}=setup()
    const actor=start.view!.position.active===0?host:guest
    const move=listMoves(start.view!.position)[0]
    const acted=rooms.request(id,actor,'command',{revision:1,command:{kind:'play',action:move?{kind:'move',move}:{kind:'draw'}}},-1)
    expect(acted.turnClock).toBeUndefined()
  })
  it('serializes competing actions and restores a proof after server restart',()=>{
    const {db,rooms,start}=setup()
    const actor=start.view!.position.active===0?host:guest, other=actor===host?guest:host
    const move=listMoves(publicPosition(createGame(3).position))[0]
    const command={kind:'play',action:move?{kind:'move',move}:{kind:'draw'}}
    const body={revision:1,command}
    expect(()=>rooms.request(id,other,'command',body,-1)).toThrow('Wait for your turn')
    expect(()=>rooms.request(id,actor,'command',{revision:1,command:{kind:'prove',move:{}}},-1)).toThrow('Invalid')
    expect(rooms.request(id,actor,'command',body,-1).revision).toBe(2)
    expect(()=>rooms.request(id,actor,'command',body,-1)).toThrow('Board updated')
    expect(()=>rooms.request(id,actor,'command',{revision:2,command:{kind:'call'}},-1)).toThrow('TOUCH window closed')
    // A call sent before the caller saw the opponent's latest placement still opens the proof.
    const proof=rooms.request(id,other,'command',{revision:1,command:{kind:'call'}},-1)
    expect(proof.view!.proof).toBeTruthy()
    const restored=new Rooms(db)
    expect(restored.request(id,other,'state',{},-1).view).toEqual(proof.view)
    expect(()=>restored.request(id,actor,'command',{revision:3,command:{kind:'finish'}},-1)).toThrow('Wait for your turn')
    const ended=restored.request(id,other,'command',{revision:3,command:{kind:'finish'}},-1)
    expect(ended.view!.proof).toBeUndefined()
    expect(ended.revision).toBe(4)
  })
})

describe('random matchmaking',()=>{
  it('pairs two players into one authoritative room and keeps their seats stable',()=>{
    const rooms=new Rooms(new DatabaseSync(':memory:'),()=>createGame(3))
    const first='4'.repeat(64),second='5'.repeat(64)
    expect(rooms.match(first,{profile:{name:'Gil',tag:'4821'}})).toEqual({room:null})
    const guest=rooms.match(second,{profile:{name:'Dana',tag:'7314'}})
    expect(guest.operation).toBe('join')
    expect(guest.room).toMatch(/^[a-f0-9]{32}$/)
    expect(rooms.match(first)).toEqual({room:guest.room,operation:'create'})
    const hostState=rooms.request(guest.room!,first,'state',{},-1)
    expect(hostState.self).toBe(0)
    expect(hostState.players).toEqual([{name:'Gil',tag:'4821'},{name:'Dana',tag:'7314'}])
    expect(rooms.request(guest.room!,second,'state',{},-1).self).toBe(1)
    expect(rooms.match(second,{profile:{name:'Dana',tag:'7314'}})).toEqual(guest)
    expect(()=>rooms.match('8'.repeat(64),{profile:{name:'',tag:'1234'}})).toThrow('Invalid player name')
  })
  it('does not match a player with an abandoned search',()=>{
    let now=1_000
    const realNow=Date.now
    Date.now=()=>now
    try {
      const rooms=new Rooms(new DatabaseSync(':memory:'),()=>createGame(3))
      expect(rooms.match('6'.repeat(64))).toEqual({room:null})
      now+=4_001
      expect(rooms.match('7'.repeat(64))).toEqual({room:null})
    } finally { Date.now=realNow }
  })
  it('never pairs a new token with an abandoned search from the same player identity',()=>{
    const rooms=new Rooms(new DatabaseSync(':memory:'),()=>createGame(3))
    const profile={name:'Gil',tag:'8837'}
    expect(rooms.match('9'.repeat(64),{profile})).toEqual({room:null})
    expect(rooms.match('a'.repeat(64),{profile})).toEqual({room:null})
    expect(rooms.match('b'.repeat(64),{profile:{name:'Dana',tag:'1042'}}).operation).toBe('join')
  })
})

describe('matchmaking with invitations',()=>{
  const gil={name:'Gil',tag:'4821'}, dana={name:'Dana',tag:'7314'}, noa={name:'Noa',tag:'1042'}
  const a='c'.repeat(64), b='d'.repeat(64), c='e'.repeat(64)
  const search=(rooms:Rooms,token:string,profile:object)=>rooms.match(token,{profile,confirm:true})
  function clock() {
    let now=10_000
    const real=Date.now
    Date.now=()=>now
    return {advance:(ms:number)=>{now+=ms},restore:()=>{Date.now=real}}
  }
  it('deals one room only after both players accept, however often they ask',()=>{
    const rooms=new Rooms(new DatabaseSync(':memory:'),()=>createGame(3))
    expect(search(rooms,a,gil)).toEqual({status:'searching',room:null})
    const offer=search(rooms,b,dana)
    expect(offer.status).toBe('offer')
    expect(offer.offer).toMatchObject({opponent:gil,accepted:false,opponentAccepted:false})
    const id=offer.offer!.id
    expect(search(rooms,a,gil).offer).toMatchObject({id,opponent:dana})
    expect(rooms.match(a,{confirm:true,action:'accept',offer:id}).offer).toMatchObject({accepted:true,opponentAccepted:false})
    expect(rooms.match(a,{confirm:true,action:'accept',offer:id}).status).toBe('offer')
    expect(search(rooms,b,dana).offer).toMatchObject({accepted:false,opponentAccepted:true})
    const guest=rooms.match(b,{confirm:true,action:'accept',offer:id})
    expect(guest).toMatchObject({status:'matched',operation:'join'})
    // Repeated accepts and searches return the same room; nobody is dealt a second one.
    expect(rooms.match(b,{confirm:true,action:'accept',offer:id})).toEqual(guest)
    expect(search(rooms,a,gil)).toEqual({status:'matched',room:guest.room,operation:'create'})
    const host=rooms.request(guest.room!,a,'create',{},-1)
    expect(host.self).toBe(0)
    expect(host.players).toEqual([gil,dana])
    expect(rooms.request(guest.room!,b,'join',{},-1).self).toBe(1)
    // Searching again on purpose after that table starts a fresh search instead of returning the old room.
    expect(rooms.match(a,{profile:gil,confirm:true,restart:true})).toEqual({status:'searching',room:null})
    expect(rooms.match(b,{profile:dana,confirm:true,restart:true}).status).toBe('offer')
  })
  it('lets anyone watch a matched table without a seat, lists it as live, and keeps friend tables private',()=>{
    const db=new DatabaseSync(':memory:')
    const rooms=new Rooms(db,()=>createGame(3))
    search(rooms,a,gil)
    const id=search(rooms,b,dana).offer!.id
    rooms.match(a,{confirm:true,action:'accept',offer:id})
    const room=rooms.match(b,{confirm:true,action:'accept',offer:id}).room!
    rooms.request(room,a,'create',{},-1)
    rooms.request(room,b,'join',{},-1)
    const friend='f'.repeat(32)
    rooms.request(friend,'3'.repeat(64),'create',{},-1)
    rooms.request(friend,'4'.repeat(64),'join',{},-1)
    expect(rooms.live().games.map(g=>g.id)).toEqual([room])
    expect(rooms.live().games[0].players).toEqual([gil,dana])
    const expires=()=>db.prepare('SELECT expires FROM rooms WHERE id=?').get(room)?.expires
    const before=expires()
    const seen=rooms.watch(room,-1)
    expect(seen.self).toBeUndefined()
    expect(seen.players).toEqual([gil,dana])
    expect(seen.view!.position.players).toHaveLength(2)
    expect(JSON.stringify(seen)).not.toMatch(/"stock":|"before":|"seed":|"snapshot":/)
    expect(rooms.watch(room,seen.revision)).toEqual({revision:seen.revision})
    // Watching keeps no seat alive and opens none.
    expect(expires()).toBe(before)
    expect(()=>rooms.watch('0'.repeat(32),-1)).toThrow('Room expired')
  })
  it('sends the other player back to searching after a decline, and the decliner stops',()=>{
    const rooms=new Rooms(new DatabaseSync(':memory:'),()=>createGame(3))
    search(rooms,a,gil)
    const id=search(rooms,b,dana).offer!.id
    rooms.match(a,{confirm:true,action:'accept',offer:id})
    expect(rooms.match(b,{confirm:true,action:'decline',offer:id})).toEqual({status:'stopped',room:null})
    expect(search(rooms,b,dana)).toEqual({status:'stopped',room:null})
    expect(search(rooms,a,gil)).toEqual({status:'searching',room:null,notice:'declined',from:dana})
    expect(search(rooms,a,gil)).toEqual({status:'searching',room:null})
    // An answer to the dissolved offer changes nothing.
    expect(rooms.match(a,{confirm:true,action:'accept',offer:id})).toEqual({status:'searching',room:null})
    expect(search(rooms,c,noa).offer).toMatchObject({opponent:gil})
  })
  it('stops whoever did not answer in time and keeps the other searching',()=>{
    const time=clock()
    try {
      const rooms=new Rooms(new DatabaseSync(':memory:'),()=>createGame(3))
      search(rooms,a,gil)
      const id=search(rooms,b,dana).offer!.id
      rooms.match(a,{confirm:true,action:'accept',offer:id})
      for (let i=0;i<9;i++) { time.advance(3_000); search(rooms,a,gil); search(rooms,b,dana) }
      time.advance(3_500)
      expect(search(rooms,a,gil)).toEqual({status:'searching',room:null,notice:'expired',from:dana})
      expect(rooms.match(b,{confirm:true,action:'accept',offer:id})).toEqual({status:'stopped',room:null})
      // Its heartbeat does not slip back into the queue; searching again on purpose does.
      expect(search(rooms,b,dana)).toEqual({status:'stopped',room:null})
      expect(search(rooms,a,gil)).toEqual({status:'searching',room:null})
      expect(rooms.match(b,{profile:dana,confirm:true,restart:true}).offer?.opponent).toEqual(gil)
    } finally { time.restore() }
  })
  it('tells the remaining player when the other one disappears during an invitation',()=>{
    const time=clock()
    try {
      const rooms=new Rooms(new DatabaseSync(':memory:'),()=>createGame(3))
      search(rooms,a,gil)
      search(rooms,b,dana)
      time.advance(2_500); search(rooms,a,gil)
      time.advance(2_000)
      expect(search(rooms,a,gil)).toEqual({status:'searching',room:null,notice:'left',from:dana})
    } finally { time.restore() }
  })
  it('never duplicates or pairs a search with itself after cancelling and searching again',()=>{
    const rooms=new Rooms(new DatabaseSync(':memory:'),()=>createGame(3))
    search(rooms,a,gil)
    expect(rooms.match(a,{confirm:true,action:'cancel'})).toEqual({status:'cancelled',room:null})
    for (let i=0;i<3;i++) {
      expect(search(rooms,a,gil)).toEqual({status:'searching',room:null})
      rooms.match(a,{confirm:true,action:'cancel'})
    }
    expect(search(rooms,a,gil)).toEqual({status:'searching',room:null})
    const offer=search(rooms,b,dana)
    expect(offer.offer?.opponent).toEqual(gil)
    // Cancelling inside an offer releases the other player at once.
    rooms.match(b,{confirm:true,action:'cancel'})
    expect(search(rooms,a,gil)).toEqual({status:'searching',room:null,notice:'left',from:dana})
    expect(search(rooms,c,noa).offer?.opponent).toEqual(gil)
  })
})

describe('another round at the same table',()=>{
  const id='f'.repeat(32), host='1'.repeat(64), guest='2'.repeat(64)
  // Player 0 wins by moving the last reserve card, an ace, to a foundation.
  const nearWin=():GameState=>({
    position:{players:[{reserve:[0],stock:[],waste:[],drawn:null},{reserve:[57],stock:[58],waste:[],drawn:null}],
      tableau:[[3],[16],[29],[42],[7],[20],[33],[46]],foundations:Array.from({length:8},()=>[]),active:0,phase:'preDraw'},
    history:[],wrongCalls:[0,0],turnStart:0,boundaries:{},repeatLimit:null,
  })
  const win={kind:'play',action:{kind:'move',move:{from:{kind:'reserve',player:0},to:{kind:'foundation',index:0}}}}
  function table() {
    const rooms=new Rooms(new DatabaseSync(':memory:'),nearWin)
    rooms.request(id,host,'create',{profile:{name:'Gil',tag:'4821'}},-1)
    rooms.request(id,guest,'join',{profile:{name:'Dana',tag:'7314'}},-1)
    return rooms
  }
  const play=(rooms:Rooms)=>{
    const now=rooms.request(id,host,'state',{},-1)
    return rooms.request(id,host,'command',{revision:now.revision,command:win},-1)
  }
  it('counts each round once and deals one new round only when both agree',()=>{
    const rooms=table()
    const ended=play(rooms)
    expect(ended.view?.end).toEqual({kind:'win',player:0})
    expect(ended.score).toEqual({wins:[1,0],draws:0})
    expect(()=>play(rooms)).toThrow('Wait for your turn.')
    expect(rooms.request(id,guest,'state',{},-1).score).toEqual({wins:[1,0],draws:0})
    const asked=rooms.request(id,host,'rematch',{round:1},-1)
    expect(asked.rematch).toEqual([true,false])
    // A double tap or a refresh repeats the request without changing anything.
    expect(rooms.request(id,host,'rematch',{round:1},-1).revision).toBe(asked.revision)
    const next=rooms.request(id,guest,'rematch',{round:1},-1)
    expect(next).toMatchObject({round:2,rematch:[false,false],score:{wins:[1,0],draws:0}})
    expect(next.view?.end).toBeUndefined()
    // Late answers for the first round cannot deal again.
    expect(rooms.request(id,guest,'rematch',{round:1},-1).revision).toBe(next.revision)
    expect(rooms.request(id,host,'rematch',{round:1},-1).revision).toBe(next.revision)
    expect(()=>rooms.request(id,host,'rematch',{round:2},-1)).toThrow('No round to repeat')
    expect(play(rooms).score).toEqual({wins:[2,0],draws:0})
    expect(rooms.request(id,host,'state',{},-1).players).toEqual([{name:'Gil',tag:'4821'},{name:'Dana',tag:'7314'}])
  })
  it('reports a partner who leaves, by choice or by not coming back',()=>{
    const rooms=table()
    play(rooms)
    expect(()=>rooms.request(id,guest,'leave',{},-1)).not.toThrow()
    const left=rooms.request(id,host,'state',{},-1)
    expect(left.departed).toEqual([false,true])
    expect(()=>rooms.request(id,host,'rematch',{round:1},-1)).toThrow('Partner left')
    let now=Date.now()
    const real=Date.now
    Date.now=()=>now
    try {
      const other=table()
      play(other)
      now+=60_000
      other.request(id,host,'state',{},-1)
      now+=31_000
      const stayed=other.request(id,host,'state',{},-1)
      expect(stayed.departed).toEqual([false,true])
      expect(other.request(id,host,'state',{},-1).revision).toBe(stayed.revision)
    } finally { Date.now=real }
  })
  it('does not let a player leave in the middle of a round',()=>{
    const rooms=table()
    expect(()=>rooms.request(id,guest,'leave',{},-1)).toThrow('Finish the round first')
  })
  it('shows the host name on an invitation link before the friend sits down',()=>{
    const rooms=new Rooms(new DatabaseSync(':memory:'),nearWin)
    rooms.request(id,host,'create',{profile:{name:'Gil',tag:'4821'}},-1)
    expect(rooms.info(id)).toEqual({host:{name:'Gil',tag:'4821'},open:true})
    rooms.request(id,guest,'join',{},-1)
    expect(rooms.info(id)).toEqual({host:{name:'Gil',tag:'4821'},open:false})
    expect(()=>rooms.info('0'.repeat(32))).toThrow('Room expired')
  })
})

describe('bots at a table', () => {
  it('plays only on its own turn and keeps playing until the turn passes back', async () => {
    const { createHash } = await import('node:crypto')
    const token = '7'.repeat(64), digest = createHash('sha256').update(token).digest('hex')
    for (const order of ['bot-first', 'human-first'] as const) {
      const rooms = new Rooms(new DatabaseSync(':memory:'), () => createGame(3))
      rooms.botPause = { turn: [5, 10], step: 1 }
      const seats: [string, string] = order === 'bot-first' ? ['bot:e:0', digest] : [digest, 'bot:e:0']
      const human = order === 'bot-first' ? 1 : 0
      const id = rooms.open(seats, [{ name: 'Maya', tag: '1111' }, { name: 'Gil', tag: '2222' }], 'f'.repeat(32))
      const look = () => rooms.request(id, token, 'state', {}, -1)
      const first = look()
      expect(first.bot).toBe(true)
      // Wait until it is the human's turn (or the round ended): the bot never moves on the human's turn.
      for (let i = 0; i < 400 && first.view && look().view!.position.active !== human && !look().view!.end; i++) await new Promise(r => setTimeout(r, 5))
      const mine = look()
      if (mine.view?.end) continue
      expect(mine.view!.position.active).toBe(human)
      if (first.view!.position.active !== human) expect(mine.revision).toBeGreaterThan(first.revision)
      await new Promise(r => setTimeout(r, 60))
      expect(look().revision).toBe(mine.revision)
    }
  })
})
