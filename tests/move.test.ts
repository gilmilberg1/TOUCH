import { describe, expect, it } from 'vitest'
import { handoverUrl, NEW_SITE, takeHandover, touchEntries } from '../src/ui/move'

const store = (initial: Record<string, string> = {}) => {
  const map = new Map(Object.entries(initial))
  return { map, length: 0, key: (i: number) => [...map.keys()][i] ?? null, getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v), get size() { return map.size } }
}
const live = (s: ReturnType<typeof store>) => Object.defineProperty(s, 'length', { get: () => s.map.size })
const OLD = 'https://gilmilberg1.github.io/TOUCH/'

describe('moving the site to Cloudflare', () => {
  it('hands only TOUCH entries over, and keeps an invitation fragment', () => {
    const old = live(store({ 'touch-stats-v1': '{"hard":1}', 'touch-profile': '{"name":"Gil"}', other: 'x' }))
    const entries = touchEntries(old)
    expect(Object.keys(entries).sort()).toEqual(['touch-profile', 'touch-stats-v1'])
    const url = handoverUrl(entries, '#room=' + 'a'.repeat(32))
    expect(url.startsWith(NEW_SITE + '#move=')).toBe(true)
    const fresh = live(store())
    const taken = takeHandover(new URL(url).hash, fresh, OLD)
    expect(taken).toEqual({ then: 'room=' + 'a'.repeat(32), stored: 2 })
    expect(fresh.map.get('touch-stats-v1')).toBe('{"hard":1}')
  })
  it('never overwrites existing data or takes a handover from another site', () => {
    const url = handoverUrl({ 'touch-profile': '{"name":"Mallory"}' }, '')
    const mine = live(store({ 'touch-profile': '{"name":"Gil"}' }))
    expect(takeHandover(new URL(url).hash, mine, OLD)?.stored).toBe(0)
    expect(mine.map.get('touch-profile')).toBe('{"name":"Gil"}')
    const fresh = live(store())
    expect(takeHandover(new URL(url).hash, fresh, 'https://example.com/')?.stored).toBe(0)
    expect(fresh.map.size).toBe(0)
    expect(takeHandover('#room=abc', fresh, OLD)).toBeNull()
  })
  it('ignores keys outside TOUCH and broken payloads', () => {
    const fresh = live(store())
    expect(takeHandover('#move=' + encodeURIComponent('{"evil":"1","touch-x":"2"}'), fresh, OLD)?.stored).toBe(1)
    expect(fresh.map.has('evil')).toBe(false)
    expect(takeHandover('#move=%7Bbroken', live(store()), OLD)?.stored).toBe(0)
  })
})
