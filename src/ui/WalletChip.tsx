import { useEffect, useRef, useState } from 'react'
import { translate, type Language } from './language'
import { useWallet } from './wallet'
import { reducedMotion } from './motion'

/** Long balances stay inside the chip: 12,345 in full, then 123K and 1.2M. */
export function shortCoins(value: number) {
  if (value < 100_000) return value.toLocaleString('en-US')
  if (value < 1_000_000) return Math.floor(value / 1000) + 'K'
  return (Math.floor(value / 100_000) / 10).toString().replace(/\.0$/, '') + 'M'
}

/**
 * Counts from the last shown balance to a new one. Only server-confirmed balances reach the wallet copy,
 * so the count never runs ahead of the server; with reduced motion it jumps.
 */
function useCountUp(target: number | null) {
  const [shown, setShown] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    const start = from.current
    from.current = target
    if (target === null || start === null || target <= start || reducedMotion()) { setShown(target); return }
    const began = performance.now(), span = 700
    let frame = requestAnimationFrame(function step(now) {
      const k = Math.min(1, (now - began) / span), eased = 1 - (1 - k) ** 3
      setShown(Math.round(start + (target - start) * eased))
      if (k < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [target])
  return shown
}

/** The lobby's wallet: the stamped card-wallet mark and the balance, a 44px target that opens the wallet. */
export function WalletChip({ language, open }: { language: Language; open: () => void }) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const shown = useCountUp(wallet.coins)
  // Coins arriving: a short glint on the mark and the amount rising beside it.
  const [gain, setGain] = useState<{ amount: number; key: number }>()
  const last = useRef(wallet.coins)
  useEffect(() => {
    const before = last.current
    last.current = wallet.coins
    if (wallet.coins === null || before === null || wallet.coins <= before) return
    const amount = wallet.coins - before
    // Coins that come in a TOUCH pack show once the pack closes, so the player sees them arrive.
    let timer: ReturnType<typeof setTimeout> | undefined
    const show = () => {
      if (document.querySelector('dialog.pack-screen[open]')) { timer = setTimeout(show, 200); return }
      setGain({ amount, key: Date.now() })
      timer = setTimeout(() => setGain(undefined), 1400)
    }
    show()
    return () => clearTimeout(timer)
  }, [wallet.coins])
  const state = wallet.coins === null ? 'loading' : wallet.fresh ? 'live' : 'saved'
  const label = `${t('Wallet')} · ${wallet.coins ?? '–'} ${t('coins')}` + (state === 'saved' ? ' · ' + t('saved balance, offline') : '')
  return <button className={'entry-icon entry-coins' + (gain ? ' coins-up' : '')} data-state={state} aria-label={label} title={label} onClick={open}>
    <span className="wallet-mark" aria-hidden="true" key={gain?.key} />
    <small aria-hidden="true" dir="ltr">{shown === null ? '–' : shortCoins(Math.max(0, shown))}</small>
    {gain && <b className="coins-gain" aria-hidden="true" dir="ltr" key={'g' + gain.key}>+{gain.amount}</b>}
  </button>
}
