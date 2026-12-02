import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import { Rooms } from '../server/rooms'
import { createGame, listMoves, publicPosition } from '../src/engine'

describe('private rooms', () => {
  const id='a'.repeat(32), host='1'.repeat(64),guest='2'.repeat(64)
  function setup() {
    const db = new DatabaseSync(':memory:')
    const rooms = new Rooms(db,()=>createGame(3))
    expect(rooms.request(id,host,'create',{},-1).view).toBeNull()
    const start=rooms.request(id,guest,'join',{},-1)
    return {db,rooms,start}
  }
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
    expect(rooms.request(id,guest,'join',{},-1)).toEqual(start)
    expect(rooms.request(id,host,'create',{},-1).self).toBe(0)
    expect(()=>rooms.request(id,'3'.repeat(64),'join',{},-1)).toThrow('Seat unavailable')
    expect(()=>rooms.request(id,'3'.repeat(64),'state',{},-1)).toThrow('Seat unavailable')
    expect(JSON.stringify(start)).not.toMatch(/"stock":|"before":|"seed":|"snapshot":/)
    expect(rooms.request(id,host,'state',{},1)).toEqual({revision:1})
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
    expect(()=>rooms.request(id,other,'command',{revision:1,command:{kind:'call'}},-1)).toThrow('Board updated')
    const proof=rooms.request(id,other,'command',{revision:2,command:{kind:'call'}},-1)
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
