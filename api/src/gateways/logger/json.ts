import type { Logger } from '../../models/logger'

export const jsonLogger: Logger = (entry) =>
  console.log(JSON.stringify({ time: new Date().toISOString(), ...entry }))
