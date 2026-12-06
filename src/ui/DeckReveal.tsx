import { useEffect, useState, type CSSProperties } from 'react'
import { Back } from './Card'
import { cardBacks } from './Settings'
import { pendingReveals, revealed, unlockedBy } from './achievements'
import type { BackDesign } from './backs'
import { translate, type Language } from './language'

/** A card turning from the TOUCH seal to a new back, with light behind it. */
export function RevealCard({ design }: { design: BackDesign }) {
  return <div className="reveal-stage" aria-hidden="true">
    <i className="reveal-rays" />
    <div className="reveal-card">
      <div className="reveal-face reveal-seal"><span>♠</span><b>TOUCH</b></div>
      <div className="reveal-face reveal-back"><Back player={0} design={design} /><i className="reveal-sheen" /></div>
    </div>
    {Array.from({ length: 10 }, (_, i) => <i key={i} className="reveal-spark" style={{ '--i': i } as CSSProperties} />)}
  </div>
}

/** The reveal of each card back the player has just earned, one at a time, in the lobby. */
export function DeckReveal({ language, equip }: { language: Language; equip: (back: BackDesign) => void }) {
  const t = (text: string) => translate(language, text)
  const [queue, setQueue] = useState(pendingReveals)
  useEffect(() => {
    const sync = () => setQueue(pendingReveals())
    window.addEventListener('touch-reveal', sync)
    return () => window.removeEventListener('touch-reveal', sync)
  }, [])
  const entry = queue.map(value => cardBacks.find(([back]) => back === value)).find(found => !!found)
  if (!entry) return null
  const [value, label] = entry
  const by = unlockedBy(value)
  const done = (use: boolean) => {
    if (use) equip(value)
    revealed(value)
    setQueue(pendingReveals())
  }
  return <div className="deck-reveal" role="dialog" aria-modal="true" aria-labelledby="deck-reveal-title" dir={language === 'he' ? 'rtl' : 'ltr'}>
    <small className="deck-reveal-kicker">{t('NEW CARD BACK')}</small>
    <RevealCard design={value} />
    <h2 id="deck-reveal-title">{t(label)}</h2>
    {by && <p><b>{t(by.title)}</b> · {t(by.detail)}</p>}
    <div className="deck-reveal-actions">
      <button className="gold" onClick={() => done(true)}>{t('Use this deck')}</button>
      <button onClick={() => done(false)}>{t('Later')}</button>
    </div>
  </div>
}
