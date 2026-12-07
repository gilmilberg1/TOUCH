import { useSyncExternalStore, type ReactNode } from 'react'

/**
 * Card back designs. Each one is drawn in the card's own 100 x 140 units over the cream border, inside the
 * field at 4..96 x 4..136. Shared gradients and patterns live in <BackDefs/> (rendered once by Symbols).
 */
export type BackDesign = 'classic' | 'jade' | 'onyx' | 'laurel' | 'deco' | 'starlight' | 'crimson' | 'aurora' | 'phoenix' | 'ivory' | 'silk' | 'obsidian' | 'heritage' | 'hologram' | 'pearl' | 'emeraldroyal' | 'platinumdeco' | 'tealstone' | 'amethystwave' | 'brassarcs'
/** The opponent's backs: the classic design in red. */
export type BackArtDesign = BackDesign | 'opponent'

let current: BackDesign = 'classic'
const listeners = new Set<() => void>()
/** The player's chosen card back, drawn on their own cards. */
export function setBackDesign(design: BackDesign) {
  if (design === current) return
  current = design
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const useBackDesign = () => useSyncExternalStore(subscribe, () => current, () => current)

const GOLD = '#d9b56a'
const field = (fill: string) => <rect x="4" y="4" width="92" height="132" rx="4" fill={fill} />
const corners = [[13, 13], [87, 13], [13, 127], [87, 127]] as const
/** A small seeded generator, so the stars of a design are the same on every card and every load. */
function seeded(seed: number) {
  return () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0) >>> 0) / 4294967296
}
const stars = (seed: number, count: number, top = 6, bottom = 134) => {
  const next = seeded(seed)
  return Array.from({ length: count }, () => ({ x: 7 + next() * 86, y: top + next() * (bottom - top), r: 0.25 + next() * 0.75, o: 0.35 + next() * 0.65 }))
}
const skyStars = stars(7, 46)
const auroraStars = stars(19, 22, 6, 70)
const embers = stars(31, 18, 10, 130)

function classic(ink: string) {
  return <>
    {field(ink)}
    <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#guilloche)" />
    <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-sheen)" />
    <rect x="8" y="8" width="84" height="124" rx="2.5" fill="none" stroke={GOLD} strokeWidth=".9" />
    <rect x="10.5" y="10.5" width="79" height="119" rx="1.5" fill="none" stroke={GOLD} strokeWidth=".4" />
    {corners.map(([x, y]) => <path key={x * 1000 + y} d={`M${x} ${y - 3.2} ${x + 3.2} ${y} ${x} ${y + 3.2} ${x - 3.2} ${y}Z`} fill={GOLD} />)}
    <ellipse cx="50" cy="70" rx="19" ry="25" fill={ink} stroke={GOLD} strokeWidth="1.1" />
    <ellipse cx="50" cy="70" rx="15.5" ry="21.5" fill="none" stroke={GOLD} strokeWidth=".4" />
    <text x="50" y="79" textAnchor="middle" fill="#e8c983" fontFamily="'Instrument Serif', Georgia, serif" fontSize="27">T</text>
  </>
}

/** Black lacquer and a gold sunburst behind a stepped Art Deco frame. */
function deco() {
  const rays = Array.from({ length: 36 }, (_, i) => {
    const a = (i * Math.PI) / 18
    return <line key={i} x1="50" y1="70" x2={50 + Math.cos(a) * 110} y2={70 + Math.sin(a) * 110} strokeWidth={i % 2 ? 0.45 : 1.1} />
  })
  const chevrons = (y: number, dir: 1 | -1) => [0, 1, 2].map(i =>
    <path key={i} d={`M39 ${y + dir * i * 4} L50 ${y + dir * (i * 4 + 6)} L61 ${y + dir * i * 4}`} />)
  return <>
    {field('#111014')}
    <g clipPath="url(#back-field)" stroke="url(#back-gold)" opacity=".38">{rays}</g>
    <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-sheen)" />
    <g fill="none" stroke="url(#back-gold)">
      <path d="M15 8H85V13H92V127H85V132H15V127H8V13H15Z" strokeWidth="1.2" />
      <path d="M17 11H83V16H89V124H83V129H17V124H11V16H17Z" strokeWidth=".45" />
      <g strokeWidth="1">{chevrons(19, 1)}{chevrons(121, -1)}</g>
    </g>
    <path d="M50 36 L74 70 L50 104 L26 70Z" fill="#111014" stroke="url(#back-gold)" strokeWidth="1.4" />
    <path d="M50 44 L68 70 L50 96 L32 70Z" fill="none" stroke="url(#back-gold)" strokeWidth=".5" />
    <path d="M50 52 L62 70 L50 88 L38 70Z" fill="url(#back-gold)" />
    <path d="M50 58 L58 70 L50 82 L42 70Z" fill="#111014" />
    <circle cx="50" cy="70" r="2.2" fill="url(#back-gold)" />
  </>
}

