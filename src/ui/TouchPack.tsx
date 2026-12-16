import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Back, faceImage, faceSkinOf } from './Card'
import type { BackDesign } from './backs'
import { cosmetic, type Cosmetic } from './cosmetics'
import { KIND_LABEL, TableModel, preloadModel } from './ItemModel'
import { translate, type Language } from './language'
import { reducedMotion } from './motion'
import { finishPack, keepPack, type Pack } from './packs'
import { Coin, type Equipped } from './Skins'
import { cue } from './sound'
import './pack.css'

/**
 * drop: the case lands. wait: it waits for a tap anywhere. charge: it shakes and light leaks from the seam.
 * open: the lid bursts open and the prizes rise one by one. end: the prizes rest above the open case.
 */
type Phase = 'drop' | 'wait' | 'charge' | 'open' | 'end'
/** What the pack holds, in the order it comes out: card back, card faces, table, chip, and coins last. */
type Content = { kind: 'item'; item: Cosmetic } | { kind: 'coins'; coins: number }
const ORDER = ['back', 'face', 'table', 'skin']
const DROP_MS = 550
const CHARGE_MS = 620
/** After the burst, the first prize leaves the case at RISE_MS and each next one STEP_MS later; each takes PRIZE_MS. */
const RISE_MS = 260
const STEP_MS = 420
const PRIZE_MS = 760

const SPADE = 'M50 4C50 4 8 38 8 60C8 76 22 84 34 80C40 78 44 74 46 70C45 82 40 90 32 96H68C60 90 55 82 54 70C56 74 60 78 66 80C78 84 92 76 92 60C92 38 50 4 50 4Z'
/** Gold suits that float up out of the case in the burst: [glyph, x drift, rise, delay ms, size]. */
const SUITS: [string, number, number, number, number][] = [
  ['♠', -46, 92, 0, 1], ['♥', 38, 104, 60, .85], ['♦', -18, 120, 140, .75], ['♣', 22, 86, 200, .9],
  ['♥', -34, 70, 260, .7], ['♠', 50, 74, 320, .75], ['♣', -54, 110, 380, .65], ['♦', 8, 132, 420, .8],
]

/** The case in cqw: width, depth, corner radius, base and lid height. */
const W = 74, D = 46, R = 7, BASE = 14, LID = 11
const ARC = 3

type Facet = { w: number; x: number; z: number; turn: number; corner: boolean }
/** The upright faces around a rounded rectangle: four flat sides and ARC narrow facets on each round corner. */
function ring(): Facet[] {
  const facets: Facet[] = []
  const sides: [number, number, number, number][] = [[W - 2 * R, 0, D / 2, 0], [D - 2 * R, W / 2, 0, 90], [W - 2 * R, 0, -D / 2, 180], [D - 2 * R, -W / 2, 0, 270]]
  const centres = [[W / 2 - R, D / 2 - R], [W / 2 - R, -(D / 2 - R)], [-(W / 2 - R), -(D / 2 - R)], [-(W / 2 - R), D / 2 - R]]
  const half = Math.PI / 4 / ARC
  sides.forEach(([w, x, z, turn], side) => {
    facets.push({ w, x, z, turn, corner: false })
    const [cx, cz] = centres[side]
    for (let k = 0; k < ARC; k++) {
      const angle = (turn + (k + .5) * 90 / ARC) * Math.PI / 180
      facets.push({ w: 2 * R * Math.sin(half), x: cx + R * Math.cos(half) * Math.sin(angle), z: cz + R * Math.cos(half) * Math.cos(angle), turn: angle * 180 / Math.PI, corner: true })
    }
  })
  return facets
}
const RING = ring()
/** Light comes from the front left, so facets turned away from it are a little darker. */
const shade = (turn: number) => Math.max(0, .17 - .17 * Math.cos((turn + 35) * Math.PI / 180) * .9).toFixed(3)

/** The upright leather wall of the base or the lid, with its stitching and gold corners. */
function Wall({ part, height, middle }: { part: 'base' | 'lid'; height: number; middle: number }) {
  return <>{RING.map((f, i) => <i key={i} className={'pf wall ' + part + (f.corner ? ' corner' : '') + (f.turn === 0 ? ' front' : '')}
    style={{ width: f.w + .25 + 'cqw', height: height + 'cqw', margin: `${-height / 2}cqw 0 0 ${-(f.w + .25) / 2}cqw`, '--shade': shade(f.turn),
      transform: `translate3d(${f.x}cqw,${middle}cqw,${f.z}cqw) rotateY(${f.turn}deg)` } as CSSProperties} />)}</>
}

