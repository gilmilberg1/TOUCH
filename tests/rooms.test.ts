import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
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