/** A night sky: a crescent moon in a zodiac ring, a constellation and a field of stars. */
function starlight() {
  const constellation = [[20, 24], [31, 30], [38, 22], [47, 27], [58, 18], [70, 25], [80, 20]]
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const a = (i * Math.PI) / 12, long = i % 2 === 0
    return <line key={i} x1={50 + Math.cos(a) * 24} y1={72 + Math.sin(a) * 24} x2={50 + Math.cos(a) * (long ? 27.5 : 26)} y2={72 + Math.sin(a) * (long ? 27.5 : 26)} />
  })
  return <>
    {field('url(#back-sky)')}
    <g fill="#fff6dc">{skyStars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />)}</g>
    <polyline points={constellation.map(p => p.join(',')).join(' ')} fill="none" stroke="#efd99c" strokeWidth=".35" opacity=".55" />
    <g fill="#ffeab0">{constellation.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 0.9 : 1.3} />)}</g>
    <circle cx="50" cy="72" r="29.5" fill="none" stroke="url(#back-gold)" strokeWidth=".5" />
    <circle cx="50" cy="72" r="24" fill="#121845" stroke="url(#back-gold)" strokeWidth=".9" />
    <g stroke="url(#back-gold)" strokeWidth=".55">{ticks}</g>
    <circle cx="47" cy="73" r="14.5" fill="url(#back-gold)" />
    <circle cx="54.5" cy="67.5" r="12.6" fill="#121845" />
    <path d="M62 78 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2Z" fill="#fff3cf" />
    <circle cx="58" cy="60" r=".9" fill="#fff3cf" />
    <rect x="8" y="8" width="84" height="124" rx="2.5" fill="none" stroke="url(#back-gold)" strokeWidth=".8" />
    <path d="M50 112 l2 4 -2 4 -2 -4Z M50 124 l1.2 2.4 -1.2 2.4 -1.2 -2.4Z" fill="url(#back-gold)" />
  </>
}

/** Crimson damask with a crowned shield and fleurons in the corners. */
function crimson() {
  return <>
    {field('#5b0e1b')}
    <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-damask)" />
    <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-sheen)" />
    <rect x="8" y="8" width="84" height="124" rx="2.5" fill="none" stroke="url(#back-gold)" strokeWidth="1.1" />
    <rect x="11" y="11" width="78" height="118" rx="1.5" fill="none" stroke="url(#back-gold)" strokeWidth=".4" />
    {corners.map(([x, y]) => <g key={x * 1000 + y} fill="url(#back-gold)">
      <circle cx={x} cy={y - 2.4} r="1.5" /><circle cx={x - 2.4} cy={y + 1.2} r="1.5" /><circle cx={x + 2.4} cy={y + 1.2} r="1.5" />
      <path d={`M${x} ${y} l1.3 4.5 -1.3 1.5 -1.3 -1.5Z`} />
    </g>)}
    <path d="M50 40 L70 47 V69 Q70 89 50 100 Q30 89 30 69 V47Z" fill="#3f0811" stroke="url(#back-gold)" strokeWidth="1.5" />
    <path d="M50 44.5 L66 50 V69 Q66 85.5 50 95 Q34 85.5 34 69 V50Z" fill="none" stroke="url(#back-gold)" strokeWidth=".45" />
    <path d="M38.5 79 L36.5 61 L43.5 68 L50 57 L56.5 68 L63.5 61 L61.5 79Z" fill="url(#back-gold)" />
    <rect x="38" y="79" width="24" height="4.2" rx=".8" fill="url(#back-gold)" />
    <g fill="#9b1a2e"><circle cx="44" cy="81.1" r="1" /><circle cx="50" cy="81.1" r="1.1" /><circle cx="56" cy="81.1" r="1" /></g>
    <g fill="#ffe9b0"><circle cx="36.5" cy="60" r="1.6" /><circle cx="50" cy="55.6" r="1.8" /><circle cx="63.5" cy="60" r="1.6" /></g>
    <path d="M50 108 l2.4 4 -2.4 4 -2.4 -4Z M50 24 l2.4 4 -2.4 4 -2.4 -4Z" fill="url(#back-gold)" />
  </>
}

