import { simulate } from '../src/ai/simulation'
import type { AiDifficulty } from '../src/ai'

const levels: readonly AiDifficulty[] = ['easy', 'normal', 'hard', 'expert']
const args = process.argv.slice(2)
function argument(name: string, fallback: string): string {
  const index = args.indexOf(`--${name}`)
  return index < 0 ? fallback : args[index + 1] ?? ''
}
function integer(name: string, fallback: number, minimum: number): number {
  const value = Number(argument(name, String(fallback)))
  if (!Number.isSafeInteger(value) || value < minimum) throw new Error(`Invalid --${name}`)
  return value
}
function level(name: string, fallback: AiDifficulty): AiDifficulty {
  const value = argument(name, fallback)
  if (!levels.includes(value as AiDifficulty)) throw new Error(`Invalid --${name}`)
  return value as AiDifficulty
}
const first = integer('seed', 1, 0)
const games = integer('games', 1, 1)
const moveCap = integer('move-cap', 1200, 0)
const budget = integer('budget', 10_000, 0)
console.log(JSON.stringify(simulate({
  seeds: Array.from({ length: games }, (_, i) => first + i),
  difficulties: [level('north', 'normal'), level('south', 'hard')], moveCap, budget,
}), null, 2))
