/**
 * The TOUCH calls a player has left, drawn as three small aces over the TOUCH button: a lit ace for each call
 * still available, a dim one for each spent on a wrong call. Decorative; the count is also in an accessible label.
 */
export function TouchCalls({ left }: { left: number }) {
  return (
    <span className="touch-calls" aria-hidden="true" data-left={left}>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 20 28" className={i < left ? 'on' : ''}>
          <rect x="0.75" y="0.75" width="18.5" height="26.5" rx="3" />
          <path className="index" d="M2.8 8.6 4.9 2.8 7 8.6M3.6 6.6h2.6" />
          <path d="M10 9c-2.3 2.8-5.3 4.6-5.3 7.3 0 1.7 1.2 2.7 2.6 2.7.9 0 1.6-.4 2-.9-.2 1.3-.7 2.5-1.6 3.3h4.6c-.9-.8-1.4-2-1.6-3.3.4.5 1.1.9 2 .9 1.4 0 2.6-1 2.6-2.7 0-2.7-3-4.5-5.3-7.3z" />
        </svg>
      ))}
    </span>
  )
}
