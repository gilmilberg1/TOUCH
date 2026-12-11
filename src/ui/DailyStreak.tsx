import { useId, useState } from 'react'
import { translate, type Language } from './language'
import { liveStreak, today, type Daily } from './progress'

/**
 * Where the player stands in the seven-day cycle of the daily deal. Both the Play shortcut and the Club panel
 * read it, so they always agree. `done` counts the completed days of the current cycle; `current` is the day
 * still to play (-1 once today is done).
 */
export function streakCycle(daily: Daily, date = today()) {
  const streak = liveStreak(daily, date)
  const todayDone = !!daily.results[date]
  const full = streak > 0 && streak % 7 === 0
  const done = todayDone ? (full ? 7 : streak % 7) : (full ? 0 : streak % 7)
  return { streak, best: daily.bestStreak, todayDone, done, current: !todayDone && done < 7 ? done : -1 }
}

/** A spade on a 24-unit grid, shared by the ring and the cards. */
const SPADE = 'M12 2.2C9.6 6.1 4.2 8.7 4.2 13.1a3.9 3.9 0 0 0 6.6 2.8c-.3 2-1 3.7-2.6 5.1h7.6c-1.6-1.4-2.3-3.1-2.6-5.1a3.9 3.9 0 0 0 6.6-2.8c0-4.4-5.4-7-7.8-10.9z'

