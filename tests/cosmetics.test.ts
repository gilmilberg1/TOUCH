import { beforeEach, describe, expect, it, vi } from 'vitest'

function memoryStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed))
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0,
  }
}
/** A fresh copy of the modules, so the wallet reads the storage seeded for the test. */
async function load(owned: string[] = []) {
  memoryStorage({ 'touch-wallet-v1': JSON.stringify({ coins: 0, owned, recent: [], computerToday: 0, synced: true, kept: [] }) })
  vi.resetModules()
  return import('../src/ui/cosmetics')
}

describe('cosmetics catalogue', () => {
  beforeEach(() => memoryStorage())

  it('lists every item once, in its own category', async () => {
    const { cosmetics, cardBacks, cardFaces, touchSkins, tableColors, photoTables } = await load()
    const ids = cosmetics.map(c => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    // Prices and unlocks are looked up by value alone, so no two kinds may share one.
    expect(new Set(cosmetics.map(c => c.value)).size).toBe(cosmetics.length)
    expect(cosmetics.length).toBe(cardBacks.length + cardFaces.length + touchSkins.length + tableColors.length)
    for (const c of cosmetics) {
      if (c.kind === 'table') expect(c.category).toBe(photoTables.includes(c.value) ? 'table3d' : 'table2d')
      else expect(c.category).toBe(c.kind)
    }
  })

  it('keeps shop exclusives inside their own category', async () => {
    const { cosmeticOf } = await load()
    expect(cosmeticOf('sunburst')).toMatchObject({ category: 'back', exclusive: true })
    expect(cosmeticOf('velvet')).toMatchObject({ category: 'table3d', exclusive: true })
  })

  it('names the achievement that opens an item', async () => {
    const { cosmeticOf } = await load()
    expect(cosmeticOf('deco')?.achievement?.id).toBe('ten-wins')
    expect(cosmeticOf('emerald')?.achievement).toBeUndefined()
  })

  it('tells equipped, owned and locked apart', async () => {
    const { cosmeticOf, standing } = await load(['back:sunburst'])
    const back = (v: string) => cosmeticOf(v)!
    expect(standing(back('classic'), ['classic'], {})).toEqual({ state: 'equipped', ways: [] })
    // Free items and bought ones are owned.
    expect(standing(back('emerald'), ['classic'], {}).state).toBe('owned')
    expect(standing(back('sunburst'), ['classic'], {}).state).toBe('owned')
    // An earned achievement opens its reward.
    expect(standing(back('deco'), ['classic'], { 'ten-wins': '2026-01-01' }).state).toBe('owned')
  })

  it('lists how a locked item opens: buying, an achievement or an event', async () => {
    const { cosmeticOf, standing } = await load()
    const item = (v: string) => cosmeticOf(v)!
    expect(standing(item('sunburst'), [], {}).ways).toEqual(['buy'])
    expect(standing(item('laurel'), [], {})).toMatchObject({ state: 'locked' })
    expect(standing(item('laurel'), [], {}).ways).toContain('event')
    expect(standing(item('deco'), [], {}).ways).toContain('achievement')
    // An achievement that cannot be earned yet is not a way in.
    expect(standing(item('crown'), [], {}).ways).not.toContain('achievement')
  })
})

describe('achievement progress', () => {
  it('counts wins, correct calls and the live daily streak toward their goals', async () => {
    const d = new Date(), pad = (n: number) => String(n).padStart(2, '0')
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    memoryStorage({
      'touch-stats-v1': JSON.stringify({ hard: { played: 5, wins: 3 }, expert: { played: 2, wins: 0 } }),
      'touch-correct-calls-v1': '30',
      'touch-daily-v1': JSON.stringify({ last: date, streak: 2, bestStreak: 5, results: {} }),
    })
    vi.resetModules()
    const { achievementProgress } = await import('../src/ui/achievements')
    expect(achievementProgress('ten-wins')).toEqual({ now: 3, goal: 10 })
    expect(achievementProgress('hard-win')).toEqual({ now: 1, goal: 1 })
    expect(achievementProgress('expert-win')).toEqual({ now: 0, goal: 1 })
    // Counts stop at the goal.
    expect(achievementProgress('touch-master')).toEqual({ now: 25, goal: 25 })
    expect(achievementProgress('daily-seven')).toEqual({ now: 2, goal: 7 })
    expect(achievementProgress('fast-win')).toBeUndefined()
  })
})
