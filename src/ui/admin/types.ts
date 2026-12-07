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
  usage: { online: number; days: UsageDay[] } | null
}
export type LiveEvent = EventView & { options: EventOptions; tournament: TournamentView }
