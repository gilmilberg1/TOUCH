import { roomsApi } from '../OnlineRoom'

const KEY = 'touch-admin-key'
/** The owner stays signed in on this device for 30 days. */
const KEEP = 30 * 86_400_000

export function storedKey() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return ''
    // 2.0.30 kept the bare key; it gets the 30 days from now on.
    if (!raw.startsWith('{')) { storeKey(raw); return raw }
    const saved = JSON.parse(raw) as { key: string; at: number }
    if (saved.key && Date.now() - saved.at < KEEP) return saved.key
    localStorage.removeItem(KEY)
  } catch { /* this device only */ }
  return ''
}
export function storeKey(key: string) {
  try { if (key) localStorage.setItem(KEY, JSON.stringify({ key, at: Date.now() })); else localStorage.removeItem(KEY) } catch { /* this device only */ }
}

export class AdminError extends Error { constructor(readonly status: number, message: string) { super(message) } }

/** One request to the owner's API; a wrong key surfaces as status 403. */
export async function adminCall<T>(key: string, path: string, body?: object): Promise<T> {
  let res: Response
  try {
    res = await fetch(roomsApi + '/api/admin/' + path, {
      method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(25_000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
    })
  } catch { throw new AdminError(0, 'Server unavailable') }
  const result = await res.json().catch(() => ({})) as { error?: string }
  if (!res.ok) throw new AdminError(res.status, result.error || 'Server unavailable')
  return result as T
}
