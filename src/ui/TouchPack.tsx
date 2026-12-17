import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Back, faceImage, faceSkinOf } from './Card'
import type { BackDesign } from './backs'
import { cosmetic, type Cosmetic } from './cosmetics'
import { KIND_LABEL, TableModel, preloadModel } from './ItemModel'
import { translate, type Language } from './language'
import { reducedMotion } from './motion'
import { finishPack, keepPack, type Pack } from './packs'
import { Coin, type Equipped } from './Skins'
import { buzz, cue } from './sound'
import box0 from './pack/box-0.webp'
import box1 from './pack/box-1.webp'
import box2 from './pack/box-2.webp'
import box3 from './pack/box-3.webp'
import box4 from './pack/box-4.webp'
import box5 from './pack/box-5.webp'
import champion0 from './pack/champion-0.webp'
import champion1 from './pack/champion-1.webp'
import champion2 from './pack/champion-2.webp'
import champion3 from './pack/champion-3.webp'
import envelope0 from './pack/envelope-0.webp'
import envelope1 from './pack/envelope-1.webp'
import envelope2 from './pack/envelope-2.webp'
import envelope3 from './pack/envelope-3.webp'
import { createPackLight, type PackLight } from './packLight'
import './pack.css'

/**
 * drop: the box lands. wait: it waits for a tap anywhere. charge: it trembles and the seam glows brighter.
 * open: the lid lifts through the owner's frames, light rises from the well and the prizes come out one by one.
 * end: the prizes rest above the open box while the light keeps rising.
 */
type Phase = 'drop' | 'wait' | 'charge' | 'open' | 'end'
/** What the pack holds, in the order it comes out: card back, card faces, table, chip, and coins last. */
type Content = { kind: 'item'; item: Cosmetic } | { kind: 'coins' | 'champion'; coins: number }
const ORDER = ['back', 'face', 'table', 'skin']
/**
 * A box from the owner's pictures, closed to open, all cut to the same rectangle so the box never moves.
 * `at`: when each next picture shows after the opening starts, quick at first and slowing like a heavy lid.
 * `light`: when the light starts to rise. `well`: the well's centre and `width` the box's width, as fractions of
 * the stage. `place`: where the pictures sit on the stage.
 */
type Box = { frames: string[]; at: number[]; light: number; well: { x: number; y: number }; width: number; place: CSSProperties }
const GIFT: Box = {
  frames: [box0, box1, box2, box3, box4, box5], at: [0, 80, 180, 300, 440], light: 180,
  well: { x: .5, y: .673 }, width: .63, place: { left: '14%', top: '32%', width: '72%', aspectRatio: '592/610' },
}
/** The championship box, for an official event won: the same opening with its own four pictures. */
const CHAMPION: Box = {
  frames: [champion0, champion1, champion2, champion3], at: [0, 160, 360], light: 160,
  well: { x: .5, y: .657 }, width: .63, place: { left: '15.75%', top: '33.5%', width: '68.5%', aspectRatio: '640/660' },
}
/**
 * The TOUCH envelope, for the daily coins, items up to ENVELOPE_MAX coins and the easy achievements' gifts:
 * sealed, a small tear, a wider tear, open. Its light rises gently out of the tear.
 */
