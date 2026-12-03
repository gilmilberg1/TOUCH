// Composes the 30-second vertical promo videos (English and Arabic) from the scenes and stills that
// promo.spec.ts captured. Run from the repository root after the capture:
//   npx playwright test -c scripts/promo/promo.config.ts && node scripts/promo/compose.mjs
// Needs ffmpeg on the PATH. PROMO_OUT must match the capture run (both default to the same folder).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const OUT = path.resolve(process.env.PROMO_OUT ?? path.join(tmpdir(), 'touch-promo'))
const DEST = path.resolve('docs/store')
const FPS = 30
const FADE = 0.3 // crossfade between segments
const layout = JSON.parse(readFileSync(path.join(OUT, 'layout.json'), 'utf8'))
const timing = name => JSON.parse(readFileSync(path.join(OUT, name, 'timing.json'), 'utf8'))
const play = timing('play'), touch = timing('touch'), modes = timing('modes'), win = timing('win')

// Each segment shows a window of a captured scene (start, in clip seconds) for `length` output seconds.
// `speed` plays a window faster; `full` fills the frame instead of sitting in the phone frame.
// Lengths add up to 30 s once the six crossfades overlap.
const segments = [
  { scene: 'hook', start: 0.45, length: 3.0, caption: 1, full: true },          // first lit frame of the app
  { scene: 'play', start: play.marks.tap - 0.6, length: 5.0, caption: 2 },      // finger reaches the button
  { scene: 'play', length: 5.0, caption: 3 },                                    // continues the same game
  { scene: 'touch', start: touch.marks.table + 0.35, length: 6.9, caption: 4 }, // the drag, the call, the proof
  { scene: 'modes', start: modes.marks.settings - 0.55, length: 5.7, caption: 5, speed: 1.5 },
  { scene: 'win', start: win.marks.table + 0.4, length: 3.8, caption: 6 },   // the finger is on its way; the result card holds
  { end: true, length: 2.4 },
]
let at = 0
for (const [i, s] of segments.entries()) {
  const prev = segments[i - 1]
  if (s.scene && s.start === undefined) s.start = prev.start + (prev.length - FADE) * (prev.speed ?? 1)
  s.at = at
  at += s.length - FADE
}
const total = at + FADE
if (Math.abs(total - 30) > 0.01) throw new Error(`segments add up to ${total} s`)

const ffmpeg = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
const stills = path.join(OUT, 'stills')
const work = path.join(OUT, 'segments')
mkdirSync(work, { recursive: true })

/** Renders one segment to a near-lossless intermediate file. */
function segment(s, i, lang) {
  const file = path.join(work, `${lang}-${i + 1}.mp4`)
  const encode = ['-r', String(FPS), '-c:v', 'libx264', '-crf', '10', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-an', file]
  if (s.end) {
    ffmpeg(['-loop', '1', '-framerate', String(FPS), '-t', String(s.length), '-i', path.join(stills, `end-${lang}.png`), ...encode])
    return file
  }
  const speed = s.speed ?? 1
  const { x, y, w, h } = layout.screen
  // The last captured frame holds while the screen stays still, so pad it before cutting the window.
  const clip = `[0:v]tpad=stop_mode=clone:stop_duration=6,trim=start=${s.start.toFixed(3)}:duration=${(s.length * speed).toFixed(3)},` +
    `setpts=(PTS-STARTPTS)/${speed},fps=${FPS},scale=${s.full ? `${layout.width}:${layout.height}` : `${w}:${h}`}:flags=lanczos,setsar=1`
  // The caption fades in and settles from 30 px lower.
  const caption = `[cap]format=rgba,fade=t=in:st=0.2:d=0.4:alpha=1[c]`
  const rise = `y='30*pow(min(1\\,max(0\\,1-(t-0.2)/0.5))\\,2)':eval=frame:shortest=1`
  const inputs = ['-i', path.join(OUT, s.scene, 'clip.mp4')]
  const still = name => ['-loop', '1', '-framerate', String(FPS), '-i', path.join(stills, name)]
  let graph
  if (s.full) {
    inputs.push(...still(`caption-${lang}-${s.caption}.png`))
    graph = `${clip}[v];[1:v]null[cap];${caption};[v][c]overlay=0:${rise}`
  } else {
    inputs.push(...still('background.png'), ...still('bezel.png'), ...still(`caption-${lang}-${s.caption}.png`))
    graph = `${clip}[v];[1:v]trim=duration=${s.length}[bg];[bg][v]overlay=${x}:${y}:shortest=1[a];` +
      `[a][2:v]overlay=0:0:shortest=1[b];[3:v]null[cap];${caption};[b][c]overlay=0:${rise}`
  }
  ffmpeg([...inputs, '-filter_complex', graph, '-t', String(s.length), ...encode])
  return file
}

/** The game's own sounds for every segment that has them, placed on the output timeline. */
function sounds() {
  const parts = []
  for (const [i, s] of segments.entries()) {
    if (!s.scene || s.speed) continue
    const file = path.join(OUT, s.scene, 'audio.webm')
    const offset = timing(s.scene).audioOffset
    if (offset === null || !existsSync(file)) continue
    // Where the next segment continues the same scene, stop at the crossfade so nothing plays twice.
    const same = segments[i + 1]?.scene === s.scene
    const end = s.start + s.length - (same ? FADE : 0)
    if (end <= offset) continue
    parts.push({ file, from: Math.max(0, s.start - offset), to: end - offset, delay: s.at + Math.max(0, offset - s.start) })
  }
  return parts
}

function compose(lang) {
  const files = segments.map((s, i) => segment(s, i, lang))
  const audio = sounds()
  const inputs = files.flatMap(f => ['-i', f]).concat(audio.flatMap(a => ['-i', a.file]))
  const video = []
  let last = '0:v'
  for (let i = 1; i < files.length; i++) {
    const out = i === files.length - 1 ? 'vout' : `x${i}`
    video.push(`[${last}][${i}:v]xfade=transition=fade:duration=${FADE}:offset=${segments[i].at.toFixed(3)}[${out}]`)
    last = out
  }
  // The recorder only writes packets while a sound plays; aresample fills the gaps from their timestamps.
  const tracks = audio.map((a, k) => `[${files.length + k}:a]aresample=48000:async=1:first_pts=0,atrim=start=${a.from.toFixed(3)}:end=${a.to.toFixed(3)},` +
    `asetpts=PTS-STARTPTS,adelay=${Math.round(a.delay * 1000)}:all=1[s${k}]`)
  const mix = `${audio.map((_, k) => `[s${k}]`).join('')}amix=inputs=${audio.length}:normalize=0,volume=6dB,` +
    `apad=whole_dur=${total},atrim=0:${total},afade=t=out:st=${(total - 0.6).toFixed(2)}:d=0.6[aout]`
  const file = path.join(DEST, `promo-${lang}-30s.mp4`)
  ffmpeg([...inputs, '-filter_complex', [...video, ...tracks, mix].join(';'), '-map', '[vout]', '-map', '[aout]',
    '-r', String(FPS), '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', file])
  console.log(file)
}

for (const lang of ['en', 'ar']) compose(lang)
