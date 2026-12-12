import { STREAK_DIGITS } from './streakDigits'

/**
 * Daily Streak card artwork: miniature collectible playing cards drawn in SVG on a 100 × 140 grid.
 * Light comes from the upper left throughout. The shared gradients, textures and filters live in
 * <StreakArtDefs>, rendered once per panel; every card references them by id.
 */

export type StreakCardState = 'done' | 'current' | 'upcoming'

const W = 100, H = 140, R = 8

/** A traditional playing-card spade on a 24-unit grid: pointed top, round lobes, flared stem. */
const SPADE = 'M12 1.4C10.6 4.6 7.3 7.1 5 9.6 2.6 12.2 2.8 16.4 6.2 17.3c2.2.6 4-.4 4.9-1.9-.2 2.6-1.1 4.8-2.9 6.4h7.6c-1.8-1.6-2.7-3.8-2.9-6.4.9 1.5 2.7 2.5 4.9 1.9 3.4-.9 3.6-5.1 1.2-7.7C16.7 7.1 13.4 4.6 12 1.4z'

/** Rounded rectangle path, so frames and bevels follow the card's corners exactly. */
function roundRect(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
}

/** One almond leaf from (x, y) toward angle a (radians), split along its vein into a lit and a shaded half. */
function leafHalves(x: number, y: number, a: number, length: number, width: number) {
  const tx = x + Math.cos(a) * length, ty = y + Math.sin(a) * length
  const nx = -Math.sin(a) * width, ny = Math.cos(a) * width
  const c1x = x + Math.cos(a) * length * 0.42, c1y = y + Math.sin(a) * length * 0.42
  const f = (n: number) => n.toFixed(2)
  const side = (s: number) => `M${f(x)} ${f(y)}Q${f(c1x + nx * s * 1.5)} ${f(c1y + ny * s * 1.5)} ${f(tx)} ${f(ty)}Q${f(x + (tx - x) * 0.55 + nx * s * 0.15)} ${f(y + (ty - y) * 0.55 + ny * s * 0.15)} ${f(x)} ${f(y)}Z`
  // The half facing the upper left catches the light.
  const litFirst = (-Math.sin(a) * -1 + Math.cos(a) * -1) > 0
  return { lit: side(litFirst ? 1 : -1), shade: side(litFirst ? -1 : 1), vein: `M${f(x)} ${f(y)}Q${f(c1x)} ${f(c1y)} ${f(tx)} ${f(ty)}` }
}

/** Points along a cubic Bézier with their headings, for laying leaves on a curved stem. */
function along(p: number[][], t: number) {
  const m = 1 - t
  const x = m * m * m * p[0][0] + 3 * m * m * t * p[1][0] + 3 * m * t * t * p[2][0] + t * t * t * p[3][0]
  const y = m * m * m * p[0][1] + 3 * m * m * t * p[1][1] + 3 * m * t * t * p[2][1] + t * t * t * p[3][1]
  const dx = 3 * m * m * (p[1][0] - p[0][0]) + 6 * m * t * (p[2][0] - p[1][0]) + 3 * t * t * (p[3][0] - p[2][0])
  const dy = 3 * m * m * (p[1][1] - p[0][1]) + 6 * m * t * (p[2][1] - p[1][1]) + 3 * t * t * (p[3][1] - p[2][1])
  return { x, y, heading: Math.atan2(dy, dx) }
}

/** The left laurel branch of the seventh card's wreath: stem from the bottom centre up beside the numeral. */
const STEM = [[47.5, 106], [27, 105], [17, 84], [27, 62]]
const LAUREL = (() => {
  const leaves: ReturnType<typeof leafHalves>[] = []
  const count = 7
  for (let i = 0; i < count; i++) {
    const t = 0.1 + (i / (count - 1)) * 0.84
    const p = along(STEM, t)
    // Larger through the middle, smaller at the base and the tip.
    const size = 7 + 4.2 * Math.sin(Math.PI * (0.15 + t * 0.75))
    leaves.push(leafHalves(p.x, p.y, p.heading - 0.52, size * 1.08, size * 0.27))
    leaves.push(leafHalves(p.x, p.y, p.heading + 0.48, size, size * 0.26))
  }
  const tip = along(STEM, 1)
  leaves.push(leafHalves(tip.x, tip.y, tip.heading, 8, 2.8))
  return { stem: `M${STEM[0].join(' ')}C${STEM[1].join(' ')} ${STEM[2].join(' ')} ${STEM[3].join(' ')}`, leaves }
})()

