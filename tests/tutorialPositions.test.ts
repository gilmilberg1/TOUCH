import { describe, expect, it } from 'vitest'
import { rank, red, suit, type GameState, type Position } from '../src/engine'
import { advise, partnerStep } from '../src/ui/learn/guide'
import { examples, scenes, type SceneName } from '../src/ui/learn/scenes'
import { commandOf, type Step } from '../src/ui/learn/script'
import { taught } from './tutorialSteps'
import { Session } from '../src/ui/session'

const BUDGET = 20000
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const name = (card: number) => RANKS[rank(card)] + '♣♦♠♥'[Math.floor(card % 52 / 13)]

/** Everything in a position that no real game can reach: the reasons, or nothing when it can be real. */
export function impossible({ tableau, foundations, players }: Position): string[] {
  const wrong: string[] = []
  tableau.forEach((pile, i) => pile.forEach((card, n) => {
    if (rank(card) === 1) wrong.push(`side ${i}: an ace`)
    const under = pile[n - 1]
    if (under !== undefined && (red(under) === red(card) || rank(card) !== rank(under) - 1)) wrong.push(`side ${i}: ${name(card)} on ${name(under)}`)
  }))
  foundations.forEach((pile, i) => pile.forEach((card, n) => {
    if (rank(card) !== n + 1 || suit(card) !== suit(pile[0])) wrong.push(`center ${i}: ${name(card)} at place ${n + 1}`)
  }))
  const all = [...tableau.flat(), ...foundations.flat(), ...players.flatMap(p => [...p.reserve, ...p.stock, ...p.waste, ...p.drawn === null ? [] : [p.drawn]])]
  if (new Set(all).size !== all.length) wrong.push('a card twice')
  const faces = new Map<string, number>()
  for (const card of all) faces.set(name(card), (faces.get(name(card)) ?? 0) + 1)
  for (const [face, count] of faces) if (count > 2) wrong.push(`${face} ${count} times`)
  return wrong
}
/** The whole position, hidden cards included: the session's own record of the game. */
const inside = (session: Session) => (session as unknown as { state: GameState }).state.position

describe('every position of the tutorial can happen in a real game', () => {
  for (const scene of Object.keys(scenes) as SceneName[]) it(scene, () => {
    const session = new Session(scenes[scene](), 'local'), found: string[] = []
    const look = (when: string) => { for (const why of impossible(inside(session))) found.push(`${when}: ${why}`) }
    look('start')
    if (scene === 'game') {
      let reply = session.view(), missed = false
      for (let i = 1; i < 80 && !reply.view.end; i++) {
        const { position } = reply.view, next = position.active === 1 ? partnerStep(position, !missed) : { step: advise(position).step, missed: undefined }
        reply = session.execute(commandOf(next.step), BUDGET)
        look('step ' + i)
        if (!next.missed) continue
        missed = true
        session.execute({ kind: 'call', baseline: reply.view.history.length - 1 }, BUDGET)
        session.execute(commandOf(next.missed, true), BUDGET)
        reply = session.execute({ kind: 'finish' }, BUDGET)
        look('proof ' + i)
      }
      expect(reply.view.end).toBeTruthy()
    } else {
      expect(taught[scene]?.length).toBeGreaterThan(0)
      let proving = false
      taught[scene]!.forEach((step: Step, i) => {
        const before = session.view().view
        const command = 'tap' in step && step.tap === 'call' ? { kind: 'call' as const, baseline: before.history.length - 1 } : commandOf(step, proving)
        if ('tap' in step && step.tap === 'call') proving = true
        if ('tap' in step && step.tap === 'finish') proving = false
        const { message } = session.execute(command, BUDGET)
        expect(message === '' || message.startsWith('Correct TOUCH'), `${i} ${JSON.stringify(step)} ${message}`).toBe(true)
        look('step ' + (i + 1))
      })
    }
    expect(found).toEqual([])
  })
  it('the example cards too', () => {
    expect(impossible({ tableau: [examples.sides], foundations: [examples.center], players: [] } as unknown as Position)).toEqual([])
  })
})
