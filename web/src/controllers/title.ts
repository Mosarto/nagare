import {
  allEpisodes,
  continueTarget,
  episodeCode,
  episodeRanges,
  firstEpisode,
  hasPlayers,
  locateEpisode,
  neighbourEpisodes,
  RANGE_SIZE,
  rangeIndexOf,
  rangeLabel,
  titleKind,
} from '../logic/title'
import type { Episode, Title, TitleKind } from '../models/content'

export interface TitleView {
  kind: TitleKind
  episodes: Episode[]
  first: Episode | null
  playable: boolean
}

export const describeTitle = (title: Title): TitleView => ({
  kind: titleKind(title),
  episodes: allEpisodes(title),
  first: firstEpisode(title),
  playable: hasPlayers(title),
})

export const findNeighbours = neighbourEpisodes
export const findEpisode = locateEpisode
export const findContinueTarget = continueTarget
export const splitEpisodes = episodeRanges
export const rangeOfIndex = rangeIndexOf
export const describeRange = rangeLabel
export const describeEpisode = episodeCode
export const EPISODE_RANGE_SIZE = RANGE_SIZE