/** Northern lights over a mountain ridge. */
function aurora() {
  return <>
    {field('url(#back-aurora-sky)')}
    <g fill="#e9fff6">{auroraStars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.8} opacity={s.o * 0.8} />)}</g>
    <circle cx="74" cy="24" r="4.2" fill="#f3f8ea" opacity=".92" />
    <g clipPath="url(#back-field)" fill="none" strokeLinecap="round">
      <path d="M-4 58 C18 30 38 74 60 46 S92 30 104 40" stroke="url(#back-aurora-band)" strokeWidth="16" opacity=".22" />
      <path d="M-4 58 C18 30 38 74 60 46 S92 30 104 40" stroke="url(#back-aurora-band)" strokeWidth="6" opacity=".55" />
      <path d="M-4 58 C18 30 38 74 60 46 S92 30 104 40" stroke="#d8fff0" strokeWidth=".7" opacity=".7" />
      <path d="M-4 80 C20 62 36 92 62 70 S90 64 104 72" stroke="url(#back-aurora-band)" strokeWidth="12" opacity=".18" />
      <path d="M-4 80 C20 62 36 92 62 70 S90 64 104 72" stroke="url(#back-aurora-band)" strokeWidth="4" opacity=".45" />
    </g>
    <path d="M4 136 V108 L17 95 L27 103 L41 84 L55 101 L65 92 L79 106 L96 95 V136Z" fill="#06202b" />
    <path d="M4 136 V120 L20 110 L33 117 L48 104 L62 116 L76 108 L96 118 V136Z" fill="#020c12" />
    <path d="M41 84 L46.5 91 L44 90.2 L41.5 92.4 L39 90 L36.2 91.2Z M65 92 L69 97 L67 96.6 L65 98 L63 96.4 L61.4 97Z" fill="#cfeee6" opacity=".6" />
    <rect x="8" y="8" width="84" height="124" rx="2.5" fill="none" stroke="#a9f2da" strokeWidth=".6" opacity=".6" />
  </>
}

/** A gold phoenix rising from embers. */
function phoenix() {
  const wing = (mirror: boolean) => <g transform={mirror ? 'translate(100 0) scale(-1 1)' : undefined} fill="url(#back-flame)">
    {[0, 1, 2, 3, 4, 5].map(i => {
      const deg = -176 + i * 13, a = deg * (Math.PI / 180), len = 36 - i * 3
      const cx = 46.5 + Math.cos(a) * len * 0.52, cy = 64 + Math.sin(a) * len * 0.52
      return <ellipse key={i} cx={cx} cy={cy} rx="2.9" ry={len / 2} transform={`rotate(${deg + 90} ${cx} ${cy})`} opacity={0.7 + i * 0.05} />
    })}
  </g>
  return <>
    {field('url(#back-ember)')}
    <g fill="#ff9b4a">{embers.map((e, i) => <circle key={i} cx={e.x} cy={e.y} r={e.r * 0.9} opacity={e.o * 0.7} />)}</g>
    <circle cx="50" cy="66" r="31" fill="none" stroke="url(#back-gold)" strokeWidth=".6" opacity=".8" />
    <circle cx="50" cy="66" r="27" fill="#2a0a06" fillOpacity=".5" />
    {wing(false)}{wing(true)}
    <g fill="url(#back-flame)">
      {[-12, 0, 12].map(d => <ellipse key={d} cx={50 + d * 0.35} cy="92" rx="2.6" ry="14" transform={`rotate(${d} 50 80)`} />)}
      <ellipse cx="50" cy="70" rx="4.2" ry="10" />
      <circle cx="50" cy="56.5" r="3.4" />
      <path d="M50 53 Q47 47 44 46 Q48 49 49 53Z M51 53 Q53 47 57 45 Q53 49 52 53Z" />
    </g>
    <circle cx="51.2" cy="56" r=".7" fill="#2a0a06" />
    <rect x="8" y="8" width="84" height="124" rx="2.5" fill="none" stroke="url(#back-gold)" strokeWidth="1" />
    <rect x="10.5" y="10.5" width="79" height="119" rx="1.5" fill="none" stroke="url(#back-gold)" strokeWidth=".35" />
    {corners.map(([x, y]) => <path key={x * 1000 + y} d={`M${x} ${y - 3} ${x + 3} ${y} ${x} ${y + 3} ${x - 3} ${y}Z`} fill="url(#back-gold)" />)}
  </>
}

