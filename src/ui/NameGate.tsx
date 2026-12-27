import { useState, type FormEvent, type ReactNode } from 'react'
import type { Profile } from './OnlineRoom'
import { NAME_MAX, chooseName, cleanName, nameProblem, nameProblemText, nameSuggestion, tagFor } from './playerName'
import type { Language } from './language'

/**
 * The name step every player passes once, right after the welcome screen (Google or guest), and before any shared
 * link or the lobby. It can't be skipped or closed. A Google account's first name is filled in as a suggestion; a
 * player from before this step who has a placeholder name keeps their tag.
 */
export function NameGate({ language, picker, profile, done }: {
  language: Language; picker: ReactNode; profile: Profile | null; done: (profile: Profile) => void
}) {
  const he = language === 'he'
  const say = (en: string, hebrew: string) => he ? hebrew : en
  const suggestion = nameSuggestion()
  const [draft, setDraft] = useState(() => suggestion?.name && !nameProblem(suggestion.name) ? cleanName(suggestion.name) : '')
  const [tried, setTried] = useState(false)
  const problem = nameProblem(draft)
  const shown = tried || problem === 'default' || problem === 'blocked' ? problem : null
  // Drawn once, so the preview shows the tag that is saved.
  const [tag] = useState(() => tagFor(profile))
  const submit = (event: FormEvent) => {
    event.preventDefault(); setTried(true)
    if (!problem) done(chooseName(draft, tag))
  }
  const error = shown ? nameProblemText(shown, he) : ''

  return <main className="welcome-gate name-gate" dir={he ? 'rtl' : 'ltr'} data-testid="name-gate">
    <div className="welcome-shade" aria-hidden="true" />
    <div className="welcome-picker">{picker}</div>
    <div className="welcome-head">
      <span className="welcome-spade" aria-hidden="true">♠</span>
      <h1 className="welcome-mark" dir="ltr">TOUCH</h1>
      <p className="welcome-tagline"><i aria-hidden="true" /><span>{say('ONE TABLE · EVERY MOVE MATTERS', 'שולחן אחד · כל מהלך קובע')}</span><i aria-hidden="true" /></p>
    </div>
    <form className="welcome-card" aria-labelledby="name-gate-title" onSubmit={submit} noValidate>
      <p className="welcome-eyebrow">{say('ONE LAST STEP', 'צעד אחרון')}</p>
      <h2 id="name-gate-title">{say('Choose your name', 'בחרו שם')}</h2>
      <p className="welcome-body">{say('Players at the table will see it.', 'השחקנים ליד השולחן יראו אותו.')}</p>
      <label className="name-field">
        <span>{say('Player name', 'שם השחקן')}</span>
        <div className={'name-box' + (error ? ' bad' : '')}>
          <input value={draft} maxLength={NAME_MAX} autoComplete="nickname" autoFocus enterKeyHint="go"
            placeholder={say('Your name', 'השם שלכם')} aria-invalid={!!error} aria-describedby="name-gate-note"
            onChange={event => setDraft(event.target.value)} />
          <i className="name-count" aria-hidden="true">{Array.from(draft).length}/{NAME_MAX}</i>
        </div>
      </label>
      <p id="name-gate-note" className={error ? 'name-error' : 'name-hint'} role={error ? 'alert' : undefined}>
        {error || (suggestion && draft ? say('From your Google account. Keep it or change it.', 'מחשבון הגוגל שלכם. אפשר להשאיר או לשנות.') : '\u00a0')}
      </p>
      <div className="name-seat" aria-live="polite">
        {!problem && <>{say('At the table you will appear as', 'ליד השולחן תופיעו כ')} <b><bdi>{cleanName(draft)}</bdi><small>#{tag}</small></b></>}
      </div>
      <button className="welcome-google-pill name-go" type="submit" data-ready={!problem}>{say('Enter the club', 'כניסה למועדון')}</button>
    </form>
  </main>
}

/**
 * Settings › Player name: the same field and rules as the name step. The tag stays; the new name reaches the
 * server at once (leaderboard, the owner's list, a sign-in on another device) and every later game.
 */
export function NameSettings({ language }: { language: Language }) {
  const he = language === 'he'
  const say = (en: string, hebrew: string) => he ? hebrew : en
  const [current, setCurrent] = useState(storedName)
  const [draft, setDraft] = useState(() => current?.name ?? '')
  const [saved, setSaved] = useState(false)
  const [tag] = useState(() => tagFor(current))
  const problem = nameProblem(draft)
  const changed = cleanName(draft) !== current?.name
  const error = problem && (changed || !current) && draft !== (current?.name ?? '') ? nameProblemText(problem, he) : ''
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (problem || !changed) return
    setCurrent(chooseName(draft, tag)); setDraft(cleanName(draft)); setSaved(true)
  }
  return <form className="preference-group settings-page-body name-settings" onSubmit={submit} noValidate>
    <p className="name-settings-note">{say('Players at the table see this name. Your tag stays the same.', 'השחקנים ליד השולחן רואים את השם הזה. המספר שלכם נשאר אותו דבר.')}</p>
    <label className="name-field">
      <span>{say('Player name', 'שם השחקן')}</span>
      <div className={'name-box' + (error ? ' bad' : '')}>
        <input value={draft} maxLength={NAME_MAX} autoComplete="nickname" enterKeyHint="done" placeholder={say('Your name', 'השם שלכם')}
          aria-invalid={!!error} aria-describedby="name-settings-status" onChange={event => { setDraft(event.target.value); setSaved(false) }} />
        <i className="name-count" aria-hidden="true">{Array.from(draft).length}/{NAME_MAX}</i>
      </div>
    </label>
    <p id="name-settings-status" className={error ? 'name-error' : 'name-hint'} role={error ? 'alert' : 'status'}>
      {error || (saved ? say('Saved. Your next games use the new name.', 'נשמר. המשחקים הבאים שלכם יופיעו בשם החדש.') : '\u00a0')}
    </p>
    <div className="name-seat">
      {!problem && <>{say('At the table you appear as', 'ליד השולחן אתם מופיעים כ')} <b><bdi>{cleanName(draft)}</bdi><small>#{tag}</small></b></>}
    </div>
    <button className="name-save" type="submit" disabled={!!problem || !changed}>{say('Save name', 'שמירת השם')}</button>
  </form>
}

function storedName(): Profile | null {
  try { return JSON.parse(localStorage.getItem('touch-profile') || 'null') } catch { return null }
}
