import { useSyncExternalStore, type ReactNode } from 'react'
import royalSpadeArt from './art/backs/royalspade.svg'
import clockworkArt from './art/backs/clockwork.svg'
import vaultArt from './art/backs/vault.svg'
import ivoryAceArt from './art/backs/ivoryace.svg'
import rubyHeartArt from './art/backs/rubyheart.webp'
import silverClubArt from './art/backs/silverclub.webp'
import onyxSpadeArt from './art/backs/onyxspade.webp'
import emeraldDiamondArt from './art/backs/emeralddiamond.webp'

/**
 * Card back designs. Each one is drawn in the card's own 100 x 140 units over the cream border, inside the
 * field at 4..96 x 4..136. Shared gradients and patterns live in <BackDefs/> (rendered once by Symbols).
 */
export type BackDesign = 'classic' | 'jade' | 'onyx' | 'laurel' | 'deco' | 'guilloche' | 'crimson' | 'aurora' | 'zellige' | 'ivory' | 'silk' | 'obsidian' | 'heritage' | 'hologram' | 'pearl' | 'emeraldroyal' | 'platinumdeco' | 'tealstone' | 'amethystwave' | 'brassarcs' | 'sunburst' | 'celestial' | 'rosegold' | 'peacock' | 'sapphirecut' | 'goldmarble' | 'filigree' | 'royalspade' | 'clockwork' | 'vault' | 'ivoryace' | 'rubyheart' | 'silverclub' | 'onyxspade' | 'emeralddiamond'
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
const auroraStars = stars(19, 22, 6, 70)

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

/** Points of a star with `n` tips around (cx, cy), alternating the outer and inner radius. */
const star = (cx: number, cy: number, outer: number, inner: number, n = 8, turn = 0) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = turn + (i * Math.PI) / n, r = i % 2 ? inner : outer
    return `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`
  }).join(' ')
/** A closed engraving curve: a circle of radius `r` rippled `waves` times by `depth`, turned by `phase`. */
const ripple = (cx: number, cy: number, r: number, depth: number, waves: number, phase: number, squash = 1) => {
  const steps = 180
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * Math.PI * 2, rr = r + depth * Math.sin(waves * t + phase)
    return `${i ? 'L' : 'M'}${(cx + Math.cos(t) * rr).toFixed(2)} ${(cy + Math.sin(t) * rr * squash).toFixed(2)}`
  }).join('') + 'Z'
}
const rosette = Array.from({ length: 14 }, (_, j) => ripple(50, 70, 24, 5.5, 9, (j * Math.PI) / 7, 1.18))
const rosetteRing = Array.from({ length: 6 }, (_, j) => ripple(50, 70, 33, 2.2, 18, (j * Math.PI) / 9, 1.18))
const rosetteCore = Array.from({ length: 8 }, (_, j) => ripple(50, 70, 9.5, 2.4, 6, (j * Math.PI) / 4, 1))
const smallRosette = Array.from({ length: 6 }, (_, j) => ripple(0, 0, 4.2, 1.3, 6, (j * Math.PI) / 3))
const waves = Array.from({ length: 22 }, (_, k) => {
  const y = 8 + k * 6
  return Array.from({ length: 47 }, (_, i) => `${i ? 'L' : 'M'}${(4 + i * 2).toFixed(1)} ${(y + Math.sin(i * 0.55 + k * 0.9) * 1.4).toFixed(2)}`).join('')
})

/** Guilloche: banknote engraving on emerald, a silver rosette in a gold frame. */
function guilloche() {
  return <>
    {field('url(#back-guilloche-field)')}
    <g clipPath="url(#back-field)" fill="none" stroke="#bfe6d3" strokeWidth=".22" opacity=".28">{waves.map((d, i) => <path key={i} d={d} />)}</g>
    <ellipse cx="50" cy="70" rx="37" ry="44" fill="#0b3b2b" opacity=".55" />
    <g fill="none" stroke="#e4efe9" strokeWidth=".26" opacity=".85">{rosetteRing.map((d, i) => <path key={i} d={d} />)}</g>
    <g fill="none" stroke="#dbe9e2" strokeWidth=".3" opacity=".9">{rosette.map((d, i) => <path key={i} d={d} />)}</g>
    <g fill="none" stroke="url(#back-gold)" strokeWidth=".35">{rosetteCore.map((d, i) => <path key={i} d={d} />)}</g>
    <circle cx="50" cy="70" r="3.4" fill="url(#back-gold)" />
    <circle cx="50" cy="70" r="1.4" fill="#0b3b2b" />
    <rect x="8" y="8" width="84" height="124" rx="2.5" fill="none" stroke="url(#back-gold)" strokeWidth="1.1" />
    <rect x="10.6" y="10.6" width="78.8" height="118.8" rx="1.6" fill="none" stroke="url(#back-gold)" strokeWidth=".35" />
    {corners.map(([x, y]) => <g key={x * 1000 + y} transform={`translate(${x} ${y})`} fill="none" stroke="url(#back-gold)" strokeWidth=".3">
      {smallRosette.map((d, i) => <path key={i} d={d} />)}<circle r=".9" fill="url(#back-gold)" stroke="none" /></g>)}
  </>
}

