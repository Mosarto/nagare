import { DEFAULT_PLAYER_PREFS, type PlayerPrefs } from '../models/player-prefs'
import { FINISHED_RATIO } from '../models/tracking'

export const SEEK_STEP_SEC = 10
export const SLIDER_STEP_SEC = 5
export const VOLUME_STEP = 0.05
export const SPEEDS: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
export const IDLE_HIDE_MS = 3000
export const INTRO_SHOW_UNTIL_SEC = 180
export const INTRO_JUMP_SEC = 85
export const INTRO_MIN_DURATION_SEC = 600
export const UP_NEXT_LEAD_SEC = 20
export const UP_NEXT_COUNTDOWN_SEC = 8
export const UP_NEXT_MIN_DURATION_SEC = 60
export const DOUBLE_TAP_MS = 300

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))

export function formatTime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export const seekBy = (position: number, delta: number, duration: number): number =>
  clamp(position + delta, 0, duration > 0 ? duration : Math.max(0, position + delta))

export const seekToTenth = (digit: number, duration: number): number =>
  clamp((Math.round(digit) / 10) * duration, 0, duration)

export const ratioOf = (position: number, duration: number): number =>
  duration > 0 ? clamp(position / duration, 0, 1) : 0

export const timeAtRatio = (ratio: number, duration: number): number => clamp(ratio, 0, 1) * duration

export const volumeBy = (volume: number, direction: 1 | -1): number =>
  clamp(Math.round((volume + direction * VOLUME_STEP) * 100) / 100, 0, 1)

export const bufferedEnd = (ranges: ReadonlyArray<readonly [number, number]>, position: number): number => {
  for (const [start, end] of ranges) if (position >= start - 0.5 && position <= end) return end
  return 0
}

export const speedLabel = (speed: number): string =>
  speed === 1 ? 'Normal' : `${speed.toLocaleString('pt-BR')}x`

export const canSkipIntro = (input: {
  position: number
  duration: number
  isMovie: boolean
  skipped: boolean
}): boolean =>
  !input.isMovie &&
  !input.skipped &&
  input.duration >= INTRO_MIN_DURATION_SEC &&
  input.position >= 0 &&
  input.position < INTRO_SHOW_UNTIL_SEC

export const introTarget = (position: number, duration: number): number =>
  clamp(position + INTRO_JUMP_SEC, 0, duration)

export const upNextVisible = (input: {
  position: number
  duration: number
  ended: boolean
  hasNext: boolean
  dismissed: boolean
}): boolean =>
  input.hasNext &&
  !input.dismissed &&
  (input.ended ||
    (input.duration >= UP_NEXT_MIN_DURATION_SEC &&
      input.duration - input.position <= UP_NEXT_LEAD_SEC &&
      input.position / input.duration >= FINISHED_RATIO))

export const countdownRunning = (input: {
  nextOn: boolean
  autoplay: boolean
  ended: boolean
  leaving: boolean
}): boolean => input.nextOn && input.autoplay && input.ended && !input.leaving

export const RESUME_MIN_SEC = 5
export const RESUME_TOAST_MS = 7000
export const NOTE_MS = 2200

export const completesEpisode = (position: number, duration: number, ended: boolean): boolean =>
  ended || (duration > 0 && position / duration >= FINISHED_RATIO)

export const countdownLeft = (elapsedMs: number): number =>
  Math.max(0, Math.ceil(UP_NEXT_COUNTDOWN_SEC - elapsedMs / 1000))

export const countdownFraction = (elapsedMs: number): number =>
  clamp(1 - elapsedMs / (UP_NEXT_COUNTDOWN_SEC * 1000), 0, 1)

export type PlayerAction =
  | { type: 'toggle' }
  | { type: 'seek'; delta: number }
  | { type: 'seekTenth'; digit: number }
  | { type: 'volume'; direction: 1 | -1 }
  | { type: 'mute' }
  | { type: 'fullscreen' }
  | { type: 'theatre' }
  | { type: 'skipIntro' }
  | { type: 'next' }
  | { type: 'escape' }

export interface KeyInput {
  key: string
  ctrl?: boolean
  alt?: boolean
  meta?: boolean
}

export function keyAction({ key, ctrl, alt, meta }: KeyInput): PlayerAction | null {
  if (ctrl || alt || meta) return null
  if (/^[0-9]$/.test(key)) return { type: 'seekTenth', digit: Number(key) }
  switch (key.toLowerCase()) {
    case ' ':
    case 'k':
      return { type: 'toggle' }
    case 'arrowleft':
    case 'j':
      return { type: 'seek', delta: -SEEK_STEP_SEC }
    case 'arrowright':
    case 'l':
      return { type: 'seek', delta: SEEK_STEP_SEC }
    case 'arrowup':
      return { type: 'volume', direction: 1 }
    case 'arrowdown':
      return { type: 'volume', direction: -1 }
    case 'm':
      return { type: 'mute' }
    case 'f':
      return { type: 'fullscreen' }
    case 't':
      return { type: 'theatre' }
    case 's':
      return { type: 'skipIntro' }
    case 'n':
      return { type: 'next' }
    case 'escape':
      return { type: 'escape' }
    default:
      return null
  }
}

export interface KeyContext {
  enabled: boolean
  focusIn: boolean
  pointerIn: boolean
}

export function keyAllowed(key: string, action: PlayerAction, context: KeyContext): boolean {
  if (action.type === 'escape') return true
  if (!key.startsWith('Arrow')) return context.enabled
  if (context.focusIn) return true
  if (!context.enabled) return false
  return action.type === 'volume' ? context.pointerIn : true
}

export interface Shortcut {
  keys: string
  label: string
}

export const SHORTCUTS: readonly Shortcut[] = [
  { keys: 'Espaço ou K', label: 'Reproduzir ou pausar' },
  { keys: '← → ou J L', label: 'Voltar ou avançar 10 s' },
  { keys: '↑ ↓', label: 'Volume, com o foco ou o mouse no player' },
  { keys: '↑ ↓ fora do player', label: 'Rolam a página' },
  { keys: '0 a 9', label: 'Ir para 0% a 90%' },
  { keys: 'M', label: 'Silenciar (vale também para os próximos vídeos)' },
  { keys: 'F', label: 'Tela cheia' },
  { keys: 'T', label: 'Modo teatro' },
  { keys: 'S', label: 'Pular abertura' },
  { keys: 'N', label: 'Próximo episódio' },
  { keys: 'Esc', label: 'Fechar o menu ou sair do teatro' },
]

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export function sanitizePrefs(raw: unknown): PlayerPrefs {
  const value = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const base = DEFAULT_PLAYER_PREFS
  return {
    volume: finite(value.volume) ? clamp(value.volume, 0, 1) : base.volume,
    muted: typeof value.muted === 'boolean' ? value.muted : base.muted,
    speed: finite(value.speed) && SPEEDS.includes(value.speed) ? value.speed : base.speed,
    theatre: typeof value.theatre === 'boolean' ? value.theatre : base.theatre,
    autoplayNext: typeof value.autoplayNext === 'boolean' ? value.autoplayNext : base.autoplayNext,
  }
}
