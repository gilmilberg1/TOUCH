import { useRef, useState } from 'react'
import { translate, type Language } from '../language'
import type { Box } from './openFelt'

/** The arrow of a stage button. It points to the start or the end of the line, whichever way the language reads. */
const Arrow = ({ back }: { back?: boolean }) =>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={back ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>

/** Previous and Next, always on the table: the stage before or after this one, from its start. */
export function StageNav({ box, stage, last, language, go, end }: { box?: Box; stage: number; last: number; language: Language; go: (stage: number) => void; end: () => void }) {
  const t = (text: string) => translate(language, text)
  if (!box) return null
  return <div className={'learn-nav' + (box.bottom - box.top > 50 ? ' stacked' : '')} role="group" dir={language === 'he' ? 'rtl' : 'ltr'} aria-label={t('Stages')}
    style={{ left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top }}>
    <button type="button" data-go="back" disabled={stage === 0} onClick={() => go(stage - 1)}><Arrow back />{t('Go back')}</button>
    <button type="button" data-go="next" onClick={() => stage < last ? go(stage + 1) : end()}>{t(stage < last ? 'Next stage' : 'Finish')}<Arrow /></button>
  </div>
}

/**
 * The progress in the header. A tap goes to the stage of the nearest dot. The dots are small, so while the finger is
 * down a label names the stage under it, and sliding along the dots changes it before the finger lifts.
 */
export function StageDots({ names, stage, language, go }: { names: readonly string[]; stage: number; language: Language; go: (stage: number) => void }) {
  const strip = useRef<HTMLDivElement>(null)
  const [aim, setAim] = useState<number>()
  const down = useRef(false)
  const last = names.length - 1, rtl = language === 'he'
  const nearest = (x: number) => {
    let best = stage, far = Infinity
    strip.current?.querySelectorAll('i').forEach((dot, i) => {
      const r = dot.getBoundingClientRect(), away = Math.abs(x - (r.left + r.right) / 2)
      if (away < far) { far = away; best = i }
    })
    return best
  }
  return <div ref={strip} className={'learn-progress' + (aim === undefined ? '' : ' aiming')} dir={rtl ? 'rtl' : 'ltr'}
    role="slider" tabIndex={0} aria-label={translate(language, 'Stages')} aria-valuemin={1} aria-valuemax={names.length} aria-valuenow={stage + 1}
    aria-valuetext={`${names[stage]} · ${stage + 1}/${names.length}`}
    onPointerDown={e => { if (e.nativeEvent.isTrusted) e.currentTarget.setPointerCapture(e.pointerId); down.current = true; setAim(nearest(e.clientX)) }}
    onPointerMove={e => { if (down.current) setAim(nearest(e.clientX)) }}
    onPointerUp={e => { if (!down.current) return; down.current = false; setAim(undefined); go(nearest(e.clientX)) }}
    onPointerCancel={() => { down.current = false; setAim(undefined) }}
    onKeyDown={e => {
      const step = e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') || e.key === 'ArrowUp' ? 1 : e.key === (rtl ? 'ArrowRight' : 'ArrowLeft') || e.key === 'ArrowDown' ? -1 : 0
      if (step && stage + step >= 0 && stage + step <= last) { e.preventDefault(); go(stage + step) }
    }}>
    {names.map((name, i) => <i key={name} className={(i < stage ? 'on' : i === stage ? 'now' : '') + (i === aim ? ' aim' : '') || undefined} />)}
    {aim !== undefined && <span className="learn-aim" aria-hidden="true"><b>{aim + 1}</b>{names[aim]}</span>}
  </div>
}
