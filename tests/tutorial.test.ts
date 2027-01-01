import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { translate } from '../src/ui/language'
import { advise, legal, onTheWay, partnerStep, wayUp, whyNot } from '../src/ui/learn/guide'
import { cardIds, scenes, stages, type SceneName } from '../src/ui/learn/scenes'
import { commandOf, sameStep, stepOf, type Step } from '../src/ui/learn/script'
import { Session, type Command } from '../src/ui/session'
import { taught } from './tutorialSteps'

const carry = (from: string, to: string): Step => ({ from, to })
const draw: Step = { tap: 'stock' }
const BUDGET = 20000
/** Wrong steps the golden touch tries, each on the position its stage shows it in, with the reason the player reads. */
const refused: [SceneName, Step[], Step, string][] = [
  ['wrong', [], carry('reserve-0', 'tableau-0'), 'The same color. Switch colors.'],
  ['wrong', [], carry('reserve-0', 'tableau-1'), 'On the sides, go down by exactly one.'],
  ['wrong', [], carry('reserve-0', 'foundation-0'), 'Another suit. The center keeps one suit.'],
  ['loadWatch', taught.loadWatch!, carry('reserve-0', 'reserve-1'), 'Another suit. Load the same suit only.'],
]

describe('tutorial scenes', () => {
  it('hold every card once', () => {
    for (const [name, make] of Object.entries(scenes)) {
      const { position } = make()
      const ids = [...position.players.flatMap(p => [...p.reserve, ...p.stock, ...p.waste]), ...position.tableau.flat(), ...position.foundations.flat()]
      expect(ids.every(id => Number.isInteger(id) && id >= 0 && id < 104), name).toBe(true)
      expect(new Set(ids).size, name).toBe(ids.length)
    }
  })
  it('never show the jack of spades in an example scene', () => {
    for (const make of Object.values(scenes)) expect(make().position.players[0].reserve).not.toContain(cardIds('JS')[0])
  })
  for (const [name, steps] of Object.entries(taught).filter(([name]) => !['touchWatch', 'touch', 'hidden'].includes(name))) it(`${name}: every taught step is accepted by the rules`, () => {
    const session = new Session(scenes[name as SceneName](), 'local')
    for (const step of steps) {
      const { position } = session.view().view
      // A way to the center, however long, is never passed over.
      const up = wayUp(position), what = name + ' ' + JSON.stringify(step) + ' ' + JSON.stringify(up)
      if (up) expect(onTheWay(position, step, up.cost), what).toBe(true)
      expect(session.execute(commandOf(step), BUDGET).message).toBe('')
    }
  })
  for (const [name, before, step, why] of refused) it(`${name}: a wrong step is refused, with its reason`, () => {
    const session = new Session(scenes[name](), 'local')
    for (const s of before) session.execute(commandOf(s), BUDGET)
    const { position } = session.view().view
    expect(whyNot(position, step)).toBe(why)
    expect(session.execute(commandOf(step), BUDGET).message).not.toBe('')
  })
  it('hidden: the missed card takes two moves, and TOUCH proves them', () => {
    const session = new Session(scenes.hidden(), 'local')
    const way = wayUp(session.view().view.position)
    expect(way?.cost).toBe(2)
    let reply = session.execute(commandOf(carry('reserve-1', 'tableau-0')), BUDGET)
    expect(reply.message).toBe('')
    session.execute({ kind: 'call', baseline: reply.view.history.length - 1 }, BUDGET)
    for (const s of [carry('tableau-2', 'tableau-6'), carry('tableau-2', 'foundation-0')]) expect(session.execute(commandOf(s, true), BUDGET).message).toBe('')
    reply = session.execute({ kind: 'finish' }, BUDGET)
    expect(reply.message).toMatch(/^Correct TOUCH/)
    expect(reply.view.position.active).toBe(0)
  })
  it('the goal scene ends in a win', () => {
    const session = new Session(scenes.goal(), 'local')
    for (const step of taught.goal!) session.execute(commandOf(step), BUDGET)
    expect(session.view().view.end).toEqual({ kind: 'win', player: 0 })
  })
  for (const [name, miss, route] of [['touchWatch', 'tableau-2', 'foundation-0'], ['touch', 'tableau-0', 'foundation-1']] as const)
    it(`${name}: the partner misses a card, and TOUCH proves it`, () => {
      const session = new Session(scenes[name](), 'local')
      expect(wayUp(session.view().view.position)).toMatchObject({ cost: 1, from: 'reserve-1', to: route })
      let reply = session.execute(commandOf(carry('reserve-1', miss)), BUDGET)
      expect(reply.view.challenger).toBe(0)
      session.execute({ kind: 'call', baseline: reply.view.history.length - 1 }, BUDGET)
      session.execute(commandOf(carry('reserve-1', route), true), BUDGET)
      reply = session.execute({ kind: 'finish' }, BUDGET)
      expect(reply.message).toMatch(/^Correct TOUCH/)
      expect(reply.view.position.active).toBe(0)
    })
  it('the short game is won by following the advice, with one missed card to catch', () => {
    const session = new Session(scenes.game(), 'local')
    let reply = session.view(), missed = 0, loaded = 0
    const ideas = new Set<string>()
    for (let i = 0; i < 80 && !reply.view.end; i++) {
      const { position } = reply.view
      if (position.active === 0) {
        const { step, fits, idea } = advise(position)
        ideas.add(idea)
        expect(fits(step)).toBe(true)
        reply = session.execute(commandOf(step), BUDGET)
        expect(reply.message).toBe('')
        continue
      }
      const next = partnerStep(position, !missed)
      reply = session.execute(commandOf(next.step), BUDGET)
      expect(reply.message).toBe('')
      if (next.load) loaded++
      if (!next.missed) continue
      missed++
      session.execute({ kind: 'call', baseline: reply.view.history.length - 1 }, BUDGET)
      session.execute(commandOf(next.missed, true), BUDGET)
      reply = session.execute({ kind: 'finish' }, BUDGET)
      expect(reply.message).toMatch(/^Correct TOUCH/)
    }
    expect(missed).toBe(1)
    expect(loaded).toBe(1)
    expect([...ideas].sort()).toEqual(['center', 'clear', 'draw', 'load', 'route', 'side', 'turn over', 'waste'])
    expect(reply.view.end).toEqual({ kind: 'win', player: 0 })
  })
})

