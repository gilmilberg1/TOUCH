import { describe, expect, it } from 'vitest'
import { MONEY_OPEN, moneyFor, moneyOnShow, moneyProducts, shekels, shownProducts } from '../src/ui/money'
import { cosmetic } from '../src/ui/cosmetics'
import { shopItem } from '../src/ui/shopItems'

describe('items sold for money', () => {
  it('stays out of sight until buying is open', () => {
    expect(moneyOnShow()).toBe(MONEY_OPEN)
  })
  it('has the approved prices, in agorot', () => {
    const price = Object.fromEntries(moneyProducts.map(p => [p.id, p.agorot]))
    expect(price).toEqual({
      coins_500: 490, coins_1200: 990, coins_2600: 1990,
      back_rubyheart: 490, back_silverclub: 490, back_onyxspade: 490, back_emeralddiamond: 490, set_suitbacks: 1490,
      back_nightpalace: 690, face_nightpalace: 690, skin_nightpalace: 690, table_nightpalace: 1790, set_nightpalace: 2990,
    })
    expect(moneyProducts.filter(p => p.kind === 'coins').map(p => p.coins)).toEqual([500, 1200, 2600])
    expect(moneyProducts.find(p => p.id === 'set_nightpalace')!.regular).toBe(3860)
  })
  it('keeps the night palace hidden until its art exists', () => {
    expect(shownProducts().some(p => p.id.includes('nightpalace'))).toBe(false)
    expect(moneyProducts.filter(p => p.hidden).length).toBe(5)
  })
  it('sells the suit backs only for money, never for coins, and still knows them as cosmetics', () => {
    for (const v of ['rubyheart', 'silverclub', 'onyxspade', 'emeralddiamond']) {
      expect(shopItem('back:' + v)).toBeUndefined()
      expect(moneyFor('back:' + v)?.agorot).toBe(490)
      expect(cosmetic('back:' + v)).toMatchObject({ money: 'back_' + v, exclusive: true })
      expect(cosmetic('back:' + v)?.price).toBeUndefined()
    }
  })
  it('writes prices in shekels', () => {
    expect(shekels(490, 'en')).toMatch(/4\.90/)
    expect(shekels(1990, 'he')).toMatch(/19\.90/)
    expect(shekels(490, 'he')).toContain('₪')
  })
})
