import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { localStore } from '../server/store'
import { Wallet } from '../server/wallet'
import { ACHIEVEMENT_COINS, EARN, forSale, shopItem } from '../src/ui/shopItems'

const A = 'a'.repeat(64), B = 'b'.repeat(64)
const game = (n: number, extra: Record<string, unknown> = {}) => ({ id: n.toString(16).padStart(16, '0'), level: 'hard', result: 'win', ms: 120_000, ...extra })

function setup(start = Date.UTC(2026, 11, 7, 10)) {
  const db = new DatabaseSync(':memory:')
  let now = start
  const clock = () => now
  return { wallet: new Wallet(localStore(db), clock), again: () => new Wallet(localStore(db), clock), later: (ms: number) => { now += ms } }
}

describe('coin wallet', () => {
  it('opens with the welcome coins and pays a game against the computer once', async () => {
    const { wallet } = setup()
    expect((await wallet.view(A)).coins).toBe(EARN.welcome)
    expect(await wallet.earn(A, game(1))).toBe(EARN.computer.hard)
    // The game sends the same report again after losing its connection: nothing more.
    expect(await wallet.earn(A, game(1))).toBe(0)
    expect(await wallet.earn(A, game(2, { result: 'loss', level: 'expert' }))).toBe(EARN.computerLoss)
    const view = await wallet.view(A)
    expect(view.coins).toBe(EARN.welcome + EARN.computer.hard + EARN.computerLoss)
    expect(view.computerToday).toBe(2)
    expect(view.recent[0]).toMatchObject({ reason: 'computer', delta: EARN.computerLoss })
  })

  it('pays no short game, stops at the daily limit and starts again the next day', async () => {
    const { wallet, later } = setup()
    expect(await wallet.earn(A, game(1, { ms: EARN.computerMinMs - 1 }))).toBe(0)
    await expect(wallet.earn(A, { id: 'x', level: 'hard', result: 'win', ms: 60_000 })).rejects.toThrow('Invalid wallet request')
    for (let n = 0; n < EARN.computerCap; n++) await wallet.earn(A, game(100 + n))
    expect(await wallet.earn(A, game(999))).toBe(0)
    later(24 * 3600_000)
    expect(await wallet.earn(A, game(1000))).toBe(EARN.computer.hard)
  })

  it('buys only with enough coins, once, and keeps the item and balance across a restart', async () => {
    const { wallet, again } = setup()
    const silk = forSale('silk')!, photo = shopItem('table:photo')!
    await expect(wallet.buy(A, photo.id)).rejects.toThrow('Not enough coins')
    await wallet.earn(A, { achievement: 'expert-win' })
    expect(await wallet.buy(A, silk.id)).toMatchObject({ id: 'back:silk' })
    await expect(wallet.buy(A, silk.id)).rejects.toThrow('You already own this')
    await expect(wallet.buy(A, 'back:nothing')).rejects.toThrow('Invalid wallet request')
    const view = await again().view(A)
    expect(view.coins).toBe(EARN.welcome + ACHIEVEMENT_COINS['expert-win'] - silk.price)
    expect(view.owned).toEqual(['back:silk'])
    expect((await wallet.view(B)).owned).toEqual([])
  })

  it('pays an achievement once, and the first sync pays earlier achievements and keeps one item in use per kind', async () => {
    const { wallet } = setup()
    expect(await wallet.earn(A, { achievement: 'first-win' })).toBe(ACHIEVEMENT_COINS['first-win'])
    await expect(wallet.earn(A, { achievement: 'not-one' })).rejects.toThrow()
    await wallet.sync(A, { achievements: ['first-win', 'ten-wins', 'ten-wins', 'bogus'], using: ['table:photo', 'table:wood', 'back:silk', 'skin:crown', 'back:classic'] })
    let view = await wallet.view(A)
    expect(view.coins).toBe(EARN.welcome + ACHIEVEMENT_COINS['first-win'] + ACHIEVEMENT_COINS['ten-wins'])
    expect(view.owned.sort()).toEqual(['back:silk', 'skin:crown', 'table:photo'])
    // Only the first sync counts.
    await wallet.sync(A, { achievements: ['expert-win'], using: ['table:wood'] })
    view = await wallet.view(A)
    expect(view.owned).not.toContain('table:wood')
    expect(view.coins).toBe(EARN.welcome + ACHIEVEMENT_COINS['first-win'] + ACHIEVEMENT_COINS['ten-wins'])
  })

  it('credits server-side play once, with daily limits, and ignores bots', async () => {
    const { wallet } = setup()
    expect(await wallet.credit(A, 'daily', '2026-12-07', EARN.daily)).toBe(EARN.daily)
    expect(await wallet.credit(A, 'daily', '2026-12-07', EARN.daily)).toBe(0)
    expect(await wallet.credit('bot:1', 'event', 'e1', EARN.eventSeat)).toBe(0)
    for (let n = 0; n < EARN.cupCap; n++) expect(await wallet.credit(B, 'cup', 'cup' + n, EARN.cupChampion)).toBe(EARN.cupChampion)
    expect(await wallet.credit(B, 'cup', 'cup-extra', EARN.cupChampion)).toBe(0)
    expect((await wallet.view(B)).coins).toBe(EARN.welcome + EARN.cupCap * EARN.cupChampion)
  })
})