/** White marble, a gold frame and a cut emerald. */
function ivory() {
  const octagon = (w: number, h: number, c = 0.3) => {
    const x = 50, y = 70, dx = w / 2, dy = h / 2, cx = dx * c, cy = dy * c
    return [[x - dx + cx, y - dy], [x + dx - cx, y - dy], [x + dx, y - dy + cy], [x + dx, y + dy - cy],
      [x + dx - cx, y + dy], [x - dx + cx, y + dy], [x - dx, y + dy - cy], [x - dx, y - dy + cy]]
  }
  const outer = octagon(30, 40), inner = octagon(17, 24)
  const fan = (x: number, y: number, sx: number, sy: number) => <g key={x + ',' + y} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} fill="none" stroke="#b5893b">
    {[5, 8.5, 12].map(r => <path key={r} d={`M0 ${r} A${r} ${r} 0 0 0 ${r} 0`} strokeWidth=".55" />)}
  </g>
  return <>
    {field('url(#back-ivory)')}
    <g fill="none" strokeLinecap="round">
      <path d="M4 30 C22 38 30 22 52 34 S80 30 96 20" stroke="#bdb4a4" strokeWidth=".9" opacity=".45" />
      <path d="M4 96 C20 86 40 104 58 92 S84 100 96 86" stroke="#bdb4a4" strokeWidth=".7" opacity=".4" />
      <path d="M22 4 C30 30 18 52 34 78 S30 120 44 136" stroke="#c9c1b2" strokeWidth="1.4" opacity=".35" />
      <path d="M78 4 C70 26 86 44 72 66" stroke="#a9a093" strokeWidth=".45" opacity=".6" />
      <path d="M60 136 C64 118 82 112 78 92" stroke="#a9a093" strokeWidth=".45" opacity=".55" />
    </g>
    <rect x="9" y="9" width="82" height="122" rx="2" fill="none" stroke="#b5893b" strokeWidth="1.2" />
    <rect x="12" y="12" width="76" height="116" rx="1.5" fill="none" stroke="#b5893b" strokeWidth=".4" />
    {fan(12, 12, 1, 1)}{fan(88, 12, -1, 1)}{fan(12, 128, 1, -1)}{fan(88, 128, -1, -1)}
    <polygon points={octagon(36, 47).map(p => p.join(',')).join(' ')} fill="none" stroke="#b5893b" strokeWidth=".5" />
    <polygon points={outer.map(p => p.join(',')).join(' ')} fill="url(#back-emerald)" stroke="#b5893b" strokeWidth="1.8" />
    <polygon points={inner.map(p => p.join(',')).join(' ')} fill="#1d8a66" stroke="#a9f0d2" strokeWidth=".4" strokeOpacity=".7" />
    <g stroke="#a9f0d2" strokeWidth=".35" opacity=".55">{outer.map((p, i) => <line key={i} x1={p[0]} y1={p[1]} x2={inner[i][0]} y2={inner[i][1]} />)}</g>
    <path d="M44 62 L50 58 L54 61" fill="none" stroke="#e8fff5" strokeWidth=".8" opacity=".75" />
    <path d="M50 22 l3 5 -3 5 -3 -5Z M50 108 l3 5 -3 5 -3 -5Z" fill="#b5893b" />
  </>
}

