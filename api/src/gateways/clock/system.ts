import type { Clock } from '../../models/clock'

export const systemClock: Clock = { now: () => Date.now() }
