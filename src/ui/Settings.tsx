import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { AiDifficulty } from '../ai'
import { giveRewards, HIDDEN_BACKS, loadGifts } from './achievements'
import type { Graphics } from './graphics'
import { translate, type Language } from './language'

export { cardBacks, photoTables, tableColors, touchSkins, type CardBack, type TableColor, type TouchSkin } from './cosmetics'
import { photoTables } from './cosmetics'
import { Face, holdClubDeck } from './Card'
import { NameSettings } from './NameGate'
/** The room's class for a table: photo tables share the photo layout and differ only in their picture. */
export const tableClass = (color: string) => 'table-' + color + (color !== 'photo' && photoTables.includes(color) ? ' table-photo' : '')
/** Photo tables with a landscape photograph too, whose piles also lie on the table in landscape. */
export const wideTables: readonly string[] = ['photo']
const watch = (query: string) => typeof matchMedia === 'function' && matchMedia(query).matches
/**
 * The room's classes for a table, with `table-plane` while the piles lie on the photographed table: on any photo
 * table held upright, and on a table with a landscape photograph (`table-wide`) in landscape too.
 */
export function useTableClass(color: string, base = tableClass(color)) {
  const [shape, setShape] = useState(() => ({ portrait: watch('(orientation: portrait)'), tall: watch('(min-height: 501px)') }))
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const queries = [matchMedia('(orientation: portrait)'), matchMedia('(min-height: 501px)')]
    const update = () => setShape({ portrait: queries[0].matches, tall: queries[1].matches })
    queries.forEach(q => q.addEventListener('change', update))
    return () => queries.forEach(q => q.removeEventListener('change', update))
  }, [])
  const wide = wideTables.includes(color)
  const plane = photoTables.includes(color) && (shape.portrait || wide)
  // Cards on a table in perspective use the club deck, whose large indices stay readable on the far piles.
  useLayoutEffect(() => plane ? holdClubDeck() : undefined, [plane])
  return base + (wide ? ' table-wide' : '') + (plane ? ' table-plane' : '')
}
export const paceOptions = [['slow', 1200], ['normal', 500], ['fast', 250]] as const
import type { Orientation } from './preferences'
export type { Orientation } from './preferences'

// Loaded when opened: it talks to the server.
const AccountPage = lazy(() => import('./AccountPage').then(m => ({ default: m.AccountPage })))

type Page = 'main' | 'about' | 'account' | 'name'
type IconName = keyof typeof icons
export const levels = ['easy', 'normal', 'hard', 'expert'] as const
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

const icons: Record<'sound' | 'vibration' | 'language' | 'about' | 'graphics' | 'marks' | 'layout' | 'account' | 'name' | 'lastMove' | 'help' | 'motion' | 'contrast' | 'learn' | 'lessons' | 'reset', ReactNode> = {
  account: <><circle cx="12" cy="8.5" r="3.6" /><path d="M5 19.5c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" /></>,
  name: <><rect x="3" y="6" width="18" height="12" rx="2.5" /><circle cx="8.5" cy="11" r="1.8" /><path d="M5.8 15.2c.5-1.3 1.5-2 2.7-2s2.2.7 2.7 2M14 10h4M14 13h3" /></>,
  sound: <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>,
  language: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" /></>,
  about: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  graphics: <><path d="M12 3l2.4 5.6L20 9.3l-4.3 3.9L17 19l-5-3-5 3 1.3-5.8L4 9.3l5.6-.7z" /></>,
  marks: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8.5 7.5h3M8.5 10.5h2" /></>,
  layout: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M8 6v12" /></>,
  vibration: <><rect x="8" y="3" width="8" height="18" rx="2" /><path d="M4.5 8v8M19.5 8v8M2 10.5v3M22 10.5v3" /></>,
  lastMove: <><rect x="3" y="7" width="7" height="10" rx="1.5" strokeDasharray="2 2" /><rect x="14" y="7" width="7" height="10" rx="1.5" /><path d="M10.5 12h3M12 10.5l1.5 1.5-1.5 1.5" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.8.6-.8 1.1v.8M12 16.5v.5" /></>,
  motion: <><path d="M4 12h11M4 7h7M4 17h7" /><circle cx="18.5" cy="12" r="2.5" /></>,
  contrast: <><circle cx="12" cy="12" r="9" /><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" /></>,
  learn: <><path d="M4 5.5h6a2 2 0 0 1 2 2V19a2 2 0 0 0-2-2H4zM20 5.5h-6a2 2 0 0 0-2 2V19a2 2 0 0 1 2-2h6z" /></>,
  lessons: <><path d="M3 9l9-4 9 4-9 4z" /><path d="M7 11v4.5c1.4 1.2 3 1.8 5 1.8s3.6-.6 5-1.8V11M21 9v5" /></>,
  reset: <><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7" /></>,
}
export const Icon = ({ name }: { name: IconName }) =>
  <span className="settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24">{icons[name]}</svg></span>