/** Midnight Laurel: the Midnight Cup winner's back. */
function laurel() {
  return <>
    {field('#152239')}
    <path d="M50 9L89 35V105L50 131 11 105V35Z M50 15L84 38V102L50 125 16 102V38Z" fill="none" stroke="#dcb972" />
    <circle cx="50" cy="69" r="22" fill="#203651" stroke="#dcb972" />
    <path d="M35 63l8 6 7-14 7 14 8-6-4 16H39z" fill="#f2d18a" />
    {[false, true].map(mirror => <g key={String(mirror)} transform={mirror ? 'translate(100 0) scale(-1 1)' : undefined} fill="#dfc080">
      <path d="M44 102Q20 90 23 63" stroke="#dfc080" fill="none" />
      {[0, 1, 2, 3].map(i => <ellipse key={i} cx={23 + i * i * 1.2} cy={71 + i * 7} rx="2.6" ry="5" transform={`rotate(-36 ${23 + i * i * 1.2} ${71 + i * 7})`} />)}</g>)}
    <path d="m50 25 3 5-3 5-3-5z m0 82 3 5-3 5-3-5z" fill="#f2d18a" />
  </>
}


/** Collectible backs use vector shapes, keeping the artwork sharp at table size. */
function collectible(kind: string) {
  const palette: Record<string, [string, string, string]> = {
    silk: ['#07152e', '#127bd0', '#e7bf73'], obsidian: ['#101014', '#9c7133', '#f5d58c'],
    heritage: ['#102d21', '#24533a', '#e7c878'], hologram: ['#100d38', '#8050d8', '#40e1ce'],
    pearl: ['#f0d9c4', '#f8f3e8', '#c9876c'], emeraldroyal: ['#07382a', '#167759', '#f3cb76'],
    platinumdeco: ['#101116', '#616773', '#ece8df'], tealstone: ['#142528', '#27767d', '#d7b77c'],
    amethystwave: ['#240e35', '#994d9c', '#f6c38c'], brassarcs: ['#181619', '#8b6c3e', '#edce95'],
  }
  const [base, accent, trim] = palette[kind]
  const arcs = kind === 'brassarcs' || kind === 'platinumdeco'
  const classicStyle = kind === 'heritage' || kind === 'emeraldroyal'
  return <>
    {field(base)}
    <g clipPath="url(#back-field)">
      {classicStyle ? <>
        {Array.from({length: 12}, (_, i) => <ellipse key={i} cx="50" cy="70" rx={12+i*2.8} ry={29+i*3.4} fill="none" stroke={i%2 ? accent : trim} strokeWidth=".55" transform={`rotate(${i*15} 50 70)`} />)}
        <ellipse cx="50" cy="70" rx="22" ry="29" fill={base} stroke={trim} strokeWidth="1"/>
        {kind === 'heritage' ? <text x="50" y="80" textAnchor="middle" fill={trim} fontSize="30" fontFamily="Georgia">T</text> :
          <path d="M50 50 L62 58 V82 L50 90 L38 82 V58Z" fill={accent} stroke={trim} strokeWidth="1.8"/>}
      </> : arcs ? <>
        {Array.from({length: 9}, (_, i) => <circle key={i} cx={kind === 'brassarcs' ? 100 : 50} cy={kind === 'brassarcs' ? 140 : 70} r={18+i*12} fill="none" stroke={i%2 ? trim : accent} strokeWidth={i%2 ? 3 : 8}/>)}
        {kind === 'platinumdeco' && <path d="M50 35 L74 70 50 105 26 70Z" fill={base} stroke={trim} strokeWidth="2"/>}
      </> : <>
        {Array.from({length: 13}, (_, i) => <path key={i}
          d={kind === 'obsidian' ? `M-15 ${i*16-30} L${18+i*5} ${i*10} L${48+i*2} ${i*8+10} L115 ${i*13-5}` :
            `M-15 ${i*15-35} C25 ${i*9+4}, 18 ${i*6+50}, 115 ${i*15+10}`}
          fill="none" stroke={i%3 === 0 ? trim : accent} strokeWidth={i%3 === 0 ? 1 : 7} opacity={i%3 === 0 ? .9 : .32+i*.025} />)}
      </>}
      <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-sheen)" opacity=".48"/>
    </g>
    <rect x="7" y="7" width="86" height="126" rx="3" fill="none" stroke={trim} strokeWidth="1.1"/>
  </>
}

