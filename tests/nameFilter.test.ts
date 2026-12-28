import { describe, expect, it } from 'vitest'
import { blockedName } from '../src/nameFilter'

describe('the offensive name filter', () => {
  it('blocks offensive English names, also disguised', () => {
    for (const name of ['fuck', 'FUCK you', 'f.u.c.k', 'f u c k', 's h i t', 'Fuuuuck', 'sh1t', 'b1tch', 'bitchqueen', 'ass', 'a$$hole',
      'motherfucker', 'nigga', 'n1gger', 'Hitler', 'cunt', 'dickhead', 'Big Whore'])
      expect(blockedName(name), name).toBe(true)
  })
  it('blocks offensive Hebrew names, with prefixes, final letters and separated letters', () => {
    for (const name of ['זונה', 'בן זונה', 'בןזונה', 'שרמוטה', 'השרמוטה', 'וזין', 'זין', 'מזדיין', 'כוס אמא', 'כוסאמק', 'מניאק', 'המניאק',
      'חרא', 'מפגר', 'כושי', 'היטלר', 'זוֹנָה', 'ז.ו.נ.ה', 'ז ו נ ה', 'ש.ר.מ.ו.ט.ה'])
      expect(blockedName(name), name).toBe(true)
  })
  it('lets ordinary names through, also when the letters of two words meet', () => {
    for (const name of ['Dani Gal', 'Roni Gabay', 'Yoni Gershon', 'Moni Gabai', 'Toni Garcia', 'Benny Gantz', 'Ronnie Garcia',
      'Nigeria', 'Niger', 'Isis', 'Dick', 'Dick Smith', 'As', 'Assaf', 'Cassandra', 'Dickens', 'Scunthorpe', 'Hancock', 'Titan',
      'Classic', 'Peniston', 'Shitrit', 'Sasha', 'Analia', 'Cumberbatch', 'Hitchcock', 'Michael', 'Kunta', 'Gal Gadot',
      'Player 1', 'TOUCH King', 'A.J. Smith', 'J R R Tolkien',
      'גיל', 'זיו', 'נועה', 'חן', 'כוכב', 'מזל', 'זיוה', 'אסף', 'ענבל', 'שירה', 'דני גל', 'רוני גבאי', 'יוני גרשון', 'שטרית',
      'כוסו', 'זינגר', 'מנחם', 'אסנת', 'ניגריה', 'א.ב. יהושע', 'רון בן ישי'])
      expect(blockedName(name), name).toBe(false)
  })
})

describe('the server reads player names with the same rules', async () => {
  const { readProfile, profileHooks } = await import('../server/matchmaking')
  const { googleProfile } = await import('../server/accounts')
  const digest = 'a'.repeat(64)
  it('refuses an offensive name, a name over 20 characters and control characters', () => {
    expect(() => readProfile({ name: 'שרמוטה', tag: '1234' }, digest)).toThrow('Choose another name')
    expect(() => readProfile({ name: 'f.u.c.k', tag: '1234' }, digest)).toThrow('Choose another name')
    expect(() => readProfile({ name: 'x'.repeat(21), tag: '1234' }, digest)).toThrow('Invalid player name')
    expect(() => readProfile({ name: 'Gil\u0007', tag: '1234' }, digest)).toThrow('Invalid player name')
    expect(readProfile({ name: 'Cassandra', tag: '1234' }, digest)).toEqual({ name: 'Cassandra', tag: '1234' })
  })
  it("keeps an owner's forced name even when the device sends a blocked one", () => {
    profileHooks.rename = () => 'Renamed'
    try { expect(readProfile({ name: 'זונה', tag: '1234' }, digest)).toEqual({ name: 'Renamed', tag: '1234' }) }
    finally { profileHooks.rename = undefined }
  })
  it('does not offer an offensive Google first name', () => {
    expect(googleProfile({ sub: '1', aud: 'x', iss: 'x', exp: 0, firstName: 'Bitch' }).name).toBe('Player')
    expect(googleProfile({ sub: '1', aud: 'x', iss: 'x', exp: 0, firstName: 'Noa' }).name).toBe('Noa')
  })
})
