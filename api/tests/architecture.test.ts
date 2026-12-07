import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { Glob } from 'bun'

const SRC = join(import.meta.dir, '..', 'src')
const OUTBOUND = 'gateways/out'
const INBOUND = 'gateways/in'

function layerOf(file: string): string {
  const path = relative(SRC, file).replaceAll('\\', '/')
  if (!path.includes('/')) return 'root'
  if (path.startsWith('gateways/http-server/')) return INBOUND
  if (path.startsWith('gateways/')) return OUTBOUND
  if (path.startsWith('contract/')) return 'contract'
  return path.slice(0, path.indexOf('/'))
}

const ALLOWED: Record<string, readonly string[]> = {
  models: ['models'],
  logic: ['models', 'logic'],
  controllers: ['models', 'logic', 'db', OUTBOUND],
  contract: ['contract'],
  adapters: ['contract', 'models', 'adapters'],
  db: ['contract', 'models', 'adapters', 'db'],
  [INBOUND]: ['controllers', 'models', 'adapters', 'contract', INBOUND, OUTBOUND],
  [OUTBOUND]: ['models', 'adapters', 'contract', OUTBOUND],
  root: ['root', 'models', 'controllers', 'db', INBOUND, OUTBOUND],
}
const NO_LIBS = ['models', 'logic', 'adapters', 'controllers']
const IMPURE =
  /\b(Date\.now|new Date|Math\.random|crypto\.|fetch\(|setTimeout|setInterval|process\.|Bun\.|await |async )/

const IMPORT = /^\s*(import|export)\s+(type\s+)?[^'"]*?from\s+['"]([^'"]+)['"]/gm
const BARE_IMPORT = /\b(?:import|require)\s*\(?\s*['"]([^'"]+)['"]/g

interface Import {
  from: string
  specifier: string
  typeOnly: boolean
}

function importsOf(file: string, source: string): Import[] {
  const named = [...source.matchAll(IMPORT)].map((match) => ({
    from: file,
    specifier: match[3] as string,
    typeOnly: !!match[2],
  }))
  const bare = [...source.matchAll(BARE_IMPORT)].map((match) => ({
    from: file,
    specifier: match[1] as string,
    typeOnly: false,
  }))
  return [...named, ...bare]
}

export function violations(file: string, source: string): string[] {
  const layer = layerOf(file)
  const name = relative(SRC, file).replaceAll('\\', '/')
  const found: string[] = []
  for (const { specifier, typeOnly } of importsOf(file, source)) {
    if (!specifier.startsWith('.')) {
      if (NO_LIBS.includes(layer)) found.push(`${name}: ${layer} must not import a library (${specifier})`)
      continue
    }
    const target = join(dirname(file), specifier)
    const targetLayer = layerOf(`${target}.ts`)
    const receivesComponents = layer === 'controllers' || layer === INBOUND
    if (receivesComponents && targetLayer === 'root' && typeOnly && specifier.endsWith('/components'))
      continue
    if (!ALLOWED[layer]?.includes(targetLayer))
      found.push(`${name}: ${layer} must not import ${targetLayer} (${specifier})`)
  }
  if ((layer === 'models' || layer === 'logic' || layer === 'adapters') && IMPURE.test(source))
    found.push(`${name}: ${layer} is pure (no clock, randomness, I/O or async): ${IMPURE.exec(source)?.[0]}`)
  if (/\benum\s+\w+\s*\{/.test(source)) found.push(`${name}: use an \`as const\` object, not an enum`)
  return found
}

describe('capsule architecture', () => {
  const files = [...new Glob('**/*.ts').scanSync({ cwd: SRC, absolute: true })]

  test('every file in src is in a known layer', () => {
    expect(files.length).toBeGreaterThan(40)
    for (const file of files) expect(Object.keys(ALLOWED)).toContain(layerOf(file))
  })

  test('no import breaks the dependency matrix and the core is pure', () => {
    expect(files.flatMap((file) => violations(file, readFileSync(file, 'utf8')))).toEqual([])
  })

  test('the checker catches each kind of violation (otherwise it would always pass)', () => {
    const at = (path: string, source: string) => violations(join(SRC, path), source)
    expect(at('logic/x.ts', "import { openDatabase } from '../db/client'")).toHaveLength(1)
    expect(at('models/x.ts', "import { t } from 'elysia'")).toHaveLength(1)
    expect(at('models/x.ts', 'export const now = () => Date.now()')).toHaveLength(1)
    expect(at('adapters/x.ts', 'export async function f() {}')).toHaveLength(1)
    expect(at('controllers/x.ts', "import { titleToContract } from '../adapters/catalog'")).toHaveLength(1)
    expect(
      at('controllers/x.ts', "import { cachedJson } from '../gateways/http-server/http-cache'"),
    ).toHaveLength(1)
    expect(at('controllers/x.ts', "import { getHome } from './catalog'")).toHaveLength(1)
    expect(at('controllers/x.ts', "import { startSystem } from '../components'")).toHaveLength(1)
    expect(at('controllers/x.ts', "import type { Components } from '../components'")).toEqual([])
    expect(
      at('gateways/http-client/x.ts', "import { getHome } from '../../controllers/catalog'"),
    ).toHaveLength(1)
    expect(at('gateways/http-server/x.ts', "import { startSystem } from '../../components'")).toHaveLength(1)
    expect(at('gateways/http-server/x.ts', "import { selectUserById } from '../../db/user'")).toHaveLength(1)
    expect(
      at('gateways/http-server/x.ts', "import { normalizeQuery } from '../../logic/catalog'"),
    ).toHaveLength(1)
    expect(at('db/x.ts', "import { getHome } from '../controllers/catalog'")).toHaveLength(1)
    expect(at('contract/out/x.ts', "import type { User } from '../../models/user'")).toHaveLength(1)
    expect(at('models/x.ts', 'export enum Kind { A }')).toHaveLength(1)
    expect(at('logic/x.ts', "import '../db/client'")).toHaveLength(1)
    expect(at('logic/x.ts', 'import { openDatabase } from "../db/client"')).toHaveLength(1)
    expect(at('models/x.ts', "const db = require('../db/client')")).toHaveLength(1)
    expect(at('contract/out/x.ts', "const m = import('../../models/user')")).toHaveLength(1)
    expect(at('logic/x.ts', "import {\n  a,\n  b,\n} from '../db/client'")).toHaveLength(1)
  })
})