const arts: Record<BackArtDesign, () => ReactNode> = {
  classic: () => classic('#16314a'), jade: () => classic('#1d5446'), onyx: () => classic('#26262b'), opponent: () => classic('#5e1f2a'),
  laurel, deco, starlight, crimson, aurora, phoenix, ivory,
  ...Object.fromEntries(['silk','obsidian','heritage','hologram','pearl','emeraldroyal','platinumdeco','tealstone','amethystwave','brassarcs'].map(name => [name, () => collectible(name)])) as Record<'silk'|'obsidian'|'heritage'|'hologram'|'pearl'|'emeraldroyal'|'platinumdeco'|'tealstone'|'amethystwave'|'brassarcs', () => ReactNode>,
}
export const BackArt = ({ design }: { design: BackArtDesign }) => <>{arts[design]()}</>

/** Gradients, patterns and the field clip the designs share; rendered once inside Symbols. */
export function BackDefs() {
  return <>
    <clipPath id="back-field"><rect x="4" y="4" width="92" height="132" rx="4" /></clipPath>
    <linearGradient id="back-gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f7e2a6" /><stop offset=".45" stopColor="#d3a855" /><stop offset=".7" stopColor="#f1d38c" /><stop offset="1" stopColor="#b08337" />
    </linearGradient>
    <linearGradient id="back-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#0a0f36" /><stop offset=".6" stopColor="#1a1450" /><stop offset="1" stopColor="#2b1146" />
    </linearGradient>
    <linearGradient id="back-aurora-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#040a1c" /><stop offset=".55" stopColor="#0a2034" /><stop offset="1" stopColor="#0d3440" />
    </linearGradient>
    <linearGradient id="back-aurora-band" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#36e3a0" /><stop offset=".55" stopColor="#5fd6d0" /><stop offset="1" stopColor="#9a72ff" />
    </linearGradient>
    <radialGradient id="back-ember" cx="50%" cy="55%" r="70%">
      <stop offset="0" stopColor="#5a1508" /><stop offset=".6" stopColor="#2a0905" /><stop offset="1" stopColor="#130403" />
    </radialGradient>
    <linearGradient id="back-flame" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffe7a1" /><stop offset=".45" stopColor="#f3a43c" /><stop offset="1" stopColor="#d2401b" />
    </linearGradient>
    <linearGradient id="back-ivory" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#fbf8f1" /><stop offset=".5" stopColor="#efe8dc" /><stop offset="1" stopColor="#f7f2e9" />
    </linearGradient>
    <linearGradient id="back-emerald" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#36b98c" /><stop offset=".5" stopColor="#0f6b4f" /><stop offset="1" stopColor="#063d2d" />
    </linearGradient>
    <pattern id="back-damask" width="12" height="12" patternUnits="userSpaceOnUse">
      <g fill="#7d1c2e" opacity=".75">
        <circle cx="6" cy="3.6" r="1.3" /><circle cx="6" cy="8.4" r="1.3" /><circle cx="3.6" cy="6" r="1.3" /><circle cx="8.4" cy="6" r="1.3" />
        <path d="M0 0 l1.2 1.2 -1.2 1.2 -1.2 -1.2Z M12 0 l1.2 1.2 -1.2 1.2 -1.2 -1.2Z M0 12 l1.2 -1.2 1.2 1.2Z M12 12 l1.2 -1.2 -1.2 -1.2Z" />
      </g>
      <circle cx="6" cy="6" r=".8" fill="#a8364a" />
    </pattern>
  </>
}
