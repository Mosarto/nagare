import {
  catalogKindToDemoPath,
  demoHomeContractToHome,
  demoListingContractToPage,
  demoPlayerContractToVideo,
  demoSearchContractToHits,
  demoTitleContractToTitle,
  isDemoSlug,
} from '../../adapters/demo'
import {
  parseDemoHome,
  parseDemoListing,
  parseDemoPlayer,
  parseDemoSearch,
  parseDemoTitle,
} from '../../contract/in/demo'
import type { Clock } from '../../models/clock'
import { err } from '../../models/either'
import { type ContentProvider, ProviderFailureKind } from '../../models/provider'
import { Bouncer, type BouncerOptions } from './bouncer'
import { builtInOrigin, type DemoOrigin, type DemoResponse } from './demo-catalogue'
import { attempt, UpstreamInvalid, UpstreamNotFound, UpstreamUnavailable } from './errors'

export interface DemoConfig {
  bouncer: BouncerOptions
}

const NOT_FOUND = err({ kind: ProviderFailureKind.NotFound })

export function createDemoProvider(
  config: DemoConfig,
  clock: Clock,
  origin: DemoOrigin = builtInOrigin,
): ContentProvider {
  const bouncer = new Bouncer(config.bouncer, clock)

  async function read<T>(path: string, parse: (body: string) => T | null): Promise<T> {
    const res = await bouncer.run(async () => {
      let answer: DemoResponse
      try {
        answer = await origin(path)
      } catch (error) {
        throw new UpstreamUnavailable('demo origin unreachable', 15, { cause: error })
      }
      if (answer.status >= 500) throw new UpstreamUnavailable(`demo origin answered ${answer.status}`, 30)
      return answer
    })
    if (res.status === 404) throw new UpstreamNotFound(`not found at the origin: ${path}`)
    if (res.status !== 200) throw new UpstreamInvalid(`demo origin answered ${res.status} for ${path}`)
    const parsed = parse(res.body)
    if (!parsed) throw new UpstreamInvalid(`demo origin sent an unreadable body for ${path}`)
    return parsed
  }

  return {
    home: () => attempt(async () => demoHomeContractToHome(await read('/home', parseDemoHome))),

    search: (query) =>
      attempt(async () =>
        demoSearchContractToHits(await read(`/search?q=${encodeURIComponent(query)}`, parseDemoSearch)),
      ),

    catalog: (kind, page) =>
      attempt(async () =>
        demoListingContractToPage(
          await read(`/catalog/${catalogKindToDemoPath(kind)}?page=${page}`, parseDemoListing),
        ),
      ),

    category: async (category, page) =>
      isDemoSlug(category)
        ? attempt(async () =>
            demoListingContractToPage(await read(`/genres/${category}?page=${page}`, parseDemoListing)),
          )
        : NOT_FOUND,

    title: async (key) =>
      isDemoSlug(key)
        ? attempt(async () => demoTitleContractToTitle(await read(`/titles/${key}`, parseDemoTitle)))
        : NOT_FOUND,

    video: async (key) =>
      isDemoSlug(key)
        ? attempt(async () => {
            const source = demoPlayerContractToVideo(await read(`/players/${key}`, parseDemoPlayer))
            if (!source) throw new UpstreamInvalid(`player ${key}: the embed address is not allowed`)
            return source
          })
        : NOT_FOUND,

    health: () => bouncer.health(),
  }
}
