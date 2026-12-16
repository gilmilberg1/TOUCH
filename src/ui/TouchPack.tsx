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
import closedCase from './pack/closed.webp'
import openCase from './pack/open.webp'
import type { PackScene } from './packScene'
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

/** Gold suits that float up out of the case in the burst: [glyph, x drift, rise, delay ms, size]. */
const SUITS: [string, number, number, number, number][] = [
  ['♠', -46, 92, 0, 1], ['♥', 38, 104, 60, .85], ['♦', -18, 120, 140, .75], ['♣', 22, 86, 200, .9],
  ['♥', -34, 70, 260, .7], ['♠', 50, 74, 320, .75], ['♣', -54, 110, 380, .65], ['♦', 8, 132, 420, .8],
]

/** Where each prize rests over the open case, as % of the stage: centre x, art bottom y. */
const SLOTS: Record<number, [number, number][]> = {
  1: [[50, 36.5]], 2: [[34.5, 35.2], [66.5, 37.6]], 3: [[20, 35.6], [50, 37.6], [80, 35.6]], 4: [[13, 35.6], [37.5, 37.6], [62.5, 35.6], [87, 37.6]],
}
const slotsFor = (n: number) => SLOTS[Math.min(4, Math.max(1, n))]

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
  const viewRef = useRef<HTMLDivElement>(null)
  // The live 3D case loads only now; until it is ready, or where WebGL is missing, the pictures stand in for it.
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<PackScene | null>(null)
  const [live, setLive] = useState(false)
  const phaseRef = useRef({ phase, skipped })
  phaseRef.current = { phase, skipped }
  useEffect(() => {
    let scene: PackScene | null = null, gone = false
    const onResize = () => scene?.resize()
    import('./packScene').then(({ createPackScene }) => {
      if (gone || !canvasRef.current) return
      try {
        scene = createPackScene(canvasRef.current, phaseRef.current.phase, phaseRef.current.skipped)
      } catch { return }
      sceneRef.current = scene
      window.addEventListener('resize', onResize)
      return scene.ready.then(() => { if (!gone) setLive(true) })
    }).catch(() => {})
    return () => { gone = true; window.removeEventListener('resize', onResize); scene?.dispose(); sceneRef.current = null }
  }, [])
  useEffect(() => { sceneRef.current?.phase(phase, skipped) }, [phase, skipped, live])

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
    const mouth = sceneRef.current?.mouth() ?? { x: .49, y: .707 }
    const mouthX = view.left + view.width * mouth.x, mouthY = view.top + view.height * mouth.y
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
  return <dialog className={'pack-screen phase-' + phase + ' seal-' + pack.seal + (skipped ? ' skipped' : '') + (live ? ' live' : '')} data-theme={theme}
    ref={node => { if (node && !node.open) node.showModal() }} onClick={tap}
    aria-label={t('TOUCH pack')} dir={language === 'he' ? 'rtl' : 'ltr'}
    onCancel={e => { e.preventDefault(); if (phase === 'end') finishPack(pack.id); else keepPack() }}>
    {phase !== 'end' && <button className="pack-skip" onClick={e => { e.stopPropagation(); skip() }}>{t('Skip')}</button>}
    <div className="pack-stage" ref={viewRef}>
      <span className="pk-shadow" aria-hidden="true" />
      <canvas className="pk-live" ref={canvasRef} aria-hidden="true" />
      {!shown && <span className="pk-closed" aria-hidden="true">
        <img src={closedCase} alt="" draggable={false} />
        {pack.seal === 'daily' && <span className="pk-date">{date}</span>}
        <span className="pk-leak" />
        <span className="pk-glints">{[0, 1, 2, 3, 4, 5].map(i => <i key={i} />)}</span>
      </span>}
      {shown && <span className="pk-open" aria-hidden="true"><img src={openCase} alt="" draggable={false} /></span>}
      {shown && <span className="pack-burst" aria-hidden="true">
        <span className="pack-rays" /><span className="pack-core" /><span className="pack-flash" />
        {SUITS.map(([suit, dx, rise, delay, size], i) => <i key={i} className="pack-suit"
          style={{ '--dx': dx * .5 + 'cqw', '--rise': rise * .42 + 'cqw', '--r': dx * .6 + 'deg', '--d': delay * 2.2 + 'ms', '--s': size } as CSSProperties}>{suit + '\uFE0E'}</i>)}
        {Array.from({ length: 12 }, (_, i) => <b key={i} className="pack-spark"
          style={{ '--x': ((i * 37) % 44) - 22 + 'cqw', '--d': i * 130 + 'ms' } as CSSProperties} />)}
      </span>}
      {shown && <ul className="pack-row" ref={rowRef}>{contents.map((c, i) => {
        const [x, y] = slotsFor(contents.length)[i] ?? [50, 36]
        return <li key={c.kind === 'item' ? c.item.id : 'coins'} className={'pack-tile ' + (c.kind === 'item' ? c.item.kind : 'coins')}
          style={{ '--d': RISE_MS + i * STEP_MS + 'ms', left: x + '%', bottom: 100 - y + '%' } as CSSProperties}>
          <span className="prize-art">{c.kind === 'coins'
            ? <span className="prize-turn chip"><span className="prize-side"><Coin big /></span><span className="prize-side flip"><Coin big /></span></span>
            : <PrizeArt item={c.item} delay={RISE_MS + i * STEP_MS} />}</span>
          {c.kind === 'coins' ? <span className="prize-label"><strong>+{c.coins}</strong><small>{t('Coins')}</small></span>
            : <span className="prize-label"><strong>{t(c.item.label)}</strong><small>{t(KIND_LABEL[c.item.kind])}</small></span>}
        </li>
      })}</ul>}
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
