import type { Command } from '../src/ui/session'
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const index = (v: unknown, max: number) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max
function slot(v: unknown) {
  if (!record(v)) return false
  if (v.kind === 'foundation' || v.kind === 'tableau') return index(v.index, 7)
  return ['reserve','waste','drawn'].includes(String(v.kind)) && index(v.player, 1)
}
const move = (v: unknown) => record(v) && slot(v.from) && slot(v.to)
export function isCommand(v: unknown): v is Command {
  if (!record(v)) return false
  if (v.kind === 'call') return v.baseline === undefined || index(v.baseline, Number.MAX_SAFE_INTEGER)
  if (v.kind === 'finish') return true
  if (v.kind === 'prove') return move(v.move)
  const a = v.action
  if (v.kind !== 'play' || !record(a)) return false
  if (a.kind === 'move') return move(a.move)
  if (a.kind === 'chain') return index(a.from,7) && index(a.to,7) && index(a.count,104) && a.count !== 0
  return a.kind === 'draw' || a.kind === 'discard' || a.kind === 'pass'
}