/** Zellige: a cut-tile mosaic of eight-point stars in blue, white and gold around a large star. */
function zellige() {
  return <>
    {field('#0d2452')}
    <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-zellige)" />
    <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-sheen)" />
    <rect x="8" y="8" width="84" height="124" rx="2.5" fill="none" stroke="url(#back-gold)" strokeWidth="1.1" />
    <circle cx="50" cy="70" r="27" fill="#0d2452" stroke="url(#back-gold)" strokeWidth="1" />
    <polygon points={star(50, 70, 24, 17.5)} fill="#f3eee2" stroke="url(#back-gold)" strokeWidth=".9" />
    <polygon points={star(50, 70, 18.5, 13.5, 8, Math.PI / 8)} fill="#1c4f9c" stroke="#0d2452" strokeWidth=".6" />
    <polygon points={star(50, 70, 13, 9.5)} fill="#f3eee2" />
    <polygon points={star(50, 70, 9.5, 6.4, 8, Math.PI / 8)} fill="url(#back-gold)" />
    <circle cx="50" cy="70" r="3.2" fill="#0d2452" />
    {[[50, 22], [50, 118]].map(([x, y]) => <polygon key={y} points={star(x, y, 5.2, 3.4)} fill="url(#back-gold)" />)}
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

/** Royal Sunburst (shop exclusive): gold rays from a crowned medallion on deep garnet. */
function sunburst() {
  const rays = Array.from({ length: 48 }, (_, i) => {
    const a = (i * Math.PI) / 24
    return <path key={i} d={`M50 70 L${50 + Math.cos(a - 0.03) * 120} ${70 + Math.sin(a - 0.03) * 120} L${50 + Math.cos(a + 0.03) * 120} ${70 + Math.sin(a + 0.03) * 120}Z`} opacity={i % 2 ? 0.18 : 0.42} />
  })
  return <>
    {field('#3b0d16')}
    <g clipPath="url(#back-field)" fill="url(#back-gold)">{rays}</g>
    <rect x="4" y="4" width="92" height="132" rx="4" fill="url(#back-sheen)" opacity=".6" />
    <rect x="7.5" y="7.5" width="85" height="125" rx="3" fill="none" stroke="url(#back-gold)" strokeWidth="1.4" />
    <rect x="10.5" y="10.5" width="79" height="119" rx="2" fill="none" stroke="#f1d38c" strokeWidth=".4" />
    <circle cx="50" cy="70" r="20" fill="#3b0d16" stroke="url(#back-gold)" strokeWidth="1.6" />
    <circle cx="50" cy="70" r="16.5" fill="none" stroke="#f1d38c" strokeWidth=".45" />
    <path d="M38 76 L36 63 L43 68 L50 58 L57 68 L64 63 L62 76Z" fill="url(#back-gold)" stroke="#7a4a14" strokeWidth=".5" />
    <rect x="38" y="77" width="24" height="3.2" rx="1" fill="url(#back-gold)" />
    {[36, 50, 64].map(x => <circle key={x} cx={x} cy={x === 50 ? 57 : 62} r="1.6" fill="#fff1c4" />)}
    {corners.map(([x, y]) => <circle key={x * 1000 + y} cx={x} cy={y} r="2.4" fill="url(#back-gold)" />)}
  </>
}

