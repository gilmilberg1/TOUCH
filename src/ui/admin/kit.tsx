import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { adminCall } from './api'

export type Say = (en: string, he: string) => string
type Confirm = { title: string; body?: string; action: string; danger?: boolean }
type Toast = { id: number; text: string; tone: 'ok' | 'error'; undo?: () => void }
export type Kit = {
  he: boolean; language: 'he' | 'en'; say: Say
  call: <T>(path: string, body?: object) => Promise<T>
  toast: (text: string, options?: { tone?: Toast['tone']; undo?: () => void }) => void
  confirm: (question: Confirm) => Promise<boolean>
  /** Bumped after every change, so every screen refreshes. */
  version: number; changed: () => void
  go: (tab: Tab, focus?: string) => void
}
export type Tab = 'board' | 'events' | 'players' | 'lobby' | 'data'
const KitContext = createContext<Kit | null>(null)
export const useKit = () => useContext(KitContext)!

/** The owner's shared tools: the API with the key, toasts (with undo) and a confirmation sheet. */
export function KitProvider({ apiKey, language, go, onUnauthorized, children }: { apiKey: string; language: 'he' | 'en'; go: Kit['go']
  onUnauthorized: () => void; children: ReactNode }) {
  const he = language === 'he'
  const say: Say = (en, heb) => he ? heb : en
  const [toasts, setToasts] = useState<Toast[]>([])
  const [question, setQuestion] = useState<Confirm & { answer: (yes: boolean) => void }>()
  const [version, setVersion] = useState(0)
  const counter = useRef(0)
  const kit: Kit = {
    he, language, say, version, go,
    changed: () => setVersion(v => v + 1),
    call: async (path, body) => {
      try { return await adminCall(apiKey, path, body) } catch (error) {
        if ((error as { status?: number }).status === 403) onUnauthorized()
        throw error
      }
    },
    toast: (text, options) => {
      const id = ++counter.current
      setToasts(list => [...list.slice(-2), { id, text, tone: options?.tone ?? 'ok', undo: options?.undo }])
      setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), options?.undo ? 7000 : 3800)
    },
    confirm: q => new Promise(answer => setQuestion({ ...q, answer })),
  }
  const answer = (yes: boolean) => { question?.answer(yes); setQuestion(undefined) }
  return <KitContext.Provider value={kit}>
    {children}
    <div className="adm-toasts" role="status" aria-live="polite">
      {toasts.map(t => <div key={t.id} className={'adm-toast ' + t.tone}>
        <span>{t.text}</span>
        {t.undo && <button onClick={() => { t.undo!(); setToasts(list => list.filter(x => x.id !== t.id)) }}>{say('Undo', 'בטל')}</button>}
      </div>)}
    </div>
    {question && <Sheet title={question.title} close={() => answer(false)} small>
      {question.body && <p className="adm-muted">{question.body}</p>}
      <div className="adm-row adm-end">
        <button className="adm-btn" onClick={() => answer(false)}>{say('Keep', 'השאר')}</button>
        <button className={'adm-btn ' + (question.danger ? 'danger' : 'gold')} onClick={() => answer(true)} autoFocus>{question.action}</button>
      </div>
    </Sheet>}
  </KitContext.Provider>
}

/** A sheet from the bottom on a phone (it follows the finger down and closes past a point), a centered panel on a computer. */
export function Sheet({ title, close, children, small, footer }: { title: string; close: () => void; children: ReactNode; small?: boolean; footer?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const say = useContext(KitContext)?.say ?? ((en: string) => en)
  const drag = useRef<{ y: number; at: number; dy: number } | null>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', key)
    panel.current?.focus()
    return () => document.removeEventListener('keydown', key)
  }, [])
  const down = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button')) return
    drag.current = { y: e.clientY, at: performance.now(), dy: 0 }
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* the pointer is already gone */ }
    if (panel.current) panel.current.style.transition = 'none'
  }
  const move = (e: React.PointerEvent) => {
    if (!drag.current || !panel.current) return
    drag.current.dy = Math.max(0, e.clientY - drag.current.y)
    panel.current.style.transform = `translateY(${drag.current.dy}px)`
  }
  const up = () => {
    const d = drag.current, el = panel.current
    drag.current = null
    if (!d || !el) return
    const fast = d.dy / Math.max(1, performance.now() - d.at) > 0.6
    el.style.transition = 'transform .22s cubic-bezier(.2,.9,.25,1)'
    if (d.dy > Math.min(140, el.offsetHeight * 0.3) || (fast && d.dy > 40)) { el.style.transform = 'translateY(110%)'; setTimeout(close, 180) }
    else el.style.transform = ''
  }
  return <div className="adm-scrim" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
    <div className={'adm-sheet' + (small ? ' small' : '')} role="dialog" aria-modal="true" aria-label={title} ref={panel} tabIndex={-1}>
      <header onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i className="adm-grip" aria-hidden="true" /><h2>{title}</h2>
        <button className="adm-icon" aria-label={say('Close', 'סגירה')} onClick={close}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>
        </button></header>
      <div className="adm-sheet-body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </div>
  </div>
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  // A gold pill glides under the chosen option.
  const box = useRef<HTMLDivElement>(null), pill = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const place = () => {
      const on = box.current?.querySelector<HTMLElement>('button.on')
      if (!on || !pill.current) return
      pill.current.style.width = on.offsetWidth + 'px'
      pill.current.style.transform = `translateX(${on.offsetLeft}px)`
      pill.current.style.opacity = '1'
    }
    place()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    if (box.current) observer?.observe(box.current)
    return () => observer?.disconnect()
  }, [value, options.map(o => o[1]).join('|')])
  return <div className="adm-seg" role="radiogroup" aria-label={label} ref={box}>
    <span className="adm-seg-pill" ref={pill} aria-hidden="true" />
    {options.map(([v, text]) => <button key={String(v)} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{text}</button>)}
  </div>
}

export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (on: boolean) => void; label: string; hint?: string }) {
  return <label className="adm-toggle">
    <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={on} onChange={e => onChange(e.target.checked)} />
    <i aria-hidden="true" />
  </label>
}

/** A small trend line; the last point is marked. */
export function Spark({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null
  const max = Math.max(1, ...values), w = 100, h = 28
  const points = values.map((v, i) => [i * w / (values.length - 1), h - 3 - (v / max) * (h - 6)])
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const [lx, ly] = points.at(-1)!
  return <svg className="adm-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={label}>
    <polygon points={`0,${h} ${line} ${w},${h}`} className="area" />
    <polyline points={line} className="line" vectorEffect="non-scaling-stroke" />
    <circle cx={lx} cy={ly} r="2.2" className="dot" />
  </svg>
}

/** Re-runs `load` now, every `ms` while the page is visible, and after every change. */
export function usePoll<T>(load: () => Promise<T>, ms = 10_000) {
  const { version } = useKit()
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [fresh, setFresh] = useState(0)
  const live = useRef(true)
  const run = () => load().then(value => { if (live.current) { setData(value); setError(''); setFresh(Date.now()) } },
    (e: Error) => { if (live.current) setError(e.message || 'Server unavailable') })
  useEffect(() => {
    live.current = true
    void run()
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void run() }, ms)
    return () => { live.current = false; clearInterval(timer) }
  }, [version])
  return { data, error, fresh, reload: run }
}

/** Ticks every second (for countdowns). */
export function useNow() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  return now
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="adm-empty"><b>{title}</b>{children}</div>
}
