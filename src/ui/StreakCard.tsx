const art = {
  gold: new URL('./art/daily-streak/gold.webp', import.meta.url).href,
  emerald: new URL('./art/daily-streak/emerald.webp', import.meta.url).href,
  royal: new URL('./art/daily-streak/royal.webp', import.meta.url).href,
  crown: new URL('./art/daily-streak/crown.webp', import.meta.url).href,
  check: new URL('./art/daily-streak/check.webp', import.meta.url).href,
}

export type StreakCardState = 'completed' | 'available' | 'upcoming'

export function StreakCard({ day, state }: { day: number; state: StreakCardState }) {
  const royal = day === 7
  const face = royal ? art.royal : state === 'upcoming' ? art.emerald : art.gold
  return <div aria-hidden="true" className={`touch-daily-card is-${state}${royal ? ' is-royal' : ''}`}>
    <img className="daily-face" src={face} alt="" draggable={false} />
    <span className="daily-number">{day}</span>
    {royal && <img className="daily-crown" src={art.crown} alt="" draggable={false} />}
    {state === 'completed' && <img className="daily-check" src={art.check} alt="" draggable={false} />}
  </div>
}
