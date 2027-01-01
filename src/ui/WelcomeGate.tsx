import { useEffect, useRef, useState, type ReactNode } from 'react'
import { accountStatus, becomePlayer, googleId, guestHasProgress, nameFromAccount, signInWithGoogle, startAppGoogle } from './account'
import { translate, type Language } from './language'

const SEEN = 'touch-welcome-seen'
/** The browser sign-in page for the Android app (as in Settings › Account). */

/** Whether the one-time welcome screen was already answered on this device. */
export function welcomeSeen() {
  try { return localStorage.getItem(SEEN) !== null } catch { return true }
}
export function markSeen() {
  try { localStorage.setItem(SEEN, String(Date.now())) } catch { /* storage is optional */ }
}

/**
 * The one-time first-launch screen: continue with Google (the same sign-in as Settings › Account) or as a guest.
 * Shown once, before the lobby; either answer closes it for good. A player already saved with Google skips it.
 */
export function WelcomeGate({ language, picker, client, inApp, termsUrl, privacyUrl, done }: {
  language: Language; picker: ReactNode; client: string; inApp: boolean; termsUrl: string; privacyUrl: string; done: () => void
}) {
  const t = (text: string) => translate(language, text)
  const he = language === 'he'
  const button = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [exists, setExists] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const finish = () => { markSeen(); done() }

  // A device whose player is already saved with Google never needs the question.
  useEffect(() => {
    let live = true
    accountStatus().then(status => { if (live && status.linked) finish() }, () => { /* ask anyway */ })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function answer(credential: string, adopt = false) {
    setBusy(true); setMessage('')
    try {
      const result = await signInWithGoogle(credential, adopt)
      if (result.status === 'switched') { markSeen(); becomePlayer(result.token, result.profile); return }
      if (result.status === 'exists') { if (!adopt && !guestHasProgress(result)) return answer(credential, true); setExists(credential); setBusy(false); return }
      nameFromAccount(result.profile)
      finish()
    } catch (error) { setBusy(false); setMessage(t((error as Error).message || 'Google sign-in failed')) }
  }

  // In the app, Android's account sheet answers here while the welcome screen is up (see startAppGoogle).
  useEffect(() => {
    if (!inApp) return
    window.touchGoogleCredential = credential => { void answer(credential) }
    return () => { delete window.touchGoogleCredential }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inApp])

  // Google draws its own button (its black pill, which suits the dark card; its rules do not allow restyling it).
  useEffect(() => {
    if (inApp || exists || !button.current) return
    let live = true
    googleId().then(id => {
      if (!live || !button.current) return
      id.initialize({ client_id: client, callback: ({ credential }) => { void answer(credential) }, ux_mode: 'popup', use_fedcm_for_prompt: true })
      id.renderButton(button.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: language,
        width: Math.min(400, Math.max(200, button.current.clientWidth)) })
    }, () => { if (live) setMessage(t('Google sign-in is not available right now')) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, inApp, exists, language])

  return <main className="welcome-gate" dir={he ? 'rtl' : 'ltr'} data-testid="welcome-gate">
    <div className="welcome-shade" aria-hidden="true" />
    <div className="welcome-picker">{picker}</div>
    <div className="welcome-head">
      <span className="welcome-spade" aria-hidden="true">♠</span>
      <h1 className="welcome-mark" dir="ltr">TOUCH</h1>
      <p className="welcome-tagline"><i aria-hidden="true" /><span>{t('ONE TABLE · EVERY MOVE MATTERS')}</span><i aria-hidden="true" /></p>
    </div>
    <section className="welcome-card" aria-labelledby="welcome-gate-title">
      <p className="welcome-eyebrow">{t('WELCOME')}</p>
      <h2 id="welcome-gate-title">{he ? 'השולחן שלכם מוכן' : 'Your table is ready'}</h2>
      <p className="welcome-body">{t('Sign in to save your progress and pick it up on any device.')}</p>
      <ul className="welcome-perks">
        <li><svg aria-hidden="true" viewBox="0 0 24 24"><ellipse cx="12" cy="7" rx="7" ry="3" /><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" /></svg>{t('Coins')}</li>
        <li><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="4" y="3.5" width="11" height="16" rx="2" transform="rotate(-8 9.5 11.5)" /><rect x="9" y="4.5" width="11" height="16" rx="2" transform="rotate(8 14.5 12.5)" /></svg>{t('Skins')}</li>
        <li><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7l-1-3h-5z" /></svg>{t('Rating')}</li>
      </ul>
      {exists ? <div className="welcome-confirm" role="alertdialog" aria-label={t('Switch to your saved player?')}>
        <b>{t('Switch to your saved player?')}</b>
        <small>{t('This Google account already has saved progress. This device will continue with it, and the guest progress here will be left behind.')}</small>
        <div className="welcome-confirm-actions">
          <button className="welcome-google-pill" disabled={busy} onClick={() => void answer(exists, true)}>{t('Switch')}</button>
          <button className="welcome-guest" onClick={() => setExists(null)}>{t('Cancel')}</button>
        </div>
      </div>
        : inApp ? <button className="welcome-google-pill" disabled={busy} onClick={() => { setBusy(true); startAppGoogle(client, () => setBusy(false)) }}>
          <GoogleG /><span>{t('Continue with Google')}</span></button>
          : <div className="welcome-google-pill welcome-google-slot" aria-busy={busy}><div ref={button} className="welcome-google-button" /></div>}
      <button className="welcome-guest" onClick={finish}>{t('Continue as guest')}</button>
      {message && <p className="welcome-message" role="status">{message}</p>}
      <p className="welcome-note">{t('You can sign in later in Settings ⚙ › Account')}</p>
    </section>
    <div className="welcome-foot">
      <a href={termsUrl} target="_blank" rel="noreferrer">{t('Terms of use')}</a><span aria-hidden="true">·</span>
      <a href={privacyUrl} target="_blank" rel="noreferrer">{t('Privacy')}</a>
    </div>
  </main>
}

/** Google's "G", unaltered, on a white circle (Google's branding rules for a sign-in button). */
function GoogleG() {
  return <span className="welcome-g" aria-hidden="true"><svg viewBox="0 0 48 48">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg></span>
}
