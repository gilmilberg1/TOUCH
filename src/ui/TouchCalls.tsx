/**
 * The TOUCH calls a player has left, as three small gold spade lamps over the TOUCH button: a lamp glows for each
 * call still available and goes dark for each one spent on a wrong call. Decorative; the count is also in an
 * accessible label on each seat.
 */
export function TouchCalls({ left }: { left: number }) {
  return (
    <span className="touch-calls" aria-hidden="true" data-left={left}>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 20 22" className={i < left ? 'on' : ''}>
          <path d="M10 1C7 5.2 2 8.2 2 12.4 2 15.1 4 16.8 6.3 16.8c1.4 0 2.5-.6 3.1-1.4-.3 2.2-1.1 4-2.6 5.4h6.4c-1.5-1.4-2.3-3.2-2.6-5.4.6.8 1.7 1.4 3.1 1.4 2.3 0 4.3-1.7 4.3-4.4C18 8.2 13 5.2 10 1z" />
        </svg>
      ))}
    </span>
  )
}
