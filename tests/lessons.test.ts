import { describe, expect, it } from 'vitest'
import { lessons } from '../src/ui/lessons'
import { Session, type Command } from '../src/ui/session'
import { drawn, foundation, move, reserve, table } from './fixtures'

const play = (m: ReturnType<typeof move>): Command => ({ kind: 'play', action: { kind: 'move', move: m } })
// The scripted solution a player would perform for each task lesson, by title.
const solutions: Record<string, Command[]> = {
  'Black on red, red on black': [play(move(table(1), table(0)))],
  'Build a foundation': [play(move(table(0), foundation(0)))],
  'The reserve plays first': [play(move(reserve(0), table(1)))],
  'Draw and play one card': [{ kind: 'play', action: { kind: 'draw' } }, play(move(drawn(0), table(3)))],
  'Discard to end your turn': [{ kind: 'play', action: { kind: 'discard' } }],
  'Load your partner': [play(move(table(0), reserve(1)))],
  'Which move comes first?': [play(move(table(2), foundation(0))), play(move(reserve(0), table(1)))],
  'Call TOUCH': [{ kind: 'call' }, { kind: 'prove', move: move(table(3), table(2)) }, { kind: 'prove', move: move(table(3), foundation(4)) }, { kind: 'finish' }],
}

describe('tutorial lessons', () => {
  for (const lesson of lessons.filter(l => l.done)) {
    it(`${lesson.title} can be completed and is not complete at the start`, () => {
      const session = new Session(lesson.state, 'local')
      for (const command of lesson.setup ?? []) expect(session.execute(command, 5000).message).toBe('')
      let reply = session.view()
      expect(lesson.done!(reply.view, reply.message)).toBe(false)
      for (const command of solutions[lesson.title]) {
        reply = session.execute(command, 5000)
        expect(reply.message.startsWith('Correct') || reply.message === '', reply.message).toBe(true)
      }
      expect(lesson.done!(reply.view, reply.message)).toBe(true)
    })
  }
  it('keeps the independent position intact until the shortest route is taken', () => {
    const lesson = lessons.find(l => l.independent)!
    const session = new Session(lesson.state, 'local')
    const [first, second] = solutions[lesson.title]
    expect(lesson.guard!(second, session.view().view)).toContain('foundation')
    expect(lesson.guard!(first, session.view().view)).toBeUndefined()
    expect(lesson.guard!(second, session.execute(first, 5000).view)).toBeUndefined()
  })
  it('the reserve lesson refuses a draw before the reserve eight is played', () => {
    const lesson = lessons.find(l => l.title === 'The reserve plays first')!
    const reply = new Session(lesson.state, 'local').execute({ kind: 'play', action: { kind: 'draw' } }, 5000)
    expect(reply.message).toBe('Play your reserve before drawing.')
  })
  it('the TOUCH lesson guards ordinary moves until TOUCH is called', () => {
    const lesson = lessons.find(l => l.title === 'Call TOUCH')!
    const session = new Session(lesson.state, 'local')
    for (const command of lesson.setup!) session.execute(command, 5000)
    expect(lesson.guard!(play(move(table(3), table(2))), session.view().view)).toBeTruthy()
  })
})
