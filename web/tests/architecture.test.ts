import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { Glob } from 'bun'

const SRC = join(import.meta.dir, '..', 'src')
const OUTBOUND = 'gateways'
const INBOUND = 'interface'

function layerOf(file: string): string {
  const path = relative(SRC, file).replaceAll('\\', '/')
  if (!path.includes('/')) return 'root'
  return path.slice(0, path.indexOf('/'))
}

const ALLOWED: Record<string, readonly string[]> = {
  models: ['models'],
  logic: ['models', 'logic'],
  controllers: ['models', 'logic'],
  contract: ['contract'],
  adapters: ['contract', 'models', 'adapters'],
  [OUTBOUND]: ['models', 'adapters', 'contract', OUTBOUND],
  [INBOUND]: ['controllers', 'models', INBOUND, OUTBOUND],
  root: ['root', 'models', 'controllers', INBOUND, OUTBOUND],
}
const NO_LIBS = ['models', 'logic', 'adapters', 'controllers']
const IMPURE =
  /\b(Date\.now|new Date|Math\.random|crypto\.|fetch\(|setTimeout|setInterval|process\.|Bun\.|localStorage|document\.|window\.|await |async )/

const IMPORT = /^\s*(import|export)\s+(type\s+)?[^'"]*?from\s+['"]([^'"]+)['"]/gm
const BARE_IMPORT = /\b(?:import|require)\s*\(?\s*['"]([^'"]+)['"]/g
const COMMENT = /^\s*(\/\/(?!\s*(biome-ignore|@ts-))|\/\*|\*\s)/m

interface Import {
  specifier: string
  typeOnly: boolean
}

function importsOf(source: string): Import[] {
  const named = [...source.matchAll(IMPORT)].map((match) => ({
    specifier: match[3] as string,
    typeOnly: !!match[2],
  }))
  const bare = [...source.matchAll(BARE_IMPORT)].map((match) => ({
    specifier: match[1] as string,
    typeOnly: false,
  }))
  return [...named, ...bare]
}

export function violations(file: string, source: string): string[] {
  const layer = layerOf(file)
  const name = relative(SRC, file).replaceAll('\\', '/')
  const found: string[] = []
  for (const { specifier, typeOnly } of importsOf(source)) {
    if (!specifier.startsWith('.')) {
      if (NO_LIBS.includes(layer)) found.push(`${name}: ${layer} must not import a library (${specifier})`)
      else if (specifier.startsWith('@api/') && layer !== 'contract')
        found.push(`${name}: only contract may import the API types (${specifier})`)
      continue
    }
    const targetLayer = layerOf(`${join(dirname(file), specifier)}.ts`)
    const receivesComponents = layer === 'controllers' || layer === INBOUND
    if (receivesComponents && targetLayer === 'root' && typeOnly && specifier.endsWith('/components'))
      continue
    if (!ALLOWED[layer]?.includes(targetLayer))
      found.push(`${name}: ${layer} must not import ${targetLayer} (${specifier})`)
  }
  if (['models', 'logic', 'adapters'].includes(layer) && IMPURE.test(source))
    found.push(`${name}: ${layer} is pure (no clock, randomness, I/O or async): ${IMPURE.exec(source)?.[0]}`)
  if (/\benum\s+\w+\s*\{/.test(source)) found.push(`${name}: use an \`as const\` object, not an enum`)
  if (COMMENT.test(source)) found.push(`${name}: source code has no comments`)
  return found
}

describe('capsule architecture', () => {
  const files = [...new Glob('**/*.{ts,tsx}').scanSync({ cwd: SRC, absolute: true })]

  test('every file in src is in a known layer', () => {
    expect(files.length).toBeGreaterThan(40)
    for (const file of files) expect(Object.keys(ALLOWED)).toContain(layerOf(file))
  })

  test('no import breaks the dependency matrix, the core is pure and nothing is commented', () => {
    expect(files.flatMap((file) => violations(file, readFileSync(file, 'utf8')))).toEqual([])
  })

  test('the checker catches each kind of violation (otherwise it would always pass)', () => {
    const at = (path: string, source: string) => violations(join(SRC, path), source)
    expect(
      at('logic/x.ts', "import { createLocalStorageGateway } from '../gateways/storage/local-storage'"),
    ).toHaveLength(1)
    expect(at('models/x.ts', "import { useState } from 'react'")).toHaveLength(1)
    expect(at('models/x.ts', 'export const now = () => Date.now()')).toHaveLength(1)
    expect(at('adapters/x.ts', 'export async function f() {}')).toHaveLength(1)
    expect(at('logic/x.ts', 'export const f = () => document.title')).toHaveLength(1)
    expect(at('controllers/x.ts', "import { contractToTitle } from '../adapters/catalog'")).toHaveLength(1)
    expect(
      at('controllers/x.ts', "import { createHttpClient } from '../gateways/http-client/client'"),
    ).toHaveLength(1)
    expect(at('controllers/x.ts', "import { startComponents } from '../components'")).toHaveLength(1)
    expect(at('controllers/x.ts', "import type { Components } from '../components'")).toEqual([])
    expect(
      at('gateways/http-client/x.ts', "import { getHome } from '../../controllers/catalog'"),
    ).toHaveLength(1)
    expect(
      at('gateways/http-client/x.ts', "import { normalizeQuery } from '../../logic/search'"),
    ).toHaveLength(1)
    expect(at('interface/x.tsx', "import { normalizeQuery } from '../logic/search'")).toHaveLength(1)
    expect(at('interface/x.tsx', "import { contractToHome } from '../adapters/catalog'")).toHaveLength(1)
    expect(at('interface/x.tsx', "import { startComponents } from '../components'")).toHaveLength(1)
    expect(at('interface/x.tsx', "import type { Components } from '../components'")).toEqual([])
    expect(at('adapters/x.ts', "import type { HomeContract } from '@api/catalog'")).toHaveLength(1)
    expect(at('contract/in/x.ts', "export type { HomeContract } from '@api/catalog'")).toEqual([])
    expect(at('contract/out/x.ts', "import type { User } from '../../models/user'")).toHaveLength(1)
    expect(at('models/x.ts', 'export enum Kind { A }')).toHaveLength(1)
    expect(at('logic/x.ts', "import '../gateways/storage/query-cache'")).toHaveLength(1)
    expect(at('logic/x.ts', "import {\n  a,\n  b,\n} from '../gateways/x'")).toHaveLength(1)
    expect(at('models/x.ts', "const m = require('../gateways/x')")).toHaveLength(1)
    expect(at('models/x.ts', '// explains the code\nexport const a = 1')).toHaveLength(1)
    expect(at('models/x.ts', '/* explains */\nexport const a = 1')).toHaveLength(1)
    expect(at('models/x.ts', '// biome-ignore lint/x: reason\nexport const a = 1')).toEqual([])
  })
})