/** The preferences the table menu shares with the lobby's settings: sound, card marks and graphics. */
export type TablePreferences = {
  language: Language
  sound: boolean
  setSound: (on: boolean) => void
  graphics: Graphics
  setGraphics: (graphics: Graphics) => void
  /** Whether light graphics are in effect now (what "Auto" chose on this device). */
  lightNow: boolean
  largeIndices: boolean
  setLargeIndices: (large: boolean) => void
  vibration: boolean
  setVibration: (on: boolean) => void
}

export type SettingsProps = TablePreferences & {
  setLanguage: (language: Language) => void
  orientation: Orientation
  setOrientation: (orientation: Orientation) => void
  /** Links that only make sense in a browser (the APK download) are left out inside the Android app. */
  androidVersion?: string | null
  inApp: boolean
  privacyUrl: string
  downloadUrl: string
  version: string
  /** Opens straight on a page (the account page, when Google's answer returns to the app). */
  startPage?: 'account'
  highlightLastMove: boolean
  setHighlightLastMove: (on: boolean) => void
  beginnerHelp: boolean
  setBeginnerHelp: (on: boolean) => void
  reduceMotion: boolean
  setReduceMotion: (on: boolean) => void
  highContrast: boolean
  setHighContrast: (on: boolean) => void
  /** Restores the settings above (never cosmetics, language, account, coins or progress). */
  reset: () => void
  /** The one-minute intro and the full lessons. */
  learn: () => void
  lessons: () => void
}

/** One preference row: an icon, a title and the control at the end; a note may follow under it. */
export function PreferenceRow({ icon, title, children, note }: { icon: IconName; title: string; children: ReactNode; note?: string }) {
  return <div className="settings-row inline">
    <Icon name={icon} />
    <span className="settings-row-text"><b>{title}</b>{note && <small>{note}</small>}</span>
    {children}
  </div>
}
/** A row of mutually exclusive choices. */
export function Segments<T extends string | number | boolean>({ label, value, options, set, t }: {
  label: string; value: T; options: readonly (readonly [T, string])[]; set: (value: T) => void; t: (text: string) => string }) {
  return <div className="preference-segments" role="group" aria-label={label}>
    {options.map(([v, text]) => <button key={String(v)} aria-pressed={value === v} onClick={() => set(v)}>{t(text)}</button>)}
  </div>
}
/** An on/off switch. */
export const Switch = ({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) =>
  <button className="settings-switch" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)}><i aria-hidden="true" /></button>

/** A covered card and a whole card as the table shows them with the chosen card marks. */
function MarksPreview({ large }: { large: boolean }) {
  return <span className={'marks-preview' + (large ? ' cards-large' : '')} aria-hidden="true">
    <span className="lane"><span className="piece" data-count="2"><Face id={24} /></span><span className="piece" data-count="1"><Face id={10} /></span></span>
  </span>
}

/** A titled group of settings. */
const Group = ({ title, children }: { title: string; children: ReactNode }) =>
  <section className="settings-group"><h4>{title}</h4><div className="settings-list">{children}</div></section>