/**
 * The master corner filigree for the top-left corner, origin at the inner frame's corner, arms along +x and +y.
 * The horizontal arm is drawn once and mirrored across the diagonal for the vertical arm: an S-scroll that ends in an
 * inward spiral, a secondary tendril and a tapered tail along the frame, with almond leaves and a bead on the diagonal.
 */
const ARM = [
  { d: 'M2.4 2.4C4.2 1.1 6.6 1 8.7 1.7s3.7 2 3.5 3.4c-.2 1.1-1.6 1.2-1.9.3-.2-.6.4-1 .9-.7', w: 0.62 },
  { d: 'M6.3 1.6c.5 1.7 2 2.6 3.3 2.3', w: 0.38 },
  { d: 'M12.6 2.5c1.6-.5 3.1-.3 4.4.4', w: 0.3 },
]
const ARM_LEAF = leafHalves(7.2, 3.1, 0.95, 4.2, 1.15)
const DIAGONAL_LEAF = leafHalves(3.2, 3.2, Math.PI / 4, 6.4, 1.6)

function Filigree({ tone }: { tone: 'gold' | 'emerald' | 'royal' }) {
  const arm = (key: string, transform?: string) => <g key={key} transform={transform}>
    {ARM.map((s, i) => <path key={i} d={s.d} strokeWidth={s.w} />)}
    <path className="sa-leaf-lit" d={ARM_LEAF.lit} /><path className="sa-leaf-shade" d={ARM_LEAF.shade} />
  </g>
  const motif = <>
    {arm('h')}
    {arm('v', 'matrix(0 1 1 0 0 0)')}
    <path d="M1.3 5.6C1.3 3.1 3.1 1.3 5.6 1.3" strokeWidth={0.5} />
    <path className="sa-leaf-lit" d={DIAGONAL_LEAF.lit} /><path className="sa-leaf-shade" d={DIAGONAL_LEAF.shade} />
    <circle cx="10.6" cy="10.6" r=".75" className="sa-bead" />
  </>
  // Engraving: a dark cut, then a warm highlight offset toward the light's far side.
  return <g className={'sa-filigree ' + tone}>
    <g className="sa-cut">{motif}</g>
    <g className="sa-lift" transform="translate(.32 .32)">{motif}</g>
  </g>
}

/** Places the master filigree into the chosen corners of a frame whose inner corner sits `inset` from the edge. */
function Corners({ inset, tone, skip, scale }: { inset: number; tone: 'gold' | 'emerald' | 'royal'; skip?: 'tl'; scale: number }) {
  const far = { x: W - inset, y: H - inset }
  const corners: [string, string][] = [
    ['tl', `translate(${inset} ${inset})`],
    ['tr', `translate(${far.x} ${inset}) scale(-1 1)`],
    ['bl', `translate(${inset} ${far.y}) scale(1 -1)`],
    ['br', `translate(${far.x} ${far.y}) scale(-1 -1)`],
  ]
  return <>{corners.filter(([k]) => k !== skip).map(([k, t]) => <g key={k} transform={t + ' scale(' + scale + ')'}><Filigree tone={tone} /></g>)}</>
}

/** A numeral from the embedded outlines, centred on x = cx with its top at `top` and the given height. */
function Numeral({ digit, cx, top, height, className }: { digit: string; cx: number; top: number; height: number; className: string }) {
  const g = STREAK_DIGITS[digit]
  const s = height / g.h
  return <g className={className} transform={`translate(${cx - (g.w * s) / 2} ${top}) scale(${s})`}>
    <path className="sa-emboss" d={g.d} transform={`translate(${0.55 / s} ${0.7 / s})`} />
    <path className="sa-glyph" d={g.d} />
  </g>
}

function Spade({ cx, top, size, className }: { cx: number; top: number; size: number; className: string }) {
  const s = size / 24
  return <g className={className} transform={`translate(${cx - 12 * s} ${top}) scale(${s})`}>
    <path className="sa-emboss" d={SPADE} transform={`translate(${0.5 / s} ${0.65 / s})`} />
    <path className="sa-glyph" d={SPADE} />
  </g>
}

