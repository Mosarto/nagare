import { startSystem } from './components'
import { loadConfig } from './config'
import { purgeExpiredSessions } from './controllers/auth'

const config = loadConfig(process.env)
const system = startSystem(config)
const { logger } = system.components
const app = system.app.listen({ hostname: config.host, port: config.port })
logger({
  level: 'info',
  msg: 'listening',
  url: `http://${config.host}:${app.server?.port}`,
  providers: config.providers,
})

const purge = setInterval(() => purgeExpiredSessions(system.components), 60 * 60_000)

async function shutdown(signal: string) {
  logger({ level: 'info', msg: 'shutting down', signal })
  clearInterval(purge)
  await Promise.race([app.stop(), Bun.sleep(10_000).then(() => app.stop(true))])
  system.stop()
  process.exit(0)
}
process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))
