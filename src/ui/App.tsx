import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useMemo, type ReactNode } from 'react'
import { TouchCalls } from './TouchCalls'
import type { Action, GameState, Slot } from '../engine'
import type { AiDifficulty } from '../ai'
import { Candles, restBanner, useRest } from './Rest'
import { OnlineRoom, matchToken, roomsApi, roomsEnabled, storedProfile, type Profile } from './OnlineRoom'
import { WatchRoom } from './WatchRoom'
import { ClubEvent, EventMedallion } from './ClubEvent'
import { MonthlyCoin, MonthlyCupPage } from './MonthlyCup'
import { DeckReveal } from './DeckReveal'
import { TournamentRoom, TournamentSheet } from './Tournament'
import { PracticeSearch, QuickMatch } from './QuickMatch'
import { RoundAction } from './WaitingRoom'
import { isLight, lightOn, type Graphics } from './graphics'
import { NEW_SITE } from './move'
import { ComputerOptions, SettingsPanel, TablePreferenceRows, cardBacks, tableClass, useTableClass, touchSkins, type CardBack, type Orientation, type TableColor, type TouchSkin } from './Settings'
import { useSearch } from './search'
import { DailyBoard, DailyClock, clock, submitDaily } from './DailyBoard'
import { reportComputerGame, useErrorReports, useHello, useServerConfig, type LobbyBanner } from './serverConfig'
import { Stopwatch } from './stopwatch'
import { ProgressPage } from './ProgressPage'
import { WalletSheet } from './WalletSheet'
import { StorePage } from './StorePage'
import { useLobbyStrip } from './lobbyStrip'
import { ClubPage } from './ClubPage'
import { Coin, Collection, Skins } from './Skins'
import type { Cosmetic } from './cosmetics'
import { catchInvite, configureWallet, earnComputerGame, sendInvite, refreshWallet, todayRewards, useWallet, waiting, type TodayView } from './wallet'
import { RewardsPage } from './RewardsPage'
import { PackOpening } from './TouchPack'
import { GiftSheet } from './GiftSheet'
import { GoalLine } from './goal'
import { addPack, usePacks } from './packs'
import { useFreshVersion } from './freshVersion'
import { achievements, addCorrectCalls, available, loadAchievements, markAchievementsSeen, recordAchievements, rewards, unseenAchievements, type AchievementId, type Facts } from './achievements'
import { firstVisit, checkpoint, rememberLesson } from './learning'
import { lessons } from './lessons'
import { Tutorial } from './Tutorial'
import { Coach } from './Coach'
import { defaultPreferences, readPreferences, type Preferences } from './preferences'
import { WalletChip } from './WalletChip'
import { RulingWhy } from './RulingWhy'
import { TableToast } from './TableToast'
import { IntroRound, introSeen } from './IntroRound'
import { WelcomeGate, markSeen as markWelcomeSeen, welcomeSeen } from './WelcomeGate'
import { startMoneyDemo } from './money'
import { NameGate } from './NameGate'
import { hasChosenName } from './playerName'
import { go } from './transition'
import { Board, seats, type Hint } from './Board'
import { Back, Symbols, nameOf, faceSkinOf, faceSkinValue, setFaceSkin, useFaceSkin } from './Card'
import { setBackDesign } from './backs'
import { cardAt, routeCards } from './proofStory'
import { playerRejections, type Command, type Mode, type Reply, type Request } from './session'
import {translate,type Language} from './language'
import { cue, cueFor, setSoundEnabled, setVibrationEnabled } from './sound'
import { clearSaved, dailySeed, liveStreak, loadDaily, loadSaved, recordDaily, recordResult, saveGame, today, totals, type Highlights } from './progress'
import { DailyRing, streakCycle } from './DailyStreak'
import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/600.css'
import '@fontsource/instrument-sans/700.css'
import '@fontsource/instrument-serif/400.css'
/** Permanent link to the newest signed APK published by the Android release workflow. */
const ANDROID_DOWNLOAD = NEW_SITE + 'downloads/TOUCH.apk'
const PRIVACY = NEW_SITE + 'privacy.html'
const TERMS = NEW_SITE + 'terms.html'
const androidVersion = (window as Window & { TouchAndroid?: { appVersion?: () => string | null } }).TouchAndroid?.appVersion?.()
const inAndroidApp = typeof window !== 'undefined' && 'TouchAndroid' in window
import { onLive, startLive } from './live'
import './fonts.css'
import './table.css'
import './boutique.css'
import { reducedMotion } from './motion'

/** The owner's admin, a separate chunk that players never download. */
const AdminApp = lazy(() => import('./admin/AdminApp'))

const rules = [
  [
    'Clear your piles',
    'Empty your stock, waste, reserve and drawn card to win. Both players share the tableau and foundations.',
  ],
  [
    'Build the table',
    'Foundations run from ace to king in one suit. Tableau cards descend in alternating colors. An empty tableau accepts any rank. You may load an adjacent rank of the same suit onto the opponent’s exposed waste or reserve.',
  ],
  [
    'Play your turn',
    'Take the shortest available route to a foundation. Before drawing, play your reserve if possible. Play or discard the drawn card. Discarding passes the turn. An empty stock recycles the waste in order.',
  ],
  [
    'Move cards',
    'Drag a card or tap it and then its destination. A drawn card is selected automatically. Select a covered tableau card to move its chain. Use Tab and Enter with a keyboard, or Escape to cancel selection. Long fans scroll sideways.',
  ],
  [
    'Call TOUCH',
    'Challenge a missed foundation route. Choose the disputed move and demonstrate the shortest route one card at a time. A correct call transfers the turn. Each player can make three incorrect calls.',
  ],
]
function describe(action: Action,t:(text:string)=>string) {
  if (action.kind === 'move') return `${t(action.move.from.kind)} → ${t(action.move.to.kind)}`
  if (action.kind === 'chain') return `${t("Chain")} · ${action.count} ${t("cards")}`
  return t(action.kind)
}
function describeSlot(slot: Slot,t:(text:string)=>string) {
  return 'index' in slot ? `${t(slot.kind)} ${slot.index + 1}` : `${t(seats[slot.player])} ${t(slot.kind)}`
}
const MAX_SEARCH_BUDGET = 100_000
/** Delay before a computer step: placements keep the chosen pace so they can be followed; draws and discards are routine and go quicker. */
function pace(speed: number, step?: string) {
  return Math.round(speed * (step === 'draw' ? 0.45 : step === 'discard' || step === 'pass' ? 0.55 : step === 'proof' ? 1 : 0.8))
}
function storedPreferences(): Preferences {
  try { return readPreferences(localStorage.getItem('touch-preferences-v1'), localStorage.getItem('touch-language')) }
  catch { return defaultPreferences }
}
// The coin wallet lives on the game server; without one it only shows its saved copy.
configureWallet(roomsEnabled ? roomsApi : null, matchToken)
// A friend's invitation link (?invite=CODE): kept, then sent once the wallet can talk to the server.
const invited = new URLSearchParams(location.search).has('invite')
const welcome = firstVisit()
catchInvite()
if (roomsEnabled) void sendInvite()
function storedRoom() { try { return localStorage.getItem('touch-last-room') } catch { return null } }
/** The event a match table was opened from, so leaving the table returns to that event's page. */
function eventReturn() {
  try {
    const [event, room] = (localStorage.getItem('touch-event-return') ?? '').split(':')
    return (/^[0-9a-f]{24}$/.test(event) || event === 'monthly') && location.hash === '#room=' + room ? event : null
  } catch { return null }
}
type LobbyTab = 'play' | 'club' | 'skins' | 'progress' | 'store' | 'rewards'
/** The lobby's screens in the order of the bottom bar, then Rewards (opened from the top bar). */
const LOBBY_SCREENS: readonly LobbyTab[] = ['club', 'skins', 'play', 'progress', 'store', 'rewards']
const NAV_ICONS: Record<Exclude<LobbyTab, 'rewards'>, ReactNode> = {
  // A spade for Play; filled gold glyphs for the rest: a crown with a diamond, two cards with a spade, three bars, a briefcase.
  play: <><path d="M12 3.2C9.6 6.4 5 9 5 12.7a3.6 3.6 0 0 0 6.2 2.5c-.2 1.8-.8 3.4-2.2 4.6h6c-1.4-1.2-2-2.8-2.2-4.6a3.6 3.6 0 0 0 6.2-2.5C19 9 14.4 6.4 12 3.2z" /></>,
  club: <><path className="cut-out" fillRule="evenodd" d="M3 8l5 3.6L12 4l4 7.6L21 8l-1.9 8.8H4.9zM12 10.3l-1.3 1.9 1.3 1.9 1.3-1.9z" /><rect x="5" y="18.4" width="14" height="2.1" rx="1" /></>,
  skins: <><rect className="back" x="10.6" y="4.4" width="9.2" height="14" rx="1.7" transform="rotate(11 15.2 11.4)" /><rect className="seam" x="3.6" y="3.2" width="10.6" height="15.2" rx="1.9" transform="rotate(-7 8.9 10.8)" /><path className="cut" d="M8.9 7.4c-1.2 1.6-3.1 2.6-3.1 4.3a1.6 1.6 0 0 0 2.7 1.1c-.1.8-.4 1.4-.9 1.9h2.6c-.5-.5-.8-1.1-.9-1.9a1.6 1.6 0 0 0 2.7-1.1c0-1.7-1.9-2.7-3.1-4.3z" transform="rotate(-7 8.9 10.8)" /></>,
  progress: <><rect x="4.6" y="12.6" width="3.6" height="6.4" rx=".9" /><rect x="10.2" y="9" width="3.6" height="10" rx=".9" /><rect x="15.8" y="4.4" width="3.6" height="14.6" rx=".9" /><rect x="3.2" y="20.2" width="17.6" height="1.3" rx=".65" /></>,
  store: <><path className="line" d="M9.2 7.6V6.1a1.7 1.7 0 0 1 1.7-1.7h2.2a1.7 1.7 0 0 1 1.7 1.7v1.5" /><rect x="3.4" y="7.4" width="17.2" height="12.8" rx="2.3" /><path className="seam" d="M3.8 12.1c2.6 1.5 5.4 2.2 8.2 2.2s5.6-.7 8.2-2.2" /><rect className="clasp" x="10.3" y="12.4" width="3.4" height="3.4" rx=".7" /></>,
}
/** Rewards open from the top bar: an engraved coin with a spade, in the same thin strokes. */
const REWARDS_ICON = <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="7.2" strokeDasharray="1.2 1.6" /><path className="fill" d="M12 6.8c-1.3 1.8-3.6 3.1-3.6 5.1a1.8 1.8 0 0 0 3.1 1.3c-.1.9-.4 1.7-1 2.3h3c-.6-.6-.9-1.4-1-2.3a1.8 1.8 0 0 0 3.1-1.3c0-2-2.3-3.3-3.6-5.1z" /></>
const NAV_LABELS = { club: 'Club', skins: 'Skins', play: 'Play', progress: 'Progress', store: 'Store' } as const
function rememberEvent(id: string | null, room = '') { try { if (id) localStorage.setItem('touch-event-return', id + ':' + room); else localStorage.removeItem('touch-event-return') } catch { /* optional */ } }
/** Players with fewer than three recorded computer games get the coached first game after the lessons. */
const firstGames = () => totals().played < 1 ? { coaching: true } : undefined

