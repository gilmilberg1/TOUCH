// Measures how large a round's saved state (its JSON) grows over a game, the size a room stores after every action.
// Usage: npx vite-node scripts/load/state-size.ts -- [games]
import { applyAction, createGame, publicPosition, type GameState } from '../../src/engine'
import { chooseAction } from '../../src/ai'

const games = Number(process.argv.slice(2).filter(a => a !== '--')[0] ?? 8)
const at = [100, 200, 300, 400, 500]
const sizes: Record<number, number[]> = Object.fromEntries(at.map(n => [n, []]))
const finals: { actions: number; kb: number }[] = []
for (let seed = 1; seed <= games; seed++) {
  let state: GameState = createGame(seed)
  let actions = 0
  while (!state.end && actions < 900) {
    const position = publicPosition(state.position)
    const decision = chooseAction(position, 'easy', { seed: actions, budget: 300 })
    if (decision.status === 'unknown') break
    const next = applyAction(state, position.active, decision.action, { budget: 300 })
    if (next.kind === 'rejected') break
    state = next.state
    actions++
    if (sizes[actions]) sizes[actions].push(JSON.stringify(state).length / 1024)
  }
  finals.push({ actions, kb: JSON.stringify(state).length / 1024 })
}
const mean = (xs: number[]) => xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '-'
for (const n of at) console.log(`after ${n} actions: ${mean(sizes[n])} KB (games ${sizes[n].length})`)
console.log('end of game:', finals.map(f => `${f.actions} actions ${f.kb.toFixed(0)} KB`).join(', '))
