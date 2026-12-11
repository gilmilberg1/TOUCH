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
  it('pays a mission only once the server has seen it done today', async () => {
    const { wallet } = setup()
    expect(await wallet.claim(A, 'online')).toBe(0)
    await wallet.credit(A, 'rated', 'game-1', EARN.ratedOther)
    const today = await wallet.today(A)
    expect(today.missions.map(m => [m.id, m.done])).toEqual([['daily', false], ['online', true], ['win', false]])
    expect(await wallet.claim(A, 'online')).toBe(5)
    expect(await wallet.claim(A, 'online')).toBe(0)
    expect(await wallet.claim(A, 'win')).toBe(0)
    await wallet.credit(A, 'rated', 'game-2', EARN.ratedWin)
    expect(await wallet.claim(A, 'win')).toBe(8)
    expect(await wallet.claim(A, 'nonsense')).toBe(0)
  })
})
