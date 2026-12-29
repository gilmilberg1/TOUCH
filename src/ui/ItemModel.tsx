import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Back, faceImage, faceSkinOf } from './Card'
import type { BackDesign } from './backs'
import { cosmetic, photoTables, type Cosmetic } from './cosmetics'
import { reducedMotion } from './motion'
import type { Bundle } from './shopItems'
import type { Equipped } from './Skins'
import { TablePicture } from './TableGallery'
import { TableModel3D } from './TableModel3D'

/** The ace of spades shows a face skin, as in the galleries. */
const ACE = 26

/**
 * One slow turn of each flat table, rendered by scripts/store/render-tables.py --turntable: FRAMES frames, COLS a row.
 * The six rooms' tables are real 3D models instead (TableModel3D, 2.0.168).
 */
const sheets = import.meta.glob('./turntables/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const FRAMES = 30, COLS = 6, ROWS = Math.ceil(FRAMES / COLS)
/** One turn takes this long: slow enough to look at the table, not a spin (owner feedback: it turned too fast). */
const TURN_MS = 6500
/** How long each kind of model moves when it appears, matching the CSS animations in boutique.css. */
export const MODEL_MS: Record<Cosmetic['kind'], number> = { back: 2800, face: 2800, skin: 2600, table: TURN_MS }

/** Starts loading a table's turntable early, so the turn is ready when the model appears. */
export function preloadModel(item: Pick<Cosmetic, 'kind' | 'value'>) {
  const sheet = item.kind === 'table' && sheets[`./turntables/${item.value}.webp`]
  if (sheet) new Image().src = sheet
}

/** What each kind of item is called on its sheet. */
export const KIND_LABEL: Record<Cosmetic['kind'], string> = { back: 'Card back', face: 'Card faces', table: 'Table', skin: 'TOUCH button' }
/** Under a card: the other side is the player's own, so they can compare. */
export const CARD_HINT: Partial<Record<Cosmetic['kind'], string>> = { back: 'Tap the card to see it with your faces', face: 'Tap the card to see it with your back' }

/** Moves are played once when the model appears (2 to 3 seconds), then the model rests; a tap plays it again. */
type Motion = { play?: boolean; delay?: number; interactive?: boolean }

/**
 * A playing card with its two real sides: the card back on one and the ace of spades in a face skin on the other.
 * `show` is the side that holds the new item; the other side is the player's own, so the two can be compared.
 * It is dealt onto the felt, turns over to the player's side for a moment and settles on the new side.
 */
export function CardModel({ back, face, show, play = true, delay = 0, interactive = true, label }: Motion & {
  back: string; face: string; show: 'back' | 'face'; label?: string
}) {
  const [turned, setTurned] = useState(false)
  const Tag = interactive ? 'button' : 'span'
  return <Tag className={'model model-card show-' + show + (play && !reducedMotion() ? ' play' : '') + (turned ? ' turned' : '')}
    style={{ '--delay': delay + 'ms' } as CSSProperties} aria-label={interactive ? label : undefined} aria-pressed={interactive ? turned : undefined}
    type={interactive ? 'button' : undefined} onClick={interactive ? () => setTurned(!turned) : undefined}>
    <span className="model-shadow" aria-hidden="true" />
    {/* The body is dealt and spun once; the flip inside holds the resting side and turns on a tap. */}
    <span className="model-card-body" aria-hidden="true">
      <span className="model-card-flip">
        <span className="model-card-side face"><img src={faceImage(faceSkinOf(face), ACE)} alt="" draggable={false} /></span>
        <span className="model-card-side back"><Back player={0} design={back as BackDesign} /></span>
      </span>
    </span>
  </Tag>
}

/** A TOUCH button spinning like a coin as it drops onto the felt, with a little thickness at its edge. */
export function ChipModel({ skin, play = true, delay = 0, interactive = true, label }: Motion & { skin: string; label?: string }) {
  const [round, setRound] = useState(0)
  const Tag = interactive ? 'button' : 'span'
  return <Tag className={'model model-chip' + (play && !reducedMotion() ? ' play' : '')} key={round}
    style={{ '--delay': delay + 'ms' } as CSSProperties} aria-label={interactive ? label : undefined}
    type={interactive ? 'button' : undefined} onClick={interactive ? () => setRound(round + 1) : undefined}>
    <span className="model-shadow" aria-hidden="true" />
    <span className="model-chip-spin" aria-hidden="true">
      {[5, 4, 3, 2, 1, 0].map(z => <span key={z} className={'touch-swatch skin-' + skin} style={{ '--z': z } as CSSProperties} />)}
    </span>
  </Tag>
}

/**
 * A table turning once in place on its own sprite sheet, cross-fading between neighbouring frames so the turn
 * is smooth. The first frame is the gallery angle, so the turn ends where the gallery picture is.
 */
export function TableModel(props: Motion & { table: string; label?: string }) {
  if (photoTables.includes(props.table)) {
    const { table, interactive = true, label } = props
    const Tag = interactive ? 'button' : 'span'
    return <Tag className="model model-table room ready" data-color={table} aria-label={interactive ? label : undefined}
      role={interactive ? undefined : 'img'} type={interactive ? 'button' : undefined}><TableModel3D table={table} /></Tag>
  }
  return <TurningTable {...props} />
}

/** A flat table turning once on its picture sheet (the pack opening). */
function TurningTable({ table, play = true, delay = 0, interactive = true, label }: Motion & { table: string; label?: string }) {
  const sheet = sheets[`./turntables/${table}.webp`]
  const front = useRef<HTMLSpanElement>(null)
  const next = useRef<HTMLSpanElement>(null)
  const [ready, setReady] = useState(false)
  const [round, setRound] = useState(play ? 1 : 0)
  // The delay counts from when the model appears, not from when its sheet has loaded.
  const shown = useRef(performance.now())
  useEffect(() => {
    if (!sheet) return
    let live = true
    const image = new Image()
    image.onload = () => { if (live) setReady(true) }
    image.src = sheet
    return () => { live = false }
  }, [sheet])
  useEffect(() => {
    if (!ready || !round || reducedMotion()) { place(0); return }
    let frame = 0
    let start: number | undefined
    const tick = (now: number) => {
      start ??= round === 1 ? Math.max(now, shown.current + delay) : now
      const t = Math.min(1, Math.max(0, (now - start) / TURN_MS))
      // A gentle sine ease in and out, like a turntable starting and stopping, with no fast middle.
      place((1 - Math.cos(Math.PI * t)) / 2 * FRAMES)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [ready, round])
  function place(f: number) {
    const i = Math.floor(f) % FRAMES, j = (i + 1) % FRAMES
    const at = (k: number) => `${(k % COLS) / (COLS - 1) * 100}% ${Math.floor(k / COLS) / (ROWS - 1) * 100}%`
    if (front.current) front.current.style.backgroundPosition = at(i)
    if (next.current) { next.current.style.backgroundPosition = at(j); next.current.style.opacity = String(f - Math.floor(f)) }
  }
  const Tag = interactive ? 'button' : 'span'
  return <Tag className={'model model-table' + (ready ? ' ready' : '') + (photoTables.includes(table) ? ' room' : ' flat')} data-color={table}
    aria-label={interactive ? label : undefined} type={interactive ? 'button' : undefined}
    onClick={interactive ? () => setRound(round + 1) : undefined}>
    <span className="model-shadow" aria-hidden="true" />
    {/* Until the turn has loaded (or if a table has none), its gallery picture stands in. */}
    {!ready && (photoTables.includes(table) || !sheet) && <TablePicture table={table} />}
    {sheet && <span className="model-turn" aria-hidden="true" style={{ '--sheet': `url("${sheet}")`, '--cols': COLS, '--rows': ROWS } as CSSProperties}>
      <span ref={front} /><span ref={next} />
    </span>}
  </Tag>
}

/** The item in motion: a card for backs and faces (with the player's own other side), a table, or a TOUCH button. */
export function ItemModel({ item, equipped, label, ...motion }: Motion & { item: Pick<Cosmetic, 'kind' | 'value'>; equipped: Equipped; label?: string }) {
  if (item.kind === 'back') return <CardModel back={item.value} face={equipped.face} show="back" label={label} {...motion} />
  if (item.kind === 'face') return <CardModel back={equipped.back} face={item.value} show="face" label={label} {...motion} />
  // A flat table is seen from above, as in the game, with the player's own cards on it: it does not turn.
  if (item.kind === 'table' && !photoTables.includes(item.value)) return <span className="model model-table flat still" data-color={item.value} role="img" aria-label={label}>
    <TablePicture table={item.value} look={equipped} /></span>
  if (item.kind === 'table') return <TableModel table={item.value} label={label} {...motion} />
  return <ChipModel skin={item.value} label={label} {...motion} />
}

/** A set's pieces side by side, each moving in turn. */
export function SetModel({ set, equipped, play = true }: { set: Bundle; equipped: Equipped; play?: boolean }) {
  const pieces = set.items.map(cosmetic).filter((c): c is Cosmetic => !!c)
    .sort((a, b) => ['back', 'face', 'table', 'skin'].indexOf(a.kind) - ['back', 'face', 'table', 'skin'].indexOf(b.kind))
  return <span className="model-set">
    {pieces.map((c, i) => <span key={c.id} className={'model-set-piece ' + c.kind}>
      <ItemModel item={c} equipped={equipped} play={play} delay={i * 350} interactive={false} />
    </span>)}
  </span>
}
