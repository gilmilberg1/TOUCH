/**
 * A basic filter for offensive player names, in English and Hebrew, shared by the game and the server.
 *
 * Most words are matched only as whole words (Hebrew also with a one- or two-letter prefix such as ו, ה, ב, ל, מ, ש,
 * כ), so ordinary names that merely contain one inside them still pass ("Cassandra", "Dickens", "Scunthorpe"). A few
 * unambiguous roots are matched anywhere, including across spaces and dots ("f.u.c.k"). Letters are folded first:
 * case, accents and niqqud, Hebrew final letters, common look-alike digits and symbols, and stretched letters.
 */

/** Whole words, folded when loaded like the names they are compared with. */
const WORD_LIST = [
  // English
  'as', 'ases', 'ashole', 'asholes', 'arse', 'bitch', 'bitches', 'biatch', 'bastard', 'boner', 'bolocks', 'cock', 'cocks',
  'cum', 'cunt', 'cunts', 'dick', 'dicks', 'dickhead', 'dildo', 'fag', 'fags', 'hitler', 'jizm', 'jiz', 'kike', 'nazi',
  'nazis', 'penis', 'pis', 'porn', 'porno', 'pusy', 'rape', 'rapist', 'retard', 'retards', 'shit', 'shits', 'shity',
  'shithead', 'slut', 'sluts', 'spic', 'tit', 'tits', 'titie', 'twat', 'whore', 'whores', 'wanker', 'chink', 'isis', 'anal',
  // Hebrew (final letters folded: ם→מ, ן→נ, ך→כ, ף→פ, ץ→צ)
  'זונה', 'זונות', 'שרמוטה', 'שרמוטות', 'כוס', 'כוסית', 'כוסיות', 'זינ', 'זיונ', 'זיונימ', 'מזדיינ', 'מזדיינת', 'לזיינ',
  'תזדיינ', 'מניאק', 'מניאקית', 'מנאיק', 'חרא', 'חארה', 'מפגר', 'מפגרת', 'מפגרימ', 'כושי', 'כושית', 'כושימ', 'ערבוש',
  'ערבושימ', 'נאצי', 'נאצימ', 'היטלר', 'אונס', 'אנסימ', 'פרוצה', 'קוקסינל', 'פורנו', 'דאעש', 'ביצ',
]

/** Roots matched anywhere, also across spaces and symbols. */
const ROOT_LIST = ['fuck', 'fuk', 'fck', 'niger', 'niga', 'fagot', 'motherf', 'cunt', 'שרמוט', 'מזדיינ', 'כוסאמ', 'כוסעמ', 'כוסאחות', 'בנזונה', 'יאזונה']
/** Ordinary words that contain a root and must still pass. */
const ALLOWED = ['scunthorpe']

const LOOKALIKE: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '|': 'i', '€': 'e' }
const FINAL: Record<string, string> = { 'ם': 'מ', 'ן': 'נ', 'ך': 'כ', 'ף': 'פ', 'ץ': 'צ' }
const PREFIXES = ['ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ']

function fold(text: string) {
  return text.normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '').toLowerCase()
    .replace(/[0134578@$!|€]/g, c => LOOKALIKE[c]).replace(/[םןךףץ]/g, c => FINAL[c])
    .replace(/(\p{L})\1+/gu, '$1')
}
const WORDS = new Set(WORD_LIST.map(fold))
const ROOTS = ROOT_LIST.map(fold)

/** Whether a player name contains an offensive word. */
export function blockedName(name: string) {
  const folded = fold(name)
  const words = folded.split(/[^\p{L}]+/u).filter(Boolean)
  for (const word of words) {
    if (WORDS.has(word)) return true
    // A Hebrew word with a one- or two-letter prefix (ו, ה, ב, ל, מ, ש, כ).
    for (let cut = 1; cut <= 2 && cut < word.length - 1 && PREFIXES.includes(word[cut - 1]); cut++) if (WORDS.has(word.slice(cut))) return true
  }
  const joined = words.filter(word => !ALLOWED.includes(word)).join('')
  return ROOTS.some(root => joined.includes(root))
}
