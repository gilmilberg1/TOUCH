/**
 * Quiet table sounds synthesized with Web Audio (no audio files) plus short vibrations on
 * phones. Everything is best effort: missing APIs or a blocked audio context are ignored.
 */
export type Cue = 'place' | 'draw' | 'touch' | 'win' | 'lose' | 'refuse' | 'turn' | 'alarm' | 'crack' | 'chime'

let context: AudioContext | undefined
let enabled = true
export function setSoundEnabled(on: boolean) { enabled = on }
let shaking = true
/** Vibration has its own switch: a player may want the buzz without the sound, or the other way round. */
export function setVibrationEnabled(on: boolean) { shaking = on }

function audio(): AudioContext | undefined {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return undefined
    context ??= new Ctor()
    if (context.state === 'suspended') void context.resume()
    return context
  } catch { return undefined }
}

/** A short band-passed noise burst: the soft slap of a card on felt. */
function slap(ctx: AudioContext, at: number, pitch: number, level: number, length = 0.05) {
  const frames = Math.ceil(ctx.sampleRate * length)
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 3
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = pitch
  filter.Q.value = 0.9
  const gain = ctx.createGain()
  gain.gain.value = level
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start(at)
}

/** A soft bell-like tone that fades out. */
function bell(ctx: AudioContext, at: number, frequency: number, level: number, length = 0.6) {
  const oscillator = ctx.createOscillator()
  oscillator.type = 'sine'
  oscillator.frequency.value = frequency
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(level, at + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  oscillator.connect(gain).connect(ctx.destination)
  oscillator.start(at)
  oscillator.stop(at + length + 0.05)
}

const vibrations: Record<Cue, number | number[]> = { place: 8, draw: 6, touch: [18, 40, 18], win: [30, 60, 30, 60, 60], lose: 40, refuse: [12, 30, 12], turn: [35, 70, 35], alarm: [70, 50, 70, 50, 180], crack: [14, 30, 22], chime: 10 }

type Bridge = { vibrate?: (pattern: string) => void }
function vibrate(pattern: number | number[]) {
  try {
    // The Android app vibrates natively; browsers use the Vibration API where it exists.
    const bridge = (window as unknown as { TouchAndroid?: Bridge }).TouchAndroid
    if (typeof bridge?.vibrate === 'function') bridge.vibrate(([] as number[]).concat(pattern).join(','))
    else navigator.vibrate?.(pattern)
  } catch { /* optional */ }
}

/** A short vibration of its own (pack gestures), when vibration is on. */
export function buzz(pattern: number | number[]) { if (shaking) vibrate(pattern) }

export function cue(kind: Cue) {
  if (shaking) vibrate(vibrations[kind])
  if (!enabled) return
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime + 0.01
  switch (kind) {
    case 'place': slap(ctx, now, 1500, 0.5); break
    case 'draw': slap(ctx, now, 2600, 0.3, 0.035); break
    case 'refuse': slap(ctx, now, 380, 0.45, 0.07); break
    case 'touch': bell(ctx, now, 784, 0.12, 0.35); bell(ctx, now + 0.09, 1175, 0.1, 0.5); break
    // TOUCH was called: a hit on the table, then a bright rising fanfare.
    case 'alarm':
      slap(ctx, now, 220, 0.8, 0.12)
      ;[523, 659, 784, 1047, 1319].forEach((f, i) => bell(ctx, now + 0.05 + i * 0.07, f, 0.13, 0.7))
      bell(ctx, now + 0.45, 1568, 0.1, 1.1)
      break
    case 'win': [523, 659, 784, 1047].forEach((f, i) => bell(ctx, now + i * 0.12, f, 0.1, 0.9)); break
    // A TOUCH pack: the wax seal cracks open, then each item it holds chimes as it turns over.
    case 'crack': slap(ctx, now, 900, 0.55, 0.06); slap(ctx, now + 0.05, 420, 0.4, 0.09); bell(ctx, now + 0.12, 1047, 0.06, 0.8); break
    case 'chime': bell(ctx, now, 1319, 0.08, 0.6); bell(ctx, now + 0.06, 1760, 0.05, 0.7); break
    case 'lose': bell(ctx, now, 392, 0.08, 0.7); bell(ctx, now + 0.16, 330, 0.07, 0.9); break
  }
}

type Entry = { kind: 'action'; action: { kind: string } } | { kind: 'touch' }
/** Pick the cue for what changed between two views of the round. */
export function cueFor(before: { history: readonly Entry[] } | undefined, after: { history: readonly Entry[]; end?: { kind: string; player?: number } }, message: string): Cue | undefined {
  if (after.end && !(before as { end?: unknown } | undefined)?.end) return after.end.kind === 'win' && after.end.player === 0 ? 'win' : 'lose'
  const added = before ? after.history.slice(before.history.length) : []
  const last = added.at(-1)
  if (last?.kind === 'touch') return 'touch'
  if (last?.kind === 'action') return last.action.kind === 'draw' ? 'draw' : 'place'
  if (message && before && after.history.length === before.history.length) return 'refuse'
  return undefined
}
