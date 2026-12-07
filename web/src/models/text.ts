export const Audio = { Dubbed: 'dub', Subbed: 'sub' } as const
export type Audio = (typeof Audio)[keyof typeof Audio]

export const AUDIO_LABEL: Readonly<Record<Audio, string>> = { dub: 'Dublado', sub: 'Legendado' }
export const AUDIO_SHORT: Readonly<Record<Audio, string>> = { dub: 'DUB', sub: 'LEG' }

export const ContentFormat = { Series: 'series', Movie: 'movie' } as const
export type ContentFormat = (typeof ContentFormat)[keyof typeof ContentFormat]

export const GENRE_LABELS: Readonly<Record<string, string>> = {
  acao: 'Ação',
  aventura: 'Aventura',
  comedia: 'Comédia',
  drama: 'Drama',
  fantasia: 'Fantasia',
  'ficcao-cientifica': 'Ficção científica',
  terror: 'Terror',
  romance: 'Romance',
  misterio: 'Mistério',
  suspense: 'Suspense',
  esporte: 'Esporte',
  esportes: 'Esportes',
  musical: 'Musical',
  mecha: 'Mecha',
  magia: 'Magia',
  sobrenatural: 'Sobrenatural',
  psicologico: 'Psicológico',
  policial: 'Policial',
  historico: 'Histórico',
  militar: 'Militar',
  escolar: 'Escolar',
  ecchi: 'Ecchi',
  harem: 'Harém',
  isekai: 'Isekai',
  seinen: 'Seinen',
  shounen: 'Shounen',
  shoujo: 'Shoujo',
  josei: 'Josei',
  kodomo: 'Kodomo',
  infantil: 'Infantil',
  vampiros: 'Vampiros',
  demonios: 'Demônios',
  jogos: 'Jogos',
  super: 'Super poderes',
  'super-poder': 'Super poderes',
  'super-poderes': 'Super poderes',
  'artes-marciais': 'Artes marciais',
  'slice-of-life': 'Slice of life',
  'sci-fi': 'Sci-fi',
  'vida-escolar': 'Vida escolar',
  'ficcao-cientifica-e-fantasia': 'Ficção científica e fantasia',
  'shounen-ai': 'Shounen ai',
  yaoi: 'Yaoi',
  yuri: 'Yuri',
  samurai: 'Samurai',
  espaco: 'Espaço',
  parodia: 'Paródia',
  carros: 'Carros',
  tragedia: 'Tragédia',
  guerra: 'Guerra',
  animacao: 'Animação',
  'filme-dublado': 'Filmes dublados',
}

const ACCENTED: Readonly<Record<string, string>> = {
  ultimo: 'último',
  ultimos: 'últimos',
  ultima: 'última',
  ultimas: 'últimas',
  episodio: 'episódio',
  episodios: 'episódios',
  acao: 'ação',
  comedia: 'comédia',
  misterio: 'mistério',
  lancamento: 'lançamento',
  lancamentos: 'lançamentos',
  animacao: 'animação',
  ficcao: 'ficção',
  cientifica: 'científica',
  serie: 'série',
  series: 'séries',
  musica: 'música',
  historia: 'história',
  historico: 'histórico',
  psicologico: 'psicológico',
  proximo: 'próximo',
  proximos: 'próximos',
  voce: 'você',
  nao: 'não',
  tambem: 'também',
  catalogo: 'catálogo',
  genero: 'gênero',
  generos: 'gêneros',
  demonios: 'demônios',
  harem: 'harém',
  espaco: 'espaço',
  parodia: 'paródia',
  tragedia: 'tragédia',
  recomendacoes: 'recomendações',
  sugestoes: 'sugestões',
  avaliacao: 'avaliação',
  populares: 'populares',
}

export const fold = (text: string): string => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export const slugOf = (text: string): string =>
  fold(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export const foldName = (value: string): string =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

export const usableName = (value: string | null | undefined): string | null => value?.trim() || null

const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim()

function matchCase(source: string, replacement: string): string {
  if (source.length > 1 && source === source.toUpperCase()) return replacement.toUpperCase()
  const first = source.charAt(0)
  if (first !== first.toLowerCase()) return replacement.charAt(0).toUpperCase() + replacement.slice(1)
  return replacement
}

export const restoreAccents = (text: string): string =>
  text.replace(/\p{L}+/gu, (word) => {
    const fixed = ACCENTED[fold(word)]
    return fixed ? matchCase(word, fixed) : word
  })

export const genreLabel = (raw: string): string => {
  const text = tidy(raw)
  const known = GENRE_LABELS[slugOf(text)]
  if (known) return known
  return restoreAccents(text)
}

const AUDIO_SUFFIX = /\s*\((dublado|legendado)\)/i

export function splitAudio(source: string): { title: string; audio: Audio | null } {
  const raw = tidy(source)
  const found = AUDIO_SUFFIX.exec(raw)
  if (!found) return { title: raw, audio: null }
  return {
    title: tidy(raw.replace(AUDIO_SUFFIX, '')),
    audio: fold(found[1] ?? '') === 'dublado' ? Audio.Dubbed : Audio.Subbed,
  }
}

export const audioOfTag = (tag: string): Audio | null => {
  const key = fold(tag.trim())
  return key === 'dublado' ? Audio.Dubbed : key === 'legendado' ? Audio.Subbed : null
}

export function sentenceCase(text: string): string {
  const words = text.split(' ')
  if (words.length < 2) return text
  const titled = words.every((word) => /^\p{Lu}\p{Ll}*$/u.test(word) || /^\d/.test(word) || word.length < 3)
  if (!titled) return text
  return words.map((word, index) => (index === 0 ? word : word.toLowerCase())).join(' ')
}

export function deshout(text: string): string {
  const letters = text.replace(/[^\p{L}]/gu, '')
  if (letters.length < 3 || text !== text.toUpperCase() || text === text.toLowerCase()) return text
  return text
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase())
}

