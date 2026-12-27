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
// The two premium face skins (scripts/deck/skin_decks.py), chosen in the table settings and open to everyone for now.
const skinFaces: Record<string, Record<string, string>> = {
  ivory: import.meta.glob<string>('./deck-ivory/*.webp', { eager: true, query: '?url', import: 'default' }),
  noir: import.meta.glob<string>('./deck-noir/*.webp', { eager: true, query: '?url', import: 'default' }),
  // Eclipse and Prism, composed from the owner's skin kit and court art (scripts/deck/skin-kit).
  eclipse: import.meta.glob<string>('./deck-eclipse/*.webp', { eager: true, query: '?url', import: 'default' }),
  prism: import.meta.glob<string>('./deck-prism/*.webp', { eager: true, query: '?url', import: 'default' }),
  marble: import.meta.glob<string>('./deck-marble/*.webp', { eager: true, query: '?url', import: 'default' }),
}
export type FaceSkin = 'classic' | 'ivory' | 'noir' | 'eclipse' | 'prism' | 'marble'
const FACE_SKINS: readonly FaceSkin[] = ['classic', 'ivory', 'noir', 'eclipse', 'prism', 'marble']
const FACE_SKIN_KEY = 'touch.faceSkin'
const readFaceSkin = (): FaceSkin => { try { const v = localStorage.getItem(FACE_SKIN_KEY) as FaceSkin; return FACE_SKINS.includes(v) ? v : 'classic' } catch { return 'classic' } }
let faceSkin = readFaceSkin()
const skinListeners = new Set<() => void>()
/** Saves the chosen face skin and redraws every face. */
export function setFaceSkin(skin: FaceSkin) {
  faceSkin = skin
  try { localStorage.setItem(FACE_SKIN_KEY, skin) } catch { /* the choice still holds for this visit */ }
  skinListeners.forEach(listener => listener())
  if (skin !== 'classic') warm(Object.values(skinFaces[skin]))
}
/** The cosmetic value of each face skin, as the Skins screen lists them. */
export const faceSkinValue: Record<FaceSkin, string> = { classic: 'classicface', ivory: 'ivoryface', noir: 'noirface', eclipse: 'eclipseface', prism: 'prismface', marble: 'marbleface' }
export const faceSkinOf = (value: string): FaceSkin => FACE_SKINS.find(skin => faceSkinValue[skin] === value) ?? 'classic'
/** The picture of one card in a face skin, for previews. */
export const faceImage = (skin: FaceSkin, id: ID) => {
  const name = ranks[rank(id) - 1] + 'CDSH'[suit(id)]
  return skin === 'classic' ? faces['./deck/' + name + '.svg'] : skinFaces[skin][`./deck-${skin}/${name}.webp`]
}
export const useFaceSkin = () => useSyncExternalStore(listener => { skinListeners.add(listener); return () => { skinListeners.delete(listener) } }, () => faceSkin)
/** The 3D tables show the original faces (the owner's choice, 2.0.157). Preview check: `?faces=club` brings back the
 *  club deck with its large indices, `?faces=mix` the original faces with a bold corner rank, `?faces=original` the
 *  default again. The choice is kept in this browser. */
export const faceTrial: 'club' | 'mix' | undefined = (() => {
  try {
    const asked = new URLSearchParams(location.search).get('faces')
    if (asked === 'original') localStorage.removeItem('touch-face-trial')
    else if (asked === 'club' || asked === 'mix') localStorage.setItem('touch-face-trial', asked)
    const kept = localStorage.getItem('touch-face-trial')
    if (kept === 'club' || kept === 'mix') { document.documentElement.classList.add('faces-' + kept); return kept }
  } catch { /* the default deck */ }
  return undefined
})()
const useClubDeck = () => useSyncExternalStore(listener => { deckListeners.add(listener); return () => { deckListeners.delete(listener) } }, () => clubTables > 0 && faceTrial === 'club')

// Warm a few faces at a time while the player is in the lobby, the chosen face skin first: a face that is not yet
// decoded shows a plain placeholder for a moment when it first turns over.
const warmedFaces: HTMLImageElement[] = []
const warmQueue: string[] = []
let warmWorkers = 0, warmStarted = false
/** Queues faces to decode; the last ones queued are decoded first. */
function warm(sources: string[]) {
  warmQueue.push(...sources.filter(src => !loadedFaces.has(src)))
  if (!warmStarted) return
  async function decodeNext() {
    warmWorkers++
    for (let src = warmQueue.pop(); src; src = warmQueue.pop()) {
      if (loadedFaces.has(src)) continue
      const image = new Image()
      image.fetchPriority = 'low'
      image.src = src
      try {
        await image.decode()
        warmedFaces.push(image)
        loadedFaces.add(src)
      } catch { /* A visible face retries through its normal image element. */ }
    }
    warmWorkers--
  }
  for (let i = warmWorkers; i < 3 && warmQueue.length > 0; i++) void decodeNext()
}
export function warmDeck() {
  warmStarted = true
  warm([...Object.values(clubFaces), ...Object.values(faces), ...(faceSkin === 'classic' ? [] : Object.values(skinFaces[faceSkin]))])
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
  const skin = useFaceSkin()
  const clubTable = useClubDeck()
  const club = clubTable || skin !== 'classic'
  const name = faceRank + 'CDSH'[faceSuit]
  const classic = faces['./deck/' + name + '.svg']
  const src = skin !== 'classic' ? skinFaces[skin][`./deck-${skin}/${name}.webp`] : club ? clubFaces['./deck-club/' + name + '.svg'] : classic
  const court = rank(id) > 10
  const [readySrc, setReadySrc] = useState(() => loadedFaces.has(src) ? src : undefined)
  const loaded = readySrc === src || loadedFaces.has(src)
  return (
    <span className={'face-art' + (court ? ' court' : '') + (club ? ' club-face' : '') + (skin !== 'classic' ? ' skin-' + skin : '')} data-face-loaded={loaded}>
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
      {clubTable && skin === 'classic' && court && <img className="court-picture" src={classic} alt="" draggable={false} decoding="sync" />}
    </span>
  )
})