/** A settings row that opens something. */
const LinkRow = ({ icon, title, note, onClick, page }: { icon: IconName; title: string; note?: string; onClick: () => void; page?: string }) =>
  <button className="settings-row" data-page={page} onClick={onClick}>
    <Icon name={icon} />
    <span className="settings-row-text"><b>{title}</b>{note && <small>{note}</small>}</span>
    <span className="settings-chevron" aria-hidden="true" />
  </button>

/** Sound, vibration, card marks and graphics: shared by the lobby's settings and the table menu. */
export function TablePreferenceRows(props: TablePreferences) {
  const t = (text: string) => translate(props.language, text)
  return <>
    <PreferenceRow icon="sound" title={t('Sound')}><Switch label={t('Sound')} on={props.sound} set={props.setSound} /></PreferenceRow>
    <PreferenceRow icon="vibration" title={t('Vibration')}><Switch label={t('Vibration')} on={props.vibration} set={props.setVibration} /></PreferenceRow>
    <PreferenceRow icon="marks" title={t('Card marks')}>
      <MarksPreview large={props.largeIndices} />
      <Segments label={t('Card marks')} value={props.largeIndices} set={props.setLargeIndices} t={t} options={[[false, 'Normal'], [true, 'Large']]} /></PreferenceRow>
    <PreferenceRow icon="graphics" title={t('Graphics')} note={t(props.lightNow ? 'Light graphics are on: simpler shadows and sharper cards for slower phones.' : 'Full graphics are on.')}>
      <Segments label={t('Graphics')} value={props.graphics} set={props.setGraphics} t={t} options={[['auto', 'Auto'], ['full', 'Full'], ['light', 'Light']]} /></PreferenceRow>
  </>
}

/**
 * The app's settings: genuine preferences only (sound, language, card marks, graphics, layout), each saved
 * the moment it changes, and About & privacy on its own page. Cosmetics live in Skins, the computer's
 * difficulty and pace in the computer game's setup.
 */
