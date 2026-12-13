import { Emblem } from '../EventArt'
import { themeOf } from '../eventPlan'
import { translate } from '../language'
import type { Activity, EventView } from './types'
import type { Kit, Say } from './kit'
import { when } from './time'

export const themeName = (theme: string, language: 'he' | 'en') => translate(language, themeOf(theme).name)
export const eventName = (event: { theme: string; title?: string }, language: 'he' | 'en') => event.title || themeName(event.theme, language)

export function EventBadge({ theme, size = 44 }: { theme: string; size?: number }) {
  return <span className="adm-badge" style={{ width: size, height: size }}><Emblem theme={themeOf(theme).id} /></span>
}

/** One line of the activity feed in plain words. */
export function describe(a: Activity, say: Say): { icon: string; text: string } {
  const d = a.detail as Record<string, any>
  const who = d.name ? `${d.name}#${d.tag ?? ''}` : ''
  switch (a.kind) {
    case 'scheduled': return { icon: '＋', text: say(`Event scheduled: ${d.title || themeName(d.theme, 'en')}, ${d.size} players, ${when(d.starts, 'en')}`,
      `נקבע אירוע: ${d.title || themeName(d.theme, 'he')}, ${d.size} שחקנים, ${when(d.starts, 'he')}`) }
    case 'registered': return { icon: '✓', text: say(`${who} registered (${d.registered}/${d.size})`, `${who} נרשם (${d.registered}/${d.size})`) }
    case 'started': return { icon: '▶', text: say(`Groups drawn: ${d.humans} players, ${d.bots} bots`, `הבתים הוגרלו: ${d.humans} שחקנים, ${d.bots} בוטים`) }
    case 'champion': return { icon: '🏆', text: say(`Champion: ${who}${d.bot ? ' (bot)' : ''}`, `אלוף: ${who}${d.bot ? ' (בוט)' : ''}`) }
    case 'cancelled': return { icon: '✕', text: a.by === 'server'
      ? say(d.reason === 'empty' ? 'Event cancelled: nobody registered' : `Event cancelled: only ${d.registered} registered`, d.reason === 'empty' ? 'אירוע בוטל: אף אחד לא נרשם' : `אירוע בוטל: רק ${d.registered} נרשמו`)
      : say('You cancelled an event', 'ביטלת אירוע') }
    case 'edited': return { icon: '✎', text: say('You edited an event', 'ערכת אירוע') }
    case 'extended': return { icon: '⏱', text: say(`You added ${d.minutes} minutes to registration`, `הוספת ${d.minutes} דקות להרשמה`) }
    case 'started-early': return { icon: '⏩', text: say('You closed registration early', 'סגרת את ההרשמה מוקדם') }
    case 'removed-player': return { icon: '−', text: say(`You removed ${d.name} from an event`, `הסרת את ${d.name} מאירוע`) }
    case 'decided': return { icon: '⚖', text: say('You decided a match', 'הכרעת משחק') }
    case 'replaced': return { icon: '🤖', text: say('You replaced a player with a bot', 'החלפת שחקן בבוט') }
    case 'ended': return { icon: '■', text: say('You ended an event early', 'סיימת אירוע מוקדם') }
    case 'series': return { icon: '↻', text: say('You created a weekly event', 'יצרת אירוע שבועי') }
    case 'series-pause': return { icon: '❚❚', text: say('You paused a weekly event', 'השהית אירוע שבועי') }
    case 'series-resume': return { icon: '↻', text: say('You resumed a weekly event', 'חידשת אירוע שבועי') }
    case 'series-delete': return { icon: '✕', text: say('You deleted a weekly event', 'מחקת אירוע שבועי') }
    case 'blocked': return { icon: '⦸', text: say(`You blocked ${who}${d.reason ? ': ' + d.reason : ''}`, `חסמת את ${who}${d.reason ? ': ' + d.reason : ''}`) }
    case 'unblocked': return { icon: '○', text: say(`You unblocked ${who}`, `הסרת את החסימה של ${who}`) }
    case 'renamed': return { icon: '✎', text: d.to ? say(`You renamed ${d.from}#${d.tag} to ${d.to}`, `שינית את השם של ${d.from}#${d.tag} ל־${d.to}`) : say(`${d.from}#${d.tag} uses their own name again`, `${d.from}#${d.tag} חזר לשם שלו`) }
    case 'coins': { const n = Number(d.delta), k = d.currency === 'champion' ? say(' Champion', ' אלוף') : d.currency === 'ace' ? say(' Ace', ' אס') : ''
      return { icon: '🪙', text: n >= 0 ? say(`You gave ${who} ${n}${k} coins: ${d.reason}`, `נתת ל־${who} ${n} מטבעות${k}: ${d.reason}`)
      : say(`You took ${-n}${k} coins from ${who}: ${d.reason}`, `לקחת ${-n} מטבעות${k} מ־${who}: ${d.reason}`) } }
    case 'players-reset': return { icon: '⟲', text: say('You reset all players (pre-launch)', 'איפסת את כל השחקנים (לפני השקה)') }
    case 'rating-reset': return { icon: '↺', text: say(`You reset ${who}'s rating`, `איפסת את הדירוג של ${who}`) }
    case 'settings': {
      const words = (d.changed as string[]).map(c => settingWord(c, say)).join(' · ')
      return { icon: '⚙', text: say('Lobby settings: ', 'הגדרות לובי: ') + words }
    }
    default: return { icon: '•', text: a.kind }
  }
}
function settingWord(change: string, say: Say) {
  const off = change.startsWith('-'), name = change.replace(/^[-+]/, '')
  const label: Record<string, [string, string]> = { banner: ['announcement', 'הודעה'], maintenance: ['maintenance', 'תחזוקה'], matchmaking: ['Find a player', 'מצא שחקן'],
    tournaments: ['private tournaments', 'טורנירים פרטיים'], daily: ['daily challenge', 'אתגר יומי'], events: ['events', 'אירועים'], watch: ['spectating', 'צפייה'], medallion: ['lobby medallion', 'מדליון הלובי'] }
  const [en, he] = label[name] ?? [name, name]
  return off ? say(`${en} off`, `${he} כבוי`) : say(`${en} on`, `${he} פעיל`)
}

