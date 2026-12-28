/**
 * A basic filter for offensive player names, in English and Hebrew, shared by the game and the server.
 *
 * Each word of a name is checked on its own; words are never joined together, so real names such as "Dani Gal" or
 * "Yoni Gershon" pass. A word is blocked when it is on the word list (Hebrew also with a one- or two-letter prefix
 * such as ו, ה, ב, ל, מ, ש, כ), or when it contains one of a few unambiguous roots ("bitchqueen"). Single letters
 * separated by dots or spaces are read as one word, so "f.u.c.k", "s h i t" and "ז.ו.נ.ה" are caught. Before
 * matching, letters are folded: case, accents and niqqud, Hebrew final letters, look-alike digits and symbols, and
 * letters stretched three or more times ("fuuuck"). Doubled letters stay, so a word and its doubled spelling differ.
 */

/** Whole words, folded when loaded like the names they are compared with. */
const WORD_LIST = [
  // English. Ordinary first names that are also slang ("Dick", "Isis") are not on the list.
  'ass', 'asses', 'asshole', 'assholes', 'arse', 'bitch', 'bitches', 'biatch', 'bastard', 'boner', 'bollocks', 'cock', 'cocks',
  'cum', 'cunt', 'cunts', 'dickhead', 'dildo', 'fag', 'fags', 'hitler', 'jizz', 'kike', 'nazi', 'nazis', 'nigger', 'niggers',
  'nigga', 'niggas', 'penis', 'piss', 'porn', 'porno', 'pussy', 'rape', 'rapist', 'retard', 'retards', 'shit', 'shits',
  'shitty', 'shithead', 'slut', 'sluts', 'spic', 'tits', 'titties', 'twat', 'whore', 'whores', 'wanker', 'chink', 'anal',
  // Hebrew
  'זונה', 'זונות', 'שרמוטה', 'שרמוטות', 'כוס', 'כוסית', 'כוסיות', 'זין', 'זיון', 'זיונים', 'מזדיין', 'מזדיינת', 'לזיין',
  'תזדיין', 'מניאק', 'מניאקית', 'מנייאק', 'חרא', 'חארה', 'מפגר', 'מפגרת', 'מפגרים', 'כושי', 'כושית', 'כושים', 'ערבוש',
  'ערבושים', 'נאצי', 'נאצים', 'היטלר', 'אונס', 'פרוצה', 'קוקסינל', 'פורנו', 'דאעש', 'ביץ',
]

/** Roots that block any single word containing them (never across two words). */
const ROOT_LIST = ['fuck', 'nigger', 'nigga', 'faggot', 'motherf', 'cunt', 'bitch', 'whore', 'שרמוט', 'מזדיין', 'כוסאמ', 'כוסעמ', 'בןזונה', 'יאזונה']
/** Ordinary words that contain a root and must still pass. */
const ALLOWED = new Set(['scunthorpe'])

const LOOKALIKE: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '|': 'i', '€': 'e' }
const FINAL: Record<string, string> = { 'ם': 'מ', 'ן': 'נ', 'ך': 'כ', 'ף': 'פ', 'ץ': 'צ' }
const PREFIXES = ['ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ']

function fold(text: string) {
  return text.normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '').toLowerCase()
    .replace(/[0134578@$!|€]/g, c => LOOKALIKE[c]).replace(/[םןךףץ]/g, c => FINAL[c])
    .replace(/(\p{L})\1{2,}/gu, '$1')
}
const WORDS = new Set(WORD_LIST.map(fold))
const ROOTS = ROOT_LIST.map(fold)

/** The words of a name; a run of single letters ("f.u.c.k", "s h i t") counts as one word. */
function wordsOf(name: string) {
  const words: string[] = []
  let letters = ''
  for (const word of fold(name).split(/[^\p{L}]+/u).filter(Boolean)) {
    if (Array.from(word).length === 1) { letters += word; continue }
    if (letters) { words.push(letters); letters = '' }
    words.push(word)
  }
  if (letters) words.push(letters)
  return words
}

function blockedWord(word: string) {
  if (ALLOWED.has(word)) return false
  if (WORDS.has(word)) return true
  // A Hebrew word with a one- or two-letter prefix (ו, ה, ב, ל, מ, ש, כ).
  for (let cut = 1; cut <= 2 && cut < word.length - 1 && PREFIXES.includes(word[cut - 1]); cut++) if (WORDS.has(word.slice(cut))) return true
  return ROOTS.some(root => word.includes(root))
}

/** Whether a player name contains an offensive word. */
export function blockedName(name: string) {
  return wordsOf(name).some(blockedWord)
}
