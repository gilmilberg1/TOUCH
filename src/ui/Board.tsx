import {translate,type Language} from './language'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { Player, Slot } from '../engine'
import { Back, Face, nameOf } from './Card'
import { animateTable, flyCard, type Drop, type Frame } from './animateTable'
import type { Command, Screen } from './session'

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
  length,
  children,
}: {
  language:Language
  slot: Slot
  width: number
  laneWidth: number
  length: number
  children: React.ReactNode
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const overflow = Math.max(0, Math.ceil(width + 2 - laneWidth))
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth
    if (slider.current) slider.current.value = String(overflow)
  }, [length, overflow])
  return (
    <div className="lane" data-slot={key(slot)} aria-label={label(slot,language)}>
      <div
        className="fan-scroll"
        ref={scroll}
        onScroll={(e) => {
          if (slider.current) slider.current.value = String(e.currentTarget.scrollLeft)
        }}
      >
        <div className="fan" style={{ width }}>
          {children}
        </div>
      </div>
      {overflow > 0 && (
        <input
          type="range"
          className="fan-slider"
          ref={slider}
          aria-label={(language==='he'?'גלילה ':'Scroll ') + label(slot,language)}
          min={0}
          max={overflow}
          onInput={(e) => {
            if (scroll.current) scroll.current.scrollLeft = e.currentTarget.valueAsNumber
          }}
        />
      )}
    </div>
  )
}
type Props = { language:Language; view: Screen; send: (cmd: Command) => void; busy: boolean; self?: Player; names?:[string|undefined,string|undefined] }
export function Board({ language, view, send, busy, self = 0, names }: Props) {
  const t=(text:string)=>translate(language,text)
  const board = useRef<HTMLDivElement>(null)
  const [selection, select] = useState<Pick>()
  const gesture = useRef<
    | {
        pick: Pick
        x: number
        y: number
        dx: number
        dy: number
        width: number
        height: number
        dragging: boolean
        pointer: number
      }
    | undefined
  >(undefined)
  const ghost = useRef<HTMLDivElement>(null)
  const [moving, setMoving] = useState<Pick>()
  const drop = useRef<Drop | undefined>(undefined)
  const ignoreClick = useRef(false)
  const [size, setSize] = useState({ lane: 200, card: 65 })
  const position = view.position
  const freshDeal =
    position.tableau.every((pile) => pile.length === 1) &&
    position.foundations.every((pile) => pile.length === 0) &&
    position.players.every((p) => p.stockCount === 35 && p.reserveCount === 13 && p.wasteCount === 0 && p.drawn === null)
  const [openingDeal, setOpeningDeal] = useState(freshDeal)
  const dealLayer = useRef<HTMLDivElement>(null)
  const seatName=(who:Player)=>who===self?t('Me'):names?.[who] || t('Partner')
  useLayoutEffect(() => {
    const lane = board.current?.querySelector<HTMLElement>('.lane')
    const foundation = board.current?.querySelector<HTMLElement>('.foundation-slot')
    if (!lane || !foundation) return
    const update = () => setSize({ lane: lane.clientWidth, card: foundation.clientWidth })
    const obs = new ResizeObserver(update)
    obs.observe(lane)
    obs.observe(foundation)
    update()
    return () => obs.disconnect()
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
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setOpeningDeal(false)
      return
    }
    const root = board.current
    const layer = dealLayer.current
    let cancelled = false
    const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))
    const placeClone = (target: HTMLElement, template: HTMLElement) => {
      const rootBox = root.getBoundingClientRect()
      const box = target.getBoundingClientRect()
      const clone = template.cloneNode(true) as HTMLElement
      clone.className += ' opening-card'
      Object.assign(clone.style, {
        position: 'absolute', left: `${box.left - rootBox.left}px`, top: `${box.top - rootBox.top}px`,
        width: `${box.width}px`, height: `${box.height}px`, margin: '0',
      })
      layer.append(clone)
      return clone
    }
    const deal = async (target: HTMLElement, back: HTMLElement, face?: HTMLElement, duration = 110) => {
      if (cancelled) return
      const rootBox = root.getBoundingClientRect()
      const box = target.getBoundingClientRect()
      const clone = back.cloneNode(true) as HTMLElement
      clone.className += ' opening-card'
      Object.assign(clone.style, {
        position: 'absolute',
        left: `${rootBox.width / 2 - box.width / 2}px`,
        top: `${rootBox.height / 2 - box.height / 2}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
        margin: '0',
      })
      layer.append(clone)
      await clone.animate(
        [
          { transform: 'translate3d(0,-12px,0) scale(.96)', opacity: 1 },
          { transform: `translate3d(${box.left - rootBox.left - (rootBox.width / 2 - box.width / 2)}px,${box.top - rootBox.top - (rootBox.height / 2 - box.height / 2)}px,0) scale(1)`, opacity: 1 },
        ],
        { duration, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'forwards' },
      ).finished.catch(() => undefined)
      if (face && !cancelled) {
        clone.remove()
        const revealed = placeClone(target, face)
        await revealed.animate(
          [{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0)' }],
          { duration: 80, easing: 'ease-out', fill: 'forwards' },
        ).finished.catch(() => undefined)
      }
    }
    const run = async () => {
      const back = root.querySelector<HTMLElement>('[data-stock="0"]')
      if (!back) return setOpeningDeal(false)
      for (let i = 0; i < 8 && !cancelled; i++) {
        const target = root.querySelector<HTMLElement>(`[data-slot="tableau-${i}"] .piece`)
        if (target) await deal(target, back, target)
        await wait(20)
      }
      for (const who of [0, 1] as Player[]) {
        const target = root.querySelector<HTMLElement>(`[data-slot="reserve-${who}"]`)
        if (!target) continue
        for (let n = 0; n < 12 && !cancelled; n++) {
          await deal(target, back, undefined, 45)
          await wait(5)
        }
        if (!cancelled) {
          await deal(target, back, target, 100)
          await wait(40)
        }
      }
      for (const who of [0, 1] as Player[]) {
        const target = root.querySelector<HTMLElement>(`[data-stock="${who}"]`)
        if (target) {
          const stock = placeClone(target, target)
          await stock.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1)' }],
            { duration: 130, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => undefined)
        }
      }
      if (!cancelled) {
        layer.classList.add('finished')
        await wait(180)
        setOpeningDeal(false)
      }
    }
    void run()
    return () => {
      cancelled = true
      layer.replaceChildren()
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
    else send({ kind: 'play', action: { kind: 'move', move: { from, to } } })
    return true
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
      if (!view.proof && Number(el.dataset.stock) === position.active)
        send({ kind: 'play', action: { kind: 'draw' } })
      return
    }
    const target = el.closest<HTMLElement>('[data-slot]')?.dataset.slot
    const pick = pickFrom(el)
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
    gesture.current = {
      pick,
      x: e.clientX,
      y: e.clientY,
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
      width: r.width,
      height: r.height,
      dragging: false,
      pointer: e.pointerId,
    }
    el.setPointerCapture(e.pointerId)
  }
  function drag(e: PointerEvent) {
    const g = gesture.current
    if (!g || e.pointerId !== g.pointer || (!g.dragging && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6))
      return
    if (!g.dragging) {
      g.dragging = true
      setMoving(g.pick)
      select(undefined)
    }
    const el = ghost.current
    if (el) {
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
    const hit = document.elementFromPoint(e.clientX, e.clientY)
    const center = document.elementFromPoint(x + g.width / 2, y + g.height / 2)
    // A direct card hit wins. In a gutter, use the card being carried as the drop footprint.
    const dest =
      hit?.closest<HTMLElement>('button[data-slot]')?.dataset.slot ??
      center?.closest<HTMLElement>('button[data-slot]')?.dataset.slot ??
      hit?.closest<HTMLElement>('[data-slot]')?.dataset.slot
    if (dest && dest !== key(g.pick.slot) && place(g.pick, parse(dest))) {
      drop.current = { id: g.pick.id, x, y }
    } else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const face = board.current?.querySelector<HTMLElement>('[data-visual="card-' + g.pick.id + '"]')
      const bounds = face?.getBoundingClientRect()
      if (face && bounds && board.current) flyCard(board.current, face, bounds, x - bounds.x, y - bounds.y)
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
        className={'piece' + (selection?.id === id ? ' selected' : '') + (moving?.id === id ? ' lifted' : '')}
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
    return (
      <section className={'seat ' + (active ? 'active-seat' : '')} aria-label={seatName(who)}>
        <div className="seat-name">
          <span className={'seal seat-' + who} aria-hidden="true">
            {who ? '♢' : '♤'}
          </span>
          <div>
            <strong>{seatName(who)}</strong>
            <small>{t(active ? (view.proof ? 'Proving' : 'Playing now') : 'At table')}</small>
          </div>
        </div>
        <div className="personal">
          <div className="personal-pile">
            <div className="cell">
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
              <div className="personal-pile" key={kind}>
                <div className="cell">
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
                  {t(kind)} <b>{p[kind === 'reserve' ? 'reserveCount' : 'wasteCount']}</b>
                </small>
              </div>
            )
          })}
        </div>
        <div className="allowance" aria-label={language==='he' ? `${t(seats[Number(who !== self)])} · נותרו ${3-view.wrongCalls[who]} קריאות` : seats[Number(who !== self)] + ' · ' + (3 - view.wrongCalls[who]) + ' calls left'}>
          <span>{t("TOUCH calls")}</span>
          <span className="dots">
            {[0, 1, 2].map((i) => (
              <i key={i} className={i < 3 - view.wrongCalls[who] ? 'on' : ''} />
            ))}
          </span>
        </div>
      </section>
    )
  }
  function lane(i: number) {
    const pile = position.tableau[i],
      slot: Slot = { kind: 'tableau', index: i }
    const step = Math.min(
      size.card * 0.23,
      Math.max(size.card * 0.205, (size.lane - size.card - 5) / Math.max(1, pile.length - 1)),
    )
    const width = size.card + step * Math.max(0, pile.length - 1)
    return (
      <TableauLane language={language} key={key(slot)} slot={slot} width={width} laneWidth={size.lane} length={pile.length}>
        {pile.length
          ? pile.map((id, n) =>
              card(slot, id, pile.length - n, {
                left: n * step,
                top:
                  pile.length < 2
                    ? 0
                    : Math.sin((Math.PI * n) / (pile.length - 1)) * Math.min(4, pile.length * 0.45),
              }),
            )
          : vacant(slot, '◇')}
      </TableauLane>
    )
  }
  function base(i: number) {
    const slot: Slot = { kind: 'foundation', index: i },
      id = position.foundations[i].at(-1)
    return (
      <div className="foundation-slot" key={key(slot)} data-slot={key(slot)}>
        {id === undefined ? vacant(slot, 'A') : card(slot, id)}
      </div>
    )
  }
  return (
    <div
      className={'surface' + (openingDeal ? ' opening-deal-active' : '')}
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
      {player(self === 0 ? 1 : 0)}
      <section className="rows" aria-label={language==="he"?"לוח המשחק":"Shared playing area"}>
        <div className="row-labels">
          <span>{t("Tableau")}</span>
          <span>{t("Foundations")}</span>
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
    </div>
  )
}
