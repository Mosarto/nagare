import type {
  CardContract,
  EpisodeContract,
  HomeContract,
  PageContract,
  SearchContract,
  TitleContract,
} from '../contract/in/catalog'
import type { Card, CardShape, Episode, Home, Page, SearchResult, Title } from '../models/content'
import {
  type Audio,
  audioOfTag,
  type ContentFormat,
  deshout,
  episodeCaption,
  episodeHeading,
  episodeName,
  formatOf,
  genreLabel,
  isDateTag,
  isEpisodeArt,
  parseEpisodeCaption,
  parseEpisodeTitle,
  qualityText,
  scoreText,
  seasonName,
  sectionLabel,
  splitAudio,
  usableName,
} from '../models/text'

const cleanText = (value: string | null): string | null => usableName(value)

const NEUTRAL_NAME = 'Título'

const shapeOf = (image: string | null): CardShape => (isEpisodeArt(image) ? 'wide' : 'poster')

function cardParts(card: CardContract, format: ContentFormat | null) {
  const tags: string[] = []
  let audio: Audio | null = null
  let quality: string | null = null
  let score: string | null = null
  for (const raw of card.tags) {
    const tag = raw.trim()
    const spoken = audioOfTag(tag)
    if (spoken) audio = spoken
    else if (qualityText(tag)) quality = qualityText(tag)
    else if (scoreText(tag)) score = scoreText(tag)
    else if (isDateTag(tag)) tags.push(tag)
  }
  const named = splitAudio(card.title ?? '')
  const episode = parseEpisodeCaption(card.subtitle ?? '')
  const label = cleanText(card.subtitle)
  const subtitle = episode ? episodeCaption(episode.season, episode.number) : label ? genreLabel(label) : null
  return {
    id: card.id,
    shape: shapeOf(card.image),
    title: cleanText(named.title),
    subtitle,
    image: card.image,
    tags: quality && tags.length === 0 ? [quality] : tags,
    audio: audio ?? named.audio,
    format,
    quality,
    score,
  }
}

export const contractToCard = (card: CardContract, format: ContentFormat | null = null): Card =>
  cardParts(card, format)

export function contractToHome(contract: HomeContract): Home {
  const cards = new Map(contract.sections.flatMap((section) => section.items).map((card) => [card.id, card]))
  return {
    provider: contract.provider,
    slides: contract.slides.map((slide) => {
      const card = cards.get(slide.id)
      return {
        id: slide.id,
        title: cleanText(card ? splitAudio(card.title ?? '').title : null),
        subtitle: cleanText(card?.subtitle ?? null),
        image: slide.image ?? card?.image ?? null,
      }
    }),
    sections: contract.sections.map((section) => {
      const label = sectionLabel(section.title)
      const format = formatOf(label.title)
      return {
        title: label.title,
        caption: label.caption,
        ranking: label.ranking,
        format,
        items: section.items.map((card) => contractToCard(card, format)),
      }
    }),
  }
}

export const contractToSearch = (contract: SearchContract): SearchResult => ({
  provider: contract.provider,
  items: contract.items.map((hit) => {
    const named = splitAudio(hit.name)
    return {
      id: hit.id,
      name: usableName(hit.name) ?? NEUTRAL_NAME,
      image: hit.image,
      kind: hit.kind,
      title: usableName(named.title) ?? NEUTRAL_NAME,
      audio: named.audio,
      format: formatOf(hit.kind),
    }
  }),
})

export const contractToPage = (contract: PageContract): Page => ({
  provider: contract.provider,
  page: contract.page,
  lastPage: Math.max(1, contract.lastPage),
  items: contract.items.map((card) => contractToCard(card)),
})

const contractToEpisode = (episode: EpisodeContract): Episode => ({
  id: episode.id,
  title: cleanText(episode.title) ? episodeName(episode.title ?? '') : null,
  name: cleanText(episode.name) ? deshout(cleanText(episode.name) ?? '') : null,
  thumb: episode.thumb,
})

export function contractToTitle(contract: TitleContract): Title {
  const raw = cleanText(contract.title)
  const episode = raw ? parseEpisodeTitle(raw) : null
  const subtitle = cleanText(contract.subtitle)
  return {
    id: contract.id,
    provider: contract.provider,
    title: episode && raw ? episodeHeading(episode) : raw,
    subtitle: subtitle ? deshout(subtitle) : null,
    cover: contract.cover,
    synopsis: cleanText(contract.synopsis),
    info: contract.info,
    genres: contract.genres.map(genreLabel),
    seasons: contract.seasons.map((season) => ({
      name: seasonName(season.name),
      episodes: season.episodes.map(contractToEpisode),
    })),
    players: contract.players.map((player) => ({ id: player.id, name: player.name })),
    episode,
  }
}
