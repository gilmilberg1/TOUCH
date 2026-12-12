/// <reference types="vite/client" />
import { memo, useState, useSyncExternalStore } from 'react'
import { rank, suit, type Card as ID, type Player } from '../engine'
import { BackArt, BackDefs, useBackDesign, type BackArtDesign, type BackDesign } from './backs'

const suits = ['clubs', 'diamonds', 'spades', 'hearts']
// U+FE0E keeps the suits as text: some Android fonts would otherwise draw them as emoji.
const suitMarks = ['♣\uFE0E', '♦\uFE0E', '♠\uFE0E', '♥\uFE0E']
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const loadedFaces = new Set<string>()
const failedFaces = new Set<string>()
export const nameOf = (id: ID, language="en") => language==="he" ? `${["אס","2","3","4","5","6","7","8","9","10","נסיך","מלכה","מלך"][rank(id)-1]} ${["תלתן","יהלום","עלה","לב"][suit(id)]}` : `${ranks[rank(id) - 1]} of ${suits[suit(id)]}`
const faces = import.meta.glob<string>('./deck/*.svg', { eager: true, query: '?url', import: 'default' })
// The club deck (scripts/deck/club_deck.py): large bold indices for the 3D photo tables, where far cards are small.
const clubFaces = import.meta.glob<string>('./deck-club/*.svg', { eager: true, query: '?url', import: 'default' })
let clubTables = 0
const deckListeners = new Set<() => void>()
/** A room whose piles lie on a photographed table in perspective takes the club deck while it is mounted. */
export function holdClubDeck() {
  clubTables++
  deckListeners.forEach(listener => listener())
  return () => { clubTables--; deckListeners.forEach(listener => listener()) }
}
const useClubDeck = () => useSyncExternalStore(listener => { deckListeners.add(listener); return () => { deckListeners.delete(listener) } }, () => clubTables > 0)

// Warm a few faces at a time while the player is in the lobby.
const warmedFaces: HTMLImageElement[] = []
export function warmDeck() {
  const pending = [...Object.values(clubFaces), ...Object.values(faces)]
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
        <BackDefs />
      </defs>
    </svg>
  )
}
/** A card back: the player's own cards wear the chosen design, the opponent's the classic red; `design` overrides both. */
export const Back = memo(function Back({ player, design }: { player: Player; design?: BackDesign }) {
  const mine = useBackDesign()
  const art: BackArtDesign = design ?? (player ? 'opponent' : mine)
  return (
    <svg className="card back" viewBox="0 0 100 140" aria-hidden="true" data-design={art}>
      <rect width="100" height="140" rx="6" fill="#f3ead6" />
      <BackArt design={art} />
    </svg>
  )
})
/**
 * The emblem at the centre of a player's card back alone, for the round seal on their plate: the back's own art,
 * framed on its centre (50, 70) so that only the medallion or motif in the middle shows.
 */
export const BackEmblem = memo(function BackEmblem({ player }: { player: Player }) {
  const mine = useBackDesign()
  const art: BackArtDesign = player ? 'opponent' : mine
  return (
    <svg className="back-emblem" viewBox="26 46 48 48" aria-hidden="true" data-design={art}>
      <BackArt design={art} />
    </svg>
  )
})
export const Face = memo(function Face({ id }: { id: ID }) {
  const faceRank = ranks[rank(id) - 1]
  const faceSuit = suit(id)
  const club = useClubDeck()
  const name = faceRank + 'CDSH'[faceSuit]
  const classic = faces['./deck/' + name + '.svg']
  const src = club ? clubFaces['./deck-club/' + name + '.svg'] : classic
  const court = rank(id) > 10
  const [readySrc, setReadySrc] = useState(() => loadedFaces.has(src) ? src : undefined)
  const loaded = readySrc === src || loadedFaces.has(src)
  return (
    <span className={'face-art' + (court ? ' court' : '') + (club ? ' club-face' : '')} data-face-loaded={loaded}>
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
      {club && court && <img className="court-picture" src={classic} alt="" draggable={false} decoding="sync" />}
    </span>
  )
})
