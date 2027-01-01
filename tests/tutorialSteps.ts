import type { SceneName } from '../src/ui/learn/scenes'
import type { Step } from '../src/ui/learn/script'

const carry = (from: string, to: string): Step => ({ from, to })
const draw: Step = { tap: 'stock' }, call: Step = { tap: 'call' }, finish: Step = { tap: 'finish' }
// What the golden touch shows and the player is asked for, scene by scene (Tutorial.tsx).
export const taught: Partial<Record<SceneName, Step[]>> = {
  goal: Array.from({ length: 4 }, () => carry('reserve-0', 'foundation-0')),
  center: [carry('reserve-0', 'foundation-0'), carry('reserve-0', 'foundation-0'), carry('reserve-0', 'foundation-0'), carry('reserve-0', 'foundation-1'), carry('reserve-0', 'foundation-3')],
  sides: [carry('reserve-0', 'tableau-3'), carry('reserve-0', 'tableau-3'), carry('reserve-0', 'tableau-1')],
  wrong: [carry('reserve-0', 'tableau-3'), carry('reserve-0', 'tableau-4')],
  clearWatch: [carry('tableau-0', 'tableau-3'), carry('reserve-0', 'tableau-0')],
  clear: [carry('tableau-4', 'tableau-1'), carry('reserve-0', 'tableau-4')],
  runWatch: [{ from: 'tableau-0', to: 'tableau-3', count: 2 }],
  run: [{ from: 'tableau-6', to: 'tableau-1', count: 3 }, carry('reserve-0', 'tableau-6')],
  loadWatch: [carry('reserve-0', 'reserve-1')],
  load: [carry('reserve-0', 'reserve-1'), carry('reserve-0', 'waste-1'), carry('tableau-4', 'reserve-1'), carry('reserve-0', 'tableau-4')],
  wayWatch: [carry('tableau-1', 'tableau-5'), carry('tableau-1', 'foundation-2')],
  way: [carry('tableau-4', 'tableau-0'), carry('tableau-4', 'foundation-2')],
  wayRival: [carry('tableau-2', 'reserve-1'), carry('tableau-2', 'foundation-0')],
  orderWatch: [carry('tableau-1', 'foundation-0'), carry('reserve-0', 'tableau-3'), carry('reserve-0', 'reserve-1')],
  order: [carry('tableau-1', 'foundation-1'), carry('reserve-0', 'tableau-0'), carry('reserve-0', 'reserve-1'), draw],
  stock: [draw, carry('drawn-0', 'tableau-3'), draw, carry('drawn-0', 'tableau-1'), draw, carry('drawn-0', 'waste-0')],
  out: [carry('reserve-0', 'tableau-0'), draw, carry('drawn-0', 'tableau-5')],
  touchWatch: [carry('reserve-1', 'tableau-2'), call, carry('reserve-1', 'foundation-0'), finish],
  touch: [carry('reserve-1', 'tableau-0'), call, carry('reserve-1', 'foundation-1'), finish],
  hidden: [carry('reserve-1', 'tableau-0'), call, carry('tableau-2', 'tableau-6'), carry('tableau-2', 'foundation-0'), finish],
  taps: [carry('reserve-0', 'tableau-0'), carry('reserve-0', 'tableau-2'), { from: 'tableau-6', to: 'tableau-3', count: 2 }],
  twice: [carry('reserve-0', 'tableau-5'), carry('reserve-0', 'tableau-7')],
  flickWatch: [draw, carry('drawn-0', 'waste-0')],
  flick: [draw, carry('drawn-0', 'waste-0')],
  buttons: [carry('reserve-0', 'tableau-0')],
}