export function ErrorLine({ error, retry, kit }: { error: string; retry: () => void; kit: Pick<Kit, 'say'> }) {
  if (!error) return null
  return <p className="adm-error" role="alert">{error === 'Server unavailable' ? kit.say('The server is not answering. It may be waking up (up to a minute).', 'השרת לא עונה. ייתכן שהוא מתעורר (עד דקה).') : error}
    <button className="adm-btn small" onClick={retry}>{kit.say('Retry', 'נסה שוב')}</button></p>
}

/** Why coins moved, as the owner reads it. */
export function coinReason(reason: string, say: Say) {
  const names: Record<string, [string, string]> = { welcome: ['Welcome gift', 'מתנת פתיחה'], computer: ['Expert computer win', 'ניצחון מול מומחה'], achievement: ['Achievement', 'הישג'],
    daily: ['Daily challenge', 'אתגר יומי'], rated: ['Rated game', 'משחק מדורג'], event: ['Event seat', 'השתתפות באירוע'], 'event-champion': ['Event champion', 'אלוף אירוע'], champion: ['Champion coin', 'מטבע אלוף'],
    buy: ['Bought', 'רכישה'], grant: ['By you', 'על ידך'], friend: ['Friend table (old)', 'שולחן חבר (ישן)'], cup: ['Private cup (old)', 'טורניר פרטי (ישן)'] }
  const [en, he] = names[reason] ?? [reason, reason]
  return say(en, he)
}
/** A shop item id (kind:value) as a short readable name. */
export function coinItem(id: string, say: Say) {
  const [kind, value = ''] = id.split(':')
  const word = kind === 'back' ? say('back', 'גב') : kind === 'table' ? say('table', 'שולחן') : say('TOUCH', 'TOUCH')
  return `${value.charAt(0).toUpperCase() + value.slice(1)} · ${word}`
}
