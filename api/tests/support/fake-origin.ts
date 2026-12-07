import {
  builtInOrigin,
  type DemoOrigin,
  type DemoResponse,
} from '../../src/gateways/http-client/demo-catalogue'

export interface FakeOriginState {
  hits: Map<string, number>
  failure: 'unreachable' | number | null
  replace: (path: string) => DemoResponse | undefined
}

export function fakeOrigin() {
  const state: FakeOriginState = { hits: new Map(), failure: null, replace: () => undefined }
  const origin: DemoOrigin = async (path) => {
    state.hits.set(path, (state.hits.get(path) ?? 0) + 1)
    if (state.failure === 'unreachable') throw new Error('connection refused')
    if (typeof state.failure === 'number') return { status: state.failure, body: '' }
    return state.replace(path) ?? builtInOrigin(path)
  }
  const hits = (path: string) => state.hits.get(path) ?? 0
  return { origin, state, hits }
}
