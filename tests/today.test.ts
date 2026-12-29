import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { localStore } from '../server/store'
import { LOGIN_REWARDS, Wallet } from '../server/wallet'
import { EARN } from '../src/ui/shopItems'

const A = 'a'.repeat(64)
const DAY = 86_400_000
function setup() {
  let now = Date.UTC(2026, 11, 7, 10)
  const wallet = new Wallet(localStore(new DatabaseSync(':memory:')), () => now)
  return { wallet, later: (ms: number) => { now += ms } }
}

describe('return rewards', () => {
  it('pays the login calendar once a day, growing over a run and restarting after a missed day', async () => {
    const { wallet, later } = setup()
    expect((await wallet.today(A)).login).toEqual({ day: 1, rewards: LOGIN_REWARDS, claimed: false })
    expect(await wallet.claim(A, 'login')).toBe(LOGIN_REWARDS[0])
    expect(await wallet.claim(A, 'login')).toBe(0)
    expect((await wallet.today(A)).login).toMatchObject({ day: 1, claimed: true })
    later(DAY)
    expect((await wallet.today(A)).login.day).toBe(2)
    expect(await wallet.claim(A, 'login')).toBe(LOGIN_REWARDS[1])
    // A day without opening the game starts the run again.
    later(2 * DAY)
    expect((await wallet.today(A)).login.day).toBe(1)
  })
  it('reaches the week prize on day seven, then starts a new week', async () => {
    const { wallet, later } = setup()
    let paid = 0
    for (let d = 0; d < 7; d++) { paid += await wallet.claim(A, 'login'); later(DAY) }
    expect(paid).toBe(LOGIN_REWARDS.reduce((a, b) => a + b, 0))
    expect((await wallet.today(A)).login.day).toBe(1)
  })
  it('pays a mission only once the server has seen it done today; games against the computer count', async () => {
    const { wallet } = setup()
    expect(await wallet.claim(A, 'play')).toBe(0)
    await wallet.credit(A, 'rated', 'game-1', EARN.ratedOther)
    const today = await wallet.today(A)
    expect(today.missions.map(m => [m.id, m.done])).toEqual([['daily', false], ['play', true], ['win', false]])
    expect(await wallet.claim(A, 'play')).toBe(5)
    expect(await wallet.claim(A, 'play')).toBe(0)
    expect(await wallet.claim(A, 'win')).toBe(0)
    // An online win counts once the server records it.
    await wallet.win(A, 'rated', 'room-1:1')
    expect(await wallet.claim(A, 'win')).toBe(8)
    expect(await wallet.claim(A, 'nonsense')).toBe(0)
  })
  it('counts a game and a win against the computer for the missions, even past the paid games', async () => {
    const { wallet } = setup()
    const game = (n: number, result: string, level = 'normal') => wallet.earn(A, { id: n.toString(16).padStart(16, '0'), level, result, ms: 60_000 })
    await game(1, 'loss')
    expect((await wallet.today(A)).missions.find(m => m.id === 'play')!.done).toBe(true)
    // A win against the Easy computer does not count toward wins.
    await game(2, 'win', 'easy')
    expect((await wallet.today(A)).missions.find(m => m.id === 'win')!.done).toBe(false)
    for (let n = 3; n < 3 + EARN.computerCap; n++) await game(n, 'win', 'hard')
    expect((await wallet.today(A)).missions.find(m => m.id === 'win')!.done).toBe(true)
    // Past the paid games a game pays nothing, but it is still a game played today.
    expect(await game(99, 'win')).toBe(0)
  })
  it('pays the weekly goal for 3 and for 5 days played in the week, once each, and starts again on Sunday', async () => {
    const { wallet, later } = setup() // Monday 7 December 2026
    const play = (n: number) => wallet.earn(A, { id: n.toString(16).padStart(16, '0'), level: 'normal', result: 'loss', ms: 60_000 })
    await play(1); later(DAY); await play(2)
    expect((await wallet.today(A)).week).toMatchObject({ start: '2026-12-06', days: 2 })
    expect(await wallet.claim(A, 'week3')).toBe(0)
    later(DAY); await play(3)
    expect(await wallet.claim(A, 'week3')).toBe(20)
    expect(await wallet.claim(A, 'week3')).toBe(0)
    expect(await wallet.claim(A, 'week5')).toBe(0)
    later(DAY); await play(4); later(DAY); await play(5)
    expect(await wallet.claim(A, 'week5')).toBe(30)
    // Sunday starts a new week.
    later(2 * DAY)
    expect((await wallet.today(A)).week).toMatchObject({ start: '2026-12-13', days: 0 })
    expect((await wallet.today(A)).week.goals.every(g => !g.claimed)).toBe(true)
  })
  it('the login run waits over Shabbat instead of breaking', async () => {
    const { wallet, later } = setup() // Monday 7 December 2026
    for (let d = 0; d < 5; d++) { await wallet.claim(A, 'login'); later(DAY) } // Monday to Friday
    later(DAY) // Saturday 12 December, Shabbat: the game is not opened
    expect((await wallet.today(A)).login.day).toBe(6)
    // A weekday without a login still starts the run again.
    await wallet.claim(A, 'login'); later(2 * DAY)
    expect((await wallet.today(A)).login.day).toBe(1)
  })
  it('gives one wave back after the first win, chosen by the player, once', async () => {
    const { wallet } = setup()
    expect((await wallet.view(A)).gift).toBe(false)
    expect(await wallet.gift(A, 'back:silk')).toBe(null)
    await wallet.win(A, 'rated', 'room-1:1')
    expect((await wallet.view(A)).gift).toBe(true)
    await expect(wallet.gift(A, 'back:vault')).rejects.toThrow('Invalid gift')
    expect(await wallet.gift(A, 'back:pearl')).toBe('back:pearl')
    const view = await wallet.view(A)
    expect(view.owned).toContain('back:pearl')
    expect(view.gift).toBe(false)
    expect(await wallet.gift(A, 'back:silk')).toBe(null)
    expect((await wallet.card(A))!.owned).toContainEqual(expect.objectContaining({ item: 'back:pearl', how: 'gift' }))
  })
})