describe('tutorial script', () => {
  it('turns every step into the command the table sends, and back', () => {
    for (const step of [carry('reserve-0', 'tableau-3'), carry('drawn-0', 'waste-0'), draw, { tap: 'call' }, { tap: 'finish' }, { tap: 'pass' }] as Step[])
      expect(sameStep(stepOf(commandOf(step), 0), step)).toBe(true)
    const chain: Command = { kind: 'play', action: { kind: 'chain', from: 1, to: 2, count: 3 } }
    expect(stepOf(chain, 0)).toEqual({ from: 'tableau-1', to: 'tableau-2', count: 3 })
    expect(sameStep(stepOf(chain, 0), carry('tableau-1', 'tableau-2'))).toBe(false)
  })
  it('says everything in Hebrew too', () => {
    for (const name of stages) expect(name === 'TOUCH' || translate('he', name) !== name, name).toBe(true)
    // Every sentence the tutorial can say, read from its own source.
    for (const file of ['../src/ui/Tutorial.tsx', '../src/ui/learn/guide.ts']) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8')
      for (const [, text] of source.matchAll(/'([A-Z][^'\n]* [^'\n]*[.!?])'/g)) expect(translate('he', text) !== text, text).toBe(true)
    }
    for (const make of Object.values(scenes)) {
      const { view } = new Session(make(), 'local').view()
      if (view.position.active === 0) { const { say } = advise(view.position); expect(translate('he', say), say).not.toBe(say) }
      expect(legal(view.position).length).toBeGreaterThanOrEqual(0)
    }
  })
})
