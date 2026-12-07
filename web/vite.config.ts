import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

const API_ORIGIN = 'http://localhost:3000'

const SHELL_EXTRAS = ['/offline.html', '/fonts/display-latin.woff2', '/fonts/text-latin.woff2']

function serviceWorker(): Plugin {
  return {
    name: 'nagare-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const built = Object.keys(bundle)
        .filter((file) => file.startsWith('assets/') && !file.endsWith('.map'))
        .map((file) => `/${file}`)
      const urls = [...built, ...SHELL_EXTRAS].sort()
      const template = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8')
      const hash = createHash('sha1').update(urls.join(',')).update(template)
      for (const extra of SHELL_EXTRAS) hash.update(readFileSync(new URL(`./public${extra}`, import.meta.url)))
      const version = hash.digest('hex').slice(0, 10)
      const source = template
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(urls))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  worker: { format: 'es' },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/v1': API_ORIGIN,
      '/health': API_ORIGIN,
    },
  },
  preview: { port: 4173, proxy: { '/v1': API_ORIGIN, '/health': API_ORIGIN } },
})
