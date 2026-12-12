import { describe, expect, it } from 'vitest'
import { shortCoins } from '../src/ui/WalletChip'

describe('wallet chip balance', () => {
  it('keeps long balances inside the chip', () => {
    expect(shortCoins(0)).toBe('0')
    expect(shortCoins(12345)).toBe('12,345')
    expect(shortCoins(123456)).toBe('123K')
    expect(shortCoins(1_250_000)).toBe('1.2M')
    expect(shortCoins(3_000_000)).toBe('3M')
  })
})
