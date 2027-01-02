import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { Accounts, googleProfile, verifyGoogle } from '../server/accounts'
import { localStore } from '../server/store'
import { Wallet } from '../server/wallet'

const CLIENT = 'test-client.apps.googleusercontent.com'
const A = 'a'.repeat(64), B = 'b'.repeat(64)
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const keys = async () => ({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] })
const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
/** A Google-style ID token signed with the test key. */
function idToken(claims: Record<string, unknown>, kid = 'k1', key = privateKey) {
  const head = b64({ alg: 'RS256', kid, typ: 'JWT' }), body = b64(claims)
  return head + '.' + body + '.' + sign('RSA-SHA256', Buffer.from(head + '.' + body), key).toString('base64url')
}
const NOW = Date.UTC(2026, 11, 8, 10)
const claims = (sub = '1234567890', extra: Record<string, unknown> = {}) =>
  ({ sub, aud: CLIENT, iss: 'https://accounts.google.com', exp: NOW / 1000 + 3600, email: 'someone@example.com', name: 'Someone', ...extra })

describe('Google sign-in token', () => {
  it('accepts a token signed by Google for this app, and reads only the account id and first name', async () => {
    const got = await verifyGoogle(idToken(claims()), CLIENT, keys, NOW)
    expect(got).toEqual({ sub: '1234567890', aud: CLIENT, iss: 'https://accounts.google.com', exp: NOW / 1000 + 3600, firstName: 'Someone' })
    expect(Object.keys(got)).not.toContain('email')
    expect((await verifyGoogle(idToken(claims('1', { given_name: 'Dana', name: 'Dana Levi' })), CLIENT, keys, NOW)).firstName).toBe('Dana')
  })
  it('names a new player after the Google first name with a tag that is the same on every device', () => {
    const one = googleProfile({ sub: 'abc', aud: CLIENT, iss: 'accounts.google.com', exp: 0, firstName: 'Dana' })
    expect(one.name).toBe('Dana')
    expect(one.tag).toMatch(/^[1-9]\d{3}$/)
    expect(googleProfile({ sub: 'abc', aud: CLIENT, iss: 'accounts.google.com', exp: 0 })).toEqual({ name: 'Player', tag: one.tag })
    expect(googleProfile({ sub: 'other', aud: CLIENT, iss: 'accounts.google.com', exp: 0, firstName: 'A very long first name indeed' }).name).toHaveLength(20)
  })
  it('refuses a token for another app, from another issuer, expired, with an unknown key or a bad signature', async () => {
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey
    for (const token of [idToken(claims('1', { aud: 'other-app' })), idToken(claims('1', { iss: 'https://evil.example' })),
      idToken(claims('1', { exp: NOW / 1000 - 3600 })), idToken(claims(), 'k9'), idToken(claims(), 'k1', other), 'not.a.token', ''])
      await expect(verifyGoogle(token, CLIENT, keys, NOW)).rejects.toThrow('Google sign-in failed')
  })
})

describe('saved players', () => {
  const setup = () => {
    const db = new DatabaseSync(':memory:'), store = localStore(db)
    return { db, store, accounts: new Accounts(store, 's'.repeat(40), () => NOW), wallet: new Wallet(store, () => NOW) }
  }
  it('saves a guest under their Google account, and hands the same player to another device that asks to switch', async () => {
    const { accounts, db } = setup()
    expect(await accounts.status(A)).toEqual({ linked: false, provider: null })
    expect(await accounts.signIn(A, claims(), false)).toEqual({ status: 'saved' })
    expect(await accounts.status(A)).toEqual({ linked: true, provider: 'google' })
    // Signing in again on the same device changes nothing.
    expect(await accounts.signIn(A, claims(), false)).toEqual({ status: 'saved' })
    // Another device is asked first, then takes over the saved player's token.
    expect(await accounts.signIn(B, claims(), false)).toEqual({ status: 'exists' })
    expect(await accounts.signIn(B, claims(), true)).toEqual({ status: 'switched', token: A })
    // Neither Google's id nor the raw token is stored.
    const [row] = db.prepare('SELECT * FROM accounts').all() as Record<string, string>[]
    expect(JSON.stringify(row)).not.toContain('1234567890')
    expect(JSON.stringify(row)).not.toContain(A)
    expect(row.account).toBe(createHash('sha256').update('google:1234567890').digest('hex'))
  })
  it('keeps one player per account and one account per player', async () => {
    const { accounts } = setup()
    await accounts.signIn(A, claims('first'), false)
    await expect(accounts.signIn(A, claims('second'), false)).rejects.toThrow('already saved with another account')
  })
  it('cannot open the sealed token under another server secret', async () => {
    const { accounts, store } = setup()
    await accounts.signIn(A, claims(), false)
    const stranger = new Accounts(store, 't'.repeat(40), () => NOW)
    await expect(stranger.signIn(B, claims(), true)).rejects.toThrow()
  })
  it('deletes the player with their wallet and account link', async () => {
    const { accounts, wallet, db } = setup()
    await wallet.view(A)
    await wallet.win(createHash('sha256').update(A).digest('hex'), 'rated', 'room:1')
    await wallet.played(createHash('sha256').update(A).digest('hex'))
    await accounts.signIn(A, claims(), false)
    expect((await accounts.linked([A, B].map(t => createHash('sha256').update(t).digest('hex')))).size).toBe(1)
    expect(await accounts.erase(A)).toEqual({ deleted: true })
    expect(await accounts.status(A)).toEqual({ linked: false, provider: null })
    // Nothing is left under the player's digest.
    const digest = createHash('sha256').update(A).digest('hex')
    for (const table of ['wallets', 'ledger', 'accounts', 'wins', 'played']) expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE digest = ?`).get(digest)).toEqual({ n: 0 })
    // The Google account is free again for a new player.
    expect(await accounts.signIn(B, claims(), false)).toEqual({ status: 'saved' })
  })
})
