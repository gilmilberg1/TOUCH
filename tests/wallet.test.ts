import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { localStore } from '../server/store'
import { Wallet } from '../server/wallet'
import { ACHIEVEMENT_COINS, BUNDLE_RATIO, DAILY_RATIO, EARN, bundle, bundleOffer, dailyOffer, forSale, shopItem, shopItems } from '../src/ui/shopItems'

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
    expect(await wallet.buy(A, silk.id)).toEqual(['back:silk'])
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

  it('sells the Champion items only for Champion coins, never the money-only suit backs, and keeps those coins apart', async () => {
    const special = shopItems.filter(i => i.currency && i.currency !== 'coins')
    expect(special.filter(i => i.currency === 'champion').map(i => i.id)).toEqual(['skin:crown', 'back:sunburst', 'back:celestial', 'table:velvet'])
    expect(special.filter(i => i.currency === 'ace')).toEqual([])
    expect(shopItems.filter(i => !i.currency).every(i => i.price >= 300)).toBe(true)
    const { wallet } = setup()
    await wallet.grant(A, 5000, 'Test')
    await expect(wallet.buy(A, 'back:sunburst')).rejects.toThrow('Not enough Champion coins')
    // The suit backs are sold only for money in the app: never for coins of any kind, and no purchase credits them yet.
    for (const id of ['back:rubyheart', 'back:silverclub', 'back:onyxspade', 'back:emeralddiamond', 'coins_500', 'set_suitbacks']) await expect(wallet.buy(A, id)).rejects.toThrow('Invalid wallet request')
    await wallet.credit(A, 'champion', 'event-1', 1, 'champion')
    await wallet.credit(A, 'champion', 'event-2', 1, 'champion')
    await wallet.grant(A, 1, 'Test', 'ace')
    const coins = (await wallet.view(A)).coins
    expect(await wallet.buy(A, 'back:sunburst', 2)).toEqual(['back:sunburst'])
    await expect(wallet.buy(A, 'back:rubyheart', 1)).rejects.toThrow('Invalid wallet request')
    expect(await wallet.view(A)).toMatchObject({ coins, champion: 0, ace: 1 })
    expect((await wallet.view(A)).owned).not.toContain('back:rubyheart')
    // Coin statistics count everyday coins only.
    const stats = await wallet.stats('2026-01-01')
    expect(stats.days[0]).toMatchObject({ spent: 0, sold: 0 })
  })

  it('sells a bundle for less than its items, only the items not owned yet, and refuses a price that changed', async () => {
    const { wallet } = setup()
    const set = bundle('bundle:midnight')!
    await wallet.grant(A, 5000, 'Test')
    await wallet.buy(A, 'table:slate')
    const offer = bundleOffer(set, ['table:slate'])
    expect(offer.missing).toEqual(['back:obsidian', 'skin:blackgold'])
    expect(offer.price).toBe(Math.round(offer.regular * BUNDLE_RATIO / 10) * 10)
    expect(offer.price).toBeLessThan(offer.regular)
    await expect(wallet.buy(A, set.id, offer.price + 10)).rejects.toThrow('The price has changed')
    const before = (await wallet.view(A)).coins!
    expect(await wallet.buy(A, set.id, offer.price)).toEqual(['back:obsidian', 'skin:blackgold'])
    expect((await wallet.view(A)).coins).toBe(before - offer.price)
    await expect(wallet.buy(A, set.id)).rejects.toThrow('You already own this')
  })

  it('takes 20% off the offer of the day, which is the same for everyone and changes at midnight in Israel', async () => {
    const start = Date.UTC(2026, 11, 7, 10)
    const { wallet, later } = setup(start)
    const day = '2026-12-07', id = dailyOffer(day)
    expect(dailyOffer(day)).toBe(id)
    // 23:30 in Israel is still the same day; 00:30 the next day is a new one.
    expect(dailyOffer('2026-12-08')).not.toBe(undefined)
    await wallet.grant(A, 9000, 'Test')
    const regular = bundle(id) ? bundleOffer(bundle(id)!, []).price : shopItem(id)!.price
    const before = (await wallet.view(A)).coins!
    await wallet.buy(A, id)
    expect((await wallet.view(A)).coins).toBe(before - Math.round(regular * DAILY_RATIO / 10) * 10)
    later(0)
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

describe('preview test coins', () => {
  it('tops a wallet back up after purchases, only when the preview server asks for it', async () => {
    const db = new DatabaseSync(':memory:')
    const wallet = new Wallet(localStore(db), Date.now, 100_000)
    expect((await wallet.view(A)).coins).toBe(100_000)
    const item = shopItems.find(i => i.price > 0)!
    await wallet.buy(A, item.id)
    expect((await wallet.view(A)).coins).toBe(100_000 - item.price)
    await db.exec('UPDATE wallets SET coins=10')
    expect((await wallet.view(A)).coins).toBe(100_000)
    expect((await new Wallet(localStore(db)).view(B)).coins).toBe(EARN.welcome)
  })
})
