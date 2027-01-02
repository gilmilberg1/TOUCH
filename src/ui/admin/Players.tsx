import { useEffect, useState, type ReactNode } from 'react'
import { coinItem, coinReason, ErrorLine, eventName } from './common'
import { Empty, Segmented, Sheet, useKit, usePoll } from './kit'
import { dayLabel, relative, when } from './time'
import type { PlayerCard, PlayerRow, Players as Data, Scope } from './types'

const tierLabel = (tier: string | null | undefined, say: (en: string, he: string) => string) => tier ? say('Tier ' + tier, 'דרג ' + tier) : say('New', 'חדש')
const scopeLabel = (scope: Scope, say: (en: string, he: string) => string) =>
  scope === 'rated' ? say('Rated matches', 'משחקים מדורגים') : scope === 'competitions' ? say('Events and tournaments', 'אירועים וטורנירים') : say('Everything online', 'כל המשחק אונליין')

/** Find a player by name or name#tag; the top players and the blocked list when not searching. */
export function Players() {
  const kit = useKit()
  const { say, call } = kit
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlayerRow[]>()
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState<string>()
  const [bump, setBump] = useState(0)
  const [list, setList] = useState<'new' | 'top' | 'blocked'>('new')
  const lists = usePoll(() => call<Data>('players'), 30_000)
  useEffect(() => {
    const text = query.trim()
    if (text.replace('#', '').length < 2) { setResults(undefined); return }
    setSearching(true)
    const timer = setTimeout(() => call<{ players: PlayerRow[] }>('players/search/' + encodeURIComponent(text))
      .then(r => setResults(r.players), () => setResults([])).finally(() => setSearching(false)), 300)
    return () => clearTimeout(timer)
  }, [query, bump])
  return <div className="adm-stack">
    <label className="adm-search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
      <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={say('Name or name#tag', 'שם או שם#תג')} aria-label={say('Search players', 'חיפוש שחקנים')} />
    </label>
    {results !== undefined ? <section className="adm-card">
      <header className="adm-card-head"><h3>{say('Results', 'תוצאות')}</h3>{searching && <small className="adm-muted">{say('Searching…', 'מחפש…')}</small>}</header>
      {results.length ? <PlayerList rows={results} open={setOpen} /> : <p className="adm-muted">{say('No player by that name. Names are known once a player plays online.', 'אין שחקן בשם הזה. שמות ידועים אחרי שהשחקן משחק אונליין.')}</p>}
    </section> : <>
      <ErrorLine error={lists.error} retry={lists.reload} kit={kit} />
      {lists.data && <>
        <Segmented label={say('Which players', 'אילו שחקנים')} value={list} onChange={setList} options={[['new', say('New', 'חדשים')], ['top', say('Top', 'מובילים')],
          ['blocked', say(`Blocked ${lists.data.blocked.length || ''}`, `חסומים ${lists.data.blocked.length || ''}`)]]} />
        {list === 'blocked' && <section className="adm-card">
          <header className="adm-card-head"><h3>{say('Blocked', 'חסומים')} · {lists.data.blocked.length}</h3></header>
          {lists.data.blocked.length ? <ul className="adm-people">{lists.data.blocked.map(b => <li key={b.digest} className="adm-click" onClick={() => setOpen(b.digest)}>
            <span className="adm-avatar blocked" aria-hidden="true">⦸</span><b><bdi>{b.name ?? say('Player', 'שחקן')}</bdi>{b.tag && <small>#{b.tag}</small>}</b>
            <span className="adm-muted">{scopeLabel(b.scope, say)}{b.until ? ' · ' + say('until ', 'עד ') + when(b.until, kit.language) : ''}</span>
            <button className="adm-btn small" onClick={e => { e.stopPropagation(); setOpen(b.digest) }}>{say('Open', 'פתח')}</button></li>)}</ul>
            : <p className="adm-muted">{say('Nobody is blocked.', 'אף אחד לא חסום.')}</p>}
        </section>}
        {list === 'top' && <section className="adm-card">
          <header className="adm-card-head"><h3>{say('Top players', 'השחקנים המובילים')}</h3></header>
          {lists.data.top.length ? <PlayerList rows={lists.data.top} open={setOpen} ranked /> : <Empty title={say('No rated players yet', 'אין שחקנים מדורגים עדיין')} />}
        </section>}
        {list === 'new' && <section className="adm-card">
          <header className="adm-card-head"><h3>{say('Newest players', 'השחקנים החדשים')}</h3><small className="adm-muted">{say('Every player who opened the app, guest or saved', 'כל מי שפתח את האפליקציה, אורח או שמור')}</small></header>
          {lists.data.recent.length ? <PlayerList rows={lists.data.recent} open={setOpen} seen /> : <Empty title={say('No players yet', 'עדיין אין שחקנים')} />}
        </section>}
      </>}
      {!lists.data && !lists.error && <div className="adm-skeleton" />}
      <ResetAll done={() => { void lists.reload(); setBump(b => b + 1) }} />
    </>}
    {open && <PlayerSheet digest={open} close={() => setOpen(undefined)} changed={() => { void lists.reload(); setBump(b => b + 1) }} />}
  </div>
}

/** The owner's pre-launch reset: deletes every player from the server, after typing RESET. */
function ResetAll({ done }: { done: () => void }) {
  const { say, call } = useKit()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [finished, setFinished] = useState(false)
  async function reset() {
    setBusy(true); setError('')
    try { await call('players/reset-all', { confirm: 'RESET' }); setFinished(true); setOpen(false); setTyped(''); done() }
    catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <section className="adm-card" data-testid="reset-all">
    <header className="adm-card-head"><h3>{say('Reset all players (pre-launch)', 'איפוס כל השחקנים (לפני השקה)')}</h3></header>
    <p className="adm-muted">{say('Deletes every player from the server for good: accounts, coins, items, ratings, names, daily results and the device list. Events, settings and statistics stay. Devices keep their own data until it is cleared on them.',
      'מוחק לצמיתות מהשרת את כל השחקנים: חשבונות, מטבעות, פריטים, דירוגים, שמות, תוצאות יומיות ורשימת המכשירים. אירועים, הגדרות וסטטיסטיקה נשארים. המכשירים שומרים את הנתונים שלהם עד שמנקים אותם במכשיר.')}</p>
    {finished && <p role="status">{say('All players were deleted.', 'כל השחקנים נמחקו.')}</p>}
    {!open ? <button className="adm-btn danger-text" onClick={() => { setOpen(true); setFinished(false) }}>{say('Reset all players…', 'איפוס כל השחקנים…')}</button>
      : <div className="adm-stack">
        <label>{say('Type RESET to confirm', 'הקלידו RESET לאישור')}<input value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" aria-label={say('Type RESET to confirm', 'הקלידו RESET לאישור')} /></label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="adm-btn danger" disabled={busy || typed.trim() !== 'RESET'} onClick={() => void reset()}>{busy ? say('Deleting…', 'מוחק…') : say('Delete all players', 'מחיקת כל השחקנים')}</button>
          <button className="adm-btn" onClick={() => { setOpen(false); setTyped('') }}>{say('Cancel', 'ביטול')}</button>
        </div>
        {error && <p className="adm-muted" role="alert">{error}</p>}
      </div>}
  </section>
}

function PlayerList({ rows, open, ranked, seen }: { rows: PlayerRow[]; open: (digest: string) => void; ranked?: boolean; seen?: boolean }) {
  const { say, language, he } = useKit()
  return <ul className="adm-people">{rows.map((p, i) => <li key={p.digest} className="adm-click" onClick={() => open(p.digest)}>
    <span className={'adm-avatar' + (p.blocked ? ' blocked' : '')} aria-hidden="true">{ranked ? i + 1 : (p.name ?? '?')[0]}</span>
    <b><bdi>{p.name ?? say('Unnamed', 'ללא שם')}</bdi>{p.tag && <small>#{p.tag}</small>}{p.blocked && <em className="adm-tag-bad">{say('blocked', 'חסום')}</em>}{p.account ? <em className="adm-chip on">{say('Saved · Google', 'שמור · Google')}</em> : <em className="adm-chip">{say('Guest', 'אורח')}</em>}</b>
    <span className="adm-muted">{seen && p.online ? <><span className="ob-dot" /> {say('online now', 'מחובר עכשיו')}</> : seen && p.lastSeen ? say('seen ', 'נראה ') + relative(p.lastSeen, Date.now(), he) : p.rating !== undefined ? <><bdi>{tierLabel(p.tier, say)}</bdi> · <bdi>{p.rating}</bdi></> : p.lastDay ? dayLabel(p.lastDay, language) : ''}</span>
    <button className="adm-btn small" onClick={e => { e.stopPropagation(); open(p.digest) }}>{say('Open', 'פתח')}</button>
  </li>)}</ul>
}

/** The player card: who, how they play, where, and the owner's actions. */
/** Ready reasons for coins; a free reason can still be typed. */
const COIN_REASONS: [string, string][] = [['Gift', 'מתנה'], ['Sorry for a bug', 'פיצוי על תקלה'], ['Event prize', 'פרס באירוע'], ['Test', 'בדיקה']]

function PlayerSheet({ digest, close, changed }: { digest: string; close: () => void; changed: () => void }) {
  const kit = useKit()
  const { say, he, language, call, toast, confirm } = kit
  const { data, error, reload } = usePoll(() => call<PlayerCard>('players/' + digest), 20_000)
  const [rename, setRename] = useState<string>()
  const [blocking, setBlocking] = useState<{ scope: Scope; reason: string; days: number }>()
  const [wins, setWins] = useState<{ amount: string; way: 'give' | 'take'; reason: string }>()
  const [coins, setCoins] = useState<{ amount: string; way: 'give' | 'take'; reason: string; currency: 'coins' | 'champion' | 'ace' }>()
  const name = data ? data.forcedName ?? data.rating?.name ?? data.device?.name ?? say('Player', 'שחקן') : ''
  const tag = data?.rating?.tag ?? data?.device?.tag
  async function act(op: string, body: object, message: string) {
    try { await call(`players/${digest}/${op}`, body); toast(message); void reload(); changed() } catch (e) { toast((e as Error).message, { tone: 'error' }) }
  }
  const fact = (label: string, value: ReactNode) => <div><small>{label}</small><b>{value}</b></div>
  return <Sheet title={data ? name + (tag ? '#' + tag : '') : say('Player', 'שחקן')} close={close}>
    <ErrorLine error={error} retry={reload} kit={kit} />
    {data && <div className="adm-stack">
      <div className="adm-row adm-wrap">
        {data.device?.online && <span className="adm-chip on">● {say('Online now', 'מחובר עכשיו')}</span>}
        {data.block && <span className="adm-chip warn">⦸ {say('Blocked', 'חסום')}: {scopeLabel(data.block.scope, say)}</span>}
        {data.forcedName && <span className="adm-chip">{say('Name set by you', 'שם שקבעת')}</span>}
        <span className="adm-chip" data-testid="player-account">{data.account ? say('Saved with Google', 'שמר התקדמות עם Google') : say('Guest on one device', 'אורח במכשיר אחד')}</span>
        {data.rating && <span className="adm-chip">{tierLabel(data.rating.tier, say)}</span>}
      </div>
      <div className="adm-facts">
        {fact(say('Rating', 'דירוג'), data.rating ? `${data.rating.rating} · #${data.rating.rank}` : '–')}
        {fact(say('Rated games', 'משחקים מדורגים'), data.rating ? say(`${data.rating.games} (${data.rating.wins}W ${data.rating.losses}L ${data.rating.draws}D)`, `${data.rating.games} (${data.rating.wins} נ׳ ${data.rating.losses} ה׳ ${data.rating.draws} ת׳)`) : '–')}
        {fact(say('First seen', 'נראה לראשונה'), data.device?.firstDay ? dayLabel(data.device.firstDay, language) : '–')}
        {fact(say('Last seen', 'נראה לאחרונה'), data.device?.lastSeen ? relative(data.device.lastSeen, Date.now(), he) : data.device?.lastDay ? dayLabel(data.device.lastDay, language) : '–')}
        {fact(say('Days played', 'ימי משחק'), data.device ? String(data.device.days) : '–')}
        {fact(say('Device', 'מכשיר'), data.device?.platform ? `${data.device.platform === 'android' ? 'Android' : data.device.platform === 'ios' ? 'iOS' : say('Web', 'דפדפן')} · ${data.device.lang === 'he' ? say('Hebrew', 'עברית') : say('English', 'אנגלית')}${data.device.version ? ' · v' + data.device.version : ''}` : '–')}
      </div>
      {!!data.events.length && <><h3 className="adm-h3">{say('Events', 'אירועים')}</h3>
        <ul className="adm-people">{data.events.map(e => <li key={e.id}><span className="adm-avatar" aria-hidden="true">{e.champion ? '🏆' : '•'}</span>
          <b><bdi>{eventName(e, language)}</bdi></b><span className="adm-muted">{when(e.starts, language)}</span>
          <span className="adm-muted">{e.champion ? say('Champion', 'אלוף') : e.status === 'cancelled' ? say('cancelled', 'בוטל') : e.status === 'scheduled' ? say('registered', 'נרשם') : ''}</span></li>)}</ul></>}

      <h3 className="adm-h3">{say('Coin wallet', 'ארנק מטבעות')}</h3>
      {data.wallet ? <div className="adm-stack" data-testid="player-wallet">
        <div className="adm-facts">
          {fact(say('Balance', 'יתרה'), <span dir="ltr">🪙 {data.wallet.coins.toLocaleString()}</span>)}
          {fact(say('Champion coins', 'מטבעות אלוף'), <span dir="ltr">🏆 {(data.wallet.champion ?? 0).toLocaleString()}</span>)}
          {fact(say('Ace coins', 'מטבעות אס'), <span dir="ltr">🂡 {(data.wallet.ace ?? 0).toLocaleString()}</span>)}
          {fact(say('Wins toward items', 'ניצחונות לפריטים'), <span dir="ltr" data-testid="player-wins">{(data.wallet.wins ?? 0).toLocaleString()}</span>)}
          {fact(say('Earned in total', 'נצבר בסך הכול'), data.wallet.earned.toLocaleString())}
          {fact(say('Spent in the shop', 'הוצא בחנות'), data.wallet.spent.toLocaleString())}
          {fact(say('Wallet opened', 'הארנק נפתח'), when(data.wallet.created, language))}
        </div>
        {!!data.wallet.owned.length && <div className="adm-row adm-wrap">{data.wallet.owned.map(o => <span key={o.item} className="adm-chip"
          title={o.how === 'kept' ? say('Kept from before the shop', 'נשמר מלפני החנות') : say('Bought', 'נקנה')}>{coinItem(o.item, say)}{o.how === 'kept' ? ' · ' + say('kept', 'נשמר') : ''}</span>)}</div>}
        {!!data.wallet.recent.length && <details><summary>{say('Latest coin entries', 'תנועות אחרונות')}</summary>
          <ul className="adm-people">{data.wallet.recent.map(e => <li key={e.reason + e.ref}>
            <span className="adm-avatar" aria-hidden="true">{e.delta < 0 ? '−' : '+'}</span>
            <b>{coinReason(e.reason, say)}{e.reason === 'buy' ? ': ' + coinItem(e.ref, say) : e.note ? ': ' + e.note : ''}</b>
            <span className="adm-muted">{relative(e.at, Date.now(), he)}</span>
            <span dir="ltr" className={e.delta < 0 ? 'adm-tag-bad' : ''}>{e.delta > 0 ? '+' : ''}{e.delta}{e.currency === 'champion' ? ' 🏆' : e.currency === 'ace' ? ' 🂡' : ''}</span></li>)}</ul></details>}
      </div> : <p className="adm-muted">{say('This player has not opened the shop yet.', 'השחקן עוד לא פתח את החנות.')}</p>}

      <h3 className="adm-h3">{say('Actions', 'פעולות')}</h3>
      {data.block ? <div className="adm-card alert">
        <b>{say('Blocked from', 'חסום מ')}{he ? '' : ' '}{scopeLabel(data.block.scope, say).toLowerCase()}</b>
        <p className="adm-muted">{data.block.reason || say('No reason given', 'לא צוינה סיבה')} · {data.block.until ? say('until ', 'עד ') + when(data.block.until, language) : say('no end', 'ללא סיום')}</p>
        <button className="adm-btn" onClick={() => void act('unblock', {}, say('Unblocked', 'החסימה הוסרה'))}>{say('Unblock', 'הסר חסימה')}</button>
      </div> : blocking ? <div className="adm-card">
        <div className="adm-field"><span>{say('Block from', 'חסימה מ')}</span>
          <Segmented label={say('Block from', 'חסימה מ')} value={blocking.scope} onChange={scope => setBlocking({ ...blocking, scope })}
            options={[['rated', say('Rated', 'מדורגים')], ['competitions', say('Events', 'אירועים')], ['all', say('Everything', 'הכול')]]} /></div>
        <small className="adm-muted">{blocking.scope === 'rated' ? say('Find a player refuses them; friends, events and the computer stay open.', 'מצא שחקן יסרב להם; חברים, אירועים והמחשב נשארים פתוחים.')
          : blocking.scope === 'competitions' ? say('Events and private tournaments refuse them.', 'אירועים וטורנירים פרטיים יסרבו להם.') : say('Every online feature refuses them; play against the computer stays open.', 'כל המשחק אונליין יסרב להם; המשחק מול המחשב נשאר פתוח.')}</small>
        <label className="adm-field">{say('Reason (only you see it)', 'סיבה (רק אתה רואה)')}<input maxLength={200} value={blocking.reason} onChange={e => setBlocking({ ...blocking, reason: e.target.value })} /></label>
        <div className="adm-field"><span>{say('For', 'למשך')}</span>
          <Segmented label={say('For', 'למשך')} value={blocking.days} onChange={days => setBlocking({ ...blocking, days })}
            options={[[1, say('1 day', 'יום')], [7, say('7 days', '7 ימים')], [30, say('30 days', '30 ימים')], [0, say('No end', 'ללא סיום')]]} /></div>
        <div className="adm-row adm-end">
          <button className="adm-btn" onClick={() => setBlocking(undefined)}>{say('Back', 'חזרה')}</button>
          <button className="adm-btn danger" onClick={() => void act('block', { scope: blocking.scope, reason: blocking.reason, until: blocking.days ? Date.now() + blocking.days * 86_400_000 : null },
            say('Player blocked', 'השחקן נחסם')).then(() => setBlocking(undefined))}>{say('Block', 'חסום')}</button>
        </div>
      </div> : null}
      {rename !== undefined && <div className="adm-card">
        <label className="adm-field">{say('New name (players see it everywhere)', 'שם חדש (השחקנים יראו אותו בכל מקום)')}<input maxLength={20} value={rename} onChange={e => setRename(e.target.value)} autoFocus /></label>
        <div className="adm-row adm-end">
          <button className="adm-btn" onClick={() => setRename(undefined)}>{say('Back', 'חזרה')}</button>
          <button className="adm-btn gold" disabled={!rename.trim()} onClick={() => void act('rename', { name: rename }, say('Name changed', 'השם שונה')).then(() => setRename(undefined))}>{say('Save name', 'שמור שם')}</button>
        </div>
      </div>}
      {coins && <div className="adm-card">
        <div className="adm-field"><span>{say('Coins', 'מטבעות')}</span>
          <Segmented label={say('Give or take', 'לתת או לקחת')} value={coins.way} onChange={way => setCoins({ ...coins, way })}
            options={[['give', say('Give', 'לתת')], ['take', say('Take', 'לקחת')]]} /></div>
        <div className="adm-field"><span>{say('Which coin', 'איזה מטבע')}</span>
          <Segmented label={say('Which coin', 'איזה מטבע')} value={coins.currency} onChange={currency => setCoins({ ...coins, currency })}
            options={[['coins', say('Coins', 'מטבעות')], ['champion', say('Champion', 'אלוף')], ['ace', say('Ace', 'אס')]]} /></div>
        <div className="adm-chips" role="group" aria-label={say('Amount', 'סכום')}>{[50, 100, 250, 500, 1000].map(n => <button key={n} className={'adm-chip' + (coins.amount === String(n) ? ' on' : '')}
          aria-pressed={coins.amount === String(n)} onClick={() => setCoins({ ...coins, amount: String(n) })}>{n.toLocaleString()}</button>)}</div>
        <label className="adm-field">{say('How many', 'כמה')}<input inputMode="numeric" value={coins.amount} onChange={e => setCoins({ ...coins, amount: e.target.value.replace(/\D/g, '').slice(0, 6) })} /></label>
        <div className="adm-chips" role="group" aria-label={say('Reason', 'סיבה')}>{COIN_REASONS.map(([en, heb]) => { const r = say(en, heb)
          return <button key={en} className={'adm-chip' + (coins.reason === r ? ' on' : '')} aria-pressed={coins.reason === r} onClick={() => setCoins({ ...coins, reason: r })}>{r}</button> })}</div>
        <label className="adm-field">{say('Reason (written in the log)', 'סיבה (נרשמת ביומן)')}<input maxLength={120} value={coins.reason} onChange={e => setCoins({ ...coins, reason: e.target.value })} /></label>
        <div className="adm-row adm-end">
          <button className="adm-btn" onClick={() => setCoins(undefined)}>{say('Back', 'חזרה')}</button>
          <button className="adm-btn gold" disabled={!Number(coins.amount) || !coins.reason.trim()} onClick={() => {
            const n = Number(coins.amount)
            const kind = coins.currency === 'champion' ? say(' Champion', ' אלוף') : coins.currency === 'ace' ? say(' Ace', ' אס') : ''
            void act('coins', { delta: coins.way === 'take' ? -n : n, reason: coins.reason.trim(), currency: coins.currency },
              coins.way === 'take' ? say(`${n}${kind} coins taken`, `${n} מטבעות${kind} נלקחו`) : say(`${n}${kind} coins given`, `${n} מטבעות${kind} ניתנו`)).then(() => setCoins(undefined))
          }}>{(() => {
            // The button says exactly what happens.
            const n = Number(coins.amount) || 0, who = '\u2068' + name + (tag ? '#' + tag : '') + '\u2069'
            const kind = coins.currency === 'champion' ? say(' Champion', ' אלוף') : coins.currency === 'ace' ? say(' Ace', ' אס') : ''
            if (!n) return coins.way === 'take' ? say('Take coins', 'לקחת מטבעות') : say('Give coins', 'לתת מטבעות')
            return coins.way === 'take' ? say(`Take ${n.toLocaleString()}${kind} coins from ${who}`, `לקחת ${n.toLocaleString()} מטבעות${kind} מ־${who}`)
              : say(`Give ${n.toLocaleString()}${kind} coins to ${who}`, `לתת ${n.toLocaleString()} מטבעות${kind} ל־${who}`)
          })()}</button>
        </div>
      </div>}
      {wins && <div className="adm-card">
        <div className="adm-field"><span>{say('Wins', 'ניצחונות')}</span>
          <Segmented label={say('Give or take', 'לתת או לקחת')} value={wins.way} onChange={way => setWins({ ...wins, way })}
            options={[['give', say('Give', 'לתת')], ['take', say('Take', 'לקחת')]]} /></div>
        <small className="adm-muted">{say('Wins open the items that need them (Gold vein table, Marble, Prism and Eclipse faces). For checking them.', 'ניצחונות פותחים את הפריטים שדורשים אותם (שולחן עורק זהב, פני שיש, פריזמה ואקליפס). לבדיקה.')}</small>
        <label className="adm-field">{say('How many', 'כמה')}<input inputMode="numeric" value={wins.amount} onChange={e => setWins({ ...wins, amount: e.target.value.replace(/\D/g, '').slice(0, 4) })} autoFocus /></label>
        <label className="adm-field">{say('Reason (written in the log)', 'סיבה (נרשמת ביומן)')}<input maxLength={120} value={wins.reason} onChange={e => setWins({ ...wins, reason: e.target.value })} /></label>
        <div className="adm-row adm-end">
          <button className="adm-btn" onClick={() => setWins(undefined)}>{say('Back', 'חזרה')}</button>
          <button className="adm-btn gold" disabled={!Number(wins.amount) || Number(wins.amount) > 1000 || !wins.reason.trim()} onClick={() => {
            const n = Number(wins.amount)
            void act('wins', { count: wins.way === 'take' ? -n : n, reason: wins.reason.trim() },
              wins.way === 'take' ? say(`${n} wins taken`, `${n} ניצחונות נלקחו`) : say(`${n} wins given`, `${n} ניצחונות ניתנו`)).then(() => setWins(undefined))
          }}>{wins.way === 'take' ? say('Take wins', 'קח ניצחונות') : say('Give wins', 'תן ניצחונות')}</button>
        </div>
      </div>}
      {!blocking && rename === undefined && !coins && !wins && <div className="adm-quick">
        <button className="adm-btn" onClick={() => setCoins({ amount: '250', way: 'give', reason: say('Gift', 'מתנה'), currency: 'coins' })}>🪙 {say('Give or take coins…', 'מתן או הורדת מטבעות…')}</button>
        {data.wallet && <button className="adm-btn" onClick={() => setWins({ amount: '', way: 'give', reason: '' })}>🏆 {say('Give or take wins…', 'מתן או הורדת ניצחונות…')}</button>}
        {!data.block && <button className="adm-btn danger-text" onClick={() => setBlocking({ scope: 'rated', reason: '', days: 7 })}>⦸ {say('Block…', 'חסימה…')}</button>}
        <button className="adm-btn" onClick={() => setRename(data.forcedName ?? '')}>✎ {say('Change name…', 'שינוי שם…')}</button>
        {data.forcedName && <button className="adm-btn" onClick={() => void act('rename', { name: null }, say('Their own name is back', 'השם שלהם חזר'))}>↺ {say('Let them use their own name', 'החזר את השם שלהם')}</button>}
        {data.rating && data.rating.games > 0 && <button className="adm-btn danger-text" onClick={async () => {
          if (await confirm({ title: say(`Reset ${name}'s rating?`, `לאפס את הדירוג של ${name}?`), danger: true, action: say('Reset rating', 'אפס דירוג'),
            body: say(`${data.rating!.rating} and ${data.rating!.games} games go back to 1200 and no games. This cannot be undone.`, `${data.rating!.rating} ו־${data.rating!.games} משחקים יחזרו ל־1200 וללא משחקים. אי אפשר לבטל.`) }))
            void act('reset', {}, say('Rating reset', 'הדירוג אופס'))
        }}>↺ {say('Reset rating…', 'איפוס דירוג…')}</button>}
      </div>}
    </div>}
  </Sheet>
}
