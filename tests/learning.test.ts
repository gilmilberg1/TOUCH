import { afterEach, expect, it, vi } from 'vitest'
import { checkpoint, firstVisit, rememberLesson } from '../src/ui/learning'

afterEach(() => vi.unstubAllGlobals())

it('preserves returning players, saves and invitations and bounds the saved lesson', () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  })
  const url = { hash: '', search: '' }
  vi.stubGlobal('location', url)
  expect(firstVisit()).toBe(true)
  expect(checkpoint(10)).toBeUndefined()
  rememberLesson(4)
  expect(firstVisit()).toBe(false)
  expect(checkpoint(10)).toBe(4)
  expect(checkpoint(4)).toBeUndefined()
  rememberLesson()
  expect(firstVisit()).toBe(true)
  for (const key of ['touch-preferences-v1', 'touch-saved-game-v1', 'touch-intro-seen']) {
    data.set(key, '1')
    expect(firstVisit()).toBe(false)
    data.clear()
  }
  url.hash = '#room=example'
  expect(firstVisit()).toBe(false)
  url.hash = ''
  url.search = '?invite=ABCDEFGH'
  expect(firstVisit()).toBe(false)
})

it('keeps lessons available when storage is unavailable', () => {
  vi.stubGlobal('localStorage', undefined)
  rememberLesson(2)
  expect(checkpoint(10)).toBeUndefined()
  expect(firstVisit()).toBe(false)
})
