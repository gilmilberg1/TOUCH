import { useState, type PointerEvent, type ReactNode } from 'react'

/** Two categorical series validated against the admin's navy surface (CVD-safe): gold first, blue second. */
export const SERIES = ['var(--a-s1)', 'var(--a-s2)'] as const

export function Legend({ items }: { items: string[] }) {
  return <div className="adm-legend">{items.map((label, i) => <span key={label}><i style={{ background: SERIES[i] }} aria-hidden="true" />{label}</span>)}</div>
}

/** The readout above a chart: what the pointer (or a tap) is on, or a resting summary. */
function Readout({ text }: { text: ReactNode }) { return <div className="adm-readout" aria-live="polite">{text}</div> }

/**
 * Daily columns of up to two stacked series (the first at the base). Hover or tap a day for its numbers;
 * the axis shows the top value and the first, middle and last day.
 */
export function StackedBars({ rows, label, readout, summary }: { rows: { label: string; values: number[] }[]; label: string; readout: (i: number) => ReactNode; summary: ReactNode }) {
  const [active, setActive] = useState<number>()
  const max = Math.max(1, ...rows.map(r => r.values.reduce((a, b) => a + b, 0)))
  const top = niceTop(max)
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
    const x = rtl ? box.right - e.clientX : e.clientX - box.left
    setActive(Math.max(0, Math.min(rows.length - 1, Math.floor(x / box.width * rows.length))))
  }
  const ticks = rows.length > 2 ? [0, Math.floor((rows.length - 1) / 2), rows.length - 1] : rows.map((_, i) => i)
  return <figure className="adm-chart" aria-label={label}>
    <Readout text={active === undefined ? summary : readout(active)} />
    <div className="adm-plot">
      <span className="adm-axis-top" dir="ltr">{top}</span>
      <div className="adm-grid-line" style={{ bottom: '50%' }} /><div className="adm-grid-line" style={{ bottom: '100%' }} />
      <div className="adm-bars" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setActive(undefined)} role="img" aria-label={label}>
        {rows.map((row, i) => <div key={i} className={'adm-col' + (active === i ? ' on' : '')}>
          {row.values.map((v, s) => v > 0 && <i key={s} style={{ height: `${100 * v / top}%`, background: SERIES[s] }} />)}
        </div>)}
      </div>
    </div>
    <div className="adm-ticks">{ticks.map(i => <span key={i} style={{ insetInlineStart: `${(i + .5) / rows.length * 100}%` }}>{rows[i].label}</span>)}</div>
  </figure>
}
function niceTop(max: number) {
  const step = 10 ** Math.floor(Math.log10(max)), n = max / step
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * step
}

/** Labeled horizontal bars, values printed beside them (no hover needed). */
export function BarList({ rows, format = v => v.toLocaleString(), empty }: { rows: { label: ReactNode; value: number; note?: ReactNode }[]; format?: (v: number) => string; empty: string }) {
  if (!rows.length || rows.every(r => !r.value)) return <p className="adm-muted">{empty}</p>
  const max = Math.max(...rows.map(r => r.value))
  return <ul className="adm-barlist">{rows.map((row, i) => <li key={i}>
    <span className="adm-barlist-label">{row.label}</span>
    <span className="adm-barlist-track"><i style={{ width: `${Math.max(1.5, 100 * row.value / max)}%` }} /></span>
    <b>{format(row.value)}</b>
    {row.note && <small>{row.note}</small>}
  </li>)}</ul>
}

/** Weekday × hour, one gold hue from dim to bright; hover or tap a cell for its count. */
export function Heatmap({ cells, days, label, readout, summary }: { cells: number[][]; days: string[]; label: string; readout: (day: number, hour: number) => ReactNode; summary: ReactNode }) {
  const [active, setActive] = useState<[number, number]>()
  const max = Math.max(1, ...cells.flat())
  return <figure className="adm-chart" aria-label={label}>
    <Readout text={active ? readout(...active) : summary} />
    <div className="adm-heat" dir="ltr" onPointerLeave={() => setActive(undefined)}>
      {cells.map((row, d) => <div key={d} className="adm-heat-row">
        <span>{days[d]}</span>
        {row.map((n, h) => <i key={h} className={active?.[0] === d && active[1] === h ? 'on' : ''} onPointerEnter={() => setActive([d, h])} onPointerDown={() => setActive([d, h])}
          style={{ background: n ? `color-mix(in oklab, var(--a-s1) ${Math.round(18 + 82 * n / max)}%, var(--a-card))` : undefined }} />)}
      </div>)}
      <div className="adm-heat-row hours"><span />{Array.from({ length: 24 }, (_, h) => <em key={h}>{h % 6 === 0 ? String(h).padStart(2, '0') : ''}</em>)}</div>
    </div>
  </figure>
}

/** A headline number with a small caption. */
export function Tile({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return <div className="adm-stat"><small>{label}</small><b>{value}</b>{note && <span className="adm-delta">{note}</span>}</div>
}
