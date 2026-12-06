import { DatabaseSync } from 'node:sqlite'
import { expect, test } from 'vitest'
import { ClubEvents, clubDeal } from '../server/club-event'
import { cards, fixture, personal } from './fixtures'
const human = '1'.repeat(64), other = '2'.repeat(64)
test('public heat: registration deadline, reserved seat, server-scored final and one champion', () => {
  const db = new DatabaseSync(':memory:')
  let now = 100
  const event = new ClubEvents(db, () => now, () => fixture({ players:[personal({reserve:[0]}), personal({reserve:[52]})] }))
  const { starts } = event.handle(human)
  expect(event.handle(human, starts, 'join').joined).toBe(true)
  expect(() => event.handle(other, starts, 'join')).toThrow('Seat unavailable')
  now = starts
  expect(() => event.handle(other, starts, 'join')).toThrow('Registration closed')
  expect(event.handle(other, starts).phase).toBe('closed')
  expect(event.handle(human, starts).phase).toBe('semis')
  now += 8000
  const final = event.handle(human, starts)
  expect(final.board).toBeDefined()
  const play = { revision:final.revision, command:{kind:'play',action:{kind:'move',move:{from:{kind:'reserve',player:0},to:{kind:'foundation',index:0}}}} }
  expect(() => event.handle(other, starts, 'play', play)).toThrow()
  expect(() => event.handle(human, starts, 'play', {...play, revision:0})).toThrow('Board updated')
  expect(event.handle(human, starts, 'play', play).winner).toBe('player')
  expect(new ClubEvents(db, () => now).handle(human, starts).winner).toBe('player')
  expect(() => event.handle(human, starts, 'play', play)).toThrow('Final unavailable')
  db.close()
})
test('bot wins a legal final move and the exhibition deal contains all 104 cards', () => {
  expect(cards(clubDeal())).toEqual(Array.from({length:104},(_,i)=>i))
  const db = new DatabaseSync(':memory:')
  let now = 100
  const event = new ClubEvents(db, () => now, () => fixture({active:1, players:[personal({reserve:[1]}),personal({reserve:[52]})]}))
  const { starts } = event.handle(human)
  event.handle(human, starts, 'join')
  now = starts + 8500
  const { revision } = event.handle(human, starts)
  now += 500
  expect(event.handle(human, starts, 'bot', { revision }).winner).toBe('bot')
  db.close()
})
