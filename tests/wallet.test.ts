import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { localStore } from '../server/store'
import { Wallet } from '../server/wallet'
import { ACHIEVEMENT_COINS, EARN, forSale, shopItem, shopItems, type ShopItem } from '../src/ui/shopItems'

const A = 'a'.repeat(64), B = 'b'.repeat(64)
const game = (n: number, extra: Record<string, unknown> = {}) => ({ id: n.toString(16).padStart(16, '0'), level: 'expert', result: 'win', ms: 120_000, ...extra })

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
    expect(EARN.welcome).toBe(50)
    expect(await wallet.earn(A, game(1))).toBe(EARN.computer.expert)
    expect(EARN.computer.expert).toBe(10)
    // The game sends the same report again after losing its connection: nothing more.
    expect(await wallet.earn(A, game(1))).toBe(0)
    // Every level pays a win, less on easier levels; a loss adds nothing.
    expect(await wallet.earn(A, game(2, { level: 'hard' }))).toBe(EARN.computer.hard)
    expect(await wallet.earn(A, game(3, { result: 'loss' }))).toBe(0)
    const view = await wallet.view(A)
    expect(view.coins).toBe(EARN.welcome + EARN.computer.expert + EARN.computer.hard)
    expect(view.computerToday).toBe(2)
    expect(view.recent[0]).toMatchObject({ reason: 'computer', delta: EARN.computer.hard })
  })

  it('pays no short game, stops at the daily limit and starts again the next day', async () => {
    const { wallet, later } = setup()
    expect(await wallet.earn(A, game(1, { ms: EARN.computerMinMs - 1 }))).toBe(0)
    await expect(wallet.earn(A, { id: 'x', level: 'hard', result: 'win', ms: 60_000 })).rejects.toThrow('Invalid wallet request')
    for (let n = 0; n < EARN.computerCap; n++) await wallet.earn(A, game(100 + n))
    expect(await wallet.earn(A, game(999))).toBe(0)
    later(24 * 3600_000)
    expect(await wallet.earn(A, game(1000))).toBe(EARN.computer.expert)
  })

  it('buys only with enough coins, once, and keeps the item and balance across a restart', async () => {
    const { wallet, again } = setup()
    const silk = forSale('silk')!, photo = shopItem('table:photo')!
    await expect(wallet.buy(A, photo.id)).rejects.toThrow('Not enough coins')
    for (const id of ['expert-win', 'tier-a', 'midnight-cup', 'sapphire-cup', 'ivory-classic', 'tournament-champion']) await wallet.earn(A, { achievement: id })
    expect(await wallet.buy(A, silk.id)).toMatchObject({ id: 'back:silk' })
    await expect(wallet.buy(A, silk.id)).rejects.toThrow('You already own this')
    await expect(wallet.buy(A, 'back:nothing')).rejects.toThrow('Invalid wallet request')
    const view = await again().view(A)
    expect(view.coins).toBe(EARN.welcome + 25 + 5 * 50 - silk.price)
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

  it('credits server-side play once, with a daily limit on rated games, and ignores bots', async () => {
    const { wallet } = setup()
    expect(await wallet.credit(A, 'daily', '2026-12-07', EARN.dailyWin)).toBe(EARN.dailyWin)
    expect(await wallet.credit(A, 'daily', '2026-12-07', EARN.dailyWin)).toBe(0)
    expect(await wallet.credit('bot:1', 'event', 'e1', EARN.eventSeat)).toBe(0)
    for (let n = 0; n < EARN.ratedCap; n++) expect(await wallet.credit(B, 'rated', 'r' + n, EARN.ratedWin)).toBe(EARN.ratedWin)
    expect(await wallet.credit(B, 'rated', 'r-extra', EARN.ratedWin)).toBe(0)
    expect((await wallet.view(B)).coins).toBe(EARN.welcome + EARN.ratedCap * EARN.ratedWin)
  })

  it('lets the owner grant and deduct coins, never below zero, and reports coin statistics', async () => {
    const { wallet } = setup()
    expect(await wallet.grant(A, 500, 'Prize')).toEqual({ coins: EARN.welcome + 500, moved: 500 })
    await wallet.buy(A, 'back:silk')
    expect(await wallet.grant(A, -10_000, 'Abuse')).toEqual({ coins: 0, moved: -(EARN.welcome + 500 - 300) })
    const card = await wallet.card(A)
    expect(card).toMatchObject({ coins: 0, owned: [{ item: 'back:silk', how: 'bought' }] })
    expect(card!.recent[0]).toMatchObject({ reason: 'grant', note: 'Abuse' })
    expect(await wallet.card(B)).toBeNull()
    const stats = await wallet.stats('2026-01-01')
    expect(stats.items).toEqual([{ item: 'back:silk', count: 1 }])
    expect(stats.days[0]).toMatchObject({ day: '2026-12-07', earned: EARN.welcome + 500, spent: 300, sold: 1 })
    expect(stats).toMatchObject({ wallets: 1, balance: 0 })
  })

  it('keeps Champion and Ace coins apart from coins, pays a champion coin once per event, and buys in the item\'s own coin', async () => {
    const { wallet } = setup()
    expect(await wallet.view(A)).toMatchObject({ coins: EARN.welcome, champion: 0, ace: 0 })
    expect(await wallet.credit(A, 'champion', 'event-1', EARN.championCoin, 'champion')).toBe(1)
    expect(await wallet.credit(A, 'champion', 'event-1', EARN.championCoin, 'champion')).toBe(0)
    expect(await wallet.grant(A, 2, 'Test', 'ace')).toEqual({ coins: 2, moved: 2, currency: 'ace' })
    const view = await wallet.view(A)
    expect(view).toMatchObject({ coins: EARN.welcome, champion: 1, ace: 2 })
    expect(view.recent.find(e => e.reason === 'champion')).toMatchObject({ currency: 'champion', delta: 1 })
    // A champion item: a short balance is refused, and paying takes champion coins only.
    const special: ShopItem = { id: 'back:test-champion', kind: 'back', value: 'test-champion', price: 2, currency: 'champion' }
    ;(shopItems as ShopItem[]).push(special)
    try {
      await expect(wallet.buy(A, special.id)).rejects.toThrow('Not enough Champion coins')
      await wallet.credit(A, 'champion', 'event-2', 1, 'champion')
      await wallet.buy(A, special.id)
      expect(await wallet.view(A)).toMatchObject({ coins: EARN.welcome, champion: 0, ace: 2, owned: [special.id] })
    } finally { (shopItems as ShopItem[]).splice(shopItems.indexOf(special), 1) }
    // Coin statistics count everyday coins only.
    const stats = await wallet.stats('2026-01-01')
    expect(stats.days[0]).toMatchObject({ earned: EARN.welcome, spent: 0, sold: 0 })
    expect(stats.sources.map(s => s.reason)).toEqual(['welcome'])
  })

  it('opens a wallet made before the special coins with both at zero', async () => {
    const db = new DatabaseSync(':memory:')
    db.exec('CREATE TABLE wallets (digest TEXT PRIMARY KEY, coins INTEGER NOT NULL, earned INTEGER NOT NULL, spent INTEGER NOT NULL, migrated INTEGER NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)')
    db.exec('CREATE TABLE ledger (digest TEXT NOT NULL, reason TEXT NOT NULL, ref TEXT NOT NULL, delta INTEGER NOT NULL, source TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL, note TEXT, PRIMARY KEY (digest, reason, ref))')
    db.prepare('INSERT INTO wallets VALUES (?,?,?,?,?,?,?)').run(A, 70, 70, 0, 1, 1, 1)
    db.prepare('INSERT INTO ledger VALUES (?,?,?,?,?,?,?,?)').run(A, 'welcome', 'welcome', 70, 'play', '2026-12-01', 1, null)
    const view = await new Wallet(localStore(db)).view(A)
    expect(view).toMatchObject({ coins: 70, champion: 0, ace: 0 })
    expect(view.recent[0].currency).toBeUndefined()
  })
})
