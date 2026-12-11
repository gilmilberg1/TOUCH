import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { Rooms } from '../server/rooms'
import { createGame } from '../src/engine'

describe('tables survive a restart', () => {
  it('saves the live tables and restores them on a server with an empty disk, where play goes on', () => {
    const id = 'a'.repeat(32), host = '1'.repeat(64), guest = '2'.repeat(64)
    const before = new Rooms(new DatabaseSync(':memory:'), () => createGame(3))
    before.request(id, host, 'create', {}, -1)
    const start = before.request(id, guest, 'join', {}, -1)
    // Through the durable store as JSON, as on shutdown.
    const saved = JSON.parse(JSON.stringify(before.saveLive())) as Record<string, unknown>[]
    expect(saved).toHaveLength(1)
    const after = new Rooms(new DatabaseSync(':memory:'), () => createGame(99))
    expect(after.restoreLive(saved)).toBe(1)
    // Restoring twice adds nothing; an expired table is skipped.
    expect(after.restoreLive(saved)).toBe(0)
    expect(after.restoreLive([{ ...saved[0], id: 'b'.repeat(32), expires: Date.now() - 1 }])).toBe(0)
    const view = after.request(id, guest, 'state', {}, -1).view
    expect(view).toEqual(start.view)
  })
})
