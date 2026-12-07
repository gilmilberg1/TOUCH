import type { ReactNode } from 'react'
import type { AchievementId } from './achievements'

/** Each achievement's emblem, engraved in the middle of its medal (24×24 strokes). */
const EMBLEMS: Record<AchievementId, ReactNode> = {
  'first-win': <text x="12" y="17" textAnchor="middle">1</text>,
  'ten-wins': <text x="12" y="16.5" textAnchor="middle" className="small">10</text>,
  'expert-win': <><path d="M5 16.5L4 8l4.3 3.5L12 5.5l3.7 6L20 8l-1 8.5z" /><path d="M5.5 19h13" /></>,
  'hard-win': <><path d="M12 3.5v13M8.5 16.5h7M12 16.5v4" /><path d="M9.5 6.5L12 3.5l2.5 3" /></>,
  'touch-call': <><path d="M2.8 12S6.3 6.5 12 6.5 21.2 12 21.2 12 17.7 17.5 12 17.5 2.8 12 2.8 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  'touch-master': <><circle cx="12" cy="12" r="7.5" /><text x="12" y="15.6" textAnchor="middle" className="small">25</text></>,
  'daily-three': <><path d="M12 3.5c1.2 3.3 5 5.2 5 9.5a5 5 0 0 1-10 0c0-2.2 1.2-3.5 2.2-4.6.2 1.5.9 2.6 1.9 3.1-.3-2.8.4-5.6.9-8z" /><text x="12" y="17" textAnchor="middle" className="tiny">3</text></>,
  'daily-seven': <><path d="M12 3.5c1.2 3.3 5 5.2 5 9.5a5 5 0 0 1-10 0c0-2.2 1.2-3.5 2.2-4.6.2 1.5.9 2.6 1.9 3.1-.3-2.8.4-5.6.9-8z" /><text x="12" y="17" textAnchor="middle" className="tiny">7</text></>,
  'fast-win': <><circle cx="12" cy="13" r="7" /><path d="M12 13V9M10 3.5h4M12 3.5V6M17.5 7l1.3-1.3" /></>,
  'online-win': <><rect x="4" y="5" width="9" height="13" rx="1.5" transform="rotate(-10 8.5 11.5)" /><rect x="11" y="5" width="9" height="13" rx="1.5" transform="rotate(10 15.5 11.5)" /></>,
  'tier-a': <text x="12" y="17" textAnchor="middle">A</text>,
  'midnight-cup': <><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M12 13v4M8.5 20h7M9.5 17h5" /><path d="M14 6.2a2 2 0 1 1-2.2 2.6" /></>,
  'sapphire-cup': <><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M12 13v4M8.5 20h7M9.5 17h5" /><path d="M12 5.8l1.8 2-1.8 2-1.8-2z" /></>,
  'ivory-classic': <><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M12 13v4M8.5 20h7M9.5 17h5" /><circle cx="12" cy="7.8" r="1.4" /></>,
  'tournament-champion': <><path d="M5 15.5L4 7l4.3 3.5L12 4.5l3.7 6L20 7l-1 8.5z" /><path d="M7 19l5-2 5 2" /></>,
}

/**
 * An achievement's medal: a ridged rim, a struck face and the achievement's emblem. Gold when earned;
 * still to come, it is the same medal in dark bronze (full color, not faded), so the collection reads at a glance.
 */
export function Medal({ id, earned, size = 64 }: { id: AchievementId; earned: boolean; size?: number }) {
  const g = `medal-${id}-${earned ? 'gold' : 'bronze'}`
  return <svg className={'medal ' + (earned ? 'gold' : 'bronze')} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <radialGradient id={g + '-face'} cx="38%" cy="30%" r="75%">
        <stop offset="0" stopColor={earned ? '#fff4cc' : '#b49373'} />
        <stop offset=".55" stopColor={earned ? '#dcb468' : '#7c5c40'} />
        <stop offset="1" stopColor={earned ? '#9c722e' : '#4a3424'} />
      </radialGradient>
      <linearGradient id={g + '-rim'} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={earned ? '#fbe7ad' : '#8d6c4f'} />
        <stop offset=".5" stopColor={earned ? '#a77a33' : '#3c2a1d'} />
        <stop offset="1" stopColor={earned ? '#f1d590' : '#77583d'} />
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="30" fill={`url(#${g}-rim)`} />
    <circle cx="32" cy="32" r="29" fill="none" className="medal-ridges" />
    <circle cx="32" cy="32" r="24.5" fill={`url(#${g}-face)`} className="medal-face" />
    <circle cx="32" cy="32" r="21.5" fill="none" className="medal-inner" />
    <g className="medal-emblem" transform="translate(16 16) scale(1.333)">{EMBLEMS[id]}</g>
  </svg>
}
