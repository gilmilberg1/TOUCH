import { useState } from 'react'
import { CardModel } from './ItemModel'
import { cosmetic } from './cosmetics'
import { translate, type Language } from './language'
import { GIFT_BACKS, chooseGift } from './wallet'

/**
 * The first-win gift (store review, 2.0.169): after the player's first win that counts (online, or against the
 * computer at Normal or above) they pick one of the five wave backs. It shows once, in the lobby; "Later" hides it
 * for this visit and it comes back on the next one until a back is chosen.
 */
export function GiftSheet({ language, face, owned, close }: { language: Language; face: string; owned: string[]; close: () => void }) {
  const t = (text: string) => translate(language, text)
  const choices = GIFT_BACKS.filter(id => !owned.includes(id))
  const [pick, setPick] = useState<string>(choices[0] ?? GIFT_BACKS[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const take = async () => {
    setBusy(true)
    const failed = await chooseGift(pick)
    setBusy(false)
    if (failed) setError(t(failed)); else close()
  }
  return <div className="settings-backdrop" onClick={close}>
    <section className="settings-sheet gift-sheet" role="dialog" aria-modal="true" aria-labelledby="gift-title" onClick={e => e.stopPropagation()}>
      <div className="settings-sheet-heading"><div><small>{t('YOUR FIRST WIN')}</small><h2 id="gift-title">{t('Choose a card back as a gift')}</h2></div>
        <button aria-label={t('Close dialog')} onClick={close}>×</button></div>
      <ul className="gift-backs" role="radiogroup" aria-label={t('Choose a card back as a gift')}>
        {choices.map((id, i) => {
          const item = cosmetic(id)
          const name = t(item?.label ?? id)
          return <li key={id}>
            <button type="button" role="radio" aria-checked={pick === id} className={pick === id ? 'chosen' : ''} onClick={() => setPick(id)} aria-label={name}>
              <CardModel back={id.slice(5)} face={face} show="back" interactive={false} delay={i * 70} />
              <small>{name}</small>
            </button>
          </li>
        })}
      </ul>
      {error && <p className="today-note" role="alert">{error}</p>}
      <button className="settings-done gold" disabled={busy || !choices.length} onClick={() => void take()}>{t('Take this back')}</button>
      <button className="settings-done gift-later" onClick={close}>{t('Later')}</button>
    </section>
  </div>
}
