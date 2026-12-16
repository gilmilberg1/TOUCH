import { useEffect, useMemo, useState } from 'react'
import { cosmetic, type Cosmetic } from './cosmetics'
import { translate, type Language } from './language'
import { reducedMotion } from './motion'
import { finishPack, keepPack, type Pack, type Seal } from './packs'
import { Coin, ItemPreview } from './Skins'
import { cue } from './sound'

type Phase = 'drop' | 'wait' | 'open' | 'reveal' | 'end'
/** What the pack holds, in the order it comes out: card back, card faces, table, chip, and coins last. */
type Content = { kind: 'item'; item: Cosmetic } | { kind: 'coins'; coins: number }
const ORDER = ['back', 'face', 'table', 'skin']

/** One laurel branch: a curved stem from the bottom of the crown up the side, with pointed leaves along it. */
function branch(side: 1 | -1) {
  // Quadratic stem from near the bottom centre, out and up beside the crown (side -1 is the left).
  const p0 = [100 + side * 5, 214], p1 = [100 + side * 50, 210], p2 = [100 + side * 44, 146]
  const at = (t: number) => [0, 1].map(k => (1 - t) ** 2 * p0[k] + 2 * (1 - t) * t * p1[k] + t * t * p2[k])
  const tangent = (t: number) => [0, 1].map(k => 2 * (1 - t) * (p1[k] - p0[k]) + 2 * t * (p2[k] - p1[k]))
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const t = .1 + i * .12
    const [x, y] = at(t), [dx, dy] = tangent(t)
    const along = Math.atan2(dy, dx) * 180 / Math.PI + 90
    const outward = i % 2 === 0 ? 1 : -1
    const size = .75 + Math.sin(Math.PI * (i + 1) / 9) * .35
    return <path key={i} d="M0 0 Q4.2 -6 0 -13 Q-4.2 -6 0 0 Z M0 -1.5 L0 -11" transform={`translate(${x} ${y}) rotate(${along + side * outward * 38}) scale(${size})`} />
  })
  return <g>
    <path d={`M${p0[0]} ${p0[1]} Q${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`} fill="none" stroke="#8f6428" strokeWidth="1.6" strokeLinecap="round" />
    {leaves}
  </g>
}

/** The TOUCH pack: an upright ivory card case with gold edges, a laurel wreath and a crown, one gold ribbon across, and
 * a wax seal with a T (gold for a purchase, gold with a date for the offer of the day, ivory for a reward). */