/** The case: rounded cream stitched leather, a gold band and seal, gold corners and green quilted velvet inside. */
function PackBox({ date }: { date?: string }) {
  const total = BASE + LID
  const baseMiddle = total / 2 - BASE / 2, lidMiddle = -total / 2 + LID / 2
  const rim = total / 2 - BASE
  const flat = (y: number, turn: number) => `translateY(${y}cqw) rotateX(${turn}deg)`
  return <span className="pbox" aria-hidden="true">
    <span className="pbox-body">
      <i className="pf flat inside" style={{ transform: flat(rim, 90) }}><span className="velvet"><span className="well" /></span></i>
      <Wall part="base" height={BASE} middle={baseMiddle} />
      <i className="pf medal-face" style={{ transform: `translate3d(0,${rim + 1.5}cqw,${D / 2 + .5}cqw)` }}>
        <span className="medal"><svg viewBox="0 0 100 100"><path d={SPADE} /></svg><span>T</span></span>
        {date && <span className="pbox-date">{date}</span>}
      </i>
    </span>
    <span className="pbox-lid" style={{ transformOrigin: `50% ${LID}cqw ${-D / 2}cqw` }}>
      <i className="pf flat under" style={{ transform: flat(rim - .1, -90) }}><span className="velvet" /></i>
      <Wall part="lid" height={LID} middle={lidMiddle} />
      <i className="pf flat top" style={{ transform: flat(-total / 2, 90) }}>
        <span className="emblem"><svg viewBox="0 0 100 100"><path d={SPADE} /></svg><span>TOUCH</span></span>
      </i>
    </span>
  </span>
}

/** A prize's art: a card or a TOUCH button shows the same art on both sides, so its turn never shows a mirrored side. */
function PrizeArt({ item, delay }: { item: Cosmetic; delay: number }) {
  if (item.kind === 'table') return <TableModel table={item.value} interactive={false} delay={delay} />
  const side = item.kind === 'back' ? <Back player={0} design={item.value as BackDesign} />
    : item.kind === 'face' ? <img src={faceImage(faceSkinOf(item.value), 26)} alt="" draggable={false} />
    : <span className={'touch-swatch skin-' + item.value} />
  return <span className={'prize-turn ' + (item.kind === 'skin' ? 'chip' : 'card')}>
    <span className="prize-side">{side}</span>
    <span className="prize-side flip">{side}</span>
  </span>
}

