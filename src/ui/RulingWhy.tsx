import { useState } from 'react'
import { translate, type Language } from './language'
import type { Ruling } from '../engine'

type TouchRecord = { kind: 'touch'; actor: number; outcome: 'correct' | 'wrong'; ruling?: Ruling }

/** After a TOUCH ruling, a small "Why?" button opens what the computer checked: the shortest route and both routes' lengths. */
export function RulingWhy({ language, history, names }: { language: Language; history: readonly { kind: string }[]; names: [string, string] }) {
  const t = (text: string) => translate(language, text)
  const last = history.at(-1) as TouchRecord | undefined
  const [open, setOpen] = useState<number>()
  if (last?.kind !== 'touch' || !last.ruling) return null
  const r = last.ruling, caller = names[last.actor], other = names[1 - last.actor]
  const fill = (text: string) => t(text).replace('{caller}', caller).replace('{other}', other)
    .replace('{shortest}', String(r.shortest ?? '–')).replace('{proved}', String(r.proved)).replace('{original}', String(r.original))
  const lines = [
    fill('{caller} called TOUCH and showed a route of {proved} moves.'),
    r.reason === 'no-foundation' ? fill('The route did not reach the center, so the call is wrong.')
      : r.reason === 'not-shortest' ? fill('The computer found a shorter route: {shortest} moves. The call is wrong.')
        : r.reason === 'original-as-short' ? fill('{other} was already on a route as short ({shortest} moves). The call is wrong.')
          : fill('The computer checked every route: the shortest is {shortest} moves, and {other} did not take one. The call is correct.'),
  ]
  const shown = open === history.length
  return <div className="ruling-why">
    <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? undefined : history.length)}>{t('Why?')}</button>
    {shown && <div className="ruling-why-card" role="note">{lines.map(line => <p key={line}>{line}</p>)}</div>}
  </div>
}
