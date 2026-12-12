import { useEffect, useState } from 'react'
import { useFeltSpot } from './feltSpot'

/**
 * A refused action, said plainly in the felt under the foundations for a moment. The status line
 * already announces it to screen readers, so this copy is visual only.
 */
export function TableToast({ text, tick }: { text?: string; tick: unknown }) {
  const place = useFeltSpot('below')
  const [shown, setShown] = useState<string>()
  useEffect(() => {
    setShown(text)
    if (!text) return
    const timer = setTimeout(() => setShown(undefined), 2600)
    return () => clearTimeout(timer)
  }, [text, tick])
  if (!shown) return null
  return <div className="table-toast" dir="auto" aria-hidden="true" style={place}><span aria-hidden="true">✕</span>{shown}</div>
}
