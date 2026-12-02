/// <reference types="vite/client" />
import { memo, useState } from 'react'
import { rank, suit, type Card as ID, type Player } from '../engine'

const suits = ['clubs', 'diamonds', 'spades', 'hearts']
const suitMarks = ['♣', '♦', '♠', '♥']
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
  return (
    <svg className="symbols" width="0" height="0" aria-hidden="true">
      <defs>
        <pattern id="weave" width="12" height="12" patternUnits="userSpaceOnUse">
          <path
            d="M0 6 6 0 12 6 6 12Z"
            fill="none"
            stroke="#e9d6a6"
            strokeWidth=".45"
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
      <rect x="7" y="7" width="86" height="126" rx="3" fill="url(#weave)" stroke="#dec99f" />
      <rect x="11" y="11" width="78" height="118" rx="2" fill="none" stroke="#dec99f" strokeWidth=".6" />
      <path d="M50 32 78 70 50 108 22 70Z" fill={ink} stroke="#d7bd88" strokeWidth="1.2" />
      <path d="M50 38 73 70 50 102 27 70Z" fill="none" stroke="#d7bd88" strokeWidth=".6" />
      <circle cx="50" cy="70" r="13" fill="none" stroke="#d7bd88" strokeWidth=".7" />
      <path d="M44 62h12M50 62v16" fill="none" stroke="#f0ddb3" strokeWidth="2" strokeLinecap="round" />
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
    <span className="face-art" data-face-loaded={loaded}>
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