/** The reveal is cosmetic. Only the existing queue owns the confirmed contents. */
export function PackOpening({ pack, language, equip, equipped }: {
  pack: Pack
  language: Language
  equip: (item: Cosmetic) => void
  /** What the player uses now, so "Use set" knows what is already in use. */
  equipped: Equipped
}) {
  const t = (text: string) => translate(language, text)
  const contents = useMemo<Content[]>(() => [
    ...pack.items.map(cosmetic).filter((c): c is Cosmetic => !!c)
      .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map(item => ({ kind: 'item' as const, item })),
    ...(pack.coins ? [{ kind: 'coins' as const, coins: pack.coins }] : []),
  ], [pack.id])
  const [phase, setPhase] = useState<Phase>(() => reducedMotion() ? 'end' : 'drop')
  // Skipped: the end shows everything at rest, with no rise.
  const [skipped, setSkipped] = useState(() => reducedMotion())
  const pieces = contents.flatMap(c => c.kind === 'item' ? [c.item] : [])
  useEffect(() => pieces.forEach(preloadModel), [pack.id])
  const theme = pack.theme ?? (pack.seal === 'ivory' ? 'bundle:ivory' : 'bundle:sapphire')
  const [used, setUsed] = useState(false)
  const date = useMemo(() => new Date(pack.at).toLocaleDateString(language === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric' }), [pack.at])
  const rowRef = useRef<HTMLUListElement>(null)
  const viewRef = useRef<HTMLSpanElement>(null)

  const skip = () => { setSkipped(true); setPhase('end') }
  // Any tap opens the case; a tap during the opening goes straight to the end.
  const tap = () => {
    if (phase === 'drop' || phase === 'wait') setPhase('charge')
    else if (phase === 'charge' || phase === 'open') skip()
  }
  useEffect(() => {
    if (phase === 'drop') { const timer = setTimeout(() => setPhase('wait'), DROP_MS); return () => clearTimeout(timer) }
    if (phase === 'charge') { const timer = setTimeout(() => { cue('crack'); setPhase('open') }, CHARGE_MS); return () => clearTimeout(timer) }
    if (phase === 'open') {
      const last = RISE_MS + (contents.length - 1) * STEP_MS + PRIZE_MS
      const chime = setTimeout(() => cue('chime'), RISE_MS + 200)
      const finish = setTimeout(() => setPhase('end'), last + 150)
      return () => { clearTimeout(chime); clearTimeout(finish) }
    }
  }, [phase])
  // Each prize starts in the mouth of the case: the offset from its resting place to there.
  useLayoutEffect(() => {
    if (phase !== 'open' || !rowRef.current || !viewRef.current) return
    const view = viewRef.current.getBoundingClientRect()
    const mouthX = view.left + view.width / 2, mouthY = view.top + view.height * .4
    rowRef.current.querySelectorAll<HTMLElement>('.pack-tile').forEach(tile => {
      const art = (tile.querySelector('.prize-art') ?? tile).getBoundingClientRect()
      tile.style.setProperty('--fx', mouthX - (art.left + art.width / 2) + 'px')
      tile.style.setProperty('--fy', mouthY - (art.top + art.height / 2) + 'px')
    })
  }, [phase])

  const inUse = Object.values(equipped)
  const allActive = used || pieces.every(item => inUse.includes(item.value))
  const useAll = () => { pieces.filter(item => !inUse.includes(item.value)).forEach(equip); setUsed(true) }
  const title = pack.seal === 'ivory' ? t("Today's reward") : t('It is yours!')
  const shown = phase === 'open' || phase === 'end'
  return <dialog className={'pack-screen phase-' + phase + ' seal-' + pack.seal + (skipped ? ' skipped' : '')} data-theme={theme}
    ref={node => { if (node && !node.open) node.showModal() }} onClick={tap}
    aria-label={t('TOUCH pack')} dir={language === 'he' ? 'rtl' : 'ltr'}
    onCancel={e => { e.preventDefault(); if (phase === 'end') finishPack(pack.id); else keepPack() }}>
    {phase !== 'end' && <button className="pack-skip" onClick={e => { e.stopPropagation(); skip() }}>{t('Skip')}</button>}
    <div className="pack-stage">
      <span className="pack-view" ref={viewRef}>
        <span className="pack-glow" aria-hidden="true" />
        <PackBox date={pack.seal === 'daily' ? date : undefined} />
        {phase !== 'end' && <span className="pack-leak" aria-hidden="true" />}
        <span className="pack-glints" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} />)}</span>
        {shown && <span className="pack-burst" aria-hidden="true">
          <span className="pack-rays" /><span className="pack-core" /><span className="pack-flash" />
          {SUITS.map(([suit, dx, rise, delay, size], i) => <i key={i} className="pack-suit"
            style={{ '--dx': dx + 'cqw', '--rise': rise + 'cqw', '--r': dx * .6 + 'deg', '--d': delay * 2.2 + 'ms', '--s': size } as CSSProperties}>{suit + '\uFE0E'}</i>)}
          {Array.from({ length: 12 }, (_, i) => <b key={i} className="pack-spark"
            style={{ '--x': ((i * 37) % 60) - 30 + 'cqw', '--d': i * 130 + 'ms' } as CSSProperties} />)}
        </span>}
      </span>
      {shown && <ul className="pack-row" ref={rowRef}>{contents.map((c, i) => <li key={c.kind === 'item' ? c.item.id : 'coins'}
        className={'pack-tile ' + (c.kind === 'item' ? c.item.kind : 'coins')} style={{ '--d': RISE_MS + i * STEP_MS + 'ms' } as CSSProperties}>
        <span className="prize-art">{c.kind === 'coins'
          ? <span className="prize-turn chip"><span className="prize-side"><Coin big /></span><span className="prize-side flip"><Coin big /></span></span>
          : <PrizeArt item={c.item} delay={RISE_MS + i * STEP_MS} />}</span>
        {c.kind === 'coins' ? <span className="prize-label"><strong>+{c.coins}</strong><small>{t('Coins')}</small></span>
          : <span className="prize-label"><strong>{t(c.item.label)}</strong><small>{t(KIND_LABEL[c.item.kind])}</small></span>}
      </li>)}</ul>}
    </div>
    {(phase === 'drop' || phase === 'wait') && <div className="pack-options">
      <span className="pack-hint">{t('Tap to open')}</span>
      <button className="pack-later" onClick={e => { e.stopPropagation(); keepPack() }}>{t('Later')}</button>
    </div>}
    {phase === 'end' && <section className="pack-end" onClick={e => e.stopPropagation()}>
      <h2>{title}</h2>
      <div className="pack-actions">
        {pieces.length > 0 && <button className="pack-use all" disabled={allActive} onClick={useAll}>
          {t(allActive ? 'In use' : pieces.length > 1 ? 'Use set' : 'Use now')}</button>}
        <button className="pack-continue" onClick={() => finishPack(pack.id)}>{t('Continue')}</button>
      </div>
    </section>}
  </dialog>
}