const ENVELOPE: Box = {
  frames: [envelope0, envelope1, envelope2, envelope3], at: [0, 170, 360], light: 300,
  well: { x: .5, y: .43 }, width: .44, place: { left: '29%', top: '33%', width: '42%', aspectRatio: '716/1160' },
}
const DROP_MS = 550
const CHARGE_MS = 400
/** Press and hold: the shaking reaches its height after HOLD_MS; a release after HOLD_MIN_MS opens the box. */
/** Where the envelope tears, in percent of its picture: under the crimped top, above the gold frame. */
const TEAR_LINE = 14.8
/** The envelope's left and right sides in its picture, in percent: the tear runs from one to the other. */
const ENVELOPE_SIDES = [10.5, 83.7] as const
/** The jagged edge of the tear, fixed so it looks the same every time. */
const JAG: [number, number][] = Array.from({ length: 64 }, (_, i) => {
  const x = i * 100 / 63
  const wobble = Math.sin(i * 12.9898) * 43758.5453
  const r = wobble - Math.floor(wobble)
  return [x, TEAR_LINE + (i % 2 ? 1 : -1) * (.35 + .55 * r)]
})
const pt = ([x, y]: [number, number]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`
/** The cut at a tear reaching x: the envelope's outline, the torn piece's outline and the line of the cut. */
function tearCut(x: number, fromRight: boolean) {
  const yAt = (at: number) => {
    const j = Math.min(JAG.length - 2, Math.floor(at / (100 / 63)))
    const [x0, y0] = JAG[j], [x1, y1] = JAG[j + 1]
    return y0 + (y1 - y0) * (at - x0) / (x1 - x0)
  }
  const tip: [number, number] = [x, yAt(x)]
  const along = fromRight ? [...JAG.filter(([px]) => px > x).reverse()] : JAG.filter(([px]) => px < x)
  const edge = fromRight ? [[100, JAG[63][1]] as [number, number], ...along.slice(1), tip] : [...along, tip]
  const body = fromRight
    ? ['100% 100%', '0% 100%', '0% 0%', `${x.toFixed(2)}% 0%`, ...[...edge].reverse().map(pt)]
    : ['0% 100%', ...edge.map(pt), `${x.toFixed(2)}% 0%`, '100% 0%', '100% 100%']
  const flap = fromRight
    ? [`${x.toFixed(2)}% 0%`, '100% 0%', ...edge.map(pt)]
    : ['0% 0%', `${x.toFixed(2)}% 0%`, ...[...edge].reverse().map(pt)]
  // The light runs along the cut on the envelope only, from its side to the finger.
  const [left, right] = ENVELOPE_SIDES
  const side: [number, number] = fromRight ? [right, yAt(right)] : [left, yAt(left)]
  const end = Math.min(right, Math.max(left, x))
  const line = [side, ...edge.filter(([px]) => px > left && px < right), [end, yAt(end)] as [number, number]]
  return { body: `polygon(${body.join(',')})`, flap: `polygon(${flap.join(',')})`, line: line.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(' ') }
}
const HOLD_MS = 1000
const HOLD_MIN_MS = 350
/** After the opening starts, the first prize leaves the well at RISE_MS and each next one STEP_MS later; each takes PRIZE_MS. */
const RISE_MS = 900
const STEP_MS = 420
const PRIZE_MS = 760
/** Where each prize rests over the open case, as % of the stage: centre x, art bottom y. */
const SLOTS: Record<number, [number, number][]> = {
  1: [[50, 27]], 2: [[34.5, 25.8], [66.5, 28]], 3: [[20, 26.2], [50, 28], [80, 26.2]], 4: [[13, 26.2], [37.5, 28], [62.5, 26.2], [87, 28]],
  5: [[11, 26.2], [30.5, 28], [50, 26.2], [69.5, 28], [89, 26.2]],
}
const slotsFor = (n: number) => SLOTS[Math.min(5, Math.max(1, n))]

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
    ...(pack.champion ? [{ kind: 'champion' as const, coins: pack.champion }] : []),
  ], [pack.id])
  const envelope = pack.seal === 'envelope' || pack.seal === 'ivory'
  const box = pack.seal === 'champion' ? CHAMPION : envelope ? ENVELOPE : GIFT
  const FRAMES = box.frames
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
  // Which of the box pictures shows, and the light drawn over it.
  // Every picture is decoded before the box shows, so nothing flickers in.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let gone = false
    Promise.all(FRAMES.map(src => { const image = new Image(); image.src = src; return image.decode().catch(() => {}) }))
      .then(() => { if (!gone) setReady(true) })
    return () => { gone = true }
  }, [])
  const [holding, setHolding] = useState(false)
  const [frame, setFrame] = useState(() => reducedMotion() ? FRAMES.length - 1 : 0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lightRef = useRef<PackLight | null>(null)
  useEffect(() => {
    if (!canvasRef.current) return
    const light = createPackLight(canvasRef.current, box.well, box.width, { crown: pack.seal === 'champion', gentle: envelope })
    lightRef.current = light
    if (reducedMotion()) light.still()
    const onResize = () => light.resize()
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); light.dispose(); lightRef.current = null }
  }, [])

  const skip = () => { setSkipped(true); setPhase('end') }

  /*
   * Gestures, with a plain tap still opening everything:
   * the envelope's top strip peels off along the finger as it swipes across, and flies off at the end;
   * the gift box is pressed and held, shaking harder with light leaking brighter, and opens on release.
   */
  const gesture = envelope ? 'swipe' : pack.seal === 'champion' ? 'tap' : 'hold'
  const boxRef = useRef<HTMLSpanElement>(null)
  const stageRef = useRef<HTMLDialogElement | null>(null)
  const press = useRef<{ x: number; at: number; frame: number; moved: boolean; raf: number; buzzAt: number } | null>(null)
  const handled = useRef(false)
  const waiting = phase === 'drop' || phase === 'wait'
  const holdLevel = (level: number) => {
    const dialog = stageRef.current, box = boxRef.current
    if (!dialog || !box) return
    dialog.style.setProperty('--hold', String(level))
    const now = performance.now()
    box.style.translate = level ? `${(Math.sin(now / 18) * .7 * level).toFixed(3)}cqw ${(Math.cos(now / 23) * .25 * level).toFixed(3)}cqw` : ''
    box.style.rotate = level ? `${(Math.sin(now / 21) * 1.4 * level).toFixed(3)}deg` : ''
  }
  const openNow = () => { handled.current = true; cue('crack'); setPhase('open') }
  const down = (e: React.PointerEvent) => {
    if (!ready || !waiting || gesture === 'tap' || (e.target as Element).closest('button')) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    press.current = { x: e.clientX, at: performance.now(), frame: 0, moved: false, raf: 0, buzzAt: 0 }
    if (gesture === 'hold') {
      setHolding(true)
      const step = () => {
        const p = press.current
        if (!p) return
        const level = Math.min(1, (performance.now() - p.at) / HOLD_MS)
        holdLevel(level)
        // Pulses that grow with the hold.
        if (performance.now() >= p.buzzAt) { buzz(Math.round(6 + 14 * level)); p.buzzAt = performance.now() + 220 - 100 * level }
        p.raf = requestAnimationFrame(step)
      }
      press.current.raf = requestAnimationFrame(step)
    }
  }
  /*
   * A physical tear of the sealed envelope: the picture is cut along a jagged line under the crimped top.
   * The torn part of the strip is a separate piece that lifts away, hinged at the finger; the rest of the
   * strip stays on the envelope; light runs along the cut. When the tear completes the strip flies off.
   */
  const flapRef = useRef<HTMLSpanElement>(null)
  const cutRef = useRef<SVGPolylineElement>(null)
  const [torn, setTorn] = useState(false)
  const tearTo = (level: number, fromRight: boolean) => {
    const box = boxRef.current, flap = flapRef.current
    if (!box || !flap) return
    const [left, right] = ENVELOPE_SIDES
    // At the end the whole strip comes off, past the crimp's edge.
    const x = level >= 1 ? (fromRight ? 0 : 100) : fromRight ? right - (right - left) * level : left + (right - left) * level
    const cut = tearCut(x, fromRight)
    box.dataset.tear = level.toFixed(3)
    box.dataset.from = fromRight ? 'right' : 'left'
    box.style.setProperty('--tear-x', x.toFixed(1) + '%')
    box.style.setProperty('--body-clip', cut.body)
    flap.style.setProperty('--flap-clip', cut.flap)
    flap.style.transformOrigin = `${x.toFixed(2)}% ${TEAR_LINE}%`
    const lift = Math.min(1, level * 1.6)
    flap.style.rotate = `${((fromRight ? -1 : 1) * (3 + 19 * lift)).toFixed(2)}deg`
    flap.style.translate = `0 ${(-1.4 * lift).toFixed(2)}cqw`
    cutRef.current?.setAttribute('points', cut.line)
    box.classList.toggle('tearing', level > 0)
  }
  const tearDone = () => {
    press.current = null; handled.current = true
    const fromRight = boxRef.current?.dataset.from === 'right'
    tearTo(1, fromRight)
    const flap = flapRef.current
    if (flap) { flap.classList.add('flown'); flap.style.translate = `${fromRight ? -34 : 34}cqw -46cqw`; flap.style.rotate = `${fromRight ? -64 : 64}deg` }
    setTorn(true); cue('crack'); setPhase('open')
  }
  const move = (e: React.PointerEvent) => {
    const p = press.current
    if (!p || gesture !== 'swipe') return
    const width = boxRef.current?.getBoundingClientRect().width || 1
    const dx = e.clientX - p.x
    if (Math.abs(dx) > 8) p.moved = true
    if (!p.moved) return
    const level = Math.min(1, Math.abs(dx) / (width * .75))
    tearTo(level, dx < 0)
    // A short buzz at each quarter of the tear; the opening itself vibrates with its sound.
    const quarter = Math.floor(level * 4)
    if (quarter > p.frame) { p.frame = quarter; if (quarter < 4) buzz(8) }
    if (level >= 1) tearDone()
  }
  // Let go part way: the tear runs on to the end by itself.
  const finishTear = (from: number, fromRight: boolean) => {
    const start = performance.now()
    const step = () => {
      const level = Math.min(1, from + (1 - from) * (performance.now() - start) / 220)
      tearTo(level, fromRight)
      if (level < 1) requestAnimationFrame(step); else tearDone()
    }
    handled.current = true
    requestAnimationFrame(step)
  }
  const up = () => {
    const p = press.current
    press.current = null
    if (!p) return
    cancelAnimationFrame(p.raf)
    if (gesture === 'hold') {
      setHolding(false); holdLevel(0)
      // A short press is a tap; a real hold opens at once, the shaking already done.
      if (performance.now() - p.at >= HOLD_MIN_MS) openNow()
    } else if (p.moved) {
      const level = Number(boxRef.current?.dataset.tear) || 0
      if (level > .08) finishTear(level, boxRef.current?.dataset.from === 'right')
      else { tearTo(0, false); handled.current = true }
    }
  }
  // Any tap opens the case; a tap during the opening goes straight to the end.
  // A tap while the pictures still load opens the box as soon as they are ready.
  const early = useRef(false)
  const tap = () => {
    if (handled.current) { handled.current = false; return }
    if (!ready) { early.current = true; return }
    if (phase === 'drop' || phase === 'wait') setPhase('charge')
    else if (phase === 'charge' || phase === 'open') skip()
  }
  useEffect(() => {
    if (!ready) return
    if (early.current && (phase === 'drop' || phase === 'wait')) { early.current = false; setPhase('charge'); return }
    if (phase === 'drop') { const timer = setTimeout(() => setPhase('wait'), DROP_MS); return () => clearTimeout(timer) }
    if (phase === 'charge') { const timer = setTimeout(() => { cue('crack'); setPhase('open') }, CHARGE_MS); return () => clearTimeout(timer) }
    if (phase === 'open') {
      const last = RISE_MS + (contents.length - 1) * STEP_MS + PRIZE_MS
      const timers = [
        // A torn envelope stays as torn by the finger; the opening pictures are for a tap.
        ...(torn ? [] : box.at.map((at, i) => setTimeout(() => setFrame(f => Math.max(f, i + 1)), at))),
        setTimeout(() => lightRef.current?.open(), box.light),
        setTimeout(() => cue('chime'), RISE_MS + 200),
        setTimeout(() => setPhase('end'), last + 150),
      ]
      return () => timers.forEach(clearTimeout)
    }
    if (phase === 'end') { if (!torn) setFrame(FRAMES.length - 1); if (!reducedMotion()) lightRef.current?.open() }
  }, [phase, ready])
  // Each prize starts in the mouth of the case: the offset from its resting place to there.
  useLayoutEffect(() => {
    if (phase !== 'open' || !rowRef.current || !viewRef.current) return
    const view = viewRef.current.getBoundingClientRect()
    const mouth = box.well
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
  const title = pack.seal === 'ivory' ? t("Today's reward") : pack.seal === 'champion' ? t('Tournament champion!') : t('It is yours!')
  const shown = phase === 'open' || phase === 'end'
  return <dialog className={'pack-screen phase-' + phase + ' seal-' + pack.seal + (envelope ? ' look-envelope' : '') + (holding ? ' holding' : '') + ' gesture-' + gesture + (skipped ? ' skipped' : '') + (ready ? ' ready' : '')} data-theme={theme}
    ref={node => { stageRef.current = node; if (node && !node.open) node.showModal() }} onClick={tap}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    aria-label={t('TOUCH pack')} dir={language === 'he' ? 'rtl' : 'ltr'}
    onCancel={e => { e.preventDefault(); if (phase === 'end') finishPack(pack.id); else keepPack() }}>
    {phase !== 'end' && <button className="pack-skip" onClick={e => { e.stopPropagation(); skip() }}>{t('Skip')}</button>}
    <div className="pack-stage" ref={viewRef}>
      <span className="pk-shadow" aria-hidden="true" />
      <span className="pk-box" aria-hidden="true" style={box.place} ref={boxRef}>
        {FRAMES.map((src, i) => <img key={i} src={src} alt="" draggable={false} className={i === frame ? 'on' : undefined} />)}
        {gesture === 'swipe' && (waiting || torn) && <>
          <svg className="pk-cut" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline ref={cutRef} points="" /></svg>
          <span className="pk-flap" ref={flapRef}><img src={FRAMES[0]} alt="" draggable={false} /></span>
          {waiting && <><span className="pk-tearline"><i /></span><span className="pk-tear-glow" /></>}
        </>}
        {!shown && <>
          {pack.seal === 'daily' && <span className="pk-date">{date}</span>}
          <span className="pk-leak" />
          <span className="pk-glints">{[0, 1, 2, 3, 4, 5].map(i => <i key={i} />)}</span>
        </>}
      </span>
      <canvas className="pk-light" ref={canvasRef} aria-hidden="true" />
      {shown && <ul className="pack-row" ref={rowRef}>{contents.map((c, i) => {
        const [x, y] = slotsFor(contents.length)[i] ?? [50, 36]
        return <li key={c.kind === 'item' ? c.item.id : c.kind} className={'pack-tile ' + (c.kind === 'item' ? c.item.kind : c.kind === 'champion' ? 'coins champion' : 'coins')}
          style={{ '--d': RISE_MS + i * STEP_MS + 'ms', left: x + '%', bottom: 100 - y + '%' } as CSSProperties}>
          <span className="prize-art">{c.kind !== 'item'
            ? <span className="prize-turn chip">{[0, 1].map(i => <span key={i} className={'prize-side' + (i ? ' flip' : '')}><Coin big kind={c.kind === 'champion' ? 'champion' : undefined} /></span>)}</span>
            : <PrizeArt item={c.item} delay={RISE_MS + i * STEP_MS} />}</span>
          {c.kind !== 'item' ? <span className="prize-label"><strong>+{c.coins}</strong><small>{t(c.kind === 'champion' ? 'Champion coins' : 'Coins')}</small></span>
            : <span className="prize-label"><strong>{t(c.item.label)}</strong><small>{t(KIND_LABEL[c.item.kind])}</small></span>}
        </li>
      })}</ul>}
    </div>
    {(phase === 'drop' || phase === 'wait') && <div className="pack-options">
      <span className="pack-hint">{t(gesture === 'swipe' ? 'Swipe across the top to tear' : gesture === 'hold' ? 'Press and hold to open' : 'Tap to open')}</span>
      <button className="pack-later" onClick={e => { e.stopPropagation(); keepPack() }}>{t('Later')}</button>
    </div>}
    {phase === 'end' && <section className="pack-end" onClick={e => e.stopPropagation()}>
      <h2>{title}</h2>
      <div className="pack-actions">
        {pieces.length > 0 && !pack.demo && <button className="pack-use all" disabled={allActive} onClick={useAll}>
          {t(allActive ? 'In use' : pieces.length > 1 ? 'Use set' : 'Use now')}</button>}
        <button className="pack-continue" onClick={() => finishPack(pack.id)}>{t('Continue')}</button>
      </div>
    </section>}
  </dialog>
}
