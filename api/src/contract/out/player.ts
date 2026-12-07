export type PlayerContract =
  | {
      type: 'direct'
      streamUrl: string
      expiresIn: number
    }
  | { type: 'iframe'; iframeUrl: string }
