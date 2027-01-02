import type { Activity } from '../../../server/admin'
import type { AdminEventView, EventOptions, EventView, Series } from '../../../server/events'
import type { Profile } from '../../../server/matchmaking'
import type { SettingsState } from '../../../server/settings'
import type { TournamentView } from '../../../server/tournaments'

export type { Activity, AdminEventView, EventOptions, EventView, Series, SettingsState, TournamentView, Profile }
export type EventRow = EventView & { options: EventOptions; champion?: Profile & { bot: boolean }; humans?: number }
export type UsageDay = { day: string; active: number; fresh: number; returning: number; games: Partial<Record<string, number>> }
export type Overview = {
  server: { version: string; started: number; now: number; store: string; storeFailing: boolean }
  rooms: { tables: number; rated: number; events: number; searching: number }
  next: EventView | null; settings: SettingsState; feed: Activity[]
  usage: { online: number; days: UsageDay[]; sameHour?: SameHour } | null
}
/** Today until now, and the same weekday last week until the same time (null while last week's rows have no time). */
export type SameHour = { until: number; today: { active: number; fresh: number }; lastWeek: { active: number; fresh: number } | null }
export type { ErrorReport } from '../../../server/clientErrors'
export type LiveEvent = EventView & { options: EventOptions; tournament: TournamentView }
export type { Block, Scope } from '../../../server/moderation'
import type { Block } from '../../../server/moderation'
import type { Tier } from '../../../server/ratings'
type Rating = { name: string; tag: string; rating: number; games: number; wins: number; losses: number; draws: number; tier: Tier | null }
export type PlayerRow = { digest: string; name?: string; tag?: string; rating?: number; games?: number; tier?: Tier | null; platform?: string; lang?: string; lastDay?: string; lastSeen?: number; online?: boolean; blocked?: boolean; account?: boolean }
export type PlayerCard = {
  digest: string
  device: { name?: string; tag?: string; firstDay?: string; lastDay?: string; days: number; platform?: string; lang?: string; version?: string; lastSeen?: number; online: boolean } | null
  rating: (Rating & { rank: number }) | null
  block: Block | null; forcedName: string | null
  /** The player saved their progress with Google (no email or name from Google is kept). */
  account?: boolean
  events: { id: string; theme: string; title?: string; starts: number; status: string; champion: boolean }[]
  /** Null until the device first opened its wallet. */
  wallet: { coins: number; ace?: number; champion?: number; wins?: number; earned: number; spent: number; created: number; owned: { item: string; how: string; at: number }[]
    recent: { reason: string; ref: string; delta: number; at: number; note?: string; currency?: 'ace' | 'champion' }[] } | null
}
export type Players = { top: (Rating & { digest: string; account?: boolean })[]; recent: PlayerRow[]; blocked: (Block & { digest: string })[] }
export type GameRow = { day: string; kind: string; level: string; result: string; n: number; ms: number; calls: number }
export type Stats = {
  range: number; today: string; online: number
  days: { day: string; active: number; fresh: number; returning: number }[]
  heat: number[][]
  retention: Record<'d1' | 'd7' | 'd30', { cohort: number; back: number }>
  cohorts: { day: string; n: number; d1: number; d7: number; d30: number }[]
  games: GameRow[]
  audience: Record<'platforms' | 'languages' | 'versions', { key: string; n: number }[]>
  ratings: { total: number; tiers: Record<'A' | 'B' | 'C' | 'D' | 'new', number>; buckets: { from: number; n: number }[] } | null
  events: { id: string; theme: string; title?: string; starts: number; size: number; status: string; cancelled?: string; registered: number; humans?: number }[]
  coins: { days: { day: string; earned: number; spent: number; sold: number }[]; sources: { reason: string; coins: number; count: number }[]
    items: { item: string; count: number }[]; wallets: number; balance: number } | null
}
