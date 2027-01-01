import { useEffect, useRef, useState } from 'react'
import { accountStatus, becomePlayer, nameFromAccount, deleteAccount, forgetPlayer, googleId, guestHasProgress, signInWithGoogle, startAppGoogle, type AccountStatus } from './account'
import { translate, type Language } from './language'
import { useServerConfig } from './serverConfig'

type Step = { kind: 'idle' } | { kind: 'busy' } | { kind: 'exists'; credential: string } | { kind: 'confirm-delete' } | { kind: 'confirm-signout' }

/**
 * Settings › Account: saving progress with Google. A guest's progress lives on this device; once saved, signing in
 * with the same Google account on another device continues there. Only a digest of Google's account id is kept,
 * never the email; the first name only names a new player. The player can sign this device out, or delete their player and all its data.
 */
/** The browser sign-in page for the Android app (served with the game, same origin as the Google client's allowed origin). */

export function AccountPage({ language, inApp }: { language: Language; inApp: boolean }) {
  const t = (text: string) => translate(language, text)
  const { config } = useServerConfig()
  const client = config.account?.google
  const [status, setStatus] = useState<AccountStatus | null>(null)
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const [message, setMessage] = useState('')
  const button = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    accountStatus().then(next => { if (live) setStatus(next) }, () => { if (live) setStatus({ linked: false, provider: null }) })
    return () => { live = false }
  }, [])

  async function answer(credential: string, adopt = false) {
    setStep({ kind: 'busy' }); setMessage('')
    try {
      const result = await signInWithGoogle(credential, adopt)
      if (result.status === 'switched') { becomePlayer(result.token, result.profile); return }
      // A guest with nothing to lose goes straight to the saved player; otherwise the player is asked.
      if (result.status === 'exists') { if (!adopt && !guestHasProgress(result)) return answer(credential, true); setStep({ kind: 'exists', credential }); return }
      nameFromAccount(result.profile)
      setStatus({ linked: true, provider: 'google' }); setStep({ kind: 'idle' }); setMessage(t('Your progress is saved with Google.'))
    } catch (error) { setStep({ kind: 'idle' }); setMessage(t((error as Error).message || 'Google sign-in failed')) }
  }

  // In the Android app Google does not allow sign-in inside the app's own page, so the sign-in opens in the browser
  // and the answer comes back to this screen (see the Android wrapper and public/link-google.html).
  useEffect(() => {
    window.touchGoogleCredential = credential => { void answer(credential) }
    const waiting = window.touchPendingCredential
    if (waiting) { window.touchPendingCredential = undefined; void answer(waiting) }
    return () => { delete window.touchGoogleCredential }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Google draws its own button once the page is open, the server offers accounts and the player is a guest.
  useEffect(() => {
    if (!client || inApp || !status || status.linked || step.kind !== 'idle' || !button.current) return
    let live = true
    googleId().then(id => {
      if (!live || !button.current) return
      id.initialize({ client_id: client, callback: ({ credential }) => { void answer(credential) }, ux_mode: 'popup', use_fedcm_for_prompt: true })
      id.renderButton(button.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: language, width: 260 })
    }, () => { if (live) setMessage(t('Google sign-in is not available right now')) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, inApp, status, step.kind, language])

  async function remove() {
    setStep({ kind: 'busy' }); setMessage('')
    try { await deleteAccount(); forgetPlayer() } catch (error) { setStep({ kind: 'idle' }); setMessage(t((error as Error).message || 'Request failed')) }
  }

  const linked = !!status?.linked
  return <div className="preference-group settings-page-body settings-account" data-testid="account-page">
    <p className="account-state" data-state={status ? (linked ? 'saved' : 'guest') : 'loading'}>
      <b>{status ? t(linked ? 'Saved with Google' : 'Guest player') : '…'}</b>
      <small>{t(linked ? 'Sign in with the same Google account on another device to continue there with your coins, items and rating.'
        : 'Your coins, items and rating are kept on this device only. Save them with Google to keep them if you change phones.')}</small>
    </p>
    {/* The switch question and the wait come first, so they also show in the app after its browser sign-in returns. */}
    {!linked && status && (step.kind === 'exists' ? <div className="account-confirm" role="alertdialog" aria-label={t('Switch to your saved player?')}>
          <b>{t('Switch to your saved player?')}</b>
          <small>{t('This Google account already has saved progress. This device will continue with it, and the guest progress here will be left behind.')}</small>
          <div className="account-actions">
            <button className="gold" onClick={() => void answer(step.credential, true)}>{t('Switch')}</button>
            <button onClick={() => setStep({ kind: 'idle' })}>{t('Cancel')}</button>
          </div>
        </div>
      : step.kind === 'busy' && inApp ? <p className="account-note account-wait" role="status" aria-busy="true">{t('Checking with Google…')}</p>
      : inApp ? <button className="gold account-browser" onClick={() => { setStep({ kind: 'busy' }); startAppGoogle(client, () => setStep({ kind: 'idle' })) }}>{t('Continue with Google')}</button>
      : !client ? <p className="account-note">{t('Saving progress is coming soon.')}</p>
      : <div className="account-google" ref={button} aria-busy={step.kind === 'busy'} />)}
    <p className="account-note">{t('We keep no email or picture from Google. Your first name names your player.')}</p>
    {message && <p className="account-message" role="status">{message}</p>}
    <div className="account-danger">
      {linked && (step.kind === 'confirm-signout'
        ? <div className="account-confirm"><small>{t('This device will start again as a new guest. Sign in with Google to return to your saved player.')}</small>
          <div className="account-actions"><button onClick={forgetPlayer}>{t('Sign out')}</button><button onClick={() => setStep({ kind: 'idle' })}>{t('Cancel')}</button></div></div>
        : <button className="settings-link" onClick={() => setStep({ kind: 'confirm-signout' })}>{t('Sign out of this device')}<span className="settings-chevron" aria-hidden="true" /></button>)}
      {step.kind === 'confirm-delete'
        ? <div className="account-confirm"><b>{t('Delete your player?')}</b>
          <small>{t('Your coins, items, rating, name and saved account are deleted for good. This cannot be undone.')}</small>
          <div className="account-actions"><button className="account-delete" onClick={() => void remove()}>{t('Delete for good')}</button>
            <button onClick={() => setStep({ kind: 'idle' })}>{t('Cancel')}</button></div></div>
        : <button className="settings-link account-delete-link" onClick={() => setStep({ kind: 'confirm-delete' })}>{t('Delete my player and data')}<span className="settings-chevron" aria-hidden="true" /></button>}
    </div>
  </div>
}