/** The sculpted three-point crown riding the top edge of the seventh card. */
function Crown() {
  const body = 'M28.5 3.2 26.6-11.2l12.6 7.4L50-20.4l10.8 16.6 12.6-7.4-1.9 14.4z'
  // The crown sits low, its band crossing the frame line as in the reference.
  return <g className="sa-crown" transform="translate(0 6)">
    <ellipse cx="50" cy="6" rx="24" ry="2.8" className="sa-crown-contact" filter="url(#sa-soft)" />
    <path d={body} transform="translate(.9 1.1)" className="sa-crown-side" />
    <path d={body} fill="url(#sa-metal)" />
    {/* Facets: each point split from its tip, the left face lit and the right face in shadow. */}
    <path d="M26.6-11.2 33 -7.4 28.5 3.2z" fill="url(#sa-facet-lit)" />
    <path d="M26.6-11.2 39.2-3.8 33.5 3.2 28.5 3.2z" fill="url(#sa-facet-shade)" opacity=".3" />
    <path d="M50-20.4 39.2-3.8 44 3.2 50 3.2z" fill="url(#sa-facet-lit)" />
    <path d="M50-20.4 60.8-3.8 56 3.2 50 3.2z" fill="url(#sa-facet-shade)" opacity=".32" />
    <path d="M73.4-11.2 60.8-3.8 66.5 3.2 71.5 3.2z" fill="url(#sa-facet-shade)" opacity=".32" />
    <path d={body} className="sa-crown-edge" />
    <path d="M26.6-11.2 39.2-3.8 50-20.4" className="sa-crown-light" />
    {/* The base band, with a bright top bevel and a bronze lower edge. */}
    <path d="M28.1 .4H71.9L71.5 4.6H28.5z" fill="url(#sa-metal-band)" />
    <path d="M28.6 .8H71.4" className="sa-crown-light" />
    <path d="M28.9 4.4H71.1" className="sa-crown-dark" />
  </g>
}

/** The completed-day medallion: a small enamel pin with a double gold rim and a warm-white check. */
function Medallion() {
  return <g className="sa-medal" transform="translate(50 140) scale(1.3) translate(-50 -140)">
    <circle cx="50.7" cy="141.3" r="12.3" className="sa-medal-contact" filter="url(#sa-soft)" />
    <circle cx="50" cy="140" r="12" fill="url(#sa-metal)" />
    <circle cx="50" cy="140" r="10.4" className="sa-medal-gap" />
    <circle cx="50" cy="140" r="9.9" fill="url(#sa-metal-soft)" />
    <circle cx="50" cy="140" r="9" fill="url(#sa-enamel)" />
    <ellipse cx="46.5" cy="136" rx="5.5" ry="3.2" className="sa-medal-gloss" />
    <path d="M45.3 140.6l3.3 3.3 6.4-7" className="sa-check-shadow" transform="translate(.4 .6)" />
    <path d="M45.3 140.6l3.3 3.3 6.4-7" className="sa-check" />
  </g>
}

