import { useId } from 'react'
import type { EventTheme } from './eventPlan'

const rad = (deg: number) => deg * Math.PI / 180
const at = (r: number, deg: number, cx = 60, cy = 60) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))] as const
/** A laurel branch along the lower rim: leaves alternate inside and outside the arc. */
const laurel = (from: number, to: number, steps: number) => Array.from({ length: steps }, (_, i) => {
  const deg = from + (to - from) * i / (steps - 1), outer = i % 2 === 0
  const [x, y] = at(outer ? 43 : 39, deg)
  return { x, y, rotate: deg + 90 + (to > from ? -32 : 32) * (outer ? 1 : -1) }
})
const leftLaurel = laurel(178, 104, 9), rightLaurel = laurel(2, 76, 9)

/** The crest of a scheduled event: a gold rim around the event's own emblem. */
export function Emblem({ theme, className }: { theme: EventTheme['id']; className?: string }) {
  const id = useId().replace(/:/g, '')
  const gold = `url(#${id}g)`
  return <svg className={'event-emblem ' + (className ?? '')} viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <linearGradient id={id + 'g'} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff2c2" /><stop offset=".45" stopColor="#e2b85f" /><stop offset=".7" stopColor="#a8772d" /><stop offset="1" stopColor="#f3d58a" />
      </linearGradient>
      <radialGradient id={id + 'f'} cx=".5" cy=".42" r=".62">
        {theme === 'midnight' && <><stop offset="0" stopColor="#2c3c86" /><stop offset="1" stopColor="#0b1033" /></>}
        {theme === 'phoenix' && <><stop offset="0" stopColor="#d4501f" /><stop offset=".55" stopColor="#8a1f12" /><stop offset="1" stopColor="#3a0a07" /></>}
        {theme === 'ivory' && <><stop offset="0" stopColor="#fffaf0" /><stop offset="1" stopColor="#e2d6ba" /></>}
      </radialGradient>
      <linearGradient id={id + 'e'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5fd39a" /><stop offset=".5" stopColor="#168a57" /><stop offset="1" stopColor="#063b25" /></linearGradient>
      <mask id={id + 'm'}><circle cx="56" cy="60" r="23" fill="#fff" /><circle cx="67" cy="51" r="20" fill="#000" /></mask>
    </defs>
    <circle cx="60" cy="60" r="58" fill={gold} />
    <circle cx="60" cy="60" r="58" fill="none" stroke="#5a3a12" strokeOpacity=".55" strokeWidth="1" />
    <circle cx="60" cy="60" r="51.5" fill={`url(#${id}f)`} stroke="#4a2d0c" strokeWidth="1.2" />
    <circle cx="60" cy="60" r="48" fill="none" stroke={theme === 'ivory' ? '#b08a3e' : '#f3d58a'} strokeOpacity=".7" strokeWidth=".8" strokeDasharray="1.2 2.6" />
    {theme === 'midnight' && <>
      <circle cx="56" cy="60" r="23" fill={gold} mask={`url(#${id}m)`} />
      {[[78, 42, 3.2], [86, 60, 2.2], [70, 34, 1.6], [40, 36, 1.4]].map(([x, y, r]) =>
        <path key={x} d={`M${x} ${y - r * 2}L${x + r * .5} ${y - r * .5}L${x + r * 2} ${y}L${x + r * .5} ${y + r * .5}L${x} ${y + r * 2}L${x - r * .5} ${y + r * .5}L${x - r * 2} ${y}L${x - r * .5} ${y - r * .5}Z`} fill="#fff3cf" />)}
      {[...leftLaurel, ...rightLaurel].map((leaf, i) =>
        <ellipse key={i} cx={leaf.x} cy={leaf.y} rx="5.2" ry="2.2" fill={gold} transform={`rotate(${leaf.rotate} ${leaf.x} ${leaf.y})`} />)}
    </>}
    {theme === 'phoenix' && <>
      {[-1, 1].map(side => Array.from({ length: 6 }, (_, i) => {
        const deg = -150 + i * 15, len = 34 - i * 3
        return <path key={side * 10 + i} d={`M0 0Q${len * .5} ${-4.6} ${len} 0Q${len * .5} 4.6 0 0Z`} fill={gold} opacity={1 - i * .06}
          transform={`translate(60 56) scale(${side} 1) rotate(${deg})`} />
      }))}
      <path d="M60 37C66 44 66 58 60 74C54 58 54 44 60 37Z" fill="#fff0c4" />
      <circle cx="60" cy="36" r="4.3" fill="#fff0c4" />
      <path d="M57.5 33.5L60 27.5L62.5 33.5Z" fill="#ffcf6b" />
      {[-9, 0, 9].map(dx => <path key={dx} d={`M60 72C${60 + dx * .4} 82 ${60 + dx * 1.6} 88 ${60 + dx} 98C${60 + dx * 1.7} 92 ${60 + dx * .9} 82 60 72Z`} fill={gold} />)}
    </>}
    {theme === 'ivory' && <>
      <path d="M14 44C34 52 50 38 70 46S100 40 108 52M16 78C38 70 54 86 76 76S98 82 106 72" fill="none" stroke="#c9b893" strokeWidth=".9" />
      <polygon points={Array.from({ length: 8 }, (_, i) => at(36, 22.5 + i * 45).join(',')).join(' ')} fill="none" stroke={gold} strokeWidth="3" />
      <polygon points={Array.from({ length: 8 }, (_, i) => at(25, 22.5 + i * 45).join(',')).join(' ')} fill={`url(#${id}e)`} stroke="#0a3a24" strokeWidth="1" />
      <polygon points={Array.from({ length: 8 }, (_, i) => at(13, 22.5 + i * 45).join(',')).join(' ')} fill="#2fae74" fillOpacity=".55" stroke="#bff3d8" strokeOpacity=".5" strokeWidth=".7" />
      {Array.from({ length: 8 }, (_, i) => { const [x1, y1] = at(13, 22.5 + i * 45), [x2, y2] = at(25, 22.5 + i * 45)
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#bff3d8" strokeOpacity=".45" strokeWidth=".7" /> })}
      <path d="M50 50L58 46L54 56Z" fill="#fff" fillOpacity=".55" />
      {[0, 90, 180, 270].map(deg => { const [x, y] = at(43, deg); return <circle key={deg} cx={x} cy={y} r="2.4" fill={gold} /> })}
    </>}
  </svg>
}

/** A small glyph of the event for the lobby medallion. */
export function EventGlyph({ theme }: { theme: EventTheme['id'] }) {
  return <svg className="event-glyph" viewBox="0 0 24 24" aria-hidden="true">
    {theme === 'midnight' && <path d="M15.5 3.5A9 9 0 1 0 20.5 16 7.5 7.5 0 0 1 15.5 3.5Z" />}
    {theme === 'phoenix' && <path d="M12 2C9 7 13 8 10 12 8.5 10.5 8.5 9 9 7 5.5 9.5 5 14 7.5 17.5 9.5 20.5 14.5 21 17 18 20 14.5 18 9.5 15.5 7.5 16.5 10 15.5 12 14 12.5 15 9 14 5 12 2Z" />}
    {theme === 'ivory' && <path d="M8 3H16L21 8V16L16 21H8L3 16V8Z M9.5 7.5L7.5 9.5V14.5L9.5 16.5H14.5L16.5 14.5V9.5L14.5 7.5Z" fillRule="evenodd" />}
  </svg>
}

/** The champion's cup. */
export function Trophy({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return <svg className={'event-trophy ' + (className ?? '')} viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#a8772d" /><stop offset=".35" stopColor="#fff2c2" /><stop offset=".6" stopColor="#e2b85f" /><stop offset="1" stopColor="#8a5f22" />
    </linearGradient></defs>
    <g fill={`url(#${id})`} stroke="#5a3a12" strokeWidth=".8" strokeLinejoin="round">
      <path d="M19 15H11C11 24 15 28 21 29L22 26C17 25 15 22 15 18H19Z" />
      <path d="M45 15H53C53 24 49 28 43 29L42 26C47 25 49 22 49 18H45Z" />
      <path d="M17 8H47V20C47 30 40 36 32 36S17 30 17 20Z" />
      <path d="M29 36H35V44H29Z" />
      <path d="M22 44H42L44 50H20Z" />
      <path d="M17 50H47V57H17Z" />
    </g>
    <path d="M32 13L34 18.5H39.5L35 22L36.7 27.5L32 24L27.3 27.5L29 22L24.5 18.5H30Z" fill="#fff6d8" opacity=".9" />
    <path d="M21 11V20C21 25 23 28 26 30" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
}
