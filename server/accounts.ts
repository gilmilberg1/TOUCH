import { blockedName } from '../src/nameFilter'
import { createCipheriv, createDecipheriv, createHash, createPublicKey, randomBytes, verify, type JsonWebKey } from 'node:crypto'
import { RoomError } from './rooms'
import type { Store } from './store'

/**
 * Optional accounts: "Save progress with Google".
 *
 * A player is their device token everywhere on the server (its SHA-256 digest keys the wallet, the rating and the
 * name). Signing in with Google seals that token under the Google account, so signing in on another device hands
 * the same token back and everything follows the player, with no change to the rest of the server.
 *
 * What is kept: a digest of Google's stable account id (never the id itself), the player's digest and their token
 * sealed with AES-256-GCM under the server's ACCOUNT_SECRET. Google's email and picture are never read. The first
 * name is read only to name a new player (see googleProfile) and is not kept with the account.
 */
export type GoogleClaims = { sub: string; aud: string; iss: string; exp: number; firstName?: string }
type Jwks = { keys: (JsonWebKey & { kid?: string })[] }

const GOOGLE_KEYS = 'https://www.googleapis.com/oauth2/v3/certs'
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com'])
const TOKEN = /^[a-f0-9]{64}$/
const sha = (text: string) => createHash('sha256').update(text).digest('hex')
const part = (text: string) => JSON.parse(Buffer.from(text, 'base64url').toString('utf8')) as Record<string, unknown>

/** Checks a Google ID token (a signed JWT) against Google's published keys, the app's client id and the clock. */
export async function verifyGoogle(credential: string, clientId: string, keys: () => Promise<Jwks>, now = Date.now()): Promise<GoogleClaims> {
  const pieces = credential.split('.')
  if (pieces.length !== 3 || credential.length > 4096) throw new RoomError(401, 'Google sign-in failed')
  let header: Record<string, unknown>, claims: Record<string, unknown>
  try { header = part(pieces[0]); claims = part(pieces[1]) } catch { throw new RoomError(401, 'Google sign-in failed') }
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new RoomError(401, 'Google sign-in failed')
  const jwk = (await keys()).keys.find(key => key.kid === header.kid)
  if (!jwk) throw new RoomError(401, 'Google sign-in failed')
  const good = verify('RSA-SHA256', Buffer.from(pieces[0] + '.' + pieces[1]), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(pieces[2], 'base64url'))
  if (!good) throw new RoomError(401, 'Google sign-in failed')
  const { sub, aud, iss, exp, given_name, name } = claims
  if (typeof sub !== 'string' || !sub || aud !== clientId || typeof iss !== 'string' || !ISSUERS.has(iss) || typeof exp !== 'number' || exp * 1000 < now - 60_000)
    throw new RoomError(401, 'Google sign-in failed')
  const first = typeof given_name === 'string' && given_name.trim() ? given_name : typeof name === 'string' ? name.trim().split(/\s+/)[0] : ''
  return { sub, aud, iss, exp, ...(first ? { firstName: first } : {}) }
}

/**
 * The player name a Google account starts with: its first name and a four-digit tag drawn from the account id, so
 * the same account gets the same tag on every device and the owner can tell players with one name apart.
 */
export function googleProfile(claims: GoogleClaims) {
  const first = Array.from((claims.firstName ?? '').normalize('NFKC').replace(/[\u0000-\u001f]/g, '').trim()).slice(0, 20).join('')
  // An offensive first name is not offered; the name step then asks the player for one.
  const name = first && !blockedName(first) ? first : 'Player'
  const tag = String(1000 + parseInt(sha('tag:' + claims.sub).slice(0, 8), 16) % 9000)
  return { name, tag }
}

/** Google's signing keys, fetched once and kept for as long as Google's cache header allows (at most a day). */
export function googleKeys(request: typeof fetch = fetch, now = Date.now) {
  let cached: { keys: Jwks; until: number } | null = null
  return async () => {
    if (cached && cached.until > now()) return cached.keys
    const res = await request(GOOGLE_KEYS, { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) throw new RoomError(503, 'Google sign-in is not available right now')
    const keys = await res.json() as Jwks
    const age = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600)
    cached = { keys, until: now() + Math.min(age, 86_400) * 1000 }
    return keys
  }
}