/** One Daily Streak card. Day 7 is the royal milestone; its state only adds the glow or the medallion. */
export function StreakCard({ day, state }: { day: number; state: StreakCardState }) {
  const royal = day === 7
  const gold = !royal && state !== 'upcoming'
  const frame = royal ? 5.6 : state === 'current' ? 3.6 : gold ? 2.4 : 1.8
  const inner = frame + (royal ? 3.2 : 3.4)
  const face = royal ? 'url(#sa-face-royal)' : gold ? 'url(#sa-face-gold)' : 'url(#sa-face-emerald)'
  const tone = royal ? 'royal' : gold ? 'gold' : 'emerald'
  const body = roundRect(0, 0, W, H, R)
  const faceRect = roundRect(frame, frame, W - frame * 2, H - frame * 2, R - frame * 0.7)
  const innerRect = roundRect(inner, inner, W - inner * 2, H - inner * 2, Math.max(2.5, R - inner * 0.8))
  return <svg className={'sa-card ' + tone + ' ' + state} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
    <path d={body} className="sa-contact" transform="translate(1.2 2.4)" filter="url(#sa-soft)" />
    {(state === 'current' || royal) && <path d={body} className={'sa-halo' + (state === 'current' ? '' : ' quiet')} filter="url(#sa-glow)" />}
    {state === 'current' && <path d={body} className="sa-halo-ring" />}
    {/* Raised outer frame: metal body, with a light-to-shadow bevel stroke around it. */}
    <path d={body} fill={royal ? 'url(#sa-metal-rich)' : state === 'current' ? 'url(#sa-metal-bright)' : gold ? 'url(#sa-metal)' : 'url(#sa-metal-muted)'} />
    {royal && <path d={roundRect(1.6, 1.6, W - 3.2, H - 3.2, R - 1.2)} className="sa-royal-ridge" />}
    <path d={body} className={'sa-bevel' + (state === 'current' ? ' lit' : '')} />
    {state === 'current' && <path d={roundRect(frame - .7, frame - .7, W - frame * 2 + 1.4, H - frame * 2 + 1.4, R - frame * 0.6)} className="sa-lit-edge" />}
    {/* The face, sunk into the frame: base gradient, light from the upper left, bronze toward the lower right, grain. */}
    <path d={faceRect} fill={face} />
    <path d={faceRect} fill={gold ? 'url(#sa-light-gold)' : 'url(#sa-light-dark)'} />
    <path d={faceRect} fill={gold ? 'url(#sa-shade-gold)' : 'url(#sa-shade-dark)'} />
    <path d={faceRect} className="sa-grain" filter="url(#sa-grain)" />
    <path d={faceRect} className="sa-seam" />
    {/* Engraved inner border: a dark cut with its light edge just below and right. */}
    <path d={innerRect} className="sa-engrave-cut" />
    <path d={innerRect} className="sa-engrave-lift" transform="translate(.35 .35)" />
    <Corners inset={inner} tone={tone} scale={royal ? 1.32 : 1.18} skip={gold && state === 'done' ? 'tl' : undefined} />
    {gold && state === 'done' && <Numeral digit={String(day)} cx={inner + 4.4} top={inner + 1.6} height={9} className="sa-index" />}
    {royal ? <>
      <Numeral digit="7" cx={50} top={30} height={33} className="sa-num royal" />
      <g className="sa-laurel">
        {[false, true].map(mirror => <g key={String(mirror)} transform={mirror ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path d={LAUREL.stem} className="sa-laurel-stem" />
          {LAUREL.leaves.map((l, i) => <g key={i}><path d={l.lit} fill="url(#sa-leaf-lit)" /><path d={l.shade} fill="url(#sa-leaf-shade)" /><path d={l.vein} className="sa-leaf-vein" /></g>)}
        </g>)}
        <path d="M47.2 104.6c1.6 1 4 1 5.6 0M46 106.8l3-2.4m5 2.4-3-2.4" className="sa-laurel-tie" />
      </g>
      <Crown />
    </> : <>
      <Numeral digit={String(day)} cx={50} top={35} height={31} className={'sa-num ' + tone} />
      <Spade cx={50} top={73} size={32} className={'sa-spade ' + tone} />
    </>}
    {state === 'done' && <Medallion />}
  </svg>
}

/** Gradients, textures and filters shared by every card on the page. Render once, before the cards. */
export function StreakArtDefs() {
  return <svg className="sa-defs" width="0" height="0" aria-hidden="true" focusable="false">
    <defs>
      {/* Metals: one directional ramp, lit at the upper left, bronze at the lower right. */}
      <linearGradient id="sa-metal" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF1C4" /><stop offset=".2" stopColor="#F1D69A" /><stop offset=".42" stopColor="#E5C17B" />
        <stop offset=".64" stopColor="#C49A50" /><stop offset=".84" stopColor="#A47B3C" /><stop offset="1" stopColor="#79501F" />
      </linearGradient>
      <linearGradient id="sa-metal-rich" x1="0" y1="0" x2=".85" y2="1">
        <stop offset="0" stopColor="#FFF1C4" /><stop offset=".12" stopColor="#F1D69A" /><stop offset=".3" stopColor="#C49A50" />
        <stop offset=".46" stopColor="#E5C17B" /><stop offset=".62" stopColor="#A47B3C" /><stop offset=".8" stopColor="#E5C17B" />
        <stop offset="1" stopColor="#79501F" />
      </linearGradient>
      <linearGradient id="sa-metal-bright" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF8DE" /><stop offset=".3" stopColor="#FFE3A1" /><stop offset=".65" stopColor="#F4C462" /><stop offset="1" stopColor="#D49A3C" />
      </linearGradient>
      <linearGradient id="sa-metal-muted" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#E5C17B" /><stop offset=".5" stopColor="#A47B3C" /><stop offset="1" stopColor="#493018" />
      </linearGradient>
      <linearGradient id="sa-metal-soft" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#F1D69A" /><stop offset="1" stopColor="#A47B3C" />
      </linearGradient>
      <linearGradient id="sa-metal-band" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFF1C4" /><stop offset=".35" stopColor="#E5C17B" /><stop offset=".75" stopColor="#C49A50" /><stop offset="1" stopColor="#79501F" />
      </linearGradient>
      <linearGradient id="sa-facet-lit" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF1C4" /><stop offset="1" stopColor="#E5C17B" />
      </linearGradient>
      <linearGradient id="sa-facet-shade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#C49A50" /><stop offset="1" stopColor="#79501F" />
      </linearGradient>
      <linearGradient id="sa-bevel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF1C4" /><stop offset=".45" stopColor="#F1D69A" stopOpacity=".5" /><stop offset=".55" stopColor="#79501F" stopOpacity=".4" /><stop offset="1" stopColor="#493018" />
      </linearGradient>
      {/* Faces. */}
      <linearGradient id="sa-face-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#EDCF8F" /><stop offset=".4" stopColor="#E0BC76" /><stop offset=".78" stopColor="#D2AC66" /><stop offset="1" stopColor="#BE9550" />
      </linearGradient>
      <linearGradient id="sa-face-emerald" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#24503C" /><stop offset=".45" stopColor="#123C2D" /><stop offset="1" stopColor="#09271D" />
      </linearGradient>
      <radialGradient id="sa-face-royal" cx=".45" cy=".4" r=".75">
        <stop offset="0" stopColor="#24382b" /><stop offset=".55" stopColor="#171C16" /><stop offset="1" stopColor="#0b0e0a" />
      </radialGradient>
      <radialGradient id="sa-light-gold" cx=".18" cy=".12" r=".75">
        <stop offset="0" stopColor="#FFF1C4" stopOpacity=".4" /><stop offset="1" stopColor="#FFF1C4" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sa-shade-gold" cx="1" cy="1" r=".8">
        <stop offset="0" stopColor="#79501F" stopOpacity=".42" /><stop offset="1" stopColor="#79501F" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sa-light-dark" cx=".2" cy=".12" r=".7">
        <stop offset="0" stopColor="#3d7a5c" stopOpacity=".35" /><stop offset="1" stopColor="#3d7a5c" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sa-shade-dark" cx=".5" cy=".5" r=".72">
        <stop offset=".55" stopColor="#020a06" stopOpacity="0" /><stop offset="1" stopColor="#020a06" stopOpacity=".6" />
      </radialGradient>
      {/* Laurel leaves: each leaf takes its own bounding box, so every leaf is shaded individually. */}
      <linearGradient id="sa-leaf-lit" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF1C4" /><stop offset=".55" stopColor="#E5C17B" /><stop offset="1" stopColor="#C49A50" />
      </linearGradient>
      <linearGradient id="sa-leaf-shade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#C49A50" /><stop offset=".6" stopColor="#A47B3C" /><stop offset="1" stopColor="#79501F" />
      </linearGradient>
      <linearGradient id="sa-numeral-royal" x1="0" y1="0" x2=".4" y2="1">
        <stop offset="0" stopColor="#FFF1C4" /><stop offset=".45" stopColor="#E5C17B" /><stop offset="1" stopColor="#A47B3C" />
      </linearGradient>
      <linearGradient id="sa-numeral-emerald" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E8D5A6" /><stop offset="1" stopColor="#B89A62" />
      </linearGradient>
      <linearGradient id="sa-numeral-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3a2611" /><stop offset="1" stopColor="#140c05" />
      </linearGradient>
      <radialGradient id="sa-enamel" cx=".38" cy=".32" r=".75">
        <stop offset="0" stopColor="#2f6a50" /><stop offset=".55" stopColor="#174a37" /><stop offset="1" stopColor="#09271D" />
      </radialGradient>
      {/* Fine deterministic grain for the faces. */}
      <filter id="sa-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="7" result="noise" />
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 .5  0 0 0 0 .4  0 0 0 0 .25  0 0 0 -1.1 .62" />
        <feComposite in2="SourceGraphic" operator="in" />
      </filter>
      <filter id="sa-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" /></filter>
      <filter id="sa-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4" /></filter>
    </defs>
  </svg>
}
