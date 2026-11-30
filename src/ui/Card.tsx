import { memo } from 'react'
import { rank, suit, type Card as ID, type Player } from '../engine'

const suits = ['clubs', 'diamonds', 'spades', 'hearts']
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const nameOf = (id: ID) => `${ranks[rank(id) - 1]} of ${suits[suit(id)]}`
const shapes = [
  'M0-9C-6-9-7-3-4 0C-12-3-11 8-5 7Q-2 7-1 4L-3 10H3L1 4Q3 8 7 7C13 5 9-3 4 0C8-4 5-9 0-9Z',
  'M0-10 7 0 0 10-7 0Z',
  'M0-10C-3-5-10-1-9 4Q-7 10-1 5L-3 10H3L1 5Q7 10 9 4C10-1 3-5 0-10Z',
  'M0 9C-3 5-11-1-8-6Q-4-12 0-5Q5-12 8-6C11-1 3 6 0 9Z',
]
function pip(x: number, y: number, suitNo: number, scale: number, flip = false) {
  return (
    <path
      key={x + ',' + y}
      d={shapes[suitNo]}
      transform={`translate(${x} ${y}) scale(${scale}) rotate(${flip ? 180 : 0})`}
    />
  )
}
function Court({ value, s }: { value: number; s: number }) {
  return (
    <g stroke="#463c34" strokeWidth=".9" strokeLinejoin="round">
      <rect x="19" y="21" width="62" height="98" rx="2" fill="#dfc998" />
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 70)`}>
          <path d="M20 70V57L38 49 54 47 75 56 80 70Z" fill={s % 2 ? '#993d43' : '#254956'} />
          <path d="m25 70 17-19 6 1-12 18Zm25 0 13-17 6 2-12 15Z" fill="#cb9e52" />
          <path d="M38 45Q32 39 39 30L58 29Q68 35 61 48L56 53 42 50Z" fill="#523b32" />
          <path d="M42 33Q46 30 56 33L56 39 60 43 56 44Q57 51 50 51L43 47 40 39Z" fill="#f1d6ac" />
          <path d="m49 37 5 1m-1 7 3-1M42 35q-3 4 0 8" fill="none" />
          <circle cx="52" cy="39" r=".9" />
          <path
            d={
              value === 11
                ? 'M36 33Q35 26 44 26L55 29 61 33 48 32Z'
                : value === 12
                  ? 'M37 34 38 25 43 29 48 23 53 29 58 24 59 34Z'
                  : 'M36 34 33 24 42 28 48 20 54 28 62 24 60 34Z'
            }
            fill="#c59a50"
          />
          {value === 13 && <path d="M42 44q6 6 14 2-1 7-7 9l-6-5Z" fill="#79513c" />}
          <path d="m25 60 1-22 3-4 1 4-2 23m-6-3 11 1" fill="#e6d7b5" />
          <g fill="#eed7a5" stroke="none">
            {pip(57, 62, s, 0.46)}
          </g>
          <path d="M22 68h56" stroke="#c49e60" />
        </g>
      ))}
    </g>
  )
}
export function Symbols() {
  return (
    <svg width="0" height="0" className="symbols" aria-hidden="true">
      <defs>
        <pattern id="weave" width="9" height="14" patternUnits="userSpaceOnUse">
          <path d="m0 7 4.5-7L9 7l-4.5 7Z" fill="none" stroke="#e8d8b3" strokeOpacity=".48" strokeWidth=".7" />
          <circle cx="4.5" cy="7" r="1" fill="#d7c199" />
        </pattern>
      </defs>
    </svg>
  )
}
export const Back = memo(function Back({ player }: { player: Player }) {
  return (
    <svg className="card back" viewBox="0 0 100 140" aria-hidden="true">
      <rect x="1" y="1" width="98" height="138" rx="6" fill="#eddfc8" />
      <rect x="4" y="4" width="92" height="132" rx="4" fill={player ? '#703947' : '#2c4659'} />
      <rect x="7" y="7" width="86" height="126" rx="3" fill="url(#weave)" stroke="#ddc99e" />
      <g transform="translate(50 70)" stroke="#d6c096" fill={player ? '#673441' : '#243d50'}>
        <path d="M0-30 24 0 0 30-24 0Z" />
        <path d="M0-25 19 0 0 25-19 0Z" />
        <path d={shapes[2]} fill="#d6c096" />
      </g>
    </svg>
  )
})
export const Face = memo(function Face({ id }: { id: ID }) {
  const value = rank(id),
    s = suit(id)
  const positions: number[][] = []
  if (value === 1) positions.push([50, 70])
  else if (value <= 3) {
    positions.push([50, 38], [50, 102])
    if (value === 3) positions.push([50, 70])
  } else if (value <= 10) {
    const rows = value < 6 ? 2 : value < 9 ? 3 : 4
    for (const x of [35, 65]) for (let i = 0; i < rows; i++) positions.push([x, 36 + (68 * i) / (rows - 1)])
    if (value === 5 || value === 9) positions.push([50, 70])
    if (value === 7 || value === 8) positions.push([50, 52])
    if (value === 8) positions.push([50, 88])
    if (value === 10) positions.push([50, 46], [50, 94])
  }
  return (
    <svg className="card face" viewBox="0 0 100 140" fill={s % 2 ? '#a23241' : '#242c2b'} aria-hidden="true">
      <rect x=".7" y=".7" width="98.6" height="138.6" rx="6" fill="#fff9ea" stroke="#c5bda8" />
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 70)`}>
          <text
            x="11"
            y="21"
            textAnchor="middle"
            fontFamily="Georgia,serif"
            fontSize={value === 10 ? 17 : 21}
            fontWeight="bold"
          >
            {ranks[value - 1]}
          </text>
          {pip(11, 30, s, 0.52)}
        </g>
      ))}
      {value > 10 ? (
        <Court value={value} s={s} />
      ) : (
        positions.map(([x, y]) => pip(x, y, s, value === 1 ? 2.2 : value <= 3 ? 1.16 : 0.85, y > 70))
      )}
    </svg>
  )
})