/** Celestial (shop exclusive): a crescent moon, constellations and a starfield on deep indigo. */
const celestialStars = stars(83, 70)
function celestial() {
  const lines = [[20, 30, 33, 22, 44, 34, 38, 46], [62, 100, 74, 92, 84, 104, 78, 116]]
  return <>
    {field('#0b1030')}
    <g clipPath="url(#back-field)">
      <rect x="4" y="4" width="92" height="132" fill="url(#back-sheen)" opacity=".35" />
      {celestialStars.map((st, i) => <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#e9e6ff" opacity={st.o} />)}
      {lines.map((l, i) => <g key={i}>
        <polyline points={l.join(' ')} fill="none" stroke="#c9b7ff" strokeWidth=".35" opacity=".7" />
        {Array.from({ length: l.length / 2 }, (_, j) => <circle key={j} cx={l[j * 2]} cy={l[j * 2 + 1]} r="1.2" fill="#fff6d6" />)}
      </g>)}
      <circle cx="50" cy="70" r="30" fill="none" stroke="#c9b7ff" strokeWidth=".3" strokeDasharray="1 2" />
    </g>
    <path d="M58 52 A20 20 0 1 0 58 88 A16 16 0 1 1 58 52Z" fill="url(#back-gold)" />
    <path d="M66 62 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6Z" fill="#fff1c4" />
    <rect x="7" y="7" width="86" height="126" rx="3" fill="none" stroke="#d9b56a" strokeWidth="1" />
    <rect x="9.5" y="9.5" width="81" height="121" rx="2" fill="none" stroke="#c9b7ff" strokeWidth=".35" opacity=".8" />
  </>
}

/** A classic spade centred at (cx, cy), `s` units tall. */
const spade = (cx: number, cy: number, s: number) => {
  const k = s / 34, P = (x: number, y: number) => `${(cx + x * k).toFixed(2)} ${(cy + y * k).toFixed(2)}`
  return `M${P(0, -17)} C${P(6, -8)} ${P(13, -4)} ${P(13, 3)} C${P(13, 9)} ${P(8, 12)} ${P(3.5, 10)} C${P(2, 9.3)} ${P(1.2, 8.4)} ${P(.8, 7.6)} `
    + `C${P(1, 11)} ${P(2.6, 14.4)} ${P(5.4, 17)} L${P(-5.4, 17)} C${P(-2.6, 14.4)} ${P(-1, 11)} ${P(-.8, 7.6)} `
    + `C${P(-1.2, 8.4)} ${P(-2, 9.3)} ${P(-3.5, 10)} C${P(-8, 12)} ${P(-13, 9)} ${P(-13, 3)} C${P(-13, -4)} ${P(-6, -8)} ${P(0, -17)}Z`
}
/** A small four-pointed diamond, the jewel the new designs share. */
const jewel = (x: number, y: number, r: number) => `M${x} ${y - r} L${x + r * .7} ${y} L${x} ${y + r} L${x - r * .7} ${y}Z`

/** Rose lattice: a rose-gold trellis with a small flower at every crossing, on deep wine. */
function rosegold() {
  const lines = Array.from({ length: 15 }, (_, i) => -70 + i * 14)
  const crossings = lines.flatMap(a => lines.map(b => [(a + b) / 2 + 50, (b - a) / 2 + 70])).filter(([x, y]) => x > 2 && x < 98 && y > 2 && y < 138)
  return <>
    {field('#3a0f1d')}
    <g clipPath="url(#back-field)">
      <rect x="4" y="4" width="92" height="132" fill="url(#back-rose-field)" />
      <g stroke="url(#back-rose)" strokeWidth=".7" opacity=".85">
        {lines.map(a => <line key={'a' + a} x1={50 + a - 80} y1={-10} x2={50 + a + 80} y2={150} />)}
        {lines.map(a => <line key={'b' + a} x1={50 + a + 80} y1={-10} x2={50 + a - 80} y2={150} />)}
      </g>
      {crossings.map(([x, y]) => <g key={x * 1000 + y} fill="#f0c0a8">
        {[0, 90, 180, 270].map(r => <ellipse key={r} cx={x} cy={y - 1.5} rx=".9" ry="1.5" transform={`rotate(${r} ${x} ${y})`} opacity=".9" />)}
        <circle cx={x} cy={y} r=".7" fill="#7a2a3a" />
      </g>)}
      <rect x="4" y="4" width="92" height="132" fill="url(#back-sheen)" opacity=".45" />
    </g>
    <rect x="7.5" y="7.5" width="85" height="125" rx="3" fill="none" stroke="url(#back-rose)" strokeWidth="1.5" />
    <rect x="10.5" y="10.5" width="79" height="119" rx="2" fill="none" stroke="#f3c9b1" strokeWidth=".4" />
    <ellipse cx="50" cy="70" rx="17" ry="22" fill="#3a0f1d" stroke="url(#back-rose)" strokeWidth="1.4" />
    <ellipse cx="50" cy="70" rx="14" ry="19" fill="none" stroke="#f3c9b1" strokeWidth=".35" />
    <path d="M50 81 C40 73 37.5 68 37.5 64 C37.5 59.5 41 57 44.2 57 C46.8 57 48.8 58.6 50 60.6 C51.2 58.6 53.2 57 55.8 57 C59 57 62.5 59.5 62.5 64 C62.5 68 60 73 50 81Z" fill="url(#back-rose)" />
  </>
}

/** Peacock: overlapping teal feather scales, each edged in gold with a small eye. */
function peacock() {
  const scales: [number, number][] = []
  for (let row = 0; row < 16; row++) for (let col = -1; col < 9; col++) scales.push([col * 12 + (row % 2 ? 6 : 0) + 2, row * 9 - 2])
  return <>
    {field('#06302f')}
    <g clipPath="url(#back-field)">
      {scales.map(([x, y]) => <g key={x * 1000 + y}>
        <path d={`M${x - 6.4} ${y} A6.4 6.4 0 0 0 ${x + 6.4} ${y} L${x + 6.4} ${y - 4} A6.4 6.4 0 0 1 ${x - 6.4} ${y - 4}Z`} fill="url(#back-peacock)" />
        <path d={`M${x - 6.4} ${y} A6.4 6.4 0 0 0 ${x + 6.4} ${y}`} fill="none" stroke="#d9b56a" strokeWidth=".55" />
        <ellipse cx={x} cy={y + 2.3} rx="1.9" ry="2.4" fill="#1b4fa0" />
        <ellipse cx={x} cy={y + 2.6} rx=".9" ry="1.2" fill="#0a1a33" />
        <ellipse cx={x} cy={y + 2.3} rx="2.6" ry="3.1" fill="none" stroke="#d9c46a" strokeWidth=".35" />
      </g>)}
      <rect x="4" y="4" width="92" height="132" fill="url(#back-sheen)" opacity=".4" />
    </g>
    <rect x="7.5" y="7.5" width="85" height="125" rx="3" fill="none" stroke="url(#back-gold)" strokeWidth="1.4" />
    <ellipse cx="50" cy="70" rx="16" ry="21" fill="#06302f" stroke="url(#back-gold)" strokeWidth="1.5" />
    <ellipse cx="50" cy="70" rx="9" ry="12.5" fill="#12657a" stroke="#d9c46a" strokeWidth=".6" />
    <ellipse cx="50" cy="71" rx="5" ry="7" fill="#1b4fa0" />
    <ellipse cx="50" cy="72" rx="2.4" ry="3.4" fill="#081428" />
    <ellipse cx="48.8" cy="69" rx=".9" ry="1.3" fill="#e8f2ff" opacity=".8" />
  </>
}

/** Sapphire facets: a cut blue stone in a silver frame, with silver jewels at the ends. */
function sapphirecut() {
  const ring = Array.from({ length: 12 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 6
    return [50 + Math.cos(a) * 46, 70 + Math.sin(a) * 66] as const
  })
  const inner = Array.from({ length: 12 }, (_, i) => {
    const a = -Math.PI / 2 + ((i + .5) * Math.PI) / 6
    return [50 + Math.cos(a) * 22, 70 + Math.sin(a) * 30] as const
  })
  const tones = ['#7cc4ff', '#2b74d8', '#b8e2ff', '#1a4fae', '#5aa8f5', '#123a8a']
  return <>
    {field('#0c2f6e')}
    <g clipPath="url(#back-field)" stroke="#dff1ff" strokeWidth=".3" strokeOpacity=".55">
      {ring.map(([x, y], i) => {
        const [nx, ny] = ring[(i + 1) % 12], [ix, iy] = inner[i], [px, py] = inner[(i + 11) % 12]
        return <g key={i}>
          <path d={`M${x} ${y} L${nx} ${ny} L${ix} ${iy}Z`} fill={tones[i % 6]} opacity=".85" />
          <path d={`M${x} ${y} L${ix} ${iy} L${px} ${py}Z`} fill={tones[(i + 3) % 6]} opacity=".75" />
          <path d={`M${ix} ${iy} L50 70 L${px} ${py}Z`} fill={tones[(i + 2) % 6]} opacity=".6" />
        </g>
      })}
      <rect x="4" y="4" width="92" height="132" fill="url(#back-sheen)" opacity=".55" stroke="none" />
    </g>
    <rect x="7" y="7" width="86" height="126" rx="3.5" fill="none" stroke="url(#back-silver)" strokeWidth="2.2" />
    <rect x="10.3" y="10.3" width="79.4" height="119.4" rx="2" fill="none" stroke="#eaf4ff" strokeWidth=".45" />
    {[[50, 9.5], [50, 130.5]].map(([x, y]) => <g key={y}><path d={jewel(x, y, 5.5)} fill="url(#back-silver)" /><path d={jewel(x, y, 3.4)} fill="#4aa3ff" /></g>)}
    <path d={jewel(50, 70, 14)} fill="url(#back-silver)" />
    <path d={jewel(50, 70, 11.5)} fill="#1d63d0" />
    <path d={`M50 58.5 L58 70 L50 70Z`} fill="#bfe4ff" opacity=".8" /><path d={`M50 81.5 L42 70 L50 70Z`} fill="#0c2f6e" opacity=".55" />
  </>
}

/** Black marble: gold veins through black stone, a gold frame and a gold-rimmed spade. */
function goldmarble() {
  // Main veins run corner to corner with small forks; faint grey clouds sit under them like real stone.
  const veins = ['M-4 30 L10 33 L17 29 L28 36 L36 34 L47 44 L58 46 L66 55 L79 58 L88 66 L104 70',
    'M30 -4 L33 8 L29 17 L35 26 L33 34', 'M-4 104 L9 99 L18 103 L30 96 L41 99 L52 92 L61 95 L70 88 L82 91 L104 84',
    'M66 144 L64 131 L69 122 L66 112 L71 104 L70 95', 'M104 120 L94 118 L88 124 L79 121']
  const forks = ['M47 44 L44 52 L46 59', 'M79 58 L83 48 L91 45', 'M30 96 L26 87 L19 84', 'M61 95 L63 105 L59 112']
  const clouds = ['M-4 60 C20 52 40 66 60 58 S90 50 104 56', 'M-4 128 C24 120 46 132 70 124 S96 118 104 122', 'M-4 12 C30 18 60 6 104 14']
  return <>
    {field('#0b0b0d')}
    <g clipPath="url(#back-field)" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <rect x="4" y="4" width="92" height="132" fill="url(#back-marble)" />
      {clouds.map((d, i) => <path key={'c' + i} d={d} stroke="#9a9aa4" strokeWidth="6" opacity=".05" />)}
      {veins.map((d, i) => <g key={'v' + i}>
        <path d={d} stroke="#c9a04a" strokeWidth="2.4" opacity=".12" />
        <path d={d} stroke="url(#back-gold)" strokeWidth={i < 3 && i !== 1 ? .8 : .45} opacity={i < 3 && i !== 1 ? .95 : .7} />
      </g>)}
      {forks.map((d, i) => <path key={'f' + i} d={d} stroke="url(#back-gold)" strokeWidth=".35" opacity=".6" />)}
      <rect x="4" y="4" width="92" height="132" fill="url(#back-sheen)" opacity=".35" />
    </g>
    <rect x="7" y="7" width="86" height="126" rx="3.5" fill="none" stroke="url(#back-gold)" strokeWidth="2" />
    <rect x="10.2" y="10.2" width="79.6" height="119.6" rx="2" fill="none" stroke="#f1d38c" strokeWidth=".45" />
    {[[50, 9], [50, 131]].map(([x, y]) => <path key={y} d={jewel(x, y, 4.5)} fill="url(#back-gold)" />)}
    <path d={spade(50, 69, 36)} fill="url(#back-gold)" />
    <path d={spade(50, 68.4, 29)} fill="#0b0b0d" />
    <path d={spade(48.4, 64.5, 12)} fill="#fff" opacity=".12" />
  </>
}

/** Silver filigree: a brushed silver medallion with a beaded ring, gold scrolls and a black spade. */
function filigree() {
  const beads = Array.from({ length: 36 }, (_, i) => (i * Math.PI) / 18)
  const scroll = (x: number, y: number, sx: number, sy: number) =>
    <path key={x * 1000 + y} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} fill="none" stroke="url(#back-gold)" strokeWidth=".9" strokeLinecap="round"
      d="M0 0 C6 0 10 4 10 9 C10 12.5 7.5 14 5.5 13 C3.8 12 4.2 9.6 6 9.6 M0 0 C0 6 4 10 9 10 M2.5 2.5 C5 5 5.6 7 5.6 7" />
  return <>
    {field('#c9cbd1')}
    <g clipPath="url(#back-field)">
      <rect x="4" y="4" width="92" height="132" fill="url(#back-silver-field)" />
      {Array.from({ length: 22 }, (_, i) => <circle key={i} cx="50" cy="70" r={4 + i * 3.3} fill="none" stroke="#fff" strokeWidth=".25" opacity={i % 2 ? .35 : .15} />)}
    </g>
    <rect x="7" y="7" width="86" height="126" rx="3.5" fill="none" stroke="url(#back-gold)" strokeWidth="1.6" />
    <rect x="9.8" y="9.8" width="80.4" height="120.4" rx="2" fill="none" stroke="#8d9098" strokeWidth=".5" />
    {scroll(12, 12, 1, 1)}{scroll(88, 12, -1, 1)}{scroll(12, 128, 1, -1)}{scroll(88, 128, -1, -1)}
    <circle cx="50" cy="70" r="27" fill="none" stroke="url(#back-gold)" strokeWidth="1.3" />
    {beads.map(a => <circle key={a} cx={50 + Math.cos(a) * 24} cy={70 + Math.sin(a) * 24} r=".9" fill="#a8823e" />)}
    <circle cx="50" cy="70" r="21" fill="url(#back-silver-field)" stroke="#8d9098" strokeWidth=".4" />
    {[[50, 40], [50, 100], [20, 70], [80, 70]].map(([x, y]) => <path key={x * 1000 + y} d={jewel(x, y, 3.6)} fill="url(#back-gold)" />)}
    <path d={spade(50, 69, 30)} fill="url(#back-gold)" />
    <path d={spade(50, 68.6, 25)} fill="#121216" />
    <path d={spade(48.6, 65.2, 10)} fill="#fff" opacity=".16" />
  </>
}

/** A painted back: the owner's artwork, cut at the cream border, laid over the field (6 px per unit, 552 x 792). */
const painted = (href: string) => () => <image href={href} x="4" y="4" width="92" height="132" preserveAspectRatio="none" clipPath="url(#back-field)" />

const arts: Record<BackArtDesign, () => ReactNode> = {
  classic: () => classic('#16314a'), jade: () => classic('#1d5446'), onyx: () => classic('#26262b'), opponent: () => classic('#5e1f2a'),
  laurel, deco, guilloche, crimson, aurora, zellige, ivory, sunburst, celestial, rosegold, peacock, sapphirecut, goldmarble, filigree,
  royalspade: painted(royalSpadeArt), clockwork: painted(clockworkArt), vault: painted(vaultArt), ivoryace: painted(ivoryAceArt),
  rubyheart: painted(rubyHeartArt), silverclub: painted(silverClubArt), onyxspade: painted(onyxSpadeArt), emeralddiamond: painted(emeraldDiamondArt),
  ...Object.fromEntries(['silk','obsidian','heritage','hologram','pearl','emeraldroyal','platinumdeco','tealstone','amethystwave','brassarcs'].map(name => [name, () => collectible(name)])) as Record<'silk'|'obsidian'|'heritage'|'hologram'|'pearl'|'emeraldroyal'|'platinumdeco'|'tealstone'|'amethystwave'|'brassarcs', () => ReactNode>,
}
export const BackArt = ({ design }: { design: BackArtDesign }) => <>{arts[design]()}</>

/** Gradients, patterns and the field clip the designs share; rendered once inside Symbols. */
export function BackDefs() {
  return <>
    <linearGradient id="back-rose" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f8d6c2" /><stop offset=".45" stopColor="#c98468" /><stop offset=".7" stopColor="#f0bea2" /><stop offset="1" stopColor="#9a5a44" />
    </linearGradient>
    <radialGradient id="back-rose-field" cx="50%" cy="45%" r="75%">
      <stop offset="0" stopColor="#6a1f33" /><stop offset="1" stopColor="#2a0a14" />
    </radialGradient>
    <linearGradient id="back-peacock" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#0b4a48" /><stop offset=".6" stopColor="#13806f" /><stop offset="1" stopColor="#2fae86" />
    </linearGradient>
    <linearGradient id="back-silver" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#ffffff" /><stop offset=".4" stopColor="#b7c2d0" /><stop offset=".65" stopColor="#eef3f8" /><stop offset="1" stopColor="#7d8796" />
    </linearGradient>
    <radialGradient id="back-silver-field" cx="40%" cy="35%" r="80%">
      <stop offset="0" stopColor="#f4f4f6" /><stop offset=".55" stopColor="#c3c5cb" /><stop offset="1" stopColor="#8e9198" />
    </radialGradient>
    <radialGradient id="back-marble" cx="35%" cy="30%" r="90%">
      <stop offset="0" stopColor="#2a2a2e" /><stop offset=".6" stopColor="#111114" /><stop offset="1" stopColor="#050506" />
    </radialGradient>
    <clipPath id="back-field"><rect x="4" y="4" width="92" height="132" rx="4" /></clipPath>
    <linearGradient id="back-gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f7e2a6" /><stop offset=".45" stopColor="#d3a855" /><stop offset=".7" stopColor="#f1d38c" /><stop offset="1" stopColor="#b08337" />
    </linearGradient>
    <radialGradient id="back-guilloche-field" cx="50%" cy="50%" r="70%">
      <stop offset="0" stopColor="#1f7d5c" /><stop offset=".6" stopColor="#11523c" /><stop offset="1" stopColor="#0a3125" />
    </radialGradient>
    <linearGradient id="back-aurora-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#040a1c" /><stop offset=".55" stopColor="#0a2034" /><stop offset="1" stopColor="#0d3440" />
    </linearGradient>
    <linearGradient id="back-aurora-band" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#36e3a0" /><stop offset=".55" stopColor="#5fd6d0" /><stop offset="1" stopColor="#9a72ff" />
    </linearGradient>
    <linearGradient id="back-ivory" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#fbf8f1" /><stop offset=".5" stopColor="#efe8dc" /><stop offset="1" stopColor="#f7f2e9" />
    </linearGradient>
    <linearGradient id="back-emerald" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#36b98c" /><stop offset=".5" stopColor="#0f6b4f" /><stop offset="1" stopColor="#063d2d" />
    </linearGradient>
    <pattern id="back-zellige" width="16" height="16" patternUnits="userSpaceOnUse" x="2" y="6">
      <polygon points={star(8, 8, 6.2, 4.4)} fill="#e9e3d3" />
      <polygon points={star(8, 8, 4.4, 3, 8, Math.PI / 8)} fill="#2a63b8" />
      <circle cx="8" cy="8" r="1.4" fill="#d9b56a" />
      {[[0, 0], [16, 0], [0, 16], [16, 16]].map(([x, y]) => <path key={x * 100 + y} d={`M${x} ${y - 2.2} L${x + 2.2} ${y} L${x} ${y + 2.2} L${x - 2.2} ${y}Z`} fill="#d9b56a" />)}
      <path d="M8 0 V1.6 M8 14.4 V16 M0 8 H1.6 M14.4 8 H16" stroke="#e9e3d3" strokeWidth=".7" />
    </pattern>
    <pattern id="back-damask" width="12" height="12" patternUnits="userSpaceOnUse">
      <g fill="#7d1c2e" opacity=".75">
        <circle cx="6" cy="3.6" r="1.3" /><circle cx="6" cy="8.4" r="1.3" /><circle cx="3.6" cy="6" r="1.3" /><circle cx="8.4" cy="6" r="1.3" />
        <path d="M0 0 l1.2 1.2 -1.2 1.2 -1.2 -1.2Z M12 0 l1.2 1.2 -1.2 1.2 -1.2 -1.2Z M0 12 l1.2 -1.2 1.2 1.2Z M12 12 l1.2 -1.2 -1.2 -1.2Z" />
      </g>
      <circle cx="6" cy="6" r=".8" fill="#a8364a" />
    </pattern>
  </>
}