function PackArt({ seal, date }: { seal: Seal; date: string }) {
  const wax = seal === 'ivory' ? 'url(#pack-wax-ivory)' : 'url(#pack-wax-gold)'
  const edge = 'M100 66 c6 0 9 -3 14 -2 c6 1 7 6 10 9 c3 4 8 5 8 11 c0 6 -5 8 -6 13 c-1 6 0 11 -6 14 c-5 3 -10 0 -15 3 c-5 2 -8 -2 -13 -2 c-6 0 -10 3 -14 -1 c-5 -4 -2 -9 -5 -14 c-3 -5 -9 -7 -8 -13 c1 -6 7 -7 9 -12 c2 -6 2 -10 8 -12 c6 -2 9 6 18 6 z'
  return <svg className="pack-art" viewBox="0 0 200 290" aria-hidden="true">
    <defs>
      <linearGradient id="pack-ivory" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fdf8ec" /><stop offset=".55" stopColor="#f1e6cd" /><stop offset="1" stopColor="#dccaa4" />
      </linearGradient>
      <linearGradient id="pack-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff1c4" /><stop offset=".3" stopColor="#e5c17b" /><stop offset=".7" stopColor="#c49a50" /><stop offset="1" stopColor="#79501f" />
      </linearGradient>
      <linearGradient id="pack-ribbon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f6dfa5" /><stop offset=".45" stopColor="#d6b066" /><stop offset="1" stopColor="#8f6428" />
      </linearGradient>
      <radialGradient id="pack-wax-gold" cx=".38" cy=".32" r=".75">
        <stop offset="0" stopColor="#fff1c4" /><stop offset=".35" stopColor="#e2bb6e" /><stop offset=".8" stopColor="#a47b3c" /><stop offset="1" stopColor="#6b4519" />
      </radialGradient>
      <radialGradient id="pack-wax-ivory" cx=".38" cy=".32" r=".75">
        <stop offset="0" stopColor="#ffffff" /><stop offset=".4" stopColor="#f3ead6" /><stop offset=".85" stopColor="#cdbb93" /><stop offset="1" stopColor="#a08a5c" />
      </radialGradient>
      <clipPath id="pack-seal-left"><rect x="0" y="0" width="100" height="290" /></clipPath>
      <clipPath id="pack-seal-right"><rect x="100" y="0" width="100" height="290" /></clipPath>
    </defs>
    <g className="pack-body">
      <rect x="10" y="10" width="180" height="270" rx="16" fill="url(#pack-ivory)" stroke="url(#pack-gold)" strokeWidth="5" />
      <rect x="20" y="96" width="160" height="174" rx="9" fill="none" stroke="#c49a50" strokeWidth="1.2" opacity=".75" />
      <g className="pack-wreath" fill="url(#pack-gold)" stroke="#79501f" strokeWidth=".5">
        {branch(1)}{branch(-1)}
        <path d="M72 186 L72 156 L85 170 L100 146 L115 170 L128 156 L128 186 Z" strokeLinejoin="round" />
        <rect x="70" y="184" width="60" height="9" rx="2" />
        <circle cx="72" cy="153" r="3.4" /><circle cx="100" cy="142" r="3.8" /><circle cx="128" cy="153" r="3.4" />
        <path d="M80 188 h40" stroke="#fff1c4" strokeWidth="1" opacity=".7" fill="none" />
      </g>
      <g className="pack-ribbon">
        <rect x="10" y="226" width="180" height="24" fill="url(#pack-ribbon)" />
        <path d="M10 228 H190 M10 248 H190" stroke="#fff1c4" strokeWidth=".8" opacity=".6" />
        <text x="100" y="243" textAnchor="middle">TOUCH</text>
      </g>
    </g>
    <g className="pack-lid">
      <path d="M10 92 V26 a16 16 0 0 1 16 -16 H174 a16 16 0 0 1 16 16 V92 Z" fill="url(#pack-ivory)" stroke="url(#pack-gold)" strokeWidth="5" strokeLinejoin="round" />
      <path d="M22 84 H178" stroke="#c49a50" strokeWidth="1.2" opacity=".75" />
    </g>
    <g className="pack-seal">
      {seal === 'daily' && <g className="pack-date">
        <path d="M70 108 H130 L124 117 L130 126 H70 L76 117 Z" fill="url(#pack-ribbon)" stroke="#79501f" strokeWidth=".6" />
        <text x="100" y="121" textAnchor="middle">{date}</text>
      </g>}
      {(['left', 'right'] as const).map(half => <g key={half} className={'pack-seal-half ' + half} clipPath={`url(#pack-seal-${half})`}>
        <path d={edge} fill={wax} stroke={seal === 'ivory' ? '#8d784c' : '#6b4519'} strokeWidth=".8" />
        <circle cx="100" cy="90" r="15" fill="none" stroke={seal === 'ivory' ? '#a08a5c' : '#79501f'} strokeWidth="1.2" opacity=".7" />
        <text x="100" y="98" textAnchor="middle" className={'pack-seal-t ' + seal}>T</text>
      </g>)}
    </g>
  </svg>
}

/**
 * Opening a TOUCH pack. It comes only after the server has confirmed what the pack holds: the screen dims, the pack
 * drops to the table, and on a tap (or after three seconds) the seal cracks, the lid lifts and the items come out one
 * by one as cards that turn over with their names, coins last. The end screen lays them in a row with "Use now".
 * Skip goes straight to the end; with reduced motion only the end screen is shown.
 */
