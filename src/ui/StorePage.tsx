import { useEffect, useMemo, useState } from 'react'
import { loadAchievements } from './achievements'
import { categories, cosmetics, standing, type Category, type Cosmetic } from './cosmetics'
import { translate, type Language } from './language'
import { Coin, ItemDetail, ItemPreview, type Equipped } from './Skins'
import { refreshWallet, useWallet } from './wallet'

/** The shelves, in order: the everyday coin's items by category, then the exclusives (Champion and Ace coins). */
const shelves: readonly [Category | 'exclusive', string][] = [...categories.filter(([id]) => id !== 'face'), ['exclusive', 'Exclusives']]

/** The day's featured offer: one locked everyday-coin item, the same for the whole day. */
function featured(offers: readonly Cosmetic[]) {
  const pool = offers.filter(c => !c.exclusive && (c.currency ?? 'coins') === 'coins')
  if (!pool.length) return undefined
  const day = Math.floor(Date.now() / 86_400_000)
  return pool[day % pool.length]
}

/**
 * The Store: everything that can be bought with coins, shown as offers. A featured item of the day at the top, then
 * one shelf per category with only what the player does not own yet; a tap opens the same item detail as Skins,
 * where the purchase is confirmed. Coins are earned by play only; nothing here costs money.
 */
export function StorePage({ language, equipped, equip, online }: {
  language: Language
  equipped: Equipped
  equip: (item: Cosmetic) => void
  online: boolean
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const [picked, setPicked] = useState<Cosmetic>()
  useEffect(() => { if (online) void refreshWallet(Object.keys(loadAchievements())) }, [])
  const earned = loadAchievements()
  const using = [equipped.skin, equipped.back, equipped.face, equipped.table]
  const states = useMemo(() => new Map(cosmetics.map(c => [c.id, standing(c, using, earned)])), [using.join(), wallet.owned.join(), Object.keys(earned).join()])
  const offers = cosmetics.filter(c => c.price !== undefined && states.get(c.id)!.state === 'locked')
  const hero = featured(offers)
  const shelf = (id: Category | 'exclusive') => offers.filter(c => id === 'exclusive' ? c.exclusive : !c.exclusive && c.category === id)
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0))

  return <div className="store" dir={language === 'he' ? 'rtl' : 'ltr'}>
    {wallet.coins !== null && <div className="store-balance" aria-label={t('Your coins')}>
      <span><Coin /><b>{wallet.coins}</b></span>
      <span><Coin kind="champion" /><b>{wallet.champion}</b></span>
      <span><Coin kind="ace" /><b>{wallet.ace}</b></span>
    </div>}
    {hero && <button className="store-hero" data-item={hero.id} onClick={() => setPicked(hero)}>
      <span className="store-hero-art"><ItemPreview item={hero} /></span>
      <span className="store-hero-text">
        <small>{t('OFFER OF THE DAY')}</small>
        <strong>{t(hero.label)}</strong>
        <span className="store-price"><Coin kind={hero.currency} /><b>{hero.price}</b></span>
        <span className="store-hero-go">{t('View')}</span>
      </span>
    </button>}
    {offers.length === 0 && <p className="skins-empty">{t('You own everything in the store.')}</p>}
    {shelves.map(([id, label]) => {
      const items = shelf(id)
      if (!items.length) return null
      return <section key={id} className="store-shelf" aria-labelledby={'store-shelf-' + id}>
        <h2 id={'store-shelf-' + id}>{t(label)}</h2>
        <ul className={'store-row ' + id}>
          {items.map(c => <li key={c.id} data-item={c.id}>
            <button onClick={() => setPicked(c)} aria-label={`${t(c.label)} · ${c.price}`}>
              <span className="store-art"><ItemPreview item={c} /></span>
              <strong>{t(c.label)}</strong>
              <span className="store-price"><Coin kind={c.currency} /><b>{c.price}</b></span>
            </button>
          </li>)}
        </ul>
      </section>
    })}
    {picked && <ItemDetail key={picked.id} item={picked} standing={states.get(picked.id)!} equipped={equipped} language={language} online={online}
      wallet={wallet} equip={() => { equip(picked); setPicked(undefined) }} close={() => setPicked(undefined)} />}
  </div>
}
