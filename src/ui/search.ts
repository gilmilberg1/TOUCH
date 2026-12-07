import { useCallback, useEffect, useRef, useState } from 'react'
import type { Profile } from './OnlineRoom'

/** Why the last invitation fell through, as the server reports it once. */
export type SearchNotice = 'declined' | 'expired' | 'left' | 'busy'
export type Offer = { id: string; opponent: Profile; accepted: boolean; opponentAccepted: boolean; expiresIn: number }
export type Search =
  | { status: 'idle' }
  | { status: 'searching'; notice?: SearchNotice; offline?: boolean }
  | { status: 'offer'; offer: Offer; receivedAt: number }
  | { status: 'matched'; room: string; operation: 'create' | 'join'; opponent?: Profile }
  | { status: 'stopped'; refused?: boolean }

type Reply = { status?: string; room: string | null; operation?: 'create' | 'join'; notice?: SearchNotice; from?: Profile; offer?: Offer; error?: string }

/** The server refused this device (a block by the owner), as opposed to a network failure. */
class Refused extends Error {}

/**
 * Random matchmaking with a stable device token. While `active`, it sends a heartbeat every 1.2 s;
 * the server pairs searches into an invitation that both players must accept. The search keeps
 * running whatever screen is shown (the waiting room or a practice game against the computer).
 */
export function useSearch(api: string, token: string, profile: Profile | null, active: boolean) {
  const [search, setSearch] = useState<Search>({ status: 'idle' })
  const restart = useRef(true)
  const lastOpponent = useRef<Profile | undefined>(undefined)
  const generation = useRef(0)

  const post = useCallback(async (body: object): Promise<Reply> => {
    const response = await fetch(api + '/api/matchmaking', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: true, ...body }), signal: AbortSignal.timeout(9000), cache: 'no-store',
    })
    const reply = await response.json() as Reply
    if (response.status === 403) throw new Refused(reply.error || 'Refused')
    if (!response.ok) throw new Error(reply.error || 'Room service unavailable')
    return reply
  }, [api, token])

  const apply = useCallback((reply: Reply) => {
    if (reply.from) lastOpponent.current = reply.from
    if (reply.status === 'matched' && reply.room && reply.operation) {
      setSearch({ status: 'matched', room: reply.room, operation: reply.operation, opponent: lastOpponent.current })
    } else if (reply.status === 'offer' && reply.offer) {
      lastOpponent.current = reply.offer.opponent
      setSearch({ status: 'offer', offer: reply.offer, receivedAt: Date.now() })
    } else if (reply.status === 'stopped') setSearch({ status: 'stopped' })
    else if (reply.status === 'cancelled') setSearch({ status: 'idle' })
    else setSearch(current => ({ status: 'searching', notice: reply.notice ?? (current.status === 'searching' ? current.notice : undefined) }))
  }, [])

  const searching = active && !!profile && (search.status === 'idle' || search.status === 'searching' || search.status === 'offer')
  useEffect(() => {
    if (!searching) return
    const run = ++generation.current
    let timer: ReturnType<typeof setTimeout>
    async function beat() {
      try {
        const reply = await post({ profile, restart: restart.current })
        if (run !== generation.current) return
        restart.current = false
        apply(reply)
      } catch (error) {
        if (run !== generation.current) return
        // The owner closed rated play for this device: stop, and do not retry.
        if (error instanceof Refused) { setSearch({ status: 'stopped', refused: true }); return }
        setSearch(current => current.status === 'offer' ? current : { status: 'searching', offline: true })
      }
      timer = setTimeout(beat, 1200)
    }
    void beat()
    return () => { generation.current++; clearTimeout(timer) }
  }, [searching, post, apply, profile])

  /** Answers the open invitation. Repeated taps send the same idempotent answer. */
  const answer = useCallback(async (accept: boolean) => {
    if (search.status !== 'offer') return
    const offer = search.offer
    if (accept) setSearch({ ...search, offer: { ...offer, accepted: true } })
    else { generation.current++; setSearch({ status: 'stopped' }) }
    try { apply(await post({ action: accept ? 'accept' : 'decline', offer: offer.id })) } catch { /* the next heartbeat reports the state */ }
  }, [search, post, apply])

  /** Stops searching; an open invitation is released for the other player at once. */
  const cancel = useCallback(() => {
    generation.current++
    restart.current = true
    setSearch({ status: 'idle' })
    void post({ action: 'cancel' }).catch(() => { /* the server forgets a silent search within seconds */ })
  }, [post])

  /** Searches again after a decline or an unanswered invitation. */
  const again = useCallback(() => { restart.current = true; setSearch({ status: 'searching' }) }, [])

  return { search, answer, cancel, again, lastOpponent: lastOpponent.current }
}
