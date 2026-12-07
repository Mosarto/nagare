import type { SignOutSignal } from '../../models/ports'

const CHANNEL = 'nagare-session'
const MESSAGE = 'signed-out'

interface ChannelLike {
  postMessage(message: unknown): void
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void
  removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void
}

export function createSignOutSignal(open: (name: string) => ChannelLike | null): SignOutSignal {
  const channel = open(CHANNEL)
  return {
    announce() {
      channel?.postMessage(MESSAGE)
    },
    listen(listener) {
      if (!channel) return () => undefined
      const onMessage = (event: MessageEvent) => {
        if (event.data === MESSAGE) listener()
      }
      channel.addEventListener('message', onMessage)
      return () => channel.removeEventListener('message', onMessage)
    },
  }
}