const point = (cx: number, cy: number, r: number, degrees: number) => {
  const a = (degrees * Math.PI) / 180
  return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`
}

/** One ring segment as a filled band between two radii, clockwise from the top. */
function band(index: number) {
  const step = 360 / 7, gap = 3.4, outer = 23.4, inner = 17.6
  const start = index * step + gap / 2 - 90, end = (index + 1) * step - gap / 2 - 90
  return `M${point(24, 24, outer, start)} A${outer} ${outer} 0 0 1 ${point(24, 24, outer, end)} L${point(24, 24, inner, end)} A${inner} ${inner} 0 0 0 ${point(24, 24, inner, start)}Z`
}

/** The Play shortcut's emblem: seven metallic segments around a dark emerald centre with a golden spade. */
export function DailyRing({ done }: { done: number }) {
  const id = useId().replace(/:/g, '')
  return <svg className="daily-ring" viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <linearGradient id={id + 'g'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff3c8" /><stop offset=".38" stopColor="#ecc983" /><stop offset=".72" stopColor="#c99a4e" /><stop offset="1" stopColor="#8f6428" />
      </linearGradient>
      <linearGradient id={id + 'e'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1a5741" /><stop offset="1" stopColor="#0a2e22" />
      </linearGradient>
      <radialGradient id={id + 'c'} cx=".5" cy=".42" r=".6">
        <stop offset="0" stopColor="#0f2a20" /><stop offset="1" stopColor="#030a07" />
      </radialGradient>
    </defs>
    {Array.from({ length: 7 }, (_, i) => <path key={i} d={band(i)} className={i < done ? 'on' : 'off'} fill={`url(#${id}${i < done ? 'g' : 'e'})`} />)}
    <circle cx="24" cy="24" r="15.6" fill={`url(#${id}c)`} className="daily-ring-core" />
    <path d={SPADE} className="daily-ring-spade" transform="translate(16.8 16.2) scale(.6)" />
  </svg>
}

/** Plays the completion reveal once per day, on the first Club visit after the day is finished. */
function firstRevealToday(date: string) {
  try {
    if (sessionStorage.getItem('touch-streak-reveal') === date) return false
    sessionStorage.setItem('touch-streak-reveal', date)
    return true
  } catch { return false }
}

/** One almond leaf from `p`, pointing at angle `a` (radians). */
function leaf(x: number, y: number, a: number, length: number) {
  const tx = x + Math.cos(a) * length, ty = y + Math.sin(a) * length
  const mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * length * 0.3, ny = Math.cos(a) * length * 0.3
  const f = (n: number) => n.toFixed(2)
  return `M${f(x)} ${f(y)}Q${f(mx + nx)} ${f(my + ny)} ${f(tx)} ${f(ty)}Q${f(mx - nx)} ${f(my - ny)} ${f(x)} ${f(y)}Z`
}

/** A laurel branch along a circular arc from angle `from` to `to` (degrees), with paired leaves pointing toward the tip. */
function laurelArc(cx: number, cy: number, r: number, from: number, to: number, count: number, size: number) {
  const rad = (d: number) => (d * Math.PI) / 180
  const at = (d: number) => ({ x: cx + r * Math.cos(rad(d)), y: cy + r * Math.sin(rad(d)) })
  const turn = to > from ? 1 : -1, start = at(from), end = at(to)
  const leaves: string[] = []
  for (let i = 0; i < count; i++) {
    const t = (i + 0.35) / count, d = from + (to - from) * t, p = at(d)
    const heading = rad(d) + turn * Math.PI / 2, length = size * (1 - 0.38 * t)
    leaves.push(leaf(p.x, p.y, heading - 0.55, length), leaf(p.x, p.y, heading + 0.55, length))
  }
  leaves.push(leaf(end.x, end.y, rad(to) + turn * Math.PI / 2, size * 0.62))
  return { stem: `M${start.x.toFixed(2)} ${start.y.toFixed(2)}A${r} ${r} 0 0 ${turn > 0 ? 1 : 0} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`, leaves: leaves.join('') }
}
const TITLE_BRANCH = laurelArc(30, 20, 18, 116, 238, 6, 10.5)
const WREATH_BRANCH = laurelArc(20, 4, 16.5, 92, 198, 5, 8)

/** The title's laurel: a half wreath leaning outward; the right one is mirrored in CSS. */
const laurel = <svg className="laurel" viewBox="2 -2 32 40" aria-hidden="true">
  <path className="laurel-stem" d={TITLE_BRANCH.stem} /><path className="laurel-leaves" d={TITLE_BRANCH.leaves} />
</svg>

/** The seventh card's wreath: two branches meeting under the number. */
const wreath = <svg className="streak-wreath" viewBox="0 -4 40 30" aria-hidden="true">
  {[1, -1].map(side => <g key={side} transform={side < 0 ? 'translate(40 0) scale(-1 1)' : undefined}>
    <path className="laurel-stem" d={WREATH_BRANCH.stem} /><path className="laurel-leaves" d={WREATH_BRANCH.leaves} /></g>)}
</svg>

const spade = (className: string) => <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d={SPADE} /></svg>
const crown = <svg className="streak-crown" viewBox="0 0 24 16" aria-hidden="true"><path d="M2 15 0.6 4.2l6.2 4.6L12 1l5.2 7.8 6.2-4.6L22 15z" /></svg>
const tick = <svg className="tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.4 8.3l2.4 2.4 4.9-5.2" /></svg>

/** Club's Daily Streak: seven cards for the week's cycle, the current day lit, the seventh a crowned milestone. */
export function DailyStreakPanel({ language, daily, play }: { language: Language; daily: Daily; play: () => void }) {
  const t = (text: string) => translate(language, text)
  const cycle = streakCycle(daily)
  const [reveal] = useState(() => cycle.todayDone && firstRevealToday(today()))
  const day = Math.min(cycle.done + (cycle.todayDone ? 0 : 1), 7)
  return <section className="streak-panel" aria-labelledby="streak-title">
    <div className="streak-head">
      {laurel}
      <h3 id="streak-title">{t('Daily Streak')}</h3>
      <span className="mirror">{laurel}</span>
    </div>
    <small className="streak-sub">{t('PLAY DAILY · 7-DAY REWARD')}</small>
    <ol className="streak-days">
      {Array.from({ length: 7 }, (_, i) => {
        const finished = i < cycle.done, playing = i === cycle.current, milestone = i === 6
        const classes = ['streak-day', finished && 'done', playing && 'current', milestone && 'milestone',
          reveal && i === cycle.done - 1 && 'reveal'].filter(Boolean).join(' ')
        return <li key={i} className={classes} aria-label={`${t('Day')} ${i + 1}${finished ? ' ✓' : ''}`}>
          {milestone && crown}
          {!milestone && spade('corner')}
          <b>{i + 1}</b>
          {milestone ? wreath : spade('suit')}
          {finished && tick}
        </li>
      })}
    </ol>
    <p className="streak-foot"><span>{t('Day')} {day} {t('of')} 7</span></p>
    <div className="streak-actions">
      <span>{t('Streak')} {cycle.streak} · {t('Best')} {cycle.best}</span>
      <button className="streak-play" onClick={play}>{t(cycle.todayDone ? 'Results' : 'Play')}</button>
    </div>
  </section>
}
