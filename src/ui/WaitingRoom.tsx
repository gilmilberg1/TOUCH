import type { ReactNode } from 'react'

/** Who sits (or will sit) at one edge of the table. */
export type SeatPlate = {
  /** The player's name, once known. */
  name?: string
  tag?: string
  /** Shown while the seat is empty, e.g. "Looking for a player…". */
  waiting?: string
  /** "pending" while an invitation is open but not yet accepted by both. */
  state: 'empty' | 'pending' | 'seated'
}

/**
 * The waiting room: the player already sits at the near edge of a TOUCH table at eye level, and the
 * chair across stays empty until the other player arrives. The scene is drawn here (original
 * artwork, no photo), so the far seat is truly empty. While waiting nothing moves except one quiet
 * marker; the arrival (`arrived`) lights the far seat before the deal.
 */
export function WaitingRoom({ dir, top, eyebrow, title, near, far, arrived, notice, children }: {
  dir: 'ltr' | 'rtl'
  top: ReactNode
  eyebrow: string
  title: string
  near: SeatPlate
  far: SeatPlate
  arrived?: boolean
  notice?: string
  children?: ReactNode
}) {
  return <main className="waiting-room" dir={dir} data-arrived={arrived ? 'true' : undefined}>
    {top}
    <div className="seat-scene">
      <div className="scene-stage">
        <div className="scene-backdrop" aria-hidden="true" />
        <Chair />
        <div className="scene-glow" aria-hidden="true" />
        <div className="scene-table" aria-hidden="true"><div className="scene-felt" /></div>
        <Plate className="far" seat={far} />
        <Plate className="near" seat={near} />
      </div>
    </div>
    <section className="waiting-panel">
      <small>{eyebrow}</small>
      <h1>{title}</h1>
      <p className="waiting-notice" role="status">{notice}</p>
      {children}
    </section>
  </main>
}

function Plate({ className, seat }: { className: string; seat: SeatPlate }) {
  return <div className={`seat-plate ${className} ${seat.state}`} data-seat={className}>
    {seat.name
      ? <span className="seat-name" dir="auto"><bdi>{seat.name}</bdi>{seat.tag && <b dir="ltr">#{seat.tag}</b>}</span>
      : <span className="seat-waiting">{seat.state === 'empty' && <i aria-hidden="true" />}{seat.waiting}</span>}
  </div>
}

/** An empty leather armchair facing the player across the table. */
function Chair() {
  return <svg className="scene-chair" viewBox="0 0 240 200" aria-hidden="true">
    <defs>
      <linearGradient id="chair-leather" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#6b3a22" />
        <stop offset=".45" stopColor="#4a2414" />
        <stop offset="1" stopColor="#24100a" />
      </linearGradient>
      <linearGradient id="chair-wing" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#5a2e1a" />
        <stop offset="1" stopColor="#1f0e08" />
      </linearGradient>
      <radialGradient id="chair-light" cx=".28" cy=".18" r=".7">
        <stop offset="0" stopColor="#ffb866" stopOpacity=".34" />
        <stop offset="1" stopColor="#ffb866" stopOpacity="0" />
      </radialGradient>
    </defs>
    {/* Wings and arms first, then the tall back between them. */}
    <path d="M18 92c0-26 10-40 30-42l8 150H26c-6 0-8-4-8-10z" fill="url(#chair-wing)" />
    <path d="M222 92c0-26-10-40-30-42l-8 150h30c6 0 8-4 8-10z" fill="url(#chair-wing)" />
    <path d="M52 200V46c0-24 22-40 68-40s68 16 68 40v154z" fill="url(#chair-leather)" />
    <path d="M52 200V46c0-24 22-40 68-40s68 16 68 40v154z" fill="url(#chair-light)" />
    <path d="M86 26v170M120 20v176M154 26v170" stroke="#1a0b06" strokeOpacity=".45" strokeWidth="1.4" fill="none" />
    <path d="M57 44c4-20 26-33 63-33" stroke="#e0a15f" strokeOpacity=".32" strokeWidth="2" fill="none" strokeLinecap="round" />
  </svg>
}
