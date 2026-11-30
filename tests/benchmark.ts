import { createGame, findChainTransfer, findFoundationRoute, publicPosition, type SearchResult } from '../src/engine'
import { fixture, personal, routeBoard } from './fixtures'

const loading = routeBoard()
loading.tableau = [loading.tableau[0], [12], [25], [38], [51], [24], [37], [10]]
const loadBoard = publicPosition(fixture({
  ...loading, players: [personal({ stock: [42] }), personal({ stock: [44], waste: [21] })],
}).position)
const crowded = publicPosition(fixture({
  tableau: [
    [12, 24, 10, 22, 8], [25, 37, 23, 35], [38, 50, 36, 48], [51, 11, 49, 9, 47],
    [64, 76, 62], [77, 89, 75, 87, 73, 85], [90, 102, 88, 100, 86, 98], [103, 63, 101],
  ], players: [personal({ reserve: [1, 6] }), personal({ reserve: [21], waste: [34] })],
}).position)
const initial = Array.from({ length: 32 }, (_, seed) => publicPosition(createGame(seed).position))

function measure(label: string, run: () => SearchResult, iterations = 11) {
  run()
  const results = Array.from({ length: iterations }, () => {
    const start = performance.now()
    const result = run()
    return { result, elapsed: performance.now() - start }
  }).sort((a, b) => a.elapsed - b.elapsed)
  const middle = results[Math.floor(iterations / 2)]
  const max = results.at(-1)!
  const { kind, explored } = middle.result
  const cost = middle.result.kind === 'found' ? `, cost ${middle.result.cost}` : ''
  console.log(`${label}: ${kind}${cost}, ${explored} positions, median ${middle.elapsed.toFixed(2)} ms, max ${max.elapsed.toFixed(2)} ms`)
}

const start = performance.now()
const openings = initial.map(position => findFoundationRoute(position))
const elapsed = performance.now() - start
console.log(`32 seeded openings: ${openings.filter(r => r.kind === 'found').length} found, ${openings.filter(r => r.kind === 'no-route').length} no route, ${openings.filter(r => r.kind === 'unknown').length} unknown, ${elapsed.toFixed(2)} ms total, max ${Math.max(...openings.map(r => r.explored))} positions`)
measure('Crowded loading-required route', () => findFoundationRoute(loadBoard))
measure('Crowded 36-card layout, foundation search', () => findFoundationRoute(crowded))
measure('Crowded 36-card layout, foundation search with cap 32', () => findFoundationRoute(crowded, { budget: 32 }))
measure('Crowded 36-card layout, two-card chain', () => findChainTransfer(crowded, 0, 4, 2))