export function PackOpening({ pack, language, equip, equipped }: {
  pack: Pack
  language: Language
  equip: (item: Cosmetic) => void
  equipped: readonly string[]
}) {
  const t = (text: string) => translate(language, text)
  const contents = useMemo<Content[]>(() => [
    ...pack.items.map(cosmetic).filter((c): c is Cosmetic => !!c)
      .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map(item => ({ kind: 'item' as const, item })),
    ...(pack.coins ? [{ kind: 'coins' as const, coins: pack.coins }] : []),
  ], [pack.id])
  const [phase, setPhase] = useState<Phase>(() => reducedMotion() ? 'end' : 'drop')
  const [shown, setShown] = useState(0)
  const [turned, setTurned] = useState(false)
  const [used, setUsed] = useState<string[]>([])
  const date = useMemo(() => new Date(pack.at).toLocaleDateString(language === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric' }), [pack.at])

  const open = () => { if (phase === 'wait' || phase === 'drop') { cue('crack'); setPhase('open') } }
  const next = () => {
    if (phase !== 'reveal') return
    if (!turned) { setTurned(true); return }
    if (shown + 1 < contents.length) { setShown(shown + 1); setTurned(false) } else setPhase('end')
  }
  useEffect(() => {
    if (phase === 'drop') { const id = setTimeout(() => setPhase('wait'), 750); return () => clearTimeout(id) }
    if (phase === 'wait') { const id = setTimeout(open, 3000); return () => clearTimeout(id) }
    if (phase === 'open') { const id = setTimeout(() => contents.length ? setPhase('reveal') : setPhase('end'), 1100); return () => clearTimeout(id) }
    return undefined
  }, [phase])
  useEffect(() => {
    if (phase !== 'reveal') return undefined
    if (!turned) { const id = setTimeout(() => setTurned(true), 380); return () => clearTimeout(id) }
    cue('chime')
    const id = setTimeout(next, 1300)
    return () => clearTimeout(id)
  }, [phase, shown, turned])

  const face = (c: Content) => c.kind === 'coins'
    ? <><span className="pack-coins"><Coin big /></span><strong>+{c.coins}</strong><small>{t('Coins')}</small></>
    : <><span className="store-art"><ItemPreview item={c.item} /></span><strong>{t(c.item.label)}</strong></>
  const title = pack.seal === 'ivory' ? t("Today's reward") : t('It is yours!')

  return <div className={'pack-screen phase-' + phase + ' seal-' + pack.seal} role="dialog" aria-modal="true" aria-label={t('TOUCH pack')}
    dir={language === 'he' ? 'rtl' : 'ltr'} onClick={phase === 'reveal' ? next : open}>
    {phase !== 'end' && <button className="pack-skip" onClick={e => { e.stopPropagation(); setPhase('end') }}>{t('Skip')}</button>}
    {phase !== 'end' && <div className="pack-stage">
      <span className="pack-light" aria-hidden="true" />
      <PackArt seal={pack.seal} date={date} />
      {phase === 'wait' && <p className="pack-hint">{t('Tap to open')}</p>}
      {phase === 'reveal' && contents[shown] && <div key={shown} className={'pack-card' + (turned ? ' turned' : '')} aria-live="polite">
        <span className="pack-card-back" aria-hidden="true" />
        <span className="pack-card-face">{face(contents[shown])}</span>
      </div>}
      {phase === 'wait' && <button className="pack-later" onClick={e => { e.stopPropagation(); keepPack() }}>{t('Later')}</button>}
    </div>}
    {phase === 'end' && <section className="pack-end" onClick={e => e.stopPropagation()}>
      <h2>{title}</h2>
      <ul className="pack-row">{contents.map(c => {
        const id = c.kind === 'item' ? c.item.id : 'coins'
        const on = c.kind === 'item' && (used.includes(id) || equipped.includes(c.item.value))
        return <li key={id} className="pack-tile">
          {face(c)}
          {c.kind === 'item' && <button className="pack-use" disabled={on} onClick={() => { equip(c.item); setUsed([...used, id]) }}>{t(on ? 'In use' : 'Use now')}</button>}
        </li>
      })}</ul>
      <button className="settings-done pack-continue" onClick={() => finishPack(pack.id)}>{t('Continue')}</button>
    </section>}
  </div>
}
