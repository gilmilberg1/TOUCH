import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { erasePlayer } from '../server/accounts'
import { localStore } from '../server/store'
import { Wallet } from '../server/wallet'
import { EARN } from '../src/ui/shopItems'

const A = 'a'.repeat(64), B = 'b'.repeat(64), C = 'c'.repeat(64)
const DAY = 86_400_000
function setup() {
  let now = Date.UTC(2026, 11, 7, 10)
  const store = localStore(new DatabaseSync(':memory:'))
  return { store, wallet: new Wallet(store, () => now), later: (ms: number) => { now += ms } }
}
const coins = async (wallet: Wallet, digest: string) => (await wallet.view(digest)).coins

describe('invite a friend', () => {
  it('pays both sides once, when the new friend finishes a first game with a person', async () => {
    const { wallet } = setup()
    const { code } = await wallet.invite(A)
    expect(code).toMatch(/^[A-Z2-9]{8}$/)
    expect((await wallet.invite(A)).code).toBe(code)
    expect(await wallet.accept(B, code)).toBe(true)
    expect(await wallet.accept(B, code)).toBe(true)
    expect(await coins(wallet, B)).toBe(EARN.welcome)
    await wallet.played(B)
    await wallet.played(B)
    expect(await coins(wallet, B)).toBe(EARN.welcome + EARN.invite)
    expect(await coins(wallet, A)).toBe(EARN.welcome + EARN.invite)
    expect(await wallet.invite(A)).toMatchObject({ joined: 1, paid: 1 })
  })
  it('refuses self-invites, bad codes, and players who are not new', async () => {
    const { wallet, later } = setup()
    const { code } = await wallet.invite(A)
    expect(await wallet.accept(A, code)).toBe(false)
    expect(await wallet.accept(B, 'NOPE')).toBe(false)
    expect(await wallet.accept(B, 'ZZZZZZZZ')).toBe(false)
    // An older player.
    await wallet.view(C)
    later(3 * DAY)
    expect(await wallet.accept(C, code)).toBe(false)
    // A new player who already played online.
    await wallet.credit(B, 'rated', 'g1', EARN.ratedOther)
    expect(await wallet.accept(B, code)).toBe(false)
  })
  it('stops paying the inviter after the limit, and erasing a player removes the invitation links', async () => {
    const { wallet, store } = setup()
    const { code } = await wallet.invite(A)
    for (let i = 0; i < EARN.inviteLimit + 2; i++) {
      const friend = i.toString(16).padStart(64, 'd')
      expect(await wallet.accept(friend, code)).toBe(true)
      await wallet.played(friend)
    }
    expect(await coins(wallet, A)).toBe(EARN.welcome + EARN.invite * EARN.inviteLimit)
    await erasePlayer(store, A)
    expect(await store.query('SELECT * FROM invites')).toEqual([])
    expect(await store.query('SELECT * FROM referrals')).toEqual([])
  })
})
