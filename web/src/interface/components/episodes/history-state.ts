export interface TitlePreview {
  id: string
  title: string | null
  subtitle: string | null
  image: string | null
}

declare module '@tanstack/react-router' {
  interface HistoryState {
    series?: string
    seriesName?: string
    play?: boolean
    player?: string
    preview?: TitlePreview
  }
}
