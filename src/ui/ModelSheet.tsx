import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { translate, type Language } from './language'
import type { Equipped } from './Skins'
import { TablePicture } from './TableGallery'

/** How long "Try it on" shows the player's game with the item before returning to the sheet. */
export const TRY_ON_MS = 5000

/**
 * The half-height sheet that opens on an item in the store or in Skins. The page stays visible, dimmed,
 * behind it. The stage shows the item's model; a horizontal swipe (or the arrows, or the arrow keys)
 * moves to the next or previous item of the same category without closing the sheet.
 */
export function ModelSheet({ language, labelledBy, close, stage, step, at, count, slide, children }: {
  language: Language
  labelledBy: string
  close: () => void
  /** The model. It is remounted for every item (`slide`) so its motion plays again. */
  stage: ReactNode
  /** Moves by one item; omitted while the sheet should stay on this item (for example while buying). */
  step?: (by: 1 | -1) => void
  at: number
  count: number
  slide: { id: string; by: number }
  children: (shut: () => void) => ReactNode
}) {
  const t = (text: string) => translate(language, text)
  const rtl = language === 'he'
  const [leaving, setLeaving] = useState(false)
  const sheet = useRef<HTMLElement>(null)
  const touch = useRef<{ x: number; y: number }>(undefined)
  const shut = () => { setLeaving(true); window.setTimeout(close, 200) }
  const stepper = useRef(step)
  stepper.current = step
  useEffect(() => {
    sheet.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') shut()
      // The arrow that points toward the next item: right in English, left in Hebrew.
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') stepper.current?.((e.key === 'ArrowRight') !== rtl ? 1 : -1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const can = !!step && count > 1
  return <div className={'store-sheet-backdrop model-backdrop' + (leaving ? ' leaving' : '')} onClick={shut}>
    <section ref={sheet} tabIndex={-1} className="store-sheet model-sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy}
      dir={rtl ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <span className="store-sheet-grip" aria-hidden="true" />
      <div className="model-stage"
        onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
        onTouchEnd={e => {
          const from = touch.current
          touch.current = undefined
          if (!from || !can) return
          const dx = e.changedTouches[0].clientX - from.x, dy = e.changedTouches[0].clientY - from.y
          // A swipe toward the start of the line brings the next item: leftward in English, rightward in Hebrew.
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) step!((dx < 0) !== rtl ? 1 : -1)
        }}>
        <div key={slide.id} className="model-slide" style={{ '--from': `${slide.by * (rtl ? -22 : 22)}%` } as CSSProperties}>{stage}</div>
        {can && <>
          <button className="model-step prev" aria-label={t('Previous')} onClick={() => step!(-1)}>{rtl ? '›' : '‹'}</button>
          <button className="model-step next" aria-label={t('Next')} onClick={() => step!(1)}>{rtl ? '‹' : '›'}</button>
        </>}
      </div>
      {count > 1 && (count <= 9
        ? <span className="model-dots" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} className={i === at ? 'on' : undefined} />)}</span>
        : <span className="model-dots count" aria-hidden="true"><bdi dir="ltr">{at + 1} / {count}</bdi></span>)}
      {children(shut)}
    </section>
  </div>
}

/**
 * "Try it on": the player's game table with the item in place of what they use now, for a few seconds.
 * A gold line counts down; a tap or Escape returns at once.
 */
export function TryOn({ language, look, close }: { language: Language; look: Equipped; close: () => void }) {
  const t = (text: string) => translate(language, text)
  useEffect(() => {
    const timer = window.setTimeout(close, TRY_ON_MS)
    // While trying on, keys belong to this view: Escape returns, nothing reaches the sheet behind.
    const key = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') close() }
    window.addEventListener('keydown', key, true)
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', key, true) }
  }, [])
  return <div className="try-on" role="dialog" aria-modal="true" aria-label={t('Try it on')} dir={language === 'he' ? 'rtl' : 'ltr'}
    onClick={e => { e.stopPropagation(); close() }}>
    <TablePicture table={look.table} look={look} />
    <span className="try-on-bar" aria-hidden="true"><i style={{ animationDuration: TRY_ON_MS + 'ms' }} /></span>
    <p className="try-on-note">{t('Your game with it · tap to go back')}</p>
  </div>
}
