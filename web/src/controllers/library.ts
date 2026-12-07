import {
  type ContinueCard,
  clockLabel,
  continueCards,
  type DayGroup,
  dayLabel,
  FavouriteOrder,
  groupByDay,
  historyItem,
  type KnownTitles,
  pickRandom,
  remainingLabel,
  SURPRISE_MIN_POOL,
  seriesIdsOf,
  sortFavourites,
  surpriseCandidates,
  surprisePageNumber,
} from '../logic/library'
import type { Card, Page, Title } from '../models/content'
import type { Favourite, HistoryEntry, Tracking } from '../models/tracking'

export type { HistoryItem } from '../logic/library'
export type { ContinueCard, DayGroup, KnownTitles }
export { FavouriteOrder, SURPRISE_MIN_POOL }

export const buildContinueCards = (tracking: Tracking, titles: KnownTitles): ContinueCard[] =>
  continueCards(tracking, titles)

export const buildHistoryItem = historyItem
export const groupHistory = (tracking: Tracking, now: number): DayGroup[] => groupByDay(tracking.history, now)
export const describeDay = dayLabel
export const describeClock = clockLabel
export const describeRemaining = remainingLabel
export const seriesToKnow = (tracking: Tracking): string[] => seriesIdsOf(tracking.history)
export const sortSaved = (tracking: Tracking, order: FavouriteOrder): Favourite[] =>
  sortFavourites(tracking.favourites, order)
export const parseOrder = (raw: unknown): FavouriteOrder =>
  raw === FavouriteOrder.Alphabetical ? FavouriteOrder.Alphabetical : FavouriteOrder.Recent

export const surprisePool = (
  pages: readonly Page[],
  home: Parameters<typeof surpriseCandidates>[1],
): Card[] => surpriseCandidates(pages, home)
export const chooseSurprise = (pool: readonly Card[], lastId: string | null, random: () => number) =>
  pickRandom(pool, lastId, random)
export const choosePageNumber = surprisePageNumber

export const dayEntryIds = (group: DayGroup): string[] => group.entries.map((entry: HistoryEntry) => entry.id)
export const titleName = (title: Title | undefined): string | null => title?.title ?? null