export interface SectionLabel {
  title: string
  caption: string | null
  ranking: number | null
}

const TOP = /^top\s*(\d+)\b\s*(.*)$/i

function rankedCaption(rest: string, count: number): string {
  const tail = rest.replace(/^d[oa]s\s+/i, '')
  if (!tail) return `Top ${count}`
  const joined = /^[úu]ltim[oa]s\b/i.test(tail) ? `dos ${tail}` : tail
  return `Top ${count} ${joined}`
}

export function sectionLabel(raw: string): SectionLabel {
  const fixed = restoreAccents(tidy(raw))
  const [head = '', ...rest] = fixed.split(/\s+[-–—:|]\s+/)
  const tail = rest.join(' · ')
  const headTop = TOP.exec(head)
  if (headTop) {
    const count = Number(headTop[1])
    return {
      title: `Top ${count}`,
      caption: tail ? tail : rankedCaption(headTop[2] ?? '', count),
      ranking: count,
    }
  }
  const tailTop = TOP.exec(tail)
  if (tailTop) {
    const count = Number(tailTop[1])
    return { title: sentenceCase(head), caption: rankedCaption(tailTop[2] ?? '', count), ranking: count }
  }
  return { title: sentenceCase(fixed), caption: null, ranking: null }
}

export const ordinalLabel = (value: number): string => `${value}ª`

export function seasonName(raw: string): string {
  const text = tidy(raw)
  const found = /^(\d+)\s*[ºª°o]?\s*(?:temporada|season)$/i.exec(text) ?? /^temporada\s+(\d+)$/i.exec(text)
  return found ? `${ordinalLabel(Number(found[1]))} temporada` : text
}

export function episodeName(raw: string): string {
  const text = tidy(raw)
  const found = /^(\d+)\s*[ºª°o]?\s*epis[oó]dio$/i.exec(text)
  return found ? `Episódio ${Number(found[1])}` : text
}

export interface EpisodeRef {
  series: string
  season: number
  number: number
}

export function parseEpisodeTitle(raw: string): EpisodeRef | null {
  const found = /^(.+?)\s*[|·]\s*temporada\s+(\d+)\s*[-–—·]\s*epis[oó]dio\s+(\d+)\s*$/i.exec(tidy(raw))
  if (!found) return null
  return { series: found[1] ?? '', season: Number(found[2]), number: Number(found[3]) }
}

export const episodeHeading = (ref: EpisodeRef): string =>
  `${ref.series} · Temporada ${ref.season} · Episódio ${ref.number}`

export function parseEpisodeCaption(raw: string): { season: number; number: number } | null {
  const found = /(\d+)\D*temporada\s*[|\-–·]\s*(\d+)\D*epis[oó]dio/i.exec(tidy(raw))
  return found ? { season: Number(found[1]), number: Number(found[2]) } : null
}

export const episodeCaption = (season: number, number: number): string =>
  `Temporada ${season} · Episódio ${number}`

export function scoreText(raw: string): string | null {
  if (!/^\d+(\.\d+)?$/.test(raw.trim())) return null
  const value = Math.round(Number(raw) * 10) / 10
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

export function qualityText(raw: string): string | null {
  const key = fold(raw.trim()).replace(/[\s-]/g, '')
  if (key === 'fullhd' || key === 'fhd') return 'Full HD'
  if (key === 'hd' || key === 'sd' || key === '4k') return key.toUpperCase()
  return null
}

export const isDateTag = (raw: string): boolean => /^\d{1,2}\s+\p{L}{3,4}\.?$/u.test(raw.trim())

export const isEpisodeArt = (url: string | null | undefined): boolean => url?.includes('/episode/') === true

export function formatOf(label: string): ContentFormat | null {
  const key = fold(label.trim())
  if (/\b(films?|filmes?|movies?)\b/.test(key)) return ContentFormat.Movie
  if (['anime', 'animes', 'serie', 'series'].includes(key)) return ContentFormat.Series
  return null
}