export class Accounts {
  private ready: Promise<void> | null = null
  private key: Buffer
  constructor(private store: Store, secret: string, private now = Date.now) {
    if (secret.length < 32) throw new Error('ACCOUNT_SECRET must be at least 32 characters')
    this.key = createHash('sha256').update('touch-accounts:' + secret).digest()
  }
  private init() {
    return this.ready ??= this.store.query('CREATE TABLE IF NOT EXISTS accounts (account TEXT PRIMARY KEY, provider TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, sealed TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL)')
      .then(() => undefined, error => { this.ready = null; throw error })
  }
  private seal(token: string) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', this.key, iv)
    const body = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
    return [iv, cipher.getAuthTag(), body].map(b => b.toString('base64url')).join('.')
  }
  private open(sealed: string) {
    const [iv, tag, body] = sealed.split('.').map(p => Buffer.from(p, 'base64url'))
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8')
  }
  /** Whether this device's player has saved their progress with an account. */
  async status(token: string) {
    if (!TOKEN.test(token)) throw new RoomError(400, 'Invalid player')
    await this.init()
    const rows = await this.store.query('SELECT provider FROM accounts WHERE digest = ?', [sha(token)])
    return { linked: rows.length > 0, provider: rows.length ? String(rows[0].provider) : null }
  }
  /**
   * Signs this device in with a verified Google account. A new account saves this device's player. An account that
   * already holds another player answers `exists` (this device would leave its own guest player), and with `adopt`
   * hands that player's token over, so the device becomes the saved player.
   */
  async signIn(token: string, claims: GoogleClaims, adopt: boolean) {
    if (!TOKEN.test(token)) throw new RoomError(400, 'Invalid player')
    await this.init()
    const account = sha('google:' + claims.sub), at = this.now()
    const rows = await this.store.query('SELECT digest, sealed FROM accounts WHERE account = ?', [account])
    if (!rows.length) {
      // A device player can belong to one account only.
      const taken = await this.store.query('SELECT account FROM accounts WHERE digest = ?', [sha(token)])
      if (taken.length) throw new RoomError(409, 'This player is already saved with another account')
      await this.store.query('INSERT INTO accounts (account, provider, digest, sealed, created, seen) VALUES (?, ?, ?, ?, ?, ?)',
        [account, 'google', sha(token), this.seal(token), at, at])
      return { status: 'saved' as const }
    }
    await this.store.query('UPDATE accounts SET seen = ? WHERE account = ?', [at, account])
    if (rows[0].digest === sha(token)) return { status: 'saved' as const }
    if (!adopt) return { status: 'exists' as const }
    return { status: 'switched' as const, token: this.open(String(rows[0].sealed)) }
  }
  /** Which of these player digests have saved their progress, for the admin's player list. */
  async linked(digests: string[]) {
    if (!digests.length) return new Set<string>()
    await this.init()
    const rows = await this.store.query(`SELECT digest FROM accounts WHERE digest IN (${digests.map(() => '?').join(',')})`, digests)
    return new Set(rows.map(row => String(row.digest)))
  }
  /** Deletes the player and their account link (see erasePlayer). */
  async erase(token: string) {
    if (!TOKEN.test(token)) throw new RoomError(400, 'Invalid player')
    await this.init()
    return erasePlayer(this.store, sha(token))
  }
}

/**
 * Deletes everything kept under a player's digest: their account link, wallet, items, ledger, wins, days played,
 * rating and name, and device statistics. Blocks set by the owner stay. Each table is cleared on its own, so a table the server never
 * created is skipped.
 */
/** The owner's pre-launch reset: every player's account link, wallet, items, ledger, rating, name and device rows. */
export async function eraseAllPlayers(store: Store) {
  for (const table of ['accounts', 'wallets', 'owned', 'ledger', 'ratings', 'devices', 'device_days', 'invites', 'referrals', 'wins', 'played']) {
    try { await store.query('DELETE FROM ' + table) } catch (error) { if (!/no such table/i.test(String(error))) throw error }
  }
}

export async function erasePlayer(store: Store, digest: string) {
  for (const sql of ['DELETE FROM accounts WHERE digest = ?', 'DELETE FROM wallets WHERE digest = ?', 'DELETE FROM owned WHERE digest = ?',
    'DELETE FROM ledger WHERE digest = ?', 'DELETE FROM ratings WHERE digest = ?', 'DELETE FROM devices WHERE digest = ?', 'DELETE FROM device_days WHERE digest = ?',
    'DELETE FROM invites WHERE digest = ?', 'DELETE FROM referrals WHERE invitee = ?', 'DELETE FROM referrals WHERE inviter = ?',
    'DELETE FROM wins WHERE digest = ?', 'DELETE FROM played WHERE digest = ?']) {
    try { await store.query(sql, [digest]) } catch (error) { if (!/no such table/i.test(String(error))) throw error }
  }
  return { deleted: true }
}