export function SettingsPanel(props: SettingsProps) {
  const { language } = props
  const t = (text: string) => translate(language, text)
  const [page, setPage] = useState<Page>(props.startPage ?? 'main')
  // The player's name and tag for the Player name row (updated when it changes there or anywhere else).
  const readLabel = () => { try { const p = JSON.parse(localStorage.getItem('touch-profile') || 'null'); return p?.name ? `${p.name}#${p.tag}` : null } catch { return null } }
  const [profileLabel, setProfileLabel] = useState(readLabel)
  useEffect(() => {
    const read = () => setProfileLabel(readLabel())
    window.addEventListener('touch-profile', read)
    return () => window.removeEventListener('touch-profile', read)
  }, [])
  const panel = useRef<HTMLDivElement>(null)
  // Seven taps on the game version open the hidden card backs on this device.
  const taps = useRef(0)
  const [gifted, setGifted] = useState(() => HIDDEN_BACKS.every(value => loadGifts().includes(value)))
  const tapVersion = () => {
    if (gifted || ++taps.current < 7) return
    giveRewards(HIDDEN_BACKS)
    setGifted(true)
  }
  const visited = useRef(false)
  const lastPage = useRef<Page>('about')
  // Keep keyboard focus with the navigation: on the back button inside About, on its row after coming back.
  useEffect(() => {
    if (page !== 'main') { visited.current = true; lastPage.current = page }
    if (!visited.current) return
    panel.current?.querySelector<HTMLElement>(page === 'main' ? `[data-page="${lastPage.current}"]` : '.settings-back')?.focus({ preventScroll: true })
  }, [page])

  return <div className="settings-panel" ref={panel} data-page={page}>
    {page === 'main' ? <div className={'settings-page' + (visited.current ? ' from-page' : '')} key="main">
      <Group title={t('Sound & feel')}>
        <PreferenceRow icon="sound" title={t('Sound')}><Switch label={t('Sound')} on={props.sound} set={props.setSound} /></PreferenceRow>
        <PreferenceRow icon="vibration" title={t('Vibration')}><Switch label={t('Vibration')} on={props.vibration} set={props.setVibration} /></PreferenceRow>
      </Group>
      <Group title={t('Cards & help')}>
        <PreferenceRow icon="marks" title={t('Card marks')}>
          <MarksPreview large={props.largeIndices} />
          <Segments label={t('Card marks')} value={props.largeIndices} set={props.setLargeIndices} t={t} options={[[false, 'Normal'], [true, 'Large']]} /></PreferenceRow>
        <PreferenceRow icon="lastMove" title={t("Highlight opponent's last move")}>
          <Switch label={t("Highlight opponent's last move")} on={props.highlightLastMove} set={props.setHighlightLastMove} /></PreferenceRow>
        <PreferenceRow icon="help" title={t('Beginner help')} note={t('Tips and an offered move in Easy and Normal games against the computer.')}>
          <Switch label={t('Beginner help')} on={props.beginnerHelp} set={props.setBeginnerHelp} /></PreferenceRow>
      </Group>
      <Group title={t('Display')}>
        <PreferenceRow icon="graphics" title={t('Graphics')} note={t(props.lightNow ? 'Light graphics are on: simpler shadows and sharper cards for slower phones.' : 'Full graphics are on.')}>
          <Segments label={t('Graphics')} value={props.graphics} set={props.setGraphics} t={t} options={[['auto', 'Auto'], ['full', 'Full'], ['light', 'Light']]} /></PreferenceRow>
        <PreferenceRow icon="layout" title={t('Layout')}>
          <select aria-label={t('Layout')} value={props.orientation} onChange={e => props.setOrientation(e.target.value as Orientation)}>
            <option value="auto">{t('Auto')}</option><option value="portrait">{t('Portrait')}</option><option value="landscape">{t('Landscape (compact)')}</option>
          </select>
        </PreferenceRow>
        <PreferenceRow icon="motion" title={t('Reduce motion')}><Switch label={t('Reduce motion')} on={props.reduceMotion} set={props.setReduceMotion} /></PreferenceRow>
        <PreferenceRow icon="contrast" title={t('High contrast')}><Switch label={t('High contrast')} on={props.highContrast} set={props.setHighContrast} /></PreferenceRow>
      </Group>
      <Group title={t('Learn')}>
        <LinkRow icon="learn" title={t('Learn to play')} note={t('The one-minute round')} onClick={props.learn} />
        <LinkRow icon="lessons" title={t('All lessons')} note={t('The guided lessons, step by step')} onClick={props.lessons} />
      </Group>
      <Group title={t('General')}>
        <PreferenceRow icon="language" title={t('Language')}>
          <div className="preference-segments" role="group" aria-label={t('Language')}>
            {([['en', 'English'], ['he', 'עברית']] as const).map(([value, label]) =>
              <button key={value} lang={value} aria-pressed={language === value} onClick={() => props.setLanguage(value)}>{label}</button>)}
          </div>
        </PreferenceRow>
        <LinkRow icon="name" page="name" title={t('Player name')} note={profileLabel ?? t('Not chosen yet')} onClick={() => setPage('name')} />
        <LinkRow icon="account" page="account" title={t('Account')} note={t('Save your progress with Google')} onClick={() => setPage('account')} />
        <LinkRow icon="about" page="about" title={t('About & privacy')} note={props.androidVersion ? `${t('App version')} ${props.androidVersion}` : `${t('Game version')} ${props.version}`} onClick={() => setPage('about')} />
      </Group>
      <ResetRow language={language} reset={props.reset} />
    </div> : <div className="settings-page to-page" key={page}>
      <div className="settings-page-head">
        <button className="settings-back" onClick={() => setPage('main')}>
          <span className="settings-chevron" aria-hidden="true" /><span>{t('Back')}</span></button>
        <h3>{t(page === 'account' ? 'Account' : page === 'name' ? 'Player name' : 'About & privacy')}</h3>
      </div>
      {page === 'name' ? <NameSettings language={language} /> : page === 'account' ? <Suspense fallback={null}><AccountPage language={language} inApp={props.inApp} /></Suspense> : <div className="preference-group settings-page-body settings-about">
        <p className="settings-about-brand"><span aria-hidden="true">♠</span> TOUCH</p>
        <p>{t('Private rooms · No account needed')}</p>
        <a className="settings-link entry-privacy" href={props.privacyUrl}>{t('Privacy')}<span className="settings-chevron" aria-hidden="true" /></a>
        <a className="settings-link entry-terms" href={props.privacyUrl.replace('privacy.html', 'terms.html')}>{t('Terms of use')}<span className="settings-chevron" aria-hidden="true" /></a>
        {!props.inApp && <a className="settings-link entry-download" href={props.downloadUrl} download>{t('Download for Android')}<span className="settings-chevron" aria-hidden="true" /></a>}
        {props.inApp && <p className="settings-version"><span>{t('App version')}</span><small>{props.androidVersion || t('See Android app info')}</small></p>}
        <p className="settings-version" onClick={tapVersion}><span>{t('Game version')}</span><small className="build-version" dir="ltr">{props.version}</small></p>
        {gifted && taps.current >= 7 && <p className="settings-gift" role="status">{t('Hidden card backs unlocked')}</p>}
      </div>}
    </div>}
  </div>
}

