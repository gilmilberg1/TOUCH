import { useEffect, useMemo, useState } from 'react'
import { cosmetic, type Cosmetic } from './cosmetics'
import { ItemModel, MODEL_MS, preloadModel } from './ItemModel'
import { translate, type Language } from './language'
import { reducedMotion } from './motion'
import { finishPack, keepPack, type Pack } from './packs'
import { Coin, type Equipped } from './Skins'
import { SetCase } from './SetCase'
import { cue } from './sound'

type Phase = 'drop' | 'wait' | 'open' | 'end'
/** What the pack holds, in the order it comes out: card back, card faces, table, chip, and coins last. */
type Content = { kind: 'item'; item: Cosmetic } | { kind: 'coins'; coins: number }
const ORDER = ['back', 'face', 'table', 'skin']
/** When each prize starts to rise out of the case (the .prize-N delays in boutique.css). */
const RISE_MS = [710, 860, 1010]
const riseAt = (i: number) => RISE_MS[i] ?? RISE_MS[0]

/** The reveal is cosmetic. Only the existing queue owns the confirmed contents. */
export function PackOpening({ pack, language, equip, equipped }: {
  pack: Pack
  language: Language
  equip: (item: Cosmetic) => void
  /** The player's look: a card shows the new side with the player's own other side. */
  equipped: Equipped
}) {
  const t = (text: string) => translate(language, text)
  const contents = useMemo<Content[]>(() => [
    ...pack.items.map(cosmetic).filter((c): c is Cosmetic => !!c)
      .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map(item => ({ kind: 'item' as const, item })),
    ...(pack.coins ? [{ kind: 'coins' as const, coins: pack.coins }] : []),
  ], [pack.id])
  const [phase, setPhase] = useState<Phase>(() => reducedMotion() ? 'end' : 'drop')
  const pieces = contents.flatMap(c => c.kind === 'item' ? [c.item] : [])
  // The prizes turn as they rise out of the case; the burst lasts until the slowest one rests.
  const burstMs = Math.max(2150, ...contents.map((c, i) => c.kind === 'item' ? riseAt(i) + MODEL_MS[c.item.kind] + 300 : 0))
  // Whether the prizes have already moved in the burst; if it was skipped, they move on the last screen.
  const [moved, setMoved] = useState(false)
  useEffect(() => pieces.forEach(preloadModel), [pack.id])
  const theme = pack.theme ?? (pack.seal === 'ivory' ? 'bundle:ivory' : 'bundle:sapphire')
  const [used, setUsed] = useState<string[]>([])
  const date = useMemo(() => new Date(pack.at).toLocaleDateString(language === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric' }), [pack.at])

  const open = () => { if (phase === 'wait' || phase === 'drop') { cue('crack'); setPhase('open') } }
  useEffect(() => {
    if (phase === 'end') return
    if (phase === 'open') {
      const chime = setTimeout(() => cue('chime'), 900)
      const finish = setTimeout(() => { setMoved(true); setPhase('end') }, burstMs)
      return () => { clearTimeout(chime); clearTimeout(finish) }
    }
    const timer = phase === 'drop' ? setTimeout(() => setPhase('wait'), 550) : setTimeout(open, 3000)
    return () => clearTimeout(timer)
  }, [phase])

  const inUse = Object.values(equipped)
  const active = (item: Cosmetic) => used.includes(item.id) || inUse.includes(item.value)
  const useItems = (items: Cosmetic[]) => {
    items.filter(item => !active(item)).forEach(equip)
    setUsed(previous => [...previous, ...items.map(item => item.id)])
  }
  const title = pack.seal === 'ivory' ? t("Today's reward") : t('It is yours!')
  return <dialog className={'pack-screen phase-' + phase + ' seal-' + pack.seal} data-theme={theme}
    ref={node => { if (node && !node.open) node.showModal() }}
    aria-label={t('TOUCH pack')} dir={language === 'he' ? 'rtl' : 'ltr'}
    onCancel={e => { e.preventDefault(); if (phase === 'end') finishPack(pack.id); else keepPack() }}>
    {phase !== 'end' ? <>
      <button className="pack-skip" onClick={() => setPhase('end')}>{t('Skip')}</button>
      <div className="pack-stage">
        <button className="case-open" disabled={phase === 'open'} aria-label={t('Tap to open')} onClick={open}>
          <SetCase theme={theme} />
          {pack.seal === 'daily' && <span className="case-date">{date}</span>}
        </button>
        {phase === 'open' && <div className="pack-burst" aria-hidden="true">
          <span className="pack-light" />
          {['♠︎','♦︎','♥︎','♣︎'].map(suit => <i key={suit}>{suit}</i>)}
          {contents.map((c,i) => <span key={i} className={'pack-prize prize-' + (contents.length === 1 ? 'solo' : i)}>
            {c.kind === 'coins' ? <Coin big /> : <ItemModel item={c.item} equipped={equipped} delay={riseAt(i)} interactive={false} />}
          </span>)}
        </div>}
      </div>
      {phase !== 'open' && <div className="pack-options">
        <button className="pack-hint" onClick={open}>{t('Tap to open')}</button>
        <button className="pack-later" onClick={keepPack}>{t('Later')}</button>
      </div>}
    </> : <section className="pack-end">
      <h2>{title}</h2>
      <ul className="pack-row">{contents.map((c, i) => <li key={c.kind === 'item' ? c.item.id : 'coins'} className="pack-tile">
        <span className="store-art">{c.kind === 'coins' ? <Coin big />
          : <ItemModel item={c.item} equipped={equipped} play={!moved} delay={i * 300} label={t(c.item.label)} />}</span>
        {c.kind === 'coins' ? <><strong>+{c.coins}</strong><small>{t('Coins')}</small></> : <>
          <strong>{t(c.item.label)}</strong>
          <button className="pack-use" disabled={active(c.item)} onClick={() => useItems([c.item])}>
            {t(active(c.item) ? 'In use' : 'Use now')}
          </button>
        </>}
      </li>)}</ul>
      {pieces.length > 1 && <button className="pack-use all" disabled={pieces.every(active)}
        onClick={() => useItems(pieces)}>{t(pieces.every(active) ? 'In use' : 'Use set')}</button>}
      <button className="pack-continue" onClick={() => finishPack(pack.id)}>{t('Continue')}</button>
    </section>}
  </dialog>
}
