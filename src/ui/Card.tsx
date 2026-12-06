/// <reference types="vite/client" />
import { memo, useState } from 'react'
import { rank, suit, type Card as ID, type Player } from '../engine'

const suits = ['clubs', 'diamonds', 'spades', 'hearts']
// U+FE0E keeps the suits as text: some Android fonts would otherwise draw them as emoji.
const suitMarks = ['♣\uFE0E', '♦\uFE0E', '♠\uFE0E', '♥\uFE0E']
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const loadedFaces = new Set<string>()
const failedFaces = new Set<string>()
export const nameOf = (id: ID, language="en") => language==="he" ? `${["אס","2","3","4","5","6","7","8","9","10","נסיך","מלכה","מלך"][rank(id)-1]} ${["תלתן","יהלום","עלה","לב"][suit(id)]}` : `${ranks[rank(id) - 1]} of ${suits[suit(id)]}`
const faces = import.meta.glob<string>('./deck/*.svg', { eager: true, query: '?url', import: 'default' })

// Warm a few faces at a time while the player is in the lobby.
const warmedFaces: HTMLImageElement[] = []
export function warmDeck() {
  const pending = Object.values(faces)
  async function decodeNext() {
    for (let src = pending.pop(); src; src = pending.pop()) {
      const image = new Image()
      image.fetchPriority = 'low'
      image.src = src
      try {
        await image.decode()
        warmedFaces.push(image)
        loadedFaces.add(src)
      } catch { /* A visible face retries through its normal image element. */ }
    }
  }
  for (let i = 0; i < 3; i++) void decodeNext()
}

export function Symbols() {
  // Shared definitions for every card back: interlocking-circle guilloche and a soft sheen.
  return (
    <svg className="symbols" width="0" height="0" aria-hidden="true">
      <defs>
        <pattern id="guilloche" width="8" height="8" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#e2c27f" strokeWidth=".32" strokeOpacity=".55">
            <circle cx="0" cy="0" r="4" />
            <circle cx="8" cy="0" r="4" />
            <circle cx="0" cy="8" r="4" />
            <circle cx="8" cy="8" r="4" />
            <circle cx="4" cy="4" r="4" />
          </g>
        </pattern>
        <radialGradient id="back-sheen" cx="50%" cy="42%" r="65%">
          <stop offset="0" stopColor="#fff" stopOpacity=".16" />
          <stop offset="1" stopColor="#000" stopOpacity=".22" />
        </radialGradient>
      </defs>
    </svg>
  )
}
const corners = [[13, 13], [87, 13], [13, 127], [87, 127]]
export const Back = memo(function Back({ player }: { player: Player }) {
  const ink = player ? '#5e1f2a' : '#16314a'
  return (
    <svg className="card back" viewBox="0 0 100 140" aria-hidden="true">
      <rect width="100" height="140" rx="6" fill="#f3ead6" />
      {/* The player's own back follows the chosen card back (a CSS variable); the opponent's stays red. */}
      <rect x="4" y="4" width="92" height="132" rx="4" fill={ink} style={player ? undefined : { fill: `var(--my-back, ${ink})` }} />
      <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#guilloche)" />
      <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-sheen)" />
      <rect x="8" y="8" width="84" height="124" rx="2.5" fill="none" stroke="#d9b56a" strokeWidth=".9" />
      <rect x="10.5" y="10.5" width="79" height="119" rx="1.5" fill="none" stroke="#d9b56a" strokeWidth=".4" />
      {corners.map(([x, y]) => (
        <path key={x * 1000 + y} d={`M${x} ${y - 3.2} ${x + 3.2} ${y} ${x} ${y + 3.2} ${x - 3.2} ${y}Z`} fill="#d9b56a" />
      ))}
      <ellipse cx="50" cy="70" rx="19" ry="25" fill={ink} style={player ? undefined : { fill: `var(--my-back, ${ink})` }} stroke="#d9b56a" strokeWidth="1.1" />
      <ellipse cx="50" cy="70" rx="15.5" ry="21.5" fill="none" stroke="#d9b56a" strokeWidth=".4" />
      <text x="50" y="79" textAnchor="middle" fill="#e8c983" fontFamily="'Instrument Serif', Georgia, serif" fontSize="27">T</text>
      {!player && <g className="laurel-art">
        <rect x="4" y="4" width="92" height="132" rx="4" fill="#152239"/>
        <path d="M50 9L89 35V105L50 131 11 105V35Z M50 15L84 38V102L50 125 16 102V38Z" fill="none" stroke="#dcb972"/>
        <circle cx="50" cy="69" r="22" fill="#203651" stroke="#dcb972"/>
        <path d="M35 63l8 6 7-14 7 14 8-6-4 16H39z" fill="#f2d18a"/>
        {[false,true].map(mirror=><g key={String(mirror)} transform={mirror?'translate(100 0) scale(-1 1)':undefined} fill="#dfc080">
          <path d="M44 102Q20 90 23 63" stroke="#dfc080" fill="none"/>
          {[0,1,2,3].map(i=><ellipse key={i} cx={23+i*i*1.2} cy={71+i*7} rx="2.6" ry="5" transform={`rotate(-36 ${23+i*i*1.2} ${71+i*7})`}/>)}</g>)}
        <path d="m50 25 3 5-3 5-3-5z m0 82 3 5-3 5-3-5z" fill="#f2d18a"/>
      </g>}
    </svg>
  )
})
export const Face = memo(function Face({ id }: { id: ID }) {
  const faceRank = ranks[rank(id) - 1]
  const faceSuit = suit(id)
  const src = faces['./deck/' + faceRank + 'CDSH'[faceSuit] + '.svg']
  const [readySrc, setReadySrc] = useState(() => loadedFaces.has(src) ? src : undefined)
  const loaded = readySrc === src || loadedFaces.has(src)
  return (
    <span className={'face-art' + (rank(id) > 10 ? ' court' : '')} data-face-loaded={loaded}>
      <span className={'card-index' + (faceSuit === 1 || faceSuit === 3 ? ' red' : '')} aria-hidden="true">
        <b>{faceRank}</b><i>{suitMarks[faceSuit]}</i>
      </span>
      {!loaded && (
        <span className={'face-placeholder' + (faceSuit === 1 || faceSuit === 3 ? ' red' : '')} aria-hidden="true">
          <span className="face-placeholder-corner"><strong>{faceRank}</strong><small>{suitMarks[faceSuit]}</small></span>
          <span className="face-placeholder-center">{faceRank}</span>
        </span>
      )}
      <img key={src}
        className={'card face' + (loaded ? ' face-ready' : '')}
        src={src}
        alt=""
        draggable={false}
        decoding="sync"
        onLoad={() => {
          loadedFaces.add(src)
          setReadySrc(src)
        }}
        onError={() => {
          if (!failedFaces.has(src)) {
            failedFaces.add(src)
            console.error('Unable to load card artwork:', src)
          }
        }}
      />
    </span>
  )
})
