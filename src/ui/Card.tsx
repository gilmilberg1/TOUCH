/// <reference types="vite/client" />
import { memo } from 'react'
import { rank, suit, type Card as ID, type Player } from '../engine'

const suits = ['clubs', 'diamonds', 'spades', 'hearts']
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const nameOf = (id: ID) => `${ranks[rank(id) - 1]} of ${suits[suit(id)]}`
const faces = import.meta.glob<string>('./deck/*.svg', { eager: true, query: '?url', import: 'default' })

// Two interlocking engine-turned rosettes are engraved into each deck back.
function rosette(lobes: number, radius: number, depth: number) {
  return (
    Array.from({ length: 361 }, (_, i) => {
      const a = (i * Math.PI) / 180
      const r = radius + depth * Math.cos(lobes * a)
      return (i ? 'L' : 'M') + (50 + r * Math.cos(a)).toFixed(2) + ' ' + (70 + r * Math.sin(a) * 1.4).toFixed(2)
    }).join(' ') + 'Z'
  )
}
const ornament = [rosette(12, 30, 7), rosette(12, 27, 6), rosette(16, 22, 5)]
export function Symbols() {
  return (
    <svg className="symbols" width="0" height="0" aria-hidden="true">
      <defs>
        <pattern id="weave" width="10" height="10" patternUnits="userSpaceOnUse">
          <path
            d="M0 5Q5 -2 10 5Q5 12 0 5ZM5 0Q-2 5 5 10Q12 5 5 0Z"
            fill="none"
            stroke="#e9d6a6"
            strokeWidth=".48"
          />
        </pattern>
      </defs>
    </svg>
  )
}
export const Back = memo(function Back({ player }: { player: Player }) {
  const ink = player ? '#622632' : '#15384a'
  return (
    <svg className="card back" viewBox="0 0 100 140" aria-hidden="true">
      <rect width="100" height="140" rx="6" fill="#ede2c9" />
      <rect x="3" y="3" width="94" height="134" rx="4" fill={ink} />
      <rect x="7" y="7" width="86" height="126" rx="2" fill="url(#weave)" stroke="#dec99f" />
      <ellipse cx="50" cy="70" rx="38" ry="53" fill={ink} stroke="#ccb58b" />
      {ornament.map((path) => (
        <path key={path} d={path} fill="none" stroke="#e5cea0" strokeWidth=".85" />
      ))}
      <path d="m50 51 13 19-13 19-13-19z" fill="#d5b67d" />
      <path d="m50 61 6 9-6 9-6-9z" fill={ink} />
    </svg>
  )
})
export const Face = memo(function Face({ id }: { id: ID }) {
  const filename = ranks[rank(id) - 1] + 'CDSH'[suit(id)]
  return <img className="card face" src={faces['./deck/' + filename + '.svg']} alt="" draggable={false} />
})