export function App({ initial, preview = false }: { initial?: GameState; preview?: boolean }) {
  const [preferences] = useState(storedPreferences)
  const [online, setOnline] = useState(() => roomsEnabled && /^#room=[0-9a-f]{32}$/.test(location.hash))
  // A spectator at someone's table (a shared watch link or the lobby's list of live games).
  const [watching, setWatching] = useState(() => roomsEnabled ? location.hash.match(/^#watch=([0-9a-f]{32})$/)?.[1] ?? null : null)
  // The lobby's four destinations (Play, Club, Skins, Progress), Skins opened at an item, and the wallet sheet.
  const [tab, setTab] = useState<LobbyTab>('play')
  const tabNow = useRef(tab)
  tabNow.current = tab
  const changeTab = (next: LobbyTab) => { if (next !== tabNow.current) setTab(next) }
  // Each screen is built the first time it is needed (or while the phone is idle) and then kept, so a move
  // between tabs only slides screens that already exist.
  const [built, setBuilt] = useState<ReadonlySet<LobbyTab>>(() => new Set([tab]))
  useEffect(() => { setBuilt(was => was.has(tab) ? was : new Set([...was, tab])) }, [tab])
  const [skinsFocus, setSkinsFocus] = useState<string>()
  const [storeFocus, setStoreFocus] = useState<string>()
  const [walletOpen, setWalletOpen] = useState(false)
  /** The first-win gift sheet, put off with "Later" for this visit only. */
  const [giftLater, setGiftLater] = useState(false)
  // The computer game's setup (difficulty, pace, highlight) before a game starts.
  const [computerSetup, setComputerSetup] = useState(false)
  // Browser and Android back from Club, Skins or Progress return to Play (one history entry while away from it).
  useEffect(() => {
    const back = () => changeTab((history.state as { touchTab?: LobbyTab } | null)?.touchTab ?? 'play')
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  // Achievements earned since the Progress page was last open: a badge on its tab until then.
  const [unseen, setUnseen] = useState(() => unseenAchievements())
  useEffect(() => {
    if (tab === 'progress') { markAchievementsSeen(); setUnseen(0) } else setUnseen(unseenAchievements())
  }, [tab])
  const showTab = (next: LobbyTab) => {
    const away = (history.state as { touchTab?: LobbyTab } | null)?.touchTab
    if (next === 'play') { if (away) history.back(); changeTab('play'); return }
    if (away) history.replaceState({ touchTab: next }, '', location.href)
    else history.pushState({ touchTab: next }, '', location.href)
    changeTab(next)
  }
  const wallet = useWallet()
  // Today's login reward and missions, read again whenever the balance changes (a game just paid, a claim).
  const [rewardsToday, setRewardsToday] = useState<TodayView | null>(null)
  useEffect(() => { if (roomsEnabled) void todayRewards().then(view => { if (view) setRewardsToday(view) }) }, [wallet.coins])
  const [earnedCoins, setEarnedCoins] = useState(0)
  // A private tournament page (an invitation link, or the lobby's tournament sheet), and that sheet.
  const [cup, setCup] = useState(() => roomsEnabled ? location.hash.match(/^#tournament=([0-9a-f]{32})$/)?.[1] ?? null : null)
  // A scheduled event's page (the lobby medallion), and the hidden owner screen for scheduling events.
  const [eventId, setEventId] = useState(() => roomsEnabled ? location.hash.match(/^#event=([0-9a-f]{24})$/)?.[1] ?? null : null)
  // The monthly cup's screen (#monthly).
  const [monthly, setMonthly] = useState(() => roomsEnabled && location.hash === '#monthly')
  const [admin, setAdmin] = useState(() => roomsEnabled && /^#admin(\/\w+)?$/.test(location.hash))
  const [cupSheet, setCupSheet] = useState(false)
  // The owner's lobby settings (announcement, maintenance, feature switches) and the anonymous presence beacon.
  const { config: serverConfig, open: serverOpen, loaded: serverLoaded } = useServerConfig()
  // In Israel, online play closes half an hour before Shabbat and Yom Tov; the computer stays open until it begins.
  const rest = useRest(false)
  const featureOpen = (feature: Parameters<typeof serverOpen>[0]) => serverOpen(feature) && (feature === 'daily' || !rest.onlineClosed)
  const [hiddenBanner, setHiddenBanner] = useState(() => { try { return sessionStorage.getItem('touch-banner-hidden') ?? '' } catch { return '' } })
  const [matching,setMatching] = useState(false)
  // Quick match: the search keeps running in the waiting room and during a practice game against the computer.
  const [profile,setProfile] = useState<Profile|null>(storedProfile)
  // In the Android app, Google's answer returns from the browser and finishes in Settings › Account; the name step
  // waits for it, so the account's first name can be offered there.
  const [linking, setLinking] = useState(() => inAndroidApp && !!window.touchPendingCredential)
  // A Google sign-in offers its first name for the name step (account.ts); a chosen name lands here too.
  useEffect(() => {
    const read = () => { setProfile(storedProfile()); setLinking(false) }
    window.addEventListener('touch-profile', read)
    return () => window.removeEventListener('touch-profile', read)
  }, [])
  const [token] = useState(() => { try { return matchToken() } catch { return '' } })
  const quick = useSearch(roomsApi, token, profile, matching && !!token)
  const [practice,setPractice] = useState(false)
  const practiceRef = useRef(false)
  practiceRef.current = practice
  const [arriving,setArriving] = useState(false)
  // Both players accepted: take the seat (the search token is the seat token) and sit down at the table.
  useEffect(() => {
    if (quick.search.status !== 'matched') return
    const { room, operation } = quick.search
    try { localStorage.setItem('touch-seat-' + room, JSON.stringify({ token, operation })) } catch { /* the room asks again */ }
    history.replaceState(null, '', '#room=' + room)
    go(() => {
      if (practiceRef.current) leaveGame()
      setMatching(false)
      setArriving(true)
      setOnline(true)
    }, 'push')
  }, [quick.search])
  const findPlayer = () => { quick.again(); setMatching(true) }
  const [tutorial, setTutorial] = useState(false)
  const [intro, setIntro] = useState(false)
  // The one-time welcome (Google or guest), not over a shared link (an invitation, a watched table, an event).
  const [welcomeOpen, setWelcomeOpen] = useState(() => !welcomeSeen() && !location.hash && !new URLSearchParams(location.search).has('invite'))
  // Until the tutorial or the intro round is finished (or the tutorial skipped), the lobby points new players to them.
  const newPlayer = useMemo(() => { try { return localStorage.getItem('touch-tutorial-complete') !== '1' && localStorage.getItem('touch-intro-complete') !== '1' } catch { return false } }, [tutorial, intro])
  const [offerIntro, setOfferIntro] = useState(() => welcome || (!invited && !location.hash && checkpoint(lessons.length, lessons.map(l => l.title)) !== undefined))
  const resumeStep = useMemo(() => checkpoint(lessons.length, lessons.map(l => l.title)), [tutorial])

  const [lobbySettings,setLobbySettings] = useState(false)
  const [lastRoom,setLastRoom] = useState(storedRoom)
  const [language,setLanguage] = useState<Language>(preferences.language)
  useHello(language, inAndroidApp ? 'android' : 'web', __APP_VERSION__, !admin)
  useErrorReports(inAndroidApp ? 'android' : 'web', __APP_VERSION__, !admin)
  const t = (text:string) => translate(language,text)
  useEffect(()=>{document.documentElement.lang=language
    try {localStorage.setItem('touch-language',language)} catch { /* Storage is optional. */ }
  },[language])
  const languagePicker=<label className="language-picker"><span className="language-icon" aria-hidden="true">◎</span><span className="language-label">{language==='he'?'שפה':'Language'}</span>
    <select aria-label={language==='he'?'שפה':'Language'} value={language} onChange={e=>setLanguage(e.target.value as Language)}>
      <option value="en">English</option><option value="he">עברית</option>
    </select></label>
  const worker = useRef<Worker | null>(null),
    pending = useRef(false)
  const generation = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Computer moves wait while the opening deal animation runs.
  const dealing = useRef(false)
  const afterDeal = useRef<(() => void) | undefined>(undefined)
  const onDealing = useCallback((active: boolean) => {
    dealing.current = active
    setDealingNow(active)
    if (active) return
    const resume = afterDeal.current
    afterDeal.current = undefined
    resume?.()
  }, [])
  const retryPlan = useRef<(() => void) | undefined>(undefined)
  const planBudget = useRef(0)
  const actionBudget = useRef(10_000)
  const settings = useRef({ difficulty: 'normal' as AiDifficulty, speed: 500 })
  const [playing, setPlaying] = useState(!!initial)
  // The wallet catches up (first sync, unsent coins, the balance) whenever the lobby shows.
  useEffect(() => { if (roomsEnabled && !playing) void refreshWallet(Object.keys(loadAchievements())) }, [playing])
  // The live channel: coins, gifts and purchases made elsewhere (the admin, another device) show without a refresh.
  useEffect(() => { startLive(); return onLive(kind => { if (kind === 'wallet') void refreshWallet() }) }, [])
  // What the next computer round starts from: a saved round to resume and/or the daily deal's seed.
  const launch = useRef<{ state?: GameState; elapsed?: number; seed?: number }>({})
  const [daily, setDaily] = useState<string>()
  const [boardOpen, setBoardOpen] = useState(false)
  const [dailyRank, setDailyRank] = useState<number>()
  const [highlights, setHighlights] = useState<Highlights & { dailyStreak?: number }>()
  const [saved, setSaved] = useState(loadSaved)
  // Game time. In the daily deal it runs only on the player's own turns, so pace and device speed do not matter.
  const gameClock = useRef(new Stopwatch())
  const lastState = useRef<GameState | undefined>(undefined)
  const recorded = useRef(false)
  // Seeded initial states are the browser-test fixtures for two-seat interactions.
  const mode: Mode = initial && !preview ? 'local' : 'computer'
  const [difficulty, setDifficulty] = useState<AiDifficulty>(preferences.difficulty)
  const [speed, setSpeed] = useState(preferences.speed)
  const [orientation, setOrientation] = useState<Orientation>(preferences.orientation)
  const [tableColor, setTableColor] = useState<TableColor>(available(preferences.tableColor) ? preferences.tableColor : 'emerald')
  const roomTable = useTableClass(preview ? 'club' : tableColor, preview ? 'table-photo club-preview' : undefined)
  const [sound, setSound] = useState(preferences.sound !== false)
  setSoundEnabled(sound)
  const [vibration, setVibration] = useState(preferences.vibration)
  setVibrationEnabled(vibration)
  // Beginner help coaches Easy and Normal games against the computer; reduce motion and high contrast are root classes.
  const [beginnerHelp, setBeginnerHelp] = useState(preferences.beginnerHelp)
  const [reduceMotion, setReduceMotion] = useState(preferences.reduceMotion)
  const [highContrast, setHighContrast] = useState(preferences.highContrast)
  useEffect(() => { document.documentElement.classList.toggle('reduce-motion', reduceMotion) }, [reduceMotion])
  useEffect(() => { document.documentElement.classList.toggle('high-contrast', highContrast) }, [highContrast])
  // Large rank and suit marks in each card's corner, in every mode (set on the document so the tutorial and online tables follow).
  const [highlightLastMove, setHighlightLastMove] = useState(preferences.highlightLastMove === true)
  const [largeIndices, setLargeIndices] = useState(preferences.largeIndices === true)
  useEffect(() => { document.documentElement.classList.toggle('cards-large', largeIndices) }, [largeIndices])
  const [graphics, setGraphics] = useState<Graphics>(['auto', 'full', 'light'].includes(preferences.graphics) ? preferences.graphics : 'auto')
  useEffect(() => { document.documentElement.classList.toggle('lite', lightOn(graphics)) }, [graphics])
  // Locked rewards fall back to the defaults, so a copied preference file cannot skip an achievement.
  const [cardBack, setCardBack] = useState<CardBack>(available(preferences.cardBack) ? preferences.cardBack : 'classic')
  useEffect(() => {
    const root = document.documentElement
    for (const [value] of cardBacks) root.classList.toggle('back-' + value, value === cardBack)
  }, [cardBack])
  useLayoutEffect(() => setBackDesign(cardBack), [cardBack])
  const [touchSkin, setTouchSkin] = useState<TouchSkin>(touchSkins.some(([v]) => v === preferences.touchSkin) && available(preferences.touchSkin) ? preferences.touchSkin : 'clubgreen')
  const faceSkin = useFaceSkin()
  // Card faces are sold since 2.0.167: once the server has confirmed what is owned, a face the player does not
  // own goes back to the classic deck (the new rules apply to everyone).
  useEffect(() => {
    if (wallet.fresh && faceSkin !== 'classic' && !available(faceSkinValue[faceSkin])) setFaceSkin('classic')
  }, [wallet.fresh, wallet.owned.join(), faceSkin])
  useEffect(() => {
    const root = document.documentElement
    for (const [value] of touchSkins) root.classList.toggle('touch-skin-' + value, value === touchSkin)
  }, [touchSkin])
  // The lobby animates in only the first time it appears after the app opens, not on returning from a game.
  const firstEntry = useRef(true)
  useEffect(() => { if (playing || tutorial || intro || online || matching) firstEntry.current = false }, [playing, tutorial, intro, online, matching])
  // In the Android app the native opening picture covers the page until it has loaded (plus 180 ms),
  // then fades out over 600 ms; hold the entrance until it is gone so it is seen rather than played underneath.
  const [entryReady, setEntryReady] = useState(() => !inAndroidApp)
  useEffect(() => {
    if (entryReady) return
    let timer: ReturnType<typeof setTimeout>
    const begin = () => { timer = setTimeout(() => setEntryReady(true), 700) }
    if (document.readyState === 'complete') begin()
    else window.addEventListener('load', begin, { once: true })
    return () => { window.removeEventListener('load', begin); clearTimeout(timer) }
  }, [entryReady])
  const [newAchievements, setNewAchievements] = useState<AchievementId[]>([])
  const [thinking, setThinking] = useState(false)
  const [stalled, setStalled] = useState(false)
  // The first game after the lessons is Easy and coached, without replacing the saved difficulty.
  const [learner, setLearner] = useState(false)
  const [coaching, setCoaching] = useState(false)
  const assist = useRef({ learner, coaching })
  const beginnerHelpRef = useRef(beginnerHelp)
  beginnerHelpRef.current = beginnerHelp
  assist.current = { learner, coaching }
  settings.current = { difficulty: daily ? 'expert' : learner ? 'easy' : difficulty, speed }
  useEffect(() => {
    try { localStorage.setItem('touch-preferences-v1',JSON.stringify({language,difficulty,speed,orientation,tableColor,sound,vibration,largeIndices,highlightLastMove,beginnerHelp,reduceMotion,highContrast,cardBack,touchSkin,graphics} satisfies Preferences)) } catch { /* Storage is optional. */ }
  },[language,difficulty,speed,orientation,tableColor,sound,vibration,largeIndices,highlightLastMove,beginnerHelp,reduceMotion,highContrast,cardBack,touchSkin,graphics])
  const [round, newRound] = useState(0),
    [reply, setReply] = useState<Reply>(),
    [busy, setBusy] = useState(false)
  const last = useRef<{ command: Command; budget: number } | undefined>(undefined)
  const [celebrating, setCelebrating] = useState(false)
  const celebration = useRef<ReturnType<typeof setTimeout>>(undefined)
  const lastEnd = useRef(false)
  const [modal, setModal] = useState<'rules' | 'restart' | 'customize' | 'controls' | 'leave'>()
  const [finalMs, setFinalMs] = useState(0)
  const [dealingNow, setDealingNow] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const tap = useRef<{ button: HTMLButtonElement; x: number; y: number } | null>(null)
  // Some touch browsers suppress the compatibility click just after a drag.
  // Activate a stationary single-finger tap once, using the same button action as a keyboard click.
  function startTap(e: React.TouchEvent) {
    const button = (e.target as Element).closest('button')
    const point = e.touches[0]
    tap.current =
      button && !button.disabled && e.touches.length === 1 ? { button, x: point.clientX, y: point.clientY } : null
  }
  function trackTap(e: React.TouchEvent) {
    const point = e.changedTouches[0],
      start = tap.current
    if (start && Math.hypot(point.clientX - start.x, point.clientY - start.y) > 6) tap.current = null
  }
  function endTap(e: React.TouchEvent) {
    trackTap(e)
    const start = tap.current,
      point = e.changedTouches[0]
    tap.current = null
    if (
      !start ||
      !e.cancelable ||
      e.touches.length ||
      !start.button.contains(document.elementFromPoint(point.clientX, point.clientY))
    )
      return
    e.preventDefault()
    start.button.click()
  }
  useEffect(() => {
    if (!playing) return
    const w = new Worker(new URL('./table.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    pending.current = true
    setBusy(true)
    setReply(undefined)
    setStalled(false)
    planBudget.current = 0
    actionBudget.current = 10_000
    const from = launch.current
    launch.current = { seed: from.seed }
    gameClock.current = new Stopwatch(from.elapsed ?? 0)
    lastState.current = from.state
    setFinalMs(0)
    recorded.current = false
    setHighlights(undefined)
    setNewAchievements([])
    setEarnedCoins(0)
    setDailyRank(undefined)
    setShared(false)
    last.current = undefined
    const schedule = (kind: 'plan' | 'advance', delay: number) => {
      const id = generation.current
      clearTimeout(timer.current)
      timer.current = setTimeout(function fire() {
        if (worker.current !== w || generation.current !== id) return
        if (kind === 'advance' && dealing.current) {
          afterDeal.current = fire
          return
        }
        if (kind === 'plan') {
          setThinking(true)
          w.postMessage({ kind, id, difficulty: settings.current.difficulty,
            seed: crypto.getRandomValues(new Uint32Array(1))[0], budget: planBudget.current || undefined } satisfies Request)
        } else {
          pending.current = true
          setBusy(true)
          w.postMessage({ kind, id, budget: actionBudget.current } satisfies Request)
        }
      }, delay)
    }
    retryPlan.current = () => schedule('plan', 0)
    w.onmessage = ({ data }: MessageEvent<Reply & { id?: number; kind?: 'plan' | 'advance' | 'command' | 'replay' | 'hint'; planned?: boolean; budget?: number; saved?: GameState; action?: Action; step?: string }>) => {
      if (worker.current !== w) return
      if (data.id !== undefined && data.id !== generation.current) return
      if (data.kind === 'hint') {
        showHint(data.action)
        return
      }
      if (data.kind === 'plan') {
        setThinking(false)
        if (data.planned) {
          setStalled(false)
          retryPlan.current = () => schedule('plan', 0)
          actionBudget.current = data.budget ?? 10_000
          planBudget.current = 0
          schedule('advance', pace(settings.current.speed, data.step))
        } else if (data.message) {
          retryPlan.current = () => schedule('plan', 0)
          actionBudget.current = data.budget ?? 10_000
          planBudget.current = Math.min(MAX_SEARCH_BUDGET, actionBudget.current * 2)
          setStalled(true)
          setReply(data)
        }
        return
      }
      pending.current = false
      setBusy(false)
      // A player's win holds the table for a short foundation wave before the result screen.
      if (data.view.end?.kind === 'win' && data.view.end.player === 0 && !lastEnd.current &&
        !reducedMotion() && !isLight()) {
        setCelebrating(true)
        clearTimeout(celebration.current)
        celebration.current = setTimeout(() => setCelebrating(false), 1400)
      }
      lastEnd.current = !!data.view.end
      setReply(data)
      if (data.view.end) { gameClock.current.run(false); setFinalMs(gameClock.current.elapsed) }
      if (mode === 'computer') keep(data.view, data.saved)
      if (data.kind === 'advance' && data.unknown && data.planned) {
        setStalled(true)
        planBudget.current = Math.min(
          MAX_SEARCH_BUDGET,
          Math.max(data.budget ?? 0, actionBudget.current) * 2,
        )
        retryPlan.current = () => {
          setStalled(false)
          actionBudget.current = planBudget.current
          planBudget.current = 0
          schedule('advance', 0)
        }
        return
      }
      if (data.kind === 'advance') setStalled(false)
      if (mode === 'computer' && !data.view.end) {
        if (data.kind === 'advance' && data.planned && !data.view.proof) schedule('advance', settings.current.speed)
        else if (!data.view.proof) schedule('plan', 0)
      }
    }
    w.onerror = () => {
      if (worker.current === w) {
        pending.current = false
        setBusy(false)
        setModal('restart')
      }
    }
    w.postMessage({
      kind: 'start',
      seed: from.seed ?? crypto.getRandomValues(new Uint32Array(1))[0],
      initial: (preview || round === 0) && initial ? initial : from.state,
      mode,
    } satisfies Request)
    return () => {
      generation.current++
      clearTimeout(timer.current)
      clearTimeout(celebration.current)
      setCelebrating(false)
      lastEnd.current = false
      retryPlan.current = undefined
      setThinking(false)
      setStalled(false)
      planBudget.current = 0
      worker.current = null
      w.terminate()
    }
  }, [round, initial, mode, playing])
  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal()
    else if (!modal) dialog.current?.close()
  }, [modal])
  const [shared, setShared] = useState(false)
  /** Share the result as text with a link: natively in the Android app, else the Web Share API, else the clipboard. */
  async function shareResult(end: NonNullable<Reply['view']['end']>) {
    const seconds = Math.max(0, Math.round(finalMs / 1000))
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    const url = NEW_SITE
    const won = end.kind === 'win' && end.player === 0
    const streak = liveStreak(loadDaily())
    const level = t(settings.current.difficulty[0].toUpperCase() + settings.current.difficulty.slice(1))
    const he = language === 'he'
    const text = daily
      ? won
        ? he ? `החלוקה היומית של TOUCH ‏${daily}: ניצחתי ב־${time}${streak > 1 ? ` · רצף של ${streak} ימים` : ''}. תצליחו לנצח? ${url}`
          : `TOUCH daily deal ${daily}: won in ${time}${streak > 1 ? ` · ${streak}-day streak` : ''}. Can you beat it? ${url}`
        : he ? `החלוקה היומית של TOUCH ‏${daily}: המחשב ניצח אותי היום. נסו בעצמכם: ${url}`
          : `TOUCH daily deal ${daily}: the computer got me today. Try it yourself: ${url}`
      : he ? `ניצחתי את המחשב ב־TOUCH ברמת ${level} ב־${time}${highlights?.newBest ? ' (שיא אישי!)' : ''}. תצליחו? ${url}`
        : `I beat the TOUCH computer on ${level} in ${time}${highlights?.newBest ? ' (personal best!)' : ''}. Can you? ${url}`
    const bridge = (window as unknown as { TouchAndroid?: { shareText?: (text: string) => void } }).TouchAndroid
    if (typeof bridge?.shareText === 'function') return bridge.shareText(text)
    if (navigator.share) { try { await navigator.share({ text }) } catch { /* dismissed */ } return }
    try { await navigator.clipboard.writeText(text); setShared(true) } catch { /* unavailable */ }
  }
  function startGame(from: { state?: GameState; elapsed?: number; seed?: number }, date?: string, assisted?: { coaching: boolean }) {
    launch.current = from
    setDaily(date)
    setLearner(!!assisted && !date)
    // Beginner help off means no tips at all, even in the first games.
    // Tips come only with beginner help on, or in the one game that follows the lessons.
    setCoaching((!!assisted?.coaching || beginnerHelpRef.current) && !date)
    setPlaying(true)
  }
  // The phone's back gesture (Android back, a browser swipe back) at a computer table asks to leave instead of
  // leaving the site: one history entry is held while the game is open.
  const leaveHeld = useRef(false)
  useEffect(() => {
    if (!playing || mode !== 'computer' || preview || practice) return
    if (!leaveHeld.current) { history.pushState({ ...(history.state ?? {}), touchGame: true }, ''); leaveHeld.current = true }
    const back = () => { leaveHeld.current = false; setModal('leave') }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [playing, mode, preview, practice])
  useEffect(() => { if (playing && mode === 'computer' && !practice && modal !== 'leave' && !leaveHeld.current && !preview) { history.pushState({ ...(history.state ?? {}), touchGame: true }, ''); leaveHeld.current = true } }, [modal, playing, mode, preview, practice])
  function leaveGame() {
    if (leaveHeld.current) { leaveHeld.current = false; history.back() }
    if (preview) { location.assign(location.pathname); return }
    setModal(undefined)
    setBoardOpen(false)
    setPlaying(false)
    setPractice(false)
    setLearner(false)
    setCoaching(false)
    launch.current = {}
    setDaily(undefined)
    setSaved(loadSaved())
    newRound(n => n + 1)
  }
  /** Save the round after every change and record the result once it ends (games against the computer only). */
  function keep(view: Reply['view'], state?: GameState) {
    // A practice game while searching never overwrites the saved game or counts toward progress.
    if (preview || practiceRef.current) return
    if (view.end) {
      clearSaved()
      if (recorded.current) return
      recorded.current = true
      const seconds = Math.round(gameClock.current.elapsed / 1000)
      const outcome = view.end.kind === 'win' ? (view.end.player === 0 ? 'win' : 'loss') : 'draw'
      if (view.end.kind === 'unresolved') return
      const correctCalls = view.history.filter(entry => entry.kind === 'touch' && entry.actor === 0 && entry.outcome === 'correct').length
      const facts: Facts = { won: outcome === 'win', difficulty: settings.current.difficulty, seconds, correctCalls, dailyStreak: 0, totalCalls: addCorrectCalls(correctCalls) }
      if (daily) {
        const before = loadDaily().results[daily]
        const after = recordDaily(daily, outcome === 'win', seconds)
        const profile = storedProfile()
        if (!before && profile) submitDaily(daily, profile, outcome === 'win', Math.max(20, seconds)).then(board => setDailyRank(board.you?.rank || undefined), () => { /* retried when the board opens */ })
        setHighlights({ record: { played: 0, wins: 0, draws: 0, streak: 0, bestStreak: 0, bestTime: null }, newBest: false, streak: 0, dailyStreak: before ? undefined : after.streak })
        facts.dailyStreak = after.streak
      } else {
        setHighlights(recordResult(settings.current.difficulty, outcome, seconds))
        reportComputerGame(settings.current.difficulty, outcome, gameClock.current.elapsed, correctCalls)
        if (roomsEnabled) setEarnedCoins(earnComputerGame(settings.current.difficulty, outcome, gameClock.current.elapsed))
      }
      facts.totalWins = totals().wins
      setNewAchievements(recordAchievements(facts))
    } else if (state) {
      lastState.current = state
      saveGame({ state, difficulty: settings.current.difficulty, elapsed: gameClock.current.elapsed, daily, ...assistFlags() })
    }
  }
  /** The learner turns the help off at once; the saved game remembers it, the game stays Easy. */
  function stopCoaching() {
    setCoaching(false)
    assist.current = { ...assist.current, coaching: false }
    if (lastState.current && !recorded.current && !preview)
      saveGame({ state: lastState.current, difficulty: settings.current.difficulty, elapsed: gameClock.current.elapsed, daily, ...assistFlags() })
  }
  const assistFlags = () => assist.current.learner ? { learner: true, coaching: assist.current.coaching } : {}
  // A suggested action shown on the table for a few seconds (Easy and Normal against the computer).
  const [hint, setHint] = useState<Hint & { pass?: boolean }>()
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  function showHint(action?: Action) {
    clearTimeout(hintTimer.current)
    const slot = (s: Slot) => s.kind + '-' + ('index' in s ? s.index : s.player)
    const next: (Hint & { pass?: boolean }) | undefined = !action ? undefined
      : action.kind === 'move' ? { from: slot(action.move.from), to: slot(action.move.to), key: Date.now() }
      : action.kind === 'chain' ? { from: 'tableau-' + action.from, to: 'tableau-' + action.to, count: action.count, key: Date.now() }
      : action.kind === 'draw' ? { from: 'stock-0', key: Date.now() }
      : action.kind === 'discard' ? { from: 'drawn-0', to: 'waste-0', key: Date.now() }
      : { pass: true, key: Date.now() }
    setHint(next)
    if (next) hintTimer.current = setTimeout(() => setHint(undefined), 3000)
  }
  useEffect(() => () => clearTimeout(hintTimer.current), [])
  const askHint = () => {
    if (pending.current || !worker.current) return
    worker.current.postMessage({ kind: 'hint', id: generation.current, budget: 15_000,
      seed: crypto.getRandomValues(new Uint32Array(1))[0] } satisfies Request)
  }
  const undo = () => {
    if (pending.current || !worker.current) return
    clearTimeout(timer.current)
    generation.current++
    setThinking(false)
    pending.current = true
    setBusy(true)
    worker.current.postMessage({ kind: 'undo', id: generation.current } satisfies Request)
  }
  // Any change on the table makes an earlier suggestion stale.
  useEffect(() => { clearTimeout(hintTimer.current); setHint(undefined) }, [reply])
  const send = useCallback((command: Command, budget = 10000) => {
    if (pending.current || !worker.current) return
    clearTimeout(timer.current)
    generation.current++
    setThinking(false)
    setStalled(false)
    planBudget.current = 0
    last.current = { command, budget }
    pending.current = true
    setBusy(true)
    worker.current.postMessage({ kind: 'command', command, budget, id: generation.current } satisfies Request)
  }, [])
  const restart = () => {
    setModal(undefined)
    newRound((n) => n + 1)
  }
  const proofStep = (kind: 'advance' | 'replay') => {
    if (pending.current || !worker.current) return
    clearTimeout(timer.current)
    pending.current = true
    setBusy(true)
    worker.current.postMessage({ kind, id: generation.current, budget: actionBudget.current } satisfies Request)
  }
  // Play a cue for whatever the latest reply changed on the table.
  const heard = useRef<Reply['view'] | undefined>(undefined)
  useEffect(() => {
    const before = heard.current
    heard.current = reply?.view
    if (!reply || !before) return
    const kind = cueFor(before, reply.view, reply.message) ??
      ((reply.view.proof?.moves.length ?? 0) > (before.proof?.moves.length ?? 0) ? 'place' : undefined)
    if (kind) cue(kind)
  }, [reply])
  const view = reply?.view,
    proof = view?.proof,
    computerTurn = mode === 'computer' && !!view && view.position.active === 1,
    computerProof = mode === 'computer' && proof?.challenger === 1
  // The computer's TOUCH proof, told step by step: what was missed, which card could reach a foundation, and the next move.
  const storyStart = useRef<{ key: string; cards: (number | undefined)[]; disputed?: string }>(undefined)
  const story = (() => {
    const route = reply?.route, step = reply?.step
    if (!view || !proof || !computerProof || !route || step === undefined) return undefined
    const routeKey = proof.baseline + ':' + JSON.stringify(route)
    if (step === 0 && storyStart.current?.key !== routeKey) {
      const decision = view.decisions.find(d => d.index === proof.baseline)
      const action = decision?.action
      const card = action?.kind === 'move' ? cardAt(view.position, action.move.from) : undefined
      storyStart.current = {
        key: routeKey,
        cards: routeCards(view.position, route),
        disputed: action && (action.kind === 'move' && card !== undefined
          ? `${nameOf(card, language)} · ${describeSlot(action.move.from, t)} → ${describeSlot(action.move.to, t)}`
          : describe(action, t)),
      }
    }
    const start = storyStart.current?.key === routeKey ? storyStart.current : undefined
    const cards = start?.cards ?? []
    const total = route.length
    const move = route[step]
    const slot = (s: Slot) => s.kind + '-' + ('index' in s ? s.index : s.player)
    const name = (id?: number) => id === undefined ? t('a hidden card') : nameOf(id, language)
    return {
      disputed: start?.disputed,
      goal: cards.at(-1),
      total,
      line: move
        ? `${t('Step')} ${step + 1} ${t('of')} ${total}: ${name(cards[step])} · ${describeSlot(move.from, t)} → ${describeSlot(move.to, t)}`
        : t('The route reached a foundation. Accept to continue.'),
      next: move ? { from: slot(move.from), to: slot(move.to), key: step } : undefined,
    }
  })()
  // Against the computer the clock runs until the end; in the daily deal only while the player is to move.
  const clockRunning = mode === 'computer' && playing && (view
    ? !view.end && (!daily || (!busy && !dealingNow && (proof ? proof.challenger === 0 : view.position.active === 0)))
    : !daily)
  useEffect(() => { gameClock.current.run(clockRunning) }, [clockRunning])
  // Keep the saved time current when the app goes to the background, so a reload does not erase thinking time.
  useEffect(() => {
    if (preview || mode !== 'computer' || !playing) return
    const store = () => {
      if (document.visibilityState !== 'hidden' || !lastState.current || recorded.current) return
      saveGame({ state: lastState.current, difficulty: settings.current.difficulty, elapsed: gameClock.current.elapsed, daily, ...assistFlags() })
    }
    document.addEventListener('visibilitychange', store)
    return () => document.removeEventListener('visibilitychange', store)
  }, [mode, playing, daily])
  // Google's answer from the browser sign-in returns to the app: open Settings › Account, which finishes the sign-in.
  const [accountReturn, setAccountReturn] = useState(false)
  useEffect(() => {
    if (!inAndroidApp) return
    // On a new device the welcome screen may still be up: it steps aside, so Settings › Account can finish the sign-in.
    const arrive = () => { markWelcomeSeen(); setWelcomeOpen(false); setAccountReturn(true); setLobbySettings(true); setLinking(true) }
    window.touchCredentialArrived = arrive
    if (window.touchPendingCredential) arrive()
    return () => { delete window.touchCredentialArrived }
  }, [])
  // Only the sheet opened for the answer starts on the account page.
  useEffect(() => { if (accountReturn) setAccountReturn(false) }, [accountReturn])
  // Closing Settings without finishing the sign-in lets the name step in.
  const settingsWere = useRef(false)
  useEffect(() => { if (settingsWere.current && !lobbySettings) setLinking(false); settingsWere.current = lobbySettings }, [lobbySettings])
  /** Sound, card marks and graphics, shared by the lobby's settings and the table menu. */
  const tablePreferences = { language, sound, setSound: (value: boolean) => { setSound(value); setSoundEnabled(value); if (value) cue('place') },
    vibration, setVibration: (value: boolean) => { setVibration(value); setVibrationEnabled(value); if (value) cue('place') },
    graphics, setGraphics, lightNow: lightOn(graphics), largeIndices, setLargeIndices }
  /** Settings › Reset preferences: only the settings themselves (see `resettable`), never purchases, language or progress. */
  const resetPreferences = () => {
    const d = defaultPreferences
    setSound(d.sound); setSoundEnabled(d.sound); setVibration(d.vibration); setVibrationEnabled(d.vibration)
    setLargeIndices(d.largeIndices); setGraphics(d.graphics); setOrientation(d.orientation); setHighlightLastMove(d.highlightLastMove)
    setBeginnerHelp(d.beginnerHelp); setReduceMotion(d.reduceMotion); setHighContrast(d.highContrast); setSpeed(d.speed)
  }
  const settingsPanel = () => <SettingsPanel {...tablePreferences} setLanguage={setLanguage} orientation={orientation} setOrientation={setOrientation}
    highlightLastMove={highlightLastMove} setHighlightLastMove={setHighlightLastMove} beginnerHelp={beginnerHelp} setBeginnerHelp={setBeginnerHelp}
    reduceMotion={reduceMotion} setReduceMotion={setReduceMotion} highContrast={highContrast} setHighContrast={setHighContrast}
    reset={resetPreferences} learn={() => go(() => { setLobbySettings(false); setIntro(true) }, 'push')}
    lessons={() => go(() => { setLobbySettings(false); setTutorial(true) }, 'push')}
    inApp={inAndroidApp} androidVersion={androidVersion} privacyUrl={PRIVACY} downloadUrl={ANDROID_DOWNLOAD} version={__APP_VERSION__} startPage={accountReturn ? 'account' : undefined} />
  /** Puts an owned cosmetic to use. */
  const equip = (item: Cosmetic) => {
    if (item.kind === 'back') setCardBack(item.value as CardBack)
    else if (item.kind === 'face') setFaceSkin(faceSkinOf(item.value))
    else if (item.kind === 'table') setTableColor(item.value as TableColor)
    else setTouchSkin(item.value as TouchSkin)
  }
  const equipped = { skin: touchSkin, back: cardBack, face: faceSkinValue[faceSkin], table: tableColor }
  const packs = usePacks()
  // A newer build loads by itself on opening or on coming back, never in the middle of a game.
  useFreshVersion(!playing && !online && !watching && !packs.opening)
  // Preview site only, look-only boxes: #champion-box (one Champion coin), #envelope (a 300-coin card back)
  // and #envelope-coins (the daily coins).
  useEffect(() => {
    const demos: Record<string, Parameters<typeof addPack>[0]> = {
      '#champion-box': { seal: 'champion', items: [], champion: 1, demo: true },
      '#envelope': { seal: 'envelope', items: ['back:silk'], demo: true },
      '#envelope-coins': { seal: 'ivory', items: [], coins: 40, demo: true },
    }
    // #money-store opens the store with the items sold for money, only to look at them.
    if (location.hash === '#money-store' && startMoneyDemo()) {
      history.replaceState(history.state, '', location.pathname + location.search)
      setStoreFocus(undefined); showTab('store')
      return
    }
    const demo = demos[location.hash]
    if (location.hostname !== 'touch-preview.onrender.com' || !demo) return
    history.replaceState(history.state, '', location.pathname + location.search)
    addPack(demo)
  }, [])
  const strip = useLobbyStrip<LobbyTab>(tab, LOBBY_SCREENS, 5, next => { setSkinsFocus(undefined); setStoreFocus(undefined); showTab(next) })
  // While the phone is idle after the lobby shows, the other screens are built one by one, ready for a move.
  useEffect(() => {
    const idle = (run: () => void) => typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 2500 }) : setTimeout(run, 400) as unknown as number
    const cancel = (id: number) => typeof cancelIdleCallback === 'function' ? cancelIdleCallback(id) : clearTimeout(id)
    let pending = 0
    const next = () => { pending = idle(() => setBuilt(was => {
      const missing = LOBBY_SCREENS.find(id => !was.has(id))
      if (!missing) return was
      next()
      return new Set([...was, missing])
    })) }
    const wait = setTimeout(next, 1500)
    return () => { clearTimeout(wait); cancel(pending) }
  }, [])
  const home = () => history.replaceState(null, '', location.pathname + location.search)
  if (admin) return <Suspense fallback={<div className="adm-loading" />}><AdminApp language={language} close={() => { home(); setAdmin(false) }} /></Suspense>
  // Every player chooses a name once, after the welcome screen and before a shared link or the lobby.
  // On a new device the welcome screen (Google or guest) comes first, once the server says whether Google is on.
  if (roomsEnabled && !playing && !linking && !hasChosenName(profile) && !(welcomeOpen && (!serverLoaded || serverConfig.account?.google)))
    return <NameGate language={language} picker={languagePicker} profile={profile} done={next => go(() => setProfile(next), 'open')} />
  if (monthly && !watching && !online) return <MonthlyCupPage language={language}
    close={() => go(() => { home(); rememberEvent(null); setMonthly(false) }, 'back')}
    play={room => go(() => {
      try { localStorage.setItem('touch-seat-' + room, JSON.stringify({ token, operation: 'state' })) } catch { /* the room asks again */ }
      rememberEvent('monthly', room)
      history.replaceState(null, '', '#room=' + room)
      setMonthly(false)
      setArriving(true)
      setOnline(true)
    }, 'push')} />
  if (eventId && !watching) return <ClubEvent language={language} id={eventId} equip={back=>setCardBack(back)}
    watch={room => go(() => { history.replaceState(null, '', '#watch=' + room); setWatching(room) }, 'push')}
    close={() => go(() => { home(); rememberEvent(null); setEventId(null) }, 'back')}
    play={room => go(() => {
      try { localStorage.setItem('touch-seat-' + room, JSON.stringify({ token, operation: 'state' })) } catch { /* the room asks again */ }
      rememberEvent(eventId, room)
      history.replaceState(null, '', '#room=' + room)
      setEventId(null)
      setArriving(true)
      setOnline(true)
    }, 'push')} />
  if (watching) return <WatchRoom id={watching} language={language} picker={languagePicker}
    exit={() => go(() => { history.replaceState(null, '', eventId ? '#event=' + eventId : cup ? '#tournament=' + cup : location.pathname + location.search); setWatching(null) }, 'back')} />
  // Read while the table's address is still in place: leaving the table clears it.
  const backToEvent = online ? eventReturn() : null
  if (online) return <OnlineRoom highlightLastMove={highlightLastMove} language={language} picker={languagePicker} arriving={arriving}
    tableColor={tableColor} preferences={<TablePreferenceRows {...tablePreferences} />}
    customize={<Skins language={language} equipped={equipped} equip={equip} ownedOnly online={roomsEnabled} />}
    tournament={id => go(() => { const event = backToEvent
      if (event === 'monthly') { history.replaceState(null, '', '#monthly'); setMonthly(true) }
      else if (event) { history.replaceState(null, '', '#event=' + event); setEventId(event) } else { history.replaceState(null, '', '#tournament=' + id); setCup(id) }
      setOnline(false); setLastRoom(storedRoom()) }, 'back')}
    exit={() => go(() => { const event = backToEvent
      if (event === 'monthly') { history.replaceState(null, '', '#monthly'); setMonthly(true) }
      else if (event) { history.replaceState(null, '', '#event=' + event); setEventId(event) } else if (cup) history.replaceState(null, '', '#tournament=' + cup)
      setOnline(false); setArriving(false); setProfile(storedProfile()); setLastRoom(storedRoom()) }, 'back')}
    findAnother={() => go(() => { setOnline(false); setArriving(false); setProfile(storedProfile()); setLastRoom(storedRoom()); findPlayer() }, 'push')} />
  if (cup) return <TournamentRoom id={cup} language={language} picker={languagePicker}
    exit={() => go(() => { history.replaceState(null, '', location.pathname + location.search); setCup(null) }, 'back')}
    play={room => go(() => {
      try { localStorage.setItem('touch-seat-' + room, JSON.stringify({ token, operation: 'state' })) } catch { /* the room asks again */ }
      history.replaceState(null, '', '#room=' + room)
      setArriving(true)
      setOnline(true)
    }, 'push')}
    watch={room => go(() => { history.replaceState(null, '', '#watch=' + room); setWatching(room) }, 'push')} />
  if (matching && !practice) return <QuickMatch language={language} picker={languagePicker} profile={profile} setProfile={setProfile}
    search={quick.search} lastOpponent={quick.lastOpponent} answer={accept => void quick.answer(accept)} again={quick.again}
    practice={() => go(() => { setPractice(true); startGame({}) }, 'table')}
    exit={() => go(() => { quick.cancel(); setMatching(false) }, 'back')} />
  if (intro) return <IntroRound language={language} picker={languagePicker} tableColor={tableColor}
    close={() => go(() => { setIntro(false); setOfferIntro(false) }, 'back')}
    play={() => go(() => { setIntro(false); setOfferIntro(false); startGame({}, undefined, firstGames()) }, 'table')}
    lessons={() => go(() => { setIntro(false); setOfferIntro(false); setTutorial(true) }, 'push')} />
  if (tutorial) return <Tutorial language={language} picker={languagePicker} tableColor={tableColor} close={() => go(() => { setTutorial(false); setOfferIntro(false) }, 'back')} play={() => go(() => { setTutorial(false); startGame({}, undefined, firstGames()) }, 'table')} />
  const googleClient = serverConfig.account?.google
  if (!playing && welcomeOpen && roomsEnabled && googleClient) return <WelcomeGate language={language} picker={languagePicker} client={googleClient}
    inApp={inAndroidApp} termsUrl={TERMS} privacyUrl={PRIVACY} done={() => go(() => setWelcomeOpen(false), 'open')} />
  if (!playing) {
    const dailyState = loadDaily(), dailyDone = !!dailyState.results[today()], dailyStreak = liveStreak(dailyState)
    // Maintenance outranks the owner's announcement; an announcement can be put away for this visit.
    const he = language === 'he'
    const restLine = rest.banner ? restBanner(rest, language) : null
    const banner: LobbyBanner | null = serverConfig.maintenance
      ? { id: 'maintenance', style: 'important', he: serverConfig.maintenance.he || 'TOUCH בתחזוקה קצרה. המשחק מול המחשב פתוח.', en: serverConfig.maintenance.en || 'TOUCH is under short maintenance. Play against the computer meanwhile.' }
      : restLine && hiddenBanner !== 'rest-' + rest.next.start ? { id: 'rest-' + rest.next.start, style: 'event', he: restLine.he, en: restLine.en }
      : serverConfig.banner && serverConfig.banner.id !== hiddenBanner ? serverConfig.banner : null
    const bannerEvent = banner?.event && featureOpen('events') ? banner.event : undefined
    const notice = (roomsEnabled || banner?.id.startsWith('rest-')) && banner && (he ? banner.he : banner.en) ? <div className={'lobby-banner ' + banner.style + (banner.id.startsWith('rest-') ? ' rest' : '')} role="status">
      {banner.id.startsWith('rest-') && <Candles size={30} />}
      <span>{he ? banner.he : banner.en}</span>
      {bannerEvent && <button className="lobby-banner-go" onClick={()=>go(()=>{history.replaceState(null, '', '#event=' + bannerEvent);setEventId(bannerEvent)}, 'push')}>{t('Open')}</button>}
      {banner.id !== 'maintenance' && <button aria-label={t('Dismiss')} onClick={()=>{ try { sessionStorage.setItem('touch-banner-hidden', banner.id) } catch { /* optional */ } setHiddenBanner(banner.id) }}>×</button>}
    </div> : null
    const features = { daily: !roomsEnabled || serverConfig.features.daily, events: roomsEnabled && featureOpen('events'),
      tournaments: roomsEnabled && featureOpen('tournaments'), watch: roomsEnabled && featureOpen('watch') }
    const openEvent = (id: string) => go(()=>{history.replaceState(null, '', '#event=' + id);setEventId(id)}, 'push')
    const openMonthly = () => go(()=>{history.replaceState(null, '', '#monthly');setMonthly(true)}, 'push')
    const openSkins = (item?: string) => go(()=>{ setWalletOpen(false); setSkinsFocus(item); showTab('skins') }, 'open')
    const pages: Record<Exclude<LobbyTab, 'play'>, [string, string]> = { club: ['Club', 'PLAY TOGETHER'], skins: ['My collection', 'YOUR TABLE'], progress: ['Progress', 'YOUR GAME'], store: ['Store', 'OFFERS FOR YOUR TABLE'], rewards: ['Rewards', 'COME BACK EVERY DAY'] }
    return (
      <main className={'lobby entry-lobby lobby-slides tab-' + tab + (firstEntry.current ? (entryReady ? ' entry-first' : ' entry-wait') : '')} dir={language==='he'?'rtl':'ltr'}>
        <Symbols />
        {firstEntry.current && <div className="entry-wordmark" aria-hidden="true"><b>{'♠  T O U C H'}</b>{inAndroidApp && <small>PREPARING YOUR TABLE</small>}</div>}
        <header className="entry-topbar"><div className="entry-brand"><span>♠</span> TOUCH</div><div>
          {roomsEnabled && <WalletChip language={language} open={()=>go(()=>setWalletOpen(true), 'open')} />}
          {(() => { const claim = (rewardsToday ? waiting(rewardsToday) : 0) + (packs.opening ? 0 : packs.packs.length)
            return <button className={'entry-icon entry-rewards' + (tab === 'rewards' ? ' is-open' : '')} aria-current={tab === 'rewards' ? 'page' : undefined}
              aria-label={t("Today's rewards") + (claim ? ` · ${claim} ${t('to claim')}` : '')} onClick={()=>go(()=>{ setSkinsFocus(undefined); setStoreFocus(undefined); showTab('rewards') }, 'open')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{REWARDS_ICON}</svg>{claim > 0 && <i className="entry-dot" aria-hidden="true" />}</button> })()}
          <button className="entry-icon" aria-label={t('Settings')} onClick={()=>go(()=>setLobbySettings(true), 'open')}>⚙</button></div></header>
        {packs.opening && <PackOpening key={packs.opening.id} pack={packs.opening} language={language} equip={equip} equipped={equipped} />}
        <div className="lobby-viewport" ref={strip.viewportRef}><div className="lobby-strip" ref={strip.stripRef}>
          {LOBBY_SCREENS.map(id => {
            const here = id === tab, made = built.has(id)
            return <div key={id} data-screen={id} className={'lobby-screen screen-' + id} aria-hidden={here ? undefined : true} inert={!here}>
              {!made ? null : id === 'play' ? <>
          {offerIntro && !saved && !lastRoom && firstEntry.current ? (
            <section className="learn-welcome" aria-labelledby="welcome-title">
              <h1 id="welcome-title">{t(resumeStep === undefined ? 'Welcome to TOUCH' : 'Continue learning')}</h1>
              <p>{resumeStep === undefined ? t('Clear your cards first. Catch a missed move.') :
                t('Lesson') + ' ' + (resumeStep + 1) + ' / ' + lessons.length + ' · ' + t(lessons[resumeStep].title)}</p>
              <button className="gold" onClick={() => go(() => setTutorial(true), 'push')}>
                {t(resumeStep === undefined ? 'Start guided play' : 'Resume lesson')}</button>
              <button className="welcome-skip" onClick={() => { rememberLesson(); introSeen(); setOfferIntro(false) }}>
                {t('Skip for now')}</button>
            </section>
          ) : <div aria-hidden="true" />}
          {saved ? <div className="entry-chip"><button onClick={()=>go(()=>{ if (!saved.daily && !saved.learner) setDifficulty(saved.difficulty); startGame({ state: saved.state, elapsed: saved.elapsed, seed: saved.daily ? dailySeed(saved.daily) : undefined }, saved.daily, saved.learner ? { coaching: !!saved.coaching } : undefined) }, 'table')}><i className="resume-hand" aria-hidden="true"><Back player={0}/><b>A<small>♥</small></b></i><span>{t('Continue your game')}</span></button><button aria-label={t('Dismiss')} onClick={()=>{clearSaved();setSaved(undefined)}}>×</button></div>
            : roomsEnabled && lastRoom ? <div className="entry-chip"><button onClick={()=>go(()=>{location.hash='room='+lastRoom;setOnline(true)}, 'push')}><i className="resume-hand" aria-hidden="true"><Back player={0}/><b>A<small>♥</small></b></i><span>{t('Continue your table')}</span></button><button aria-label={t('Dismiss')} onClick={()=>{try{localStorage.removeItem('touch-last-room')}catch{/* optional */};setLastRoom(null)}}>×</button></div>
            : null}
          {features.daily && <button className={`daily-medal${dailyDone ? ' done' : ''}`} onClick={()=>go(()=>setBoardOpen(true), 'open')} aria-label={`${t('Daily deal')} · ${t(dailyDone ? 'Completed' : 'Available')}${dailyStreak ? ` · ${t('Day streak')} ${dailyStreak}` : ''}`}>
            <span className="daily-medal-face daily-ring-face" aria-hidden="true"><DailyRing done={streakCycle(dailyState).done} /></span>
            <small className="daily-ring-label" aria-hidden="true">{t('Daily')}</small>
          </button>}
          {features.events && featureOpen('medallion') && <EventMedallion language={language} open={openEvent} empty={<MonthlyCoin language={language} open={openMonthly} />} />}
          {/* Actions by weight (owner's choice): the way in as a wide gold button, playing a friend as a second button,
              then the computer and, quietest, the lessons as small round buttons. */}
          <section className={'entry-actions' + (roomsEnabled ? ' with-rooms' : '')}>
            {notice}
            <p className="entry-tagline"><span aria-hidden="true">♠</span>{t('ONE TABLE · EVERY MOVE MATTERS')}</p>
            <GoalLine language={language} className="entry-goal" open={id=>go(()=>{ setStoreFocus(id); showTab('store') }, 'open')} />
            {roomsEnabled && featureOpen('matchmaking') ? <RoundAction primary icon="search" className="entry-primary pill" label={t('Find a player')} onClick={()=>go(findPlayer, 'push')} />
              : <RoundAction primary icon="cards" className="entry-primary pill" label={t('Play now')} onClick={()=>go(()=>setComputerSetup(true), 'open')} />}
            {roomsEnabled && !serverConfig.maintenance && !rest.onlineClosed && <RoundAction icon="friend" className="entry-friend pill" label={t('With a friend')} aria-label={t('Play with a friend')} onClick={()=>go(()=>setOnline(true), 'push')} />}
            {roomsEnabled && <RoundAction icon="computer" className="entry-computer minor" label={t('Computer')} aria-label={t('Play against the computer')} onClick={()=>go(()=>setComputerSetup(true), 'open')} />}
            <RoundAction icon="book" className="entry-learn minor" label={t('Learn')} aria-label={t('Learn to play')} onClick={()=>go(()=>setIntro(true), 'push')}>
              {newPlayer && <span className="entry-new">{t('NEW? START HERE')}</span>}</RoundAction>
          </section>
              </> : <section className="lobby-page" aria-labelledby={here ? 'lobby-page-title' : undefined}>
                <div className="lobby-page-head"><small>{t(pages[id][1])}</small><h1 id={here ? 'lobby-page-title' : undefined}>{t(pages[id][0])}</h1></div>
                {id === 'club' && <ClubPage language={language} features={features} openDaily={()=>go(()=>setBoardOpen(true), 'open')} openEvent={openEvent}
                  openTournament={()=>go(()=>setCupSheet(true), 'open')} watch={id=>go(()=>{ history.replaceState(null, '', '#watch=' + id); setWatching(id) }, 'push')} />}
                {id === 'skins' && <Collection key={skinsFocus ?? 'all'} language={language} equipped={equipped} equip={equip} focus={skinsFocus} away={!here} openStore={id=>go(()=>{ setStoreFocus(id); showTab('store') }, 'open')} />}
                {id === 'progress' && <ProgressPage language={language} online={roomsEnabled} openItem={id=>openSkins(id)} />}
                {id === 'store' && <StorePage key={storeFocus ?? 'all'} language={language} equipped={equipped} equip={equip} online={roomsEnabled} focus={storeFocus} away={!here} play={()=>go(()=>showTab('play'), 'open')} />}
                {id === 'rewards' && <RewardsPage language={language} site={NEW_SITE} today={rewardsToday} change={setRewardsToday} packs={packs.opening ? 0 : packs.packs.length} />}
              </section>}
            </div>
          })}
        </div></div>
        <nav className="lobby-nav" aria-label={t('Main')} ref={strip.navRef}>
          {/* The chosen tab's setting, which travels with the gold pill: a recessed well, and a low dome in the bar's gold line. */}
          <svg className="nav-defs" aria-hidden="true" focusable="false"><defs>
            <linearGradient id="nav-gold" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stopColor="#f7e3ad" /><stop offset=".5" stopColor="#dcb971" /><stop offset="1" stopColor="#a87b3b" /></linearGradient>
            <linearGradient id="nav-gold-dim" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stopColor="#d6bd86" /><stop offset="1" stopColor="#8d6630" /></linearGradient>
          </defs></svg>
          <span className="nav-well" aria-hidden="true" />
          <svg className="nav-edge" aria-hidden="true" focusable="false">
            <defs><linearGradient id="nav-edge-line" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8c8a74" stopOpacity="0" /><stop offset=".12" stopColor="#8c8a74" stopOpacity=".65" />
              <stop offset=".38" stopColor="#cfc4a8" /><stop offset=".5" stopColor="#e2d7bb" /><stop offset=".62" stopColor="#cfc4a8" /><stop offset=".88" stopColor="#8c8a74" stopOpacity=".65" /><stop offset="1" stopColor="#8c8a74" stopOpacity="0" /></linearGradient></defs>
            <rect x="0" y="9" width="100%" height="1" fill="url(#nav-edge-line)" />
          </svg>
          <svg className="nav-hump" viewBox="0 0 76 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="M0 9.5C16 9.5 21 1.5 38 1.5S60 9.5 76 9.5V12H0Z" fill="#2b3f3b" />
            <path d="M0 9.5C16 9.5 21 1.5 38 1.5S60 9.5 76 9.5" fill="none" stroke="#e2d7bb" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="nav-pill" aria-hidden="true" />
          {(['club', 'skins', 'play', 'progress', 'store'] as const).map(id => {
            const label = NAV_LABELS[id], badge = id === 'progress' ? unseen : 0
            const name = t(label) + (badge ? ` (${badge})` : '')
            // The chosen tab widens; the gold pill, its well and the bar's dome travel to it and open there.
            return <button key={id} data-tab={id} className={(id === 'play' ? 'nav-play' : '') + (strip.lit === id ? ' is-lit' : '') || undefined} aria-label={name}
              aria-current={tab === id ? 'page' : undefined} onClick={()=>go(()=>{ setSkinsFocus(undefined); setStoreFocus(undefined); showTab(id) }, 'open')}>
              <span className="nav-face" data-pill-target><span className="nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true">{NAV_ICONS[id]}</svg>
                {badge > 0 && <b className="nav-badge" aria-hidden="true">{badge}</b>}</span>
              <span className="nav-label" aria-hidden="true">{t(label)}</span></span></button>
          })}
        </nav>
        {walletOpen && <WalletSheet language={language} close={()=>go(()=>setWalletOpen(false), 'close')} browse={()=>go(()=>{ setWalletOpen(false); setStoreFocus(undefined); showTab('store') }, 'open')} />}
        {(!firstEntry.current || entryReady) && <DeckReveal language={language} equip={setCardBack} />}
        {wallet.gift && !giftLater && !packs.opening && !walletOpen && (!firstEntry.current || entryReady) &&
          <GiftSheet language={language} face={equipped.face} owned={wallet.owned} close={()=>go(()=>setGiftLater(true), 'close')} />}
        {cupSheet && <TournamentSheet language={language} close={()=>go(()=>setCupSheet(false), 'close')}
          open={id=>go(()=>{ setCupSheet(false); history.replaceState(null, '', '#tournament=' + id); setCup(id) }, 'push')} />}
        {boardOpen && <DailyBoard language={language} date={today()} streak={dailyStreak} close={()=>go(()=>setBoardOpen(false), 'close')} play={()=>go(()=>{setBoardOpen(false);startGame({ seed: dailySeed(today()) }, today())}, 'table')} />}
        {computerSetup && <div className="settings-backdrop" onClick={()=>go(()=>setComputerSetup(false), 'close')}><section className="settings-sheet computer-setup" role="dialog" aria-modal="true" aria-labelledby="computer-setup-title" onClick={e=>e.stopPropagation()}>
          <div className="settings-sheet-heading"><div><small>{t('NEW GAME')}</small><h2 id="computer-setup-title">{t('Play the computer')}</h2></div><button aria-label={t('Close dialog')} onClick={()=>go(()=>setComputerSetup(false), 'close')}>×</button></div>
          <ComputerOptions language={language} difficulty={difficulty} setDifficulty={setDifficulty} speed={speed} setSpeed={setSpeed} highlightLastMove={highlightLastMove} setHighlightLastMove={setHighlightLastMove} />
          <small className="preference-note">{t('The difficulty stays fixed for the whole game.')}</small>
          <button className="settings-done gold" autoFocus onClick={()=>go(()=>{ setComputerSetup(false); startGame({}) }, 'table')}>{t('Start game')}</button>
        </section></div>}
        {lobbySettings && <div className="settings-backdrop" onClick={()=>go(()=>setLobbySettings(false), 'close')}><section className="settings-sheet settings-main" role="dialog" aria-modal="true" aria-labelledby="entry-settings-title" onClick={e=>e.stopPropagation()}>
          <div className="settings-sheet-heading"><div><small>{t('SAVED AUTOMATICALLY')}</small><h2 id="entry-settings-title">{t('Settings')}</h2></div><button aria-label={t('Close dialog')} onClick={()=>go(()=>setLobbySettings(false), 'close')}>×</button></div>
          {settingsPanel()}
        </section></div>}
      </main>
    )
  }
  return (
    <main
      className={'room orientation-' + orientation + ' ' + roomTable + (proof ? ' proving' : '')}
      onTouchStartCapture={startTap}
      onTouchMoveCapture={trackTap}
      onTouchEndCapture={endTap}
      onTouchCancelCapture={() => {
        tap.current = null
      }}
    >
      <Symbols />
      <header>
        <div className="brand">
          <span aria-hidden="true">♠</span> TOUCH
        </div>
        <div className="mode">
          {mode === 'local' ? t('Local two-player') : practice ? t('Practice') + ' · ' + t(difficulty[0].toUpperCase() + difficulty.slice(1)) : daily ? t('Daily deal') + ' · ' + t('Expert') : t('Computer') + ' · ' + (language==='he'?t(settings.current.difficulty[0].toUpperCase()+settings.current.difficulty.slice(1)):settings.current.difficulty)} <small className="build-version" aria-label={'Version ' + __APP_VERSION__}>{__APP_VERSION__}</small>
        </div>
        {daily && view && <DailyClock language={language} date={daily} clock={gameClock.current} running={clockRunning} />}
        <nav>
          {/* One tap to leave a computer game: the exit asks once, like the menu's Leave game. */}
          {mode === 'computer' && <button className="table-leave" aria-label={t('Leave game')} title={t('Leave game')} onClick={() => go(() => setModal('leave'), 'open')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>}
          {/* The same round settings icon as the lobby, always in view at the end of the header. */}
          <button className="table-menu" aria-haspopup="dialog" aria-label={t('Table menu')} onClick={() => go(() => setModal('controls'), 'open')}><span aria-hidden="true">⚙</span></button>
        </nav>
      </header>
      {matching && practice && <PracticeSearch language={language} search={quick.search} lastOpponent={quick.lastOpponent}
        answer={accept => void quick.answer(accept)} cancel={() => { quick.cancel(); setMatching(false) }} again={quick.again} />}
      {view && reply && (
        <>
          {view.end && !celebrating ? (
            <section className="result">
              <div className="big-spade">♠</div>
              <h1>
                {view.end.kind === 'win'
                  ? t(view.end.player === 0 ? 'You win' : 'Partner wins')
                  : view.end.kind === 'draw'
                    ? t('Round drawn')
                    : t('Starting tie unresolved')}
              </h1>
              {daily && <p className="result-time"><small>{t('Your time')}</small>{clock(Math.max(0, Math.round(finalMs / 1000)))}</p>}
              <p>
                {Math.max(0, Math.round(finalMs / 1000))} {t("seconds ·")}{' '}
                {view.history.filter((e) => e.kind === 'action').length} {t("actions")}
              </p>
              {highlights && <div className="result-highlights">
                {highlights.newBest && <span className="result-badge">{t('New personal best')}</span>}
                {highlights.streak > 1 && <span className="result-badge">{highlights.streak} {t('wins in a row')}</span>}
                {!!dailyRank && <span className="result-badge">#{dailyRank} {t('today')}</span>}
                {!!highlights.dailyStreak && <span className="result-badge">{t('Daily streak')}: {highlights.dailyStreak}</span>}
                {earnedCoins > 0 && <span className="result-badge coin-badge"><Coin />+{earnedCoins} {t('coins')}</span>}
                <GoalLine language={language} gained={earnedCoins} className="result-goal" />
                {newAchievements.map(id => {
                  const a = achievements.find(item => item.id === id)!
                  return <span key={id} className="result-badge achievement-badge">★ {t('New achievement!')} {t(a.title)}{rewards(a).map(u => <span key={u.value}> · 🎁 {t(u.label)}</span>)}</span>
                })}
                {!daily && highlights.record.played > 0 && <small>{t(settings.current.difficulty[0].toUpperCase() + settings.current.difficulty.slice(1))}: {highlights.record.wins} {t('wins in')} {highlights.record.played} {t('games')}</small>}
              </div>}
              {/* After the assisted game a rematch is ordinary play at the saved difficulty. */}
              <button className="gold" onClick={() => go(() => { setLearner(false); setCoaching(false); restart() }, 'table')}>
                {t("Rematch")}
              </button>
              <button onClick={() => go(leaveGame, 'back')}>{t("Menu")}</button>
              {mode === 'computer' && (daily || (view.end.kind === 'win' && view.end.player === 0)) &&
                <button className="result-share" onClick={() => shareResult(view.end!)}>{t(shared ? 'Copied' : 'Share')}</button>}
              {daily && <button className="result-share" onClick={() => go(() => setBoardOpen(true), 'open')}>{t('Leaderboard')}</button>}
              {daily && boardOpen && <DailyBoard language={language} date={daily} streak={liveStreak(loadDaily())} close={() => go(() => setBoardOpen(false), 'close')} />}
            </section>
          ) : (
            <>
              <Board highlightLastMove={highlightLastMove} language={language} key={round} view={view} send={send} onDealing={onDealing} busy={busy || celebrating || (!!computerTurn && !proof) || !!computerProof} celebrate={celebrating} notes={mode === 'computer' ? [undefined, t(settings.current.difficulty[0].toUpperCase() + settings.current.difficulty.slice(1))] : undefined}
                guide={mode === 'computer' && !daily} hint={story?.next ?? (hint?.pass ? undefined : hint)} />
              {coaching && mode === 'computer' && !daily && !view.end && (settings.current.difficulty === 'easy' || settings.current.difficulty === 'normal') && <Coach language={language} message={busy || thinking ? '' : reply.message}
                ready={!busy && !thinking && !dealingNow && !celebrating && !computerTurn && !proof && view.position.active === 0}
                preDraw={view.phase === 'preDraw'} challenged={!!computerProof} tick={reply}
                actions={view.history.filter(entry => entry.kind === 'action' && entry.actor === 0).length}
                showMove={askHint} stop={stopCoaching} />}
              <TableToast tick={reply} text={busy || thinking ? undefined : playerRejections.has(reply.message) ? t(reply.message)
                : reply.message.startsWith('Incorrect TOUCH') ? t('Wrong calls left') + ': ' + (3 - view.wrongCalls[mode === 'computer' ? 0 : view.challenger]) : undefined} />
              {!proof && !busy && <RulingWhy language={language} history={view.history} names={mode === 'computer' ? [t('You'), t('Computer')] : [t('Me'), t('Opponent')]} />}
              <footer dir={language==="he"?"rtl":"ltr"} className={proof ? 'proof' : ''}>
                <div className={'status' + (!proof ? ' turn-announcement' : '')} role="status">
                  {story && !busy && !reply.message ? <div className="proof-story">
                    <strong>{t('The computer called TOUCH')}</strong>
                    {story.disputed && <p className="proof-disputed">{t('Before your move')}: <b>{story.disputed}</b></p>}
                    {story.goal !== undefined && <p className="proof-goal"><b>{nameOf(story.goal, language)}</b> {t('could reach a foundation in')} <b>{story.total}</b> {t(story.total === 1 ? 'move' : 'moves')}.</p>}
                    <p className="proof-step">{story.line}</p>
                  </div> : <>
                  <strong>
                    {proof ? (language==='he'?'הוכחת TOUCH · ':'TOUCH proof · ') + t(seats[proof.challenger]) : t(view.position.active === 0 ? 'Your turn' : 'Partner’s turn')}
                  </strong>
                  <small>
                    {busy || thinking
                      ? t('Checking…')
                      : t(reply.message) ||
                        (proof
                          ? computerProof
                            ? proof.moves.length
                              ? `${t("Move")} ${proof.moves.length}: ${describeSlot(proof.moves[proof.moves.length - 1].from,t)} → ${describeSlot(proof.moves[proof.moves.length - 1].to,t)}${proof.closed ? ' · '+t('Review before continuing.') : ''}`
                              : t('Inspect the disputed position, then advance each proof move.')
                            : proof.closed
                            ? t('Submit or reset this demonstration.')
                            : proof.moves.length
                              ? language==='he' ? `מהלכים בהוכחה: ${proof.moves.length} · אפשר להמשיך או להגיש.` : proof.moves.length +
                                ' proof move' +
                                (proof.moves.length === 1 ? '' : 's') +
                                ' · Continue or submit.'
                              : t('Demonstrate your route, then submit.')
                          : computerTurn
                            ? t('The computer is playing…')
                          : view.phase === 'drawn'
                            ? t('Place the drawn card, or flick it up to discard.')
                            : t('Select a card or draw from your stock.'))}
                  </small></>}
                </div>
                <div className="controls">
                  {stalled && (
                    <button disabled={busy || thinking || actionBudget.current >= MAX_SEARCH_BUDGET}
                      onClick={() => retryPlan.current?.()}>
                      {actionBudget.current >= MAX_SEARCH_BUDGET
                        ? t('Search limit reached')
                        : reply.message.includes('TOUCH') ? t('Retry TOUCH search') : t('Retry computer search')}
                    </button>
                  )}
                  {reply.unknown && last.current && !stalled && (
                    <button
                      disabled={busy || !!computerProof || last.current.budget >= MAX_SEARCH_BUDGET}
                      onClick={() => {
                        const attempt = last.current!
                        send(attempt.command, Math.min(MAX_SEARCH_BUDGET, attempt.budget * 2))
                      }}
                    >
                      {last.current.budget >= MAX_SEARCH_BUDGET ? t('Search limit reached') : t('Retry search')}
                    </button>
                  )}
                  {computerProof ? (
                    <>
                      <button disabled={busy || stalled} onClick={() => proofStep('replay')}>{t("Replay proof")}</button>
                      <button className="gold" disabled={busy || stalled} onClick={() => proofStep('advance')}>
                        {proof.closed ? t('Accept and continue') : t('Next proof move')}
                      </button>
                    </>
                  ) : proof ? (
                    <>
                      <label className="baseline">
                        {t("Before move")}{' '}
                        <select
                          aria-label={t("Disputed move")}
                          value={proof.baseline}
                          disabled={busy}
                          onChange={(e) => send({ kind: 'call', baseline: Number(e.target.value) })}
                        >
                          {view.decisions.map((d) => (
                            <option key={d.index} value={d.index}>
                              {d.index + 1} · {describe(d.action,t)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button disabled={busy || !!computerProof} onClick={() => send({ kind: 'call', baseline: proof.baseline })}>
                        {t("Reset proof")}
                      </button>
                      <button className="gold" disabled={busy || !!computerProof} onClick={() => send({ kind: 'finish' })}>
                        {t("Submit proof")}
                      </button>
                    </>
                  ) : (
                    <>
                      {view.phase === 'drawn' ? (
                        <button
                          disabled={busy || !!computerTurn}
                          onClick={() => send({ kind: 'play', action: { kind: 'discard' } })}
                        >
                          {t("Discard")}
                        </button>
                      ) : (
                        view.position.players[view.position.active].stockCount +
                          view.position.players[view.position.active].wasteCount ===
                          0 && (
                          <button className={hint?.pass ? 'hint-source' : undefined} disabled={busy || !!computerTurn} onClick={() => send({ kind: 'play', action: { kind: 'pass' } })}>
                            {t("Pass turn")}
                          </button>
                        )
                      )}
                      {mode === 'computer' && !daily && settings.current.difficulty === 'easy' && view.phase === 'preDraw' && view.position.active === 0 && (
                        <button className="undo-button" disabled={busy || !reply.canUndo || !!computerTurn} onClick={undo}>
                          {t('Undo')}
                        </button>
                      )}
                      {mode === 'computer' && !daily && (settings.current.difficulty === 'easy' || settings.current.difficulty === 'normal') && (
                        <button className="hint-button" disabled={busy || thinking || !!computerTurn || !!view.end || dealingNow} onClick={askHint}>
                          {t('Hint')}
                        </button>
                      )}
                      <button
                        className="gold touch"
                        disabled={busy || view.wrongCalls[view.challenger] >= 3 || (mode === 'computer' && view.challenger !== 0)}
                        onClick={() => send({ kind: 'call' })}
                        title={t('Wrong calls left') + ': ' + (3 - view.wrongCalls[view.challenger])}
                      >
                        <TouchCalls left={3 - view.wrongCalls[view.challenger]} />
                        {t("Call TOUCH")}
                      </button>
                    </>
                  )}
                </div>
              </footer>
            </>
          )}
        </>
      )}
      <dialog className={`game-dialog${modal ? ` game-dialog-${modal}` : ''}`} dir={language==="he"?"rtl":"ltr"} ref={dialog} onCancel={e => { e.preventDefault(); go(() => setModal(undefined), 'close') }} aria-labelledby="dialog-title">
        <div className="dialog-heading">
          <div>
            <p className="dialog-kicker">
              {modal === 'customize' ? t('Your skins') : modal === 'rules' ? t('How to play') : mode === 'computer' ? `${t('Computer')} · ${t(settings.current.difficulty[0].toUpperCase() + settings.current.difficulty.slice(1))}` : t('Round options')}
            </p>
            <h2 id="dialog-title">
              {modal === 'rules' ? t('Table rules') : modal === 'restart' ? t('Restart this round?') : modal === 'leave' ? t('Leave the table?') : modal === 'customize' ? t('Customize table') : t('Table menu')}
            </h2>
          </div>
          <button className="dialog-close" type="button" aria-label={t("Close dialog")} onClick={() => go(() => setModal(undefined), 'close')}>
            ×
          </button>
        </div>
        {modal === 'rules' ? (
          rules.map(([title, body]) => (
            <section key={title}>
              <h3>{t(title)}</h3>
              <p>{t(body)}</p>
            </section>
          ))
        ) : modal === 'restart' ? (
          <p>{t("A new deal will replace this round.")}</p>
        ) : modal === 'leave' ? (
          <p>{t("You go back to the lobby. A game against the computer can be continued from there.")}</p>
        ) : modal === 'customize' ? (
          <Skins language={language} equipped={equipped} equip={equip} ownedOnly online={roomsEnabled} />
        ) : modal === 'controls' ? (
          <div className="table-menu-body">
            <button className="menu-resume gold" onClick={() => go(() => setModal(undefined), 'close')}>{t('Resume game')}</button>
            <div className="settings-list table-menu-list">
              <TablePreferenceRows {...tablePreferences} />
              {mode === 'computer' && <ComputerOptions language={language} speed={speed} setSpeed={setSpeed} highlightLastMove={highlightLastMove} setHighlightLastMove={setHighlightLastMove} />}
            </div>
            <div className="menu-options">
              <button onClick={() => go(() => setModal('customize'), 'open')}>{t("Customize table")}</button>
              <button onClick={() => go(() => setModal('rules'), 'open')}>{t("Rules")}</button>
              <button onClick={() => go(() => setModal('restart'), 'open')}>{t("Restart game")}</button>
              {mode === 'computer' && <button onClick={() => go(() => setModal('leave'), 'open')}>{t("Leave game")}</button>}
            </div>
          </div>
        ) : null}
        {modal !== 'controls' && <div className="controls">
          <button onClick={() => go(() => setModal(modal === 'customize' || modal === 'rules' ? 'controls' : undefined), 'close')}>{modal === 'restart' || modal === 'leave' ? t('Cancel') : t('Back')}</button>
          {modal === 'rules' && <button className="gold" onClick={() => go(() => { setModal(undefined); setTutorial(true) }, 'push')}>{t('Guided tutorial')}</button>}
          {modal === 'restart' && <button className="gold" onClick={() => go(restart, 'table')}>{t('Restart round')}</button>}
          {modal === 'leave' && <button className="gold" onClick={() => go(leaveGame, 'back')}>{t('Leave game')}</button>}
        </div>}
      </dialog>
    </main>
  )
}
