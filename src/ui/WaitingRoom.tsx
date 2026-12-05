import type { ButtonHTMLAttributes, ReactNode } from 'react'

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
 * The waiting room, seen from the player's own chair: a round TOUCH table with the deck in the
 * lamplight and an empty armchair across. The picture carries no text; the far seat's label, the
 * player's name plate in the rim, the status on the felt and the actions by the thumb are live.
 * While waiting nothing moves except one quiet marker; the arrival (`arrived`) fills the far seat
 * and warms the light before the deal.
 */
export function WaitingRoom({ dir, top, eyebrow, title, quiet, near, far, arrived, notice, children }: {
  dir: 'ltr' | 'rtl'
  top: ReactNode
  eyebrow: string
  title: string
  /** The far seat already says it (e.g. "Looking for a player…"): keep the title for screen readers only. */
  quiet?: boolean
  near: SeatPlate
  far: SeatPlate
  arrived?: boolean
  notice?: string
  children?: ReactNode
}) {
  return <main className="waiting-room" dir={dir} data-arrived={arrived ? 'true' : undefined}>
    <div className="waiting-backdrop" aria-hidden="true" />
    <div className="waiting-stage">
      <div className="waiting-photo" aria-hidden="true" />
      <div className="waiting-glow" aria-hidden="true" />
      <FarSeat seat={far} />
      <div className={`seat-plate near ${near.state}`} data-seat="near">
        {near.name
          ? <span className="seat-name" dir="auto"><i aria-hidden="true">♠</i><bdi>{near.name}</bdi></span>
          : <span className="seat-waiting">{near.waiting}</span>}
      </div>
    </div>
    {top}
    <section className="waiting-panel">
      <div className="waiting-felt">
        <small className="screen-reader">{eyebrow}</small>
        <h1 className={quiet ? 'screen-reader' : undefined}>{title}</h1>
        <p className="waiting-notice" role="status">{notice}</p>
      </div>
      <div className="waiting-thumb">{children}</div>
    </section>
  </main>
}

/** The seat across: a small empty chair with its label, or the other player's name. */
function FarSeat({ seat }: { seat: SeatPlate }) {
  return <div className={`seat-plate far ${seat.state}`} data-seat="far">
    {seat.name
      ? <span className="seat-name" dir="auto"><bdi>{seat.name}</bdi>{seat.tag && <b dir="ltr">#{seat.tag}</b>}</span>
      : <>
        <svg className="seat-chair" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 11V6.5C6 4.6 8.7 3 12 3s6 1.6 6 3.5V11M4 11.5c0-1 .9-1.5 2-1.5s2 .5 2 1.5V14h8v-2.5c0-1 .9-1.5 2-1.5s2 .5 2 1.5V17H4zM6 17v3M18 17v3" />
        </svg>
        <span className="seat-waiting">{seat.waiting}</span>
      </>}
  </div>
}

export type ActionIcon = 'cards' | 'close' | 'check' | 'arrow' | 'again' | 'home' | 'share' | 'link' | 'search' | 'friend' | 'book' | 'computer'
const icons: Record<ActionIcon, ReactNode> = {
  cards: <><rect x="3.6" y="5.2" width="9.6" height="13.6" rx="1.6" transform="rotate(-11 8.4 12)" /><rect className="front" x="10.2" y="5.4" width="9.6" height="13.6" rx="1.6" transform="rotate(9 15 12.2)" /></>,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  arrow: <path className="flip" d="M5 12h14M13 6l6 6-6 6" />,
  again: <path d="M19 12a7 7 0 1 1-2.05-4.95M17.5 3.5v3.8h-3.8" />,
  home: <path d="M4 11.5L12 4.5l8 7M6.5 9.5V19.5h11V9.5" />,
  share: <path d="M12 14.5V4M8 8l4-4 4 4M6 11.5v8h12v-8" />,
  link: <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />,
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="M14.6 14.6l4.9 4.9" /></>,
  friend: <><circle cx="9.5" cy="8.5" r="3.5" /><path d="M3.5 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2M18.5 7.5v6M15.5 10.5h6" /></>,
  book: <path d="M12 6.8C10.4 5.5 8 5 4.5 5v12.6c3.5 0 5.9.5 7.5 1.8 1.6-1.3 4-1.8 7.5-1.8V5C16 5 13.6 5.5 12 6.8zM12 6.8v12.6" />,
  computer: <><rect x="3.5" y="4.5" width="17" height="11.5" rx="1.6" /><path d="M9 20h6M12 16v4" /></>,
}

/**
 * A round action by the player's thumb: the main one is a gold coin, the other a dark felt button
 * with a gold ring. The label sits under it and is the button's accessible name.
 */
export function RoundAction({ icon, label, primary, className, children, ...button }: { icon: ActionIcon; label: string; primary?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...button} className={`round-action${primary ? ' primary' : ''}${className ? ' ' + className : ''}`}>
    {/* `children` decorate the coin (e.g. a "new" mark) and are not part of the name. */}
    <span className="round-coin" aria-hidden="true"><svg viewBox="0 0 24 24">{icons[icon]}</svg>{children}</span>
    <span className="round-label">{label}</span>
  </button>
}