/** Reset preferences, after a confirmation that says what stays. */
function ResetRow({ language, reset }: { language: Language; reset: () => void }) {
  const t = (text: string) => translate(language, text)
  const [asking, setAsking] = useState(false)
  const [done, setDone] = useState(false)
  if (!asking) return <div className="settings-reset">
    <button className="settings-row" onClick={() => { setDone(false); setAsking(true) }}>
      <Icon name="reset" /><span className="settings-row-text"><b>{t('Reset preferences')}</b></span></button>
    {done && <p role="status" className="settings-reset-done">{t('Preferences reset.')}</p>}
  </div>
  return <div className="settings-reset settings-confirm" role="alertdialog" aria-labelledby="reset-title" aria-describedby="reset-note">
    <b id="reset-title">{t('Reset preferences?')}</b>
    <small id="reset-note">{t('Sound, vibration, card marks, graphics, layout, motion, contrast, help and pace go back to their defaults. Purchases, your account, coins, progress and language stay.')}</small>
    <div className="settings-confirm-actions">
      <button onClick={() => setAsking(false)}>{t('Cancel')}</button>
      <button className="danger" onClick={() => { reset(); setAsking(false); setDone(true) }}>{t('Reset')}</button>
    </div>
  </div>
}

/** The computer game's own settings: difficulty (only before a game), pace and the last-move highlight. */
export function ComputerOptions({ language, difficulty, setDifficulty, speed, setSpeed, highlightLastMove, setHighlightLastMove }: {
  language: Language; difficulty?: AiDifficulty; setDifficulty?: (level: AiDifficulty) => void; speed: number; setSpeed: (speed: number) => void
  highlightLastMove: boolean; setHighlightLastMove: (on: boolean) => void }) {
  const t = (text: string) => translate(language, text)
  return <div className="preference-group computer-options">
    {difficulty && setDifficulty && <div className="preference-field"><span>{t('Computer difficulty')}</span>
      <Segments label={t('Computer difficulty')} value={difficulty} set={setDifficulty} t={t} options={levels.map(level => [level, capital(level)] as const)} /></div>}
    <div className="preference-field"><span>{t('Pace')}</span>
      <Segments label={t('Pace')} value={speed} set={setSpeed} t={t} options={paceOptions.map(([label, value]) => [value, capital(label)] as const)} /></div>
    <div className="preference-field"><span>{t("Highlight opponent's last move")}</span>
      <Switch label={t("Highlight opponent's last move")} on={highlightLastMove} set={setHighlightLastMove} /></div>
  </div>
}
