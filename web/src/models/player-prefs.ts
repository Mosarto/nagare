export interface PlayerPrefs {
  volume: number
  muted: boolean
  speed: number
  theatre: boolean
  autoplayNext: boolean
}

export const DEFAULT_PLAYER_PREFS: PlayerPrefs = {
  volume: 1,
  muted: false,
  speed: 1,
  theatre: false,
  autoplayNext: true,
}
