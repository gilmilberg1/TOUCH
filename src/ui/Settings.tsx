import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { AiDifficulty } from '../ai'
import { giveRewards, HIDDEN_BACKS, loadGifts } from './achievements'
import type { Graphics } from './graphics'
import { translate, type Language } from './language'

export { cardBacks, photoTables, tableColors, touchSkins, type CardBack, type TableColor, type TouchSkin } from './cosmetics'
import { photoTables } from './cosmetics'
import { holdClubDeck } from './Card'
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
export type Orientation = 'auto' | 'portrait' | 'landscape'

// Loaded when opened: it talks to the server.
const AccountPage = lazy(() => import('./AccountPage').then(m => ({ default: m.AccountPage })))

type Page = 'main' | 'about' | 'account'
export const levels = ['easy', 'normal', 'hard', 'expert'] as const
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

const icons: Record<'sound' | 'language' | 'about' | 'graphics' | 'marks' | 'layout' | 'account', ReactNode> = {
  account: <><circle cx="12" cy="8.5" r="3.6" /><path d="M5 19.5c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" /></>,
  sound: <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>,
  language: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" /></>,
  about: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  graphics: <><path d="M12 3l2.4 5.6L20 9.3l-4.3 3.9L17 19l-5-3-5 3 1.3-5.8L4 9.3l5.6-.7z" /></>,
  marks: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8.5 7.5h3M8.5 10.5h2" /></>,
  layout: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M8 6v12" /></>,
}
export const Icon = ({ name }: { name: keyof typeof icons }) =>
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
}

/** One preference row: an icon, a title and the control at the end; a note may follow under it. */
export function PreferenceRow({ icon, title, children, note }: { icon: keyof typeof icons; title: string; children: ReactNode; note?: string }) {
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

/** Sound, card marks and graphics: shared by the lobby's settings and the table menu. */
export function TablePreferenceRows(props: TablePreferences) {
  const t = (text: string) => translate(props.language, text)
  return <>
    <PreferenceRow icon="sound" title={t('Sound & vibration')}><Switch label={t('Sound & vibration')} on={props.sound} set={props.setSound} /></PreferenceRow>
    <PreferenceRow icon="marks" title={t('Card marks')}>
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
      <div className="settings-list">
        <TablePreferenceRows {...props} />
        <PreferenceRow icon="language" title={t('Language')}>
          <div className="preference-segments" role="group" aria-label={t('Language')}>
            {([['en', 'English'], ['he', 'עברית']] as const).map(([value, label]) =>
              <button key={value} lang={value} aria-pressed={language === value} onClick={() => props.setLanguage(value)}>{label}</button>)}
          </div>
        </PreferenceRow>
        <PreferenceRow icon="layout" title={t('Layout')}>
          <select aria-label={t('Layout')} value={props.orientation} onChange={e => props.setOrientation(e.target.value as Orientation)}>
            <option value="auto">{t('Auto')}</option><option value="portrait">{t('Portrait')}</option><option value="landscape">{t('Landscape (compact)')}</option>
          </select>
        </PreferenceRow>
        <button className="settings-row" data-page="account" onClick={() => setPage('account')}>
          <Icon name="account" />
          <span className="settings-row-text"><b>{t('Account')}</b><small>{t('Save your progress with Google')}</small></span>
          <span className="settings-chevron" aria-hidden="true" />
        </button>
        <button className="settings-row" data-page="about" onClick={() => setPage('about')}>
          <Icon name="about" />
          <span className="settings-row-text"><b>{t('About & privacy')}</b><small>{props.androidVersion ? `${t('App version')} ${props.androidVersion}` : `${t('Game version')} ${props.version}`}</small></span>
          <span className="settings-chevron" aria-hidden="true" />
        </button>
      </div>
    </div> : <div className="settings-page to-page" key={page}>
      <div className="settings-page-head">
        <button className="settings-back" onClick={() => setPage('main')}>
          <span className="settings-chevron" aria-hidden="true" /><span>{t('Back')}</span></button>
        <h3>{t(page === 'account' ? 'Account' : 'About & privacy')}</h3>
      </div>
      {page === 'account' ? <Suspense fallback={null}><AccountPage language={language} inApp={props.inApp} /></Suspense> : <div className="preference-group settings-page-body settings-about">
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
