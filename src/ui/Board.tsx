import {translate,type Language} from './language'
import { createPortal } from 'react-dom'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { isLight } from './graphics'
import { canMove, findChainTransfer, listMoves, rank, reserveObligations, type Player, type Slot } from '../engine'
import { Back, BackEmblem, Face, nameOf } from './Card'
import { cue } from './sound'
import { animateTable, carrySizes, cssMatrix, flyCard, onPlane, placementOf, repaintTable, resized, scaledAbout, SETTLE_MS, shifted, type Drop, type Frame, type Placement } from './animateTable'
import type { Command, Screen } from './session'
import { boxTransform, photoLayout, project } from './photoTable'
import { reducedMotion } from './motion'

/** How thick a pile looks: 0 for a single card, then thin, medium and thick stacks. */
const depth = (cards: number) => cards < 2 ? 0 : cards < 5 ? 1 : cards < 13 ? 2 : 3

export const seats = ['Me', 'Partner']
type Pick = { slot: Slot; count: number; id: number }
const label = (slot: Slot, language: Language, self: Player = 0) =>
  'index' in slot ? `${translate(language, slot.kind)} ${slot.index + 1}` : `${translate(language,seats[Number(slot.player !== self)])} ${translate(language, slot.kind)}`
const key = (slot: Slot) => slot.kind + '-' + ('index' in slot ? slot.index : slot.player)
const parse = (value: string): Slot => {
  const [kind, n] = value.split('-')
  return kind === 'tableau' || kind === 'foundation'
    ? { kind, index: Number(n) }
    : { kind: kind as 'reserve' | 'waste' | 'drawn', player: Number(n) as Player }
}
function TableauLane({ language,
  slot,
  width,
  laneWidth,
  cardWidth,
  length,
  spare = 0,
  outLeft = false,
  children,
}: {
  language:Language
  slot: Slot
  width: number
  laneWidth: number
  cardWidth: number
  length: number
  /** Room a fan may take past its lane toward the middle of the table before it scrolls (the 3D tables). */
  spare?: number
  /** The pile fans out to the left (it lies on the left half of the screen). */
  outLeft?: boolean
  children: React.ReactNode
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const overflow = Math.max(0, Math.ceil(width + 2 - laneWidth - spare))
  // On the 3D tables the top card stays where a lone card sits, at the outer side, and the covered cards reach toward
  // the middle of the table (rightward on the left, leftward on the right), never toward the screen's edge.
  const alone = (laneWidth - cardWidth) / 2
  const fanAt = overflow ? 0 : outLeft ? Math.min(alone, laneWidth - width + spare) : Math.max(-spare, alone - (width - cardWidth))
  // Scroll positions counted from the left edge (0) to the right end, in both writing directions: a right-to-left
  // box counts its scrollLeft from 0 at the right end down to a negative number at the left edge.
  const rtl = (el: HTMLElement) => getComputedStyle(el).direction === 'rtl'
  const setFromLeft = (el: HTMLElement, x: number) => { el.scrollLeft = rtl(el) ? x - (el.scrollWidth - el.clientWidth) : x }
  const fromLeft = (el: HTMLElement) => rtl(el) ? el.scrollLeft + (el.scrollWidth - el.clientWidth) : el.scrollLeft
  // A pile too long for its lane rests scrolled to its last card: the left end on the left, the right end on the right.
  const rest = (el: HTMLElement) => outLeft ? 0 : el.scrollWidth - el.clientWidth
  // The slider spans the box's real scroll range, so both ends of the pile can be reached: on the 3D tables a pile
  // may reach past its lane before it scrolls, so that range is longer than the overflow that decides the scrolling.
  const [range, setRange] = useState(overflow)
  useLayoutEffect(() => {
    const el = scroll.current
    if (el) { setRange(Math.max(1, Math.ceil(el.scrollWidth - el.clientWidth))); setFromLeft(el, rest(el)) }
    if (slider.current) slider.current.value = String(el ? fromLeft(el) : outLeft ? 0 : overflow)
  }, [length, overflow, outLeft, width, range])
  // Scrolling uncovers the cards under the last one; a moment after the finger lets go, the pile glides back to its
  // last card.
  const held = useRef(false)
  const back = useRef<ReturnType<typeof setTimeout>>(undefined)
  const settle = () => {
    clearTimeout(back.current)
    back.current = setTimeout(() => {
      const el = scroll.current
      if (!el) return
      if (held.current) return settle()
      const to = rest(el)
      if (Math.abs(fromLeft(el) - to) > 1) el.scrollTo({ left: rtl(el) ? to - (el.scrollWidth - el.clientWidth) : to, behavior: 'smooth' })
    }, 1200)
  }
  useEffect(() => () => clearTimeout(back.current), [])
  const hold = (on: boolean) => () => { held.current = on; if (!on) settle() }
  return (
    <div className="lane" data-slot={key(slot)} data-overflow={overflow > 0 || undefined} data-out={outLeft ? 'left' : 'right'} aria-label={label(slot,language)}
      // A phone browser may cancel the pointer while it pans the slider, so a finger counts as down until it lifts.
      onPointerDown={hold(true)} onPointerUp={hold(false)} onTouchStart={hold(true)} onTouchEnd={hold(false)} onTouchCancel={hold(false)}>
      <div
        className="fan-scroll"
        ref={scroll}
        onScroll={(e) => {
          if (slider.current) slider.current.value = String(fromLeft(e.currentTarget))
          settle()
        }}
      >
        <div className="fan" style={{ width, '--fan-at': fanAt + 'px' } as CSSProperties}>
          {children}
        </div>
      </div>
      {overflow > 0 && (
        <input
          type="range"
          className="fan-slider"
          ref={slider}
          aria-label={(language==='he'?'גלילה ':'Scroll ') + label(slot,language)}
          dir="ltr"
          min={0}
          max={range}
          onInput={(e) => {
            if (scroll.current) setFromLeft(scroll.current, e.currentTarget.valueAsNumber)
          }}
        />
      )}
    </div>
  )
}
/** A suggested action to point at: slot keys (or `stock-<player>`), plus the chain length for a chain source. */
export type Hint = { from?: string; to?: string; count?: number; key: number }
/** The element that shows a slot on the table: a pile's top card or its empty marker, or the pile cell. */
function spot(root: HTMLElement, slot: string, count = 1): HTMLElement | null {
  if (slot.startsWith('stock-')) return root.querySelector(`[data-stock="${slot.slice(6)}"]`)
  if (slot.startsWith('foundation-')) return root.querySelector(`.foundation-slot[data-slot="${slot}"]`)
  if (slot.startsWith('tableau-')) {
    const lane = root.querySelector(`.lane[data-slot="${slot}"]`)
    return lane?.querySelector<HTMLElement>(`.piece[data-count="${count}"]`) ?? lane?.querySelector<HTMLElement>('.vacant') ?? null
  }
  const el = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`)
  return slot.startsWith('drawn-') ? el : el?.closest<HTMLElement>('.cell') ?? el
}
/** Add a class to the given elements until the returned cleanup runs. */
function mark(elements: (HTMLElement | null)[], name: string) {
  const found = elements.filter((el): el is HTMLElement => !!el)
  found.forEach(el => el.classList.add(name))
  return () => found.forEach(el => el.classList.remove(name))
}
type Props = {
  language:Language; view: Screen; send: (cmd: Command) => void; busy: boolean; self?: Player; names?:[string|undefined,string|undefined]
  /** The guided round follows taps and waits for the normal alarm to finish. */
  onPick?: (id?: number) => void
  onAlarmEnd?: () => void
  highlightLastMove?: boolean
  /** A spectator: both seats show their players' names, and the table is read-only (with busy). */
  spectator?: boolean
  /** Reports whether the opening deal animation is running, so automated play can wait for it. */
  onDealing?: (active: boolean) => void
  /** Highlight the legal destinations of the picked card (games against the computer and the tutorial only). */
  guide?: boolean
  /** A suggested action to point at briefly. */
  hint?: Hint
  /** Play the win wave over the foundations. */
  celebrate?: boolean
  /** A quiet note after each seat's name: the computer's level, or an online player's rating. */
  notes?: [string|undefined, string|undefined]
  /** An online turn clock on a seat's plate: seconds left of `total`, and turns that seat let run out in a row. */
  turnClock?: { who: Player; seconds: number; total: number; missed: number }
}

/** A small round clock whose ring drains as the time to start the turn runs out, with the seconds left inside. */
function TurnRing({ seconds, total, missed, label, seat }: { seconds: number; total: number; missed: number; label: string; seat: Player }) {
  const left = Math.max(0, Math.min(1, seconds / total))
  const urgent = seconds <= 10
  return (
    <span className={'turn-ring seal seat-' + seat + (urgent ? ' urgent' : '')} role="timer" aria-label={label}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="turn-ring-track" cx="18" cy="18" r="15.9" />
        <circle className="turn-ring-fill" cx="18" cy="18" r="15.9" pathLength="100" strokeDasharray={`${left * 100} 100`} />
      </svg>
      <b dir="ltr">{seconds}</b>
      {missed > 0 && <i className="turn-ring-missed" aria-hidden="true">{missed}/3</i>}
    </span>
  )
}
export function Board({ language, view, send, busy, self = 0, names, highlightLastMove = true, spectator, onDealing, guide, hint, celebrate, notes, turnClock, onPick, onAlarmEnd }: Props) {
  const t=(text:string)=>translate(language,text)
  const board = useRef<HTMLDivElement>(null)
  const [selection, select] = useState<Pick>()
  useEffect(() => onPick?.(selection?.id), [selection, onPick])
  const [nudge, setNudge] = useState(0)
  const nudgeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  function nudgeReserve() {
    setNudge(n => n + 1)
    clearTimeout(nudgeTimer.current)
    nudgeTimer.current = setTimeout(() => setNudge(0), 1700)
  }
  useEffect(() => () => clearTimeout(nudgeTimer.current), [])
  const gesture = useRef<
    | {
        pick: Pick
        x: number
        y: number
        dx: number
        dy: number
        width: number
        height: number
        /** Where the picked card is drawn: the carried card is drawn the same way, moved with the finger. */
        place: Placement
        plane: boolean
        dragging: boolean
        pointer: number
        start: number
        /** Recent pointer heights, to judge the speed at release. */
        trail: { y: number; t: number }[]
      }
    | undefined
  >(undefined)
  const ghost = useRef<HTMLDivElement>(null)
  const [moving, setMoving] = useState<Pick>()
  const drop = useRef<Drop | undefined>(undefined)
  const ignoreClick = useRef(false)
  const lastTap = useRef<{ id: number; time: number }>(undefined)
  // A double tap on a side pile spreads all its cards large for a moment, instead of the small scroll.
  const lastLaneTap = useRef<{ lane: number; time: number }>(undefined)
  const [peek, setPeek] = useState<number>()
  const peekTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(peekTimer.current), [])
  const closePeek = () => { clearTimeout(peekTimer.current); setPeek(undefined) }
  // Foundations already complete when the table appeared: they show closed without the turn.
  const closedAtStart = useRef<Set<number>>(undefined)
  const [shake, setShake] = useState<number>()
  const shakeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(shakeTimer.current), [])
  const [size, setSize] = useState({ lane: 200, card: 65, plane: false, left: 0b1111 })
  const position = view.position
  const freshDeal =
    position.tableau.every((pile) => pile.length === 1) &&
    position.foundations.every((pile) => pile.length === 0) &&
    // Opening tie-breaks move extra stock cards to the reserve, so only the total is fixed.
    position.players.every((p) => p.stockCount + p.reserveCount === 48 && p.wasteCount === 0 && p.drawn === null)
  const [openingDeal, setOpeningDeal] = useState(freshDeal)
  const dealLayer = useRef<HTMLDivElement>(null)
  const frame = useRef<SVGPolygonElement>(null)
  const seatName=(who:Player)=>who===self && !spectator?t('Me'):names?.[who] || t('Partner')
  useLayoutEffect(() => {
    const lane = board.current?.querySelector<HTMLElement>('.lane')
    const foundation = board.current?.querySelector<HTMLElement>('.foundation-slot')
    if (!lane || !foundation) return
    // `left`: the side piles on the left half of the screen (a bit per tableau index), which fan out to the left.
    const sides = () => {
      const box = board.current?.getBoundingClientRect()
      if (!box) return 0b1111
      return [...board.current!.querySelectorAll<HTMLElement>('.lane[data-slot^="tableau-"]')].reduce((bits, el) => {
        const r = el.getBoundingClientRect()
        return r.left + r.width / 2 < box.left + box.width / 2 ? bits | 1 << Number(el.dataset.slot!.slice(8)) : bits
      }, 0)
    }
    const update = () => setSize({ lane: lane.clientWidth, card: foundation.clientWidth,
      plane: !!board.current && getComputedStyle(board.current).getPropertyValue('--photo-plane').trim() === '1', left: sides() })
    const obs = new ResizeObserver(update)
    obs.observe(lane)
    obs.observe(foundation)
    update()
    return () => obs.disconnect()
  }, [])
  // The "Mahogany room" lays the piles on a photographed table top. Its CSS lays the pile areas out in table units
  // and flags itself (--photo-plane); then each pile box gets the photo's perspective at its centre, and the
  // foundations frame is drawn in place. The players' plates stay just above the footer (--info), whose height
  // changes with its buttons and text.
  useLayoutEffect(() => {
    const surface = board.current
    if (!surface) return
    const room = surface.parentElement
    const footer = room?.querySelector<HTMLElement>(':scope > footer')
    const fit = () => {
      const plane = getComputedStyle(surface).getPropertyValue('--photo-plane').trim() === '1'
      // The Mahogany room has a landscape photograph too; its CSS flags when that one is up (--photo-wide).
      // On a short landscape screen (--photo-wide: 2) the buttons stand at the side and the plates by the header,
      // so the photo takes the whole height.
      const flag = getComputedStyle(surface).getPropertyValue('--photo-wide').trim()
      const wide = flag === '1' || flag === '2', compact = flag === '2'
      const layout = photoLayout(surface.clientWidth, surface.clientHeight, compact ? 4 : 50, wide, compact ? 4 : footer ? footer.offsetHeight + 6 : 90)
      // A/B check: `?skew=0` lays the piles with scale only, no skew. Light graphics keep the skew:
      // upright cards on a table in perspective looked staggered along the lanes.
      const skew = new URLSearchParams(location.search).get('skew') !== '0'
      surface.style.setProperty('--photo-at', `${layout.x}px ${layout.y}px`)
      surface.style.setProperty('--photo-size', `${layout.photoWidth}px auto`)
      if (footer) surface.style.setProperty('--info', footer.offsetHeight + 'px')
      for (const box of surface.querySelectorAll<HTMLElement>('.lane, .foundation-slot, .personal-pile')) {
        if (!plane) { box.style.removeProperty('transform'); continue }
        let x = 0, y = 0
        for (let n: HTMLElement | null = box; n && n !== surface; n = n.offsetParent as HTMLElement | null) {
          x += n.offsetLeft
          y += n.offsetTop
        }
        box.style.transform = boxTransform(layout.matrix, x, y, box.offsetWidth, box.offsetHeight, skew)
      }
      frame.current?.setAttribute('points', [[0, 0], [460, 0], [460, 398], [0, 398]]
        .map(([x, y]) => project(layout.matrix, [x, y]).map(n => n.toFixed(1)).join(',')).join(' '))
    }
    const resized = new ResizeObserver(fit)
    resized.observe(surface)
    if (footer) resized.observe(footer)
    // Choosing another table in the settings changes the room's class.
    const restyled = new MutationObserver(fit)
    if (room) restyled.observe(room, { attributes: true, attributeFilter: ['class'] })
    fit()
    return () => {
      resized.disconnect()
      restyled.disconnect()
    }
  }, [])
  useEffect(() => {
    function cancel(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        select(undefined)
        setMoving(undefined)
        gesture.current = undefined
      }
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [])
  useEffect(() => {
    if (!openingDeal || !board.current || !dealLayer.current) return
    if (reducedMotion() || isLight()) {
      setOpeningDeal(false)
      return
    }
    const root = board.current
    const layer = dealLayer.current
    let cancelled = false
    onDealing?.(true)
    const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))
    /** Copies a card element for the deal layer without its interactive identity. */
    const copy = (template: HTMLElement) => {
      const clone = template.cloneNode(true) as HTMLElement
      for (const el of [clone, ...clone.querySelectorAll<HTMLElement>('*')]) {
        for (const attr of ['data-card', 'data-slot', 'data-source', 'data-stock', 'data-visual', 'id']) el.removeAttribute(attr)
      }
      return clone
    }
    // On the photo plane every copy keeps the card's own box and is drawn with the pile's perspective,
    // so the deal shows the same cards that are then left on the table; off it, plain rectangles as before.
    const plane = onPlane(root)
    /** Where `el` is drawn, in the deal layer's coordinates. */
    const placeIn = (el: HTMLElement): Placement => {
      const rootBox = root.getBoundingClientRect()
      return shifted(placementOf(el, root, plane), -rootBox.left, -rootBox.top)
    }
    /** Puts an element of the deal layer at `p`. */
    const put = (el: HTMLElement, p: Placement) => {
      if (plane) Object.assign(el.style, { left: '0', top: '0', width: `${p.width}px`, height: `${p.height}px`, transformOrigin: '0 0', transform: cssMatrix(p) })
      else Object.assign(el.style, { left: `${p.matrix[4]}px`, top: `${p.matrix[5]}px`, width: `${p.width}px`, height: `${p.height}px` })
    }
    const placeClone = (target: HTMLElement, template: HTMLElement) => {
      const clone = copy(template)
      clone.className += ' opening-card'
      if (plane) carrySizes(clone, target)
      Object.assign(clone.style, { position: 'absolute', margin: '0' })
      put(clone, placeIn(target))
      layer.append(clone)
      return clone
    }
    /** Builds a thick face-down pack of 52 cards on the player's waste slot. */
    const buildPack = (who: Player, template: HTMLElement, at: HTMLElement) => {
      const place = placeIn(at)
      const pack = document.createElement('div')
      pack.className = 'opening-pack'
      if (plane) carrySizes(pack, at)
      put(pack, place)
      // The layers step by about a pixel on screen: in the pack's own units on the plane.
      const [a, b, c, d] = place.matrix
      const unit = plane ? 1 / Math.sqrt(Math.abs(a * d - b * c)) : 1
      const layers: HTMLElement[] = []
      for (let i = 0; i < 6; i++) {
        const sheet = copy(template)
        sheet.className += ' opening-pack-layer'
        sheet.style.transform = `translate(${-i * 0.9 * unit}px,${-i * 1.1 * unit}px)`
        pack.append(sheet)
        layers.push(sheet)
      }
      pack.dataset.player = String(who)
      layer.append(pack)
      // Thinner pack as cards leave: one layer per ~9 remaining cards.
      const setRemaining = (remaining: number) => {
        const visible = Math.max(1, Math.ceil(remaining / 9))
        layers.forEach((sheet, i) => (sheet.style.visibility = i < visible ? 'visible' : 'hidden'))
      }
      return { pack, place, setRemaining }
    }
    /** Flies one card from the pack to `target`, optionally turning it up as `face`. */
    const deal = async (from: Placement, template: HTMLElement, target: HTMLElement, face?: HTMLElement, duration = 85) => {
      if (cancelled) return
      const to = placeIn(target)
      const clone = copy(template)
      clone.className += ' opening-card'
      Object.assign(clone.style, { position: 'absolute', margin: '0' })
      if (plane) {
        carrySizes(clone, target)
        put(clone, to)
      } else {
        put(clone, { ...to, matrix: from.matrix })
      }
      layer.append(clone)
      await clone.animate(
        plane
          ? [{ transform: cssMatrix(scaledAbout(resized(from, to.width, to.height), 0.98)) }, { transform: cssMatrix(to) }]
          : [
              { transform: 'translate3d(0,0,0) scale(.98)' },
              { transform: `translate3d(${to.matrix[4] - from.matrix[4]}px,${to.matrix[5] - from.matrix[5]}px,0) scale(1)` },
            ],
        { duration, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'forwards' },
      ).finished.catch(() => undefined)
      if (face && !cancelled) {
        clone.remove()
        const revealed = placeClone(target, face)
        // On the plane the card turns face up in 2D, within its own tilt.
        await revealed.animate(
          plane
            ? [{ transform: cssMatrix(scaledAbout(to, 0.2, 1)) }, { transform: cssMatrix(to) }]
            : [{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0)' }],
          { duration: 65, easing: 'ease-out', fill: 'forwards' },
        ).finished.catch(() => undefined)
      }
    }
    const run = async () => {
      // Both sides deal at once, in well under a second: the pack appears on the waste slot,
      // the four tableau cards fly out together, the reserve goes over as one stack with its
      // top card turned up, then the remaining pack slides onto the stock slot.
      const side = async (who: Player) => {
        const stock = root.querySelector<HTMLElement>(`[data-stock="${who}"]`)
        const template = stock?.querySelector<HTMLElement>('.visual') ?? stock
        const waste = root.querySelector<HTMLElement>(`[data-slot="waste-${who}"]`)
        const reserve = root.querySelector<HTMLElement>(`[data-slot="reserve-${who}"]`)
        if (!stock || !template || !waste || cancelled) return
        const { pack, place, setRemaining } = buildPack(who, template, waste)
        let remaining = 52
        setRemaining(remaining)
        await pack.animate(plane
          ? [{ opacity: 0, transform: cssMatrix(scaledAbout(place, 0.92)) }, { opacity: 1, transform: cssMatrix(place) }]
          : [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'scale(1)' }],
          { duration: 110, easing: 'ease-out' }).finished.catch(() => undefined)
        const flights: Promise<void>[] = []
        for (let row = 0; row < 4; row++) {
          const target = root.querySelector<HTMLElement>(`[data-slot="tableau-${row + who * 4}"] .piece`)
          if (target) flights.push(wait(row * 45).then(() => { setRemaining(--remaining); return deal(place, template, target, target, 170) }))
        }
        const count = position.players[who].reserveCount
        if (reserve && count > 0) {
          flights.push(wait(180).then(() => { remaining -= count; setRemaining(remaining); return deal(place, template, reserve, reserve, 190) }))
        }
        await Promise.all(flights)
        if (cancelled) return
        const to = placeIn(stock.querySelector<HTMLElement>('.visual') ?? stock)
        await pack.animate(plane
          ? [{ transform: cssMatrix(place) }, { transform: cssMatrix(resized(to, place.width, place.height)) }]
          : [{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${to.matrix[4] - place.matrix[4]}px,${to.matrix[5] - place.matrix[5]}px,0)` }],
          { duration: 180, easing: 'cubic-bezier(.3,.7,.25,1)', fill: 'forwards' },
        ).finished.catch(() => undefined)
      }
      await Promise.all([side(0), side(1)])
      // Clones now sit exactly over the real cards; swap without a fade so the
      // table never shows an empty frame.
      if (!cancelled) setOpeningDeal(false)
    }
    void run()
    return () => {
      cancelled = true
      layer.replaceChildren()
      onDealing?.(false)
    }
  }, [openingDeal])
  const previous = useRef<Frame>(undefined)
  useLayoutEffect(() => {
    const drawn = position.players[position.active].drawn
    select(
      !view.proof && position.phase === 'drawn' && drawn !== null
        ? { slot: { kind: 'drawn', player: position.active }, count: 1, id: drawn }
        : undefined,
    )
    setMoving(undefined)
    gesture.current = undefined
    if (!board.current) return
    const { frame, stop } = animateTable(board.current, view.position, previous.current, drop.current)
    drop.current = undefined
    previous.current = frame
    if (openingDeal) {
      stop()
      return
    }
    return stop
  }, [view, openingDeal])
  function place(pick: Pick, to: Slot) {
    select(undefined)
    const from = pick.slot
    if (pick.count > 1) {
      if (from.kind !== 'tableau' || to.kind !== 'tableau' || view.proof) return false
      send({ kind: 'play', action: { kind: 'chain', from: from.index, to: to.index, count: pick.count } })
      return true
    }
    if (view.proof) send({ kind: 'prove', move: { from, to } })
    else if (from.kind === 'drawn' && to.kind === 'waste' && from.player === to.player)
      send({ kind: 'play', action: { kind: 'discard' } })
    else {
      send({ kind: 'play', action: { kind: 'move', move: { from, to } } })
      // The table explains a refused placement; a dragged card flies back instead of jumping home.
      return canMove(position, { from, to })
    }
    return true
  }
  /**
   * Where a double-tapped card from the player's own source (reserve or drawn card) goes: only to the first
   * empty side pile. It never picks a foundation or a card to build on, so a double tap gives no hints.
   * An Ace is never laid on an empty pile (that would be a TOUCH violation).
   */
  function autoTarget(from: Slot, id: number): Slot | undefined {
    if (rank(id) === 1) return undefined
    return listMoves(position).find(m => key(m.from) === key(from) && m.to.kind === 'tableau' &&
      position.tableau[m.to.index].length === 0)?.to
  }
  function pickFrom(el: HTMLElement): Pick | undefined {
    if (!el.dataset.source) return
    return { slot: parse(el.dataset.source), count: Number(el.dataset.count ?? 1), id: Number(el.dataset.card) }
  }
  function choose(e: React.MouseEvent) {
    if (ignoreClick.current) {
      ignoreClick.current = false
      return
    }
    if (busy || openingDeal) return
    const hit = e.target as Element
    if (hit.closest('input')) return
    const el = hit.closest<HTMLElement>('button,[data-slot]')
    if (!el) return
    if (el.dataset.stock !== undefined) {
      select(undefined)
      if (!view.proof && Number(el.dataset.stock) === position.active) {
        // Show why a draw is refused: the reserve must go to a side pile first.
        if (reserveObligations(position).length) nudgeReserve()
        send({ kind: 'play', action: { kind: 'draw' } })
      }
      return
    }
    const target = el.closest<HTMLElement>('[data-slot]')?.dataset.slot
    const pick = pickFrom(el)
    // A second tap within 300ms on the reserve or drawn card lays it on an empty side pile (see autoTarget), or shakes it.
    const now = performance.now()
    const previousTap = lastTap.current
    const own = pick && (pick.slot.kind === 'reserve' || pick.slot.kind === 'drawn') ? pick : undefined
    lastTap.current = own ? { id: own.id, time: now } : undefined
    if (own && previousTap?.id === own.id && now - previousTap.time < 300 && !view.proof && position.active === self) {
      lastTap.current = undefined
      const pick = own
      const home = autoTarget(pick.slot, pick.id)
      if (home) place(pick, home)
      else {
        select(undefined)
        setShake(pick.id)
        clearTimeout(shakeTimer.current)
        shakeTimer.current = setTimeout(() => setShake(undefined), 450)
      }
      return
    }
    const lane = target?.startsWith('tableau-') ? Number(target.slice(8)) : undefined
    const laneTap = lastLaneTap.current
    lastLaneTap.current = lane === undefined ? undefined : { lane, time: now }
    if (lane !== undefined && laneTap?.lane === lane && now - laneTap.time < 300 && position.tableau[lane].length > 1) {
      lastLaneTap.current = undefined
      select(undefined)
      clearTimeout(peekTimer.current)
      setPeek(lane)
      peekTimer.current = setTimeout(() => setPeek(undefined), 5000)
      return
    }
    if (selection && target && key(selection.slot) !== target) place(selection, parse(target))
    else select(selection?.id === pick?.id ? undefined : pick)
  }
  function down(e: PointerEvent) {
    if (busy || openingDeal || !e.isPrimary || e.button !== 0) return
    const el = (e.target as Element).closest<HTMLElement>('[data-source]')
    const pick = el && pickFrom(el)
    ignoreClick.current = false
    if (!el || !pick) return
    const r = el.getBoundingClientRect()
    const plane = !!board.current && onPlane(board.current)
    const visual = el.querySelector<HTMLElement>('.visual') ?? el
    gesture.current = {
      pick,
      x: e.clientX,
      y: e.clientY,
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
      width: r.width,
      height: r.height,
      place: board.current ? placementOf(visual, board.current, plane) : { width: r.width, height: r.height, matrix: [1, 0, 0, 1, r.left, r.top] },
      plane,
      dragging: false,
      pointer: e.pointerId,
      start: performance.now(),
      trail: [{ y: e.clientY, t: performance.now() }],
    }
    // The tutorial's golden touch drags with pointer events of its own, which have no pointer to capture.
    if (e.nativeEvent.isTrusted) el.setPointerCapture(e.pointerId)
  }
  function drag(e: PointerEvent) {
    const g = gesture.current
    if (!g || e.pointerId !== g.pointer) return
    const now = performance.now()
    g.trail.push({ y: e.clientY, t: now })
    while (g.trail.length > 2 && now - g.trail[0].t > 140) g.trail.shift()
    if (!g.dragging && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return
    const el = ghost.current
    if (!g.dragging) {
      g.dragging = true
      setMoving(g.pick)
      select(undefined)
      // On the photo plane the carried card keeps the picked card's box, sizes and tilt.
      if (el && g.plane) carrySizes(el, board.current?.querySelector<HTMLElement>('[data-visual="card-' + g.pick.id + '"]') ?? el)
      else if (el) {
        el.style.removeProperty('--w')
        el.style.removeProperty('--h')
      }
    }
    if (el && g.plane) {
      el.style.width = g.place.width + 'px'
      el.style.height = g.place.height + 'px'
      el.style.transformOrigin = '0 0'
      el.style.transform = cssMatrix(shifted(g.place, e.clientX - g.x, e.clientY - g.y))
    } else if (el) {
      el.style.width = g.width + 'px'
      el.style.height = g.height + 'px'
      el.style.transform = `translate3d(${e.clientX - g.dx}px,${e.clientY - g.dy}px,0)`
    }
  }
  function up(e: PointerEvent) {
    const g = gesture.current
    if (!g || g.pointer !== e.pointerId) return
    gesture.current = undefined
    setMoving(undefined)
    if (!g.dragging) return
    ignoreClick.current = true
    const x = e.clientX - g.dx,
      y = e.clientY - g.dy
    // Where the carried card was let go.
    const at = shifted(g.place, e.clientX - g.x, e.clientY - g.y)
    // An upward flick of the drawn card throws it on the waste. The finger may rest before the flick:
    // what counts is that it still moves up quickly when it lets go (or the whole gesture was quick).
    const up = g.y - e.clientY, side = Math.abs(e.clientX - g.x)
    const now = performance.now(), recent = g.trail.find(p => now - p.t <= 140) ?? g.trail[0]
    const speed = (recent.y - e.clientY) / Math.max(16, now - recent.t)
    // A drawn card let go over a pile where it may go is placed there however fast the finger moved: the pile is
    // the one under the finger where it lifts, as for any drag. Only a flick that ends elsewhere goes to the waste.
    const lifted = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-slot]')?.dataset.slot
    const onLegal = !!lifted && lifted !== key(g.pick.slot) && canMove(position, { from: g.pick.slot, to: parse(lifted) })
    if (g.pick.slot.kind === 'drawn' && g.pick.slot.player === self && !view.proof && !onLegal &&
      up > 40 && up > 1.2 * side && (speed > 0.35 || now - g.start < 350)) {
      select(undefined)
      drop.current = { ...at, id: g.pick.id }
      send({ kind: 'play', action: { kind: 'discard' } })
      return
    }
    const hit = document.elementFromPoint(e.clientX, e.clientY)
    const center = document.elementFromPoint(x + g.width / 2, y + g.height / 2)
    // A direct card hit wins. In a gutter, use the card being carried as the drop footprint.
    const dest =
      hit?.closest<HTMLElement>('button[data-slot]')?.dataset.slot ??
      center?.closest<HTMLElement>('button[data-slot]')?.dataset.slot ??
      hit?.closest<HTMLElement>('[data-slot]')?.dataset.slot
    if (dest && dest !== key(g.pick.slot) && place(g.pick, parse(dest))) {
      drop.current = { ...at, id: g.pick.id }
    } else if (!reducedMotion()) {
      const face = board.current?.querySelector<HTMLElement>('[data-visual="card-' + g.pick.id + '"]')
      if (face && board.current) flyCard(board.current, face, at, placementOf(face, board.current, g.plane), false, g.plane)
    }
  }
  function card(slot: Slot, id: number, count = 1, style?: CSSProperties) {
    const source =
      slot.kind === 'tableau'
        ? position.phase !== 'drawn' && (!view.proof || count === 1)
        : 'player' in slot &&
          slot.player === position.active &&
          (position.phase === 'drawn' ? slot.kind === 'drawn' : slot.kind === 'reserve')
    return (
      <button
        key={id}
        className={'piece' + (selection?.id === id ? ' selected' : '') + (moving?.id === id ? ' lifted' : '') + (shake === id ? ' shake' : '')}
        style={style}
        data-slot={key(slot)}
        data-source={source ? key(slot) : undefined}
        data-card={id}
        data-count={count}
        aria-label={`${label(slot,language,self)}, ${nameOf(id,language)}${count > 1 ? ', ' + count + (language==='he'?' קלפים ברצף':' card chain') : ''}`}
      >
        <span className="visual" data-visual={'card-' + id}>
          <Face id={id} />
        </span>
      </button>
    )
  }
  function vacant(slot: Slot, mark: string) {
    return (
      <button className="vacant" data-slot={key(slot)} aria-label={label(slot,language,self) + (language==='he'?', ריקה':', empty')}>
        <span>{mark}</span>
      </button>
    )
  }
  function player(who: Player) {
    const p = position.players[who]
    const active = who === (view.proof?.challenger ?? position.active)
    const left = p.reserveCount + p.stockCount + p.wasteCount + (p.drawn !== null ? 1 : 0)
    return (
      <section className={'seat ' + (active ? 'active-seat' : '') + (who === self && arrived ? ' turn-arrives' : '')} aria-label={seatName(who)}>
        <div className="seat-name">
          {turnClock?.who === who ? <TurnRing seconds={turnClock.seconds} total={turnClock.total} missed={turnClock.missed} seat={who}
            label={t('Time to start the turn') + ': ' + turnClock.seconds + (turnClock.missed ? ' · ' + t('Missed {n}/3').replace('{n}', String(turnClock.missed)) : '')} />
            : <span className={'seal seat-' + who} aria-hidden="true">
            <BackEmblem player={who} />
          </span>}
          <div>
            <strong>{seatName(who)}</strong>
            {/* Cards still to play out (reserve, stock, waste and a drawn card): the first to none wins. */}
            <span className="seat-count" role="img" aria-label={t('{n} cards left').replace('{n}', String(left))}>{left}</span>
            <small>{t(active ? (view.proof ? 'Proving' : 'Playing now') : 'At table')}{notes?.[who] && <span className="seat-note">{notes[who]}</span>}</small>
          </div>
        </div>
        <div className="personal">
          <div className="personal-pile">
            <div className="cell" data-depth={depth(p.stockCount)}>
              <button
                data-stock={who}
                className={'stock ' + (p.stockCount ? 'stocked' : 'vacant')}
                aria-label={language==='he' ? `קופה ${t(seats[Number(who !== self)])}, ${p.stockCount} קלפים` : seats[Number(who !== self)] + ' stock, ' + p.stockCount + ' cards'}
                disabled={busy || !!view.proof || !active || position.phase === 'drawn'}
              >
                {p.stockCount ? (
                  <span className="visual" data-visual={'stock-' + who + '-' + p.stockCount}>
                    <Back player={who} />
                  </span>
                ) : (
                  <span>↻</span>
                )}
              </button>
              {p.drawn !== null && <div className="drawn">{card({ kind: 'drawn', player: who }, p.drawn)}</div>}
            </div>
            <small>
              {t("Stock")} <b>{p.stockCount}</b>
            </small>
          </div>
          {(['waste', 'reserve'] as const).map((kind) => {
            const slot: Slot = { kind, player: who },
              id = p[kind]
            return (
              <div className={'personal-pile' + (kind === 'reserve' && who === position.active && nudge ? ` reserve-nudge nudge-${nudge % 2}` : '')} key={kind}>
                <div className="cell" data-depth={depth(p[kind === 'reserve' ? 'reserveCount' : 'wasteCount'])}>
                  {id !== null ? (
                    card(slot, id)
                  ) : kind === 'reserve' && p.reserveCount > 0 ? (
                    <div role="img" className="concealed" aria-label={label(slot,language,self) + (language==='he'?', מוסתר':', concealed')}>
                      <Back player={who} />
                    </div>
                  ) : (
                    vacant(slot, '◇')
                  )}
                </div>
                <small>
                  {t(kind === 'waste' ? 'Waste' : kind)} <b>{p[kind === 'reserve' ? 'reserveCount' : 'wasteCount']}</b>
                </small>
              </div>
            )
          })}
        </div>
        {/* The calls left show as aces over the TOUCH button; each seat keeps its count for screen readers. */}
        <span className="calls-left" aria-label={language==='he' ? `${t(seats[Number(who !== self)])} · נותרו ${3-view.wrongCalls[who]} קריאות` : seats[Number(who !== self)] + ' · ' + (3 - view.wrongCalls[who]) + ' calls left'} />
      </section>
    )
  }
  function lane(i: number) {
    const pile = position.tableau[i],
      slot: Slot = { kind: 'tableau', index: i }
    // The 3D table draws cards small in perspective, so its fans open wider (a covered card shows about a quarter
    // of its width) and may reach into the gap before the foundations frame.
    const spare = size.plane ? 20 : 0
    const step = size.plane ? size.card * 0.26 : Math.min(
      size.card * 0.23,
      Math.max(size.card * 0.205, (size.lane - size.card - 5) / Math.max(1, pile.length - 1)),
    )
    const width = size.card + step * Math.max(0, pile.length - 1)
    // A pile on the left half fans out to the left, the mirror of the right: its last card is outermost.
    const outLeft = !!(size.left & 1 << i)
    const at = (n: number) => outLeft ? pile.length - 1 - n : n
    return (
      <TableauLane language={language} key={key(slot)} slot={slot} width={width} laneWidth={size.lane} cardWidth={size.card} length={pile.length} spare={spare} outLeft={outLeft}>
        {pile.length
          ? pile.map((id, n) =>
              card(slot, id, pile.length - n, {
                left: at(n) * step,
                top:
                  pile.length < 2
                    ? 0
                    : Math.sin((Math.PI * n) / (pile.length - 1)) * Math.min(4, pile.length * 0.45),
                // A light arc, like cards held in a hand (the 3D tables use it): -0.5..0.5 along the fan, and how
                // far each card rises (most in the middle).
                '--arc': pile.length < 2 ? 0 : at(n) / (pile.length - 1) - 0.5,
                '--rise': pile.length < 2 ? 0 : Math.sin((Math.PI * n) / (pile.length - 1)) * Math.min(10, pile.length * 2.5),
              } as CSSProperties),
            )
          : vacant(slot, '◇')}
      </TableauLane>
    )
  }
  function base(i: number) {
    const slot: Slot = { kind: 'foundation', index: i },
      id = position.foundations[i].at(-1)
    return (
      <div className="foundation-slot" key={key(slot)} data-slot={key(slot)} data-depth={depth(position.foundations[i].length)} style={{ '--i': i } as CSSProperties}>
        {id === undefined ? vacant(slot, 'A') : position.foundations[i].length === 13 ? closed(slot, i, id) : card(slot, id)}
      </div>
    )
  }
  /**
   * A completed foundation (Ace to King) lies closed: its King turns face down. The turn plays only when
   * the pile is completed during play, after the King has landed face up.
   */
  function closed(slot: Slot, i: number, id: number) {
    closedAtStart.current ??= new Set(position.foundations.flatMap((pile, n) => (pile.length === 13 ? [n] : [])))
    const turning = !closedAtStart.current.has(i)
    return (
      <button key={id} className="piece closed" data-slot={key(slot)} data-card={id} data-count={1}
        aria-label={`${label(slot, language, self)}, ${t('complete')}`}>
        <span className="visual" data-visual={'card-' + id}>
          <span className={'closed-turn' + (turning ? ' turning' : '')}>
            <span className="closed-face"><Face id={id} /></span>
            <Back player={id < 52 ? 0 : 1} />
          </span>
        </span>
      </button>
    )
  }
  // The opponent's latest placement stays outlined until the player acts.
  const lastMove = useMemo(() => {
    if (!highlightLastMove || view.proof) return undefined
    for (let i = view.history.length - 1; i >= 0; i--) {
      const entry = view.history[i]
      if (entry.kind !== 'action') continue
      if (entry.actor === self) return undefined
      const action = entry.action
      if (action.kind === 'move') return { from: key(action.move.from), to: key(action.move.to) }
      if (action.kind === 'chain') return { from: 'tableau-' + action.from, to: 'tableau-' + action.to }
    }
    return undefined
  }, [view, self, highlightLastMove])
  useLayoutEffect(() => {
    const root = board.current
    if (!root || !lastMove || openingDeal) return
    const undo = [
      mark([lastMove.from ? spot(root, lastMove.from) : null], 'last-move-from'),
      mark([spot(root, lastMove.to)], 'last-move'),
    ]
    return () => undo.forEach(f => f())
  }, [lastMove, openingDeal, selection, moving, shake])
  // A TOUCH call stops the table: a big alarm in the middle, above all for the player it is called on.
  const [alarm, setAlarm] = useState<{ challenger: Player; key: number }>()
  const proofOpen = useRef(!!view.proof)
  useEffect(() => {
    const was = proofOpen.current
    proofOpen.current = !!view.proof
    if (was || !view.proof) return
    setAlarm({ challenger: view.proof.challenger, key: performance.now() })
    cue('alarm')
  }, [view.proof])
  useEffect(() => {
    if (!alarm) return
    const timer = setTimeout(() => { setAlarm(undefined); onAlarmEnd?.() }, 2600)
    return () => clearTimeout(timer)
  }, [alarm, onAlarmEnd])
  // A short glow and buzz when the turn comes back to the player.
  const [arrived, setArrived] = useState(false)
  const turnHolder = useRef(position.active)
  useEffect(() => {
    const before = turnHolder.current
    turnHolder.current = position.active
    if (before === position.active || position.active !== self || view.end || view.proof) return
    setArrived(true)
    // Wait for the placement cue of the opponent's last move, which would otherwise cancel this vibration.
    const buzz = setTimeout(() => cue('turn'), 160)
    const timer = setTimeout(() => setArrived(false), 900)
    return () => { clearTimeout(timer); clearTimeout(buzz) }
  }, [position.active, self, view.end, view.proof])
  const picked = moving ?? selection
  const targets = useMemo(() => {
    if (!guide || !picked || busy || view.proof || position.active !== self) return []
    const from = key(picked.slot)
    if (picked.count > 1) {
      if (picked.slot.kind !== 'tableau') return []
      const source = picked.slot.index
      return position.tableau.flatMap((_, i) =>
        findChainTransfer(position, source, i, picked.count, { budget: 3000 }).kind === 'found' ? ['tableau-' + i] : [])
    }
    const list = listMoves(position).filter(move => key(move.from) === from).map(move => key(move.to))
    return picked.slot.kind === 'drawn' ? [...list, 'waste-' + self] : list
  }, [guide, picked, busy, view, position, self])
  useLayoutEffect(() => {
    const root = board.current
    if (!root || !targets.length) return
    return mark(targets.map(slot => spot(root, slot)), 'legal-target')
  }, [targets, selection, moving, shake])
  useLayoutEffect(() => {
    const root = board.current
    if (!root || !hint) return
    const undo = [
      mark([hint.from ? spot(root, hint.from, hint.count) : null], 'hint-source'),
      mark([hint.to ? spot(root, hint.to) : null], 'hint-target'),
    ]
    return () => undo.forEach(f => f())
  }, [hint, selection, moving, view, shake])
  // Once the table settles after any change (a move, a flight, a mark), repaint all of it once.
  const veil = useRef<HTMLElement>(null)
  useEffect(() => {
    // A second pass after slower flights have landed catches marks left by them on weaker WebViews.
    const timers = [SETTLE_MS, 1200].map(ms => setTimeout(() => repaintTable(veil.current), ms))
    return () => timers.forEach(clearTimeout)
  }, [view, selection, moving, hint, targets, shake, openingDeal, celebrate, alarm])
  // The pile as a hand: card size and overlap from the screen, so every corner index stays readable.
  const peekFan = (n: number) => {
    // Each card shows at least its corner index (about a quarter of a card); the hand shrinks only as far as it must to fit.
    const room = Math.min(innerWidth, 720) - 48
    const w = Math.min(118, (innerHeight - 140) * 0.5, room / (1 + 0.24 * Math.max(0, n - 1)))
    const step = n > 1 ? Math.min(w * 0.5, (room - w) / (n - 1) * 0.92) : 0
    // The cards turn about one point below the hand, like a held fan: the turn per card sets the overlap.
    const radius = w * 1.4 * 2.6
    return { '--n': n, '--w': w + 'px', '--turn': (step / radius) + 'rad' } as CSSProperties
  }
  const peekPile = peek === undefined ? undefined : position.tableau[peek]
  const peekView = peekPile && peekPile.length > 1 && createPortal(
    <div className="pile-peek" role="dialog" aria-label={label({ kind: 'tableau', index: peek! }, language)} onClick={(e) => { e.stopPropagation(); closePeek() }} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="pile-peek-cards" style={peekFan(peekPile.length)}>
        {peekPile.map((id, n) => <span key={id} className="pile-peek-card" style={{ '--i': n } as CSSProperties} aria-label={nameOf(id, language)}><Face id={id} /></span>)}
      </div>
      <small>{language === 'he' ? 'הקישו לסגירה' : 'Tap to close'}</small>
    </div>, document.body)
  return (
    <div
      className={'surface' + (openingDeal ? ' opening-deal-active' : '') + (celebrate ? ' celebrating' : '')}
      ref={board}
      aria-disabled={busy || openingDeal}
      onClick={choose}
      onPointerDown={down}
      onPointerMove={drag}
      onPointerUp={up}
      onPointerCancel={() => {
        gesture.current = undefined
        setMoving(undefined)
      }}
    >
      <i className="repaint-veil" ref={veil} aria-hidden="true" />
      {alarm && <div className={'touch-alarm' + (alarm.challenger === self && !spectator ? ' mine' : '')} key={alarm.key} role="alert">
        <div className="touch-alarm-burst" aria-hidden="true" />
        <div className="touch-alarm-card" dir={language === 'he' ? 'rtl' : 'ltr'}>
          <strong dir="ltr">TOUCH!</strong>
          <span>{alarm.challenger === self && !spectator ? t('You called TOUCH. Show the route!')
            : spectator ? t('{name} called TOUCH!').replace('{name}', seatName(alarm.challenger))
              : t('{name} called TOUCH on you!').replace('{name}', seatName(alarm.challenger))}</span>
        </div>
      </div>}
      <svg className="photo-frame" aria-hidden="true"><polygon ref={frame} /></svg>
      {player(self === 0 ? 1 : 0)}
      <section className="rows" aria-label={language==="he"?"לוח המשחק":"Shared playing area"}>
        <div className="row-labels">
          <span>{t("Tableau")}</span>
          {/* During a TOUCH proof the middle label says so, in gold. */}
          <span className={view.proof ? 'proof-label' : undefined}>{t(view.proof ? 'TOUCH proof' : 'Foundations')}</span>
          <span>{t("Tableau")}</span>
        </div>
        <div className="tableau-column">{[0, 1, 2, 3].map(lane)}</div>
        <div className="foundations">{Array.from({ length: 8 }, (_, i) => base(i))}</div>
        <div className="tableau-column">{[4, 5, 6, 7].map(lane)}</div>
      </section>
      {player(self)}
      {openingDeal && <div ref={dealLayer} className="opening-deal-layer" aria-hidden="true" />}
      <div ref={ghost} className="ghost" aria-hidden="true">
        {moving && (
          <>
            <Face id={moving.id} />
            {moving.count > 1 && <b>{moving.count}</b>}
          </>
        )}
      </div>
      {peekView}
    </div>
  )
}
