import { describe, expect, test } from 'bun:test'
import { parseProblem } from '../../src/contract/in/problem'

describe('problem+json parsing', () => {
  test('a complete RFC 9457 body is read field by field', () => {
    const body = {
      type: 'https://httpstatuses.io/503#upstream_unavailable',
      title: 'Service Unavailable',
      status: 503,
      detail: 'no provider can answer right now',
      instance: '/v1/home',
      requestId: 'r1',
      errors: [{ path: 'q' }],
    }
    expect(parseProblem(body)).toEqual(body)
  })

  test('a body with only a status is tolerated and filled with defaults', () => {
    expect(parseProblem({ status: 500 })).toEqual({
      type: 'about:blank',
      title: '',
      status: 500,
      detail: undefined,
      instance: '',
      requestId: undefined,
      errors: undefined,
    })
  })

  test.each([[null], ['text'], [42], [[]], [{}], [{ status: '404' }]])('%p is not a problem', (value) => {
    expect(parseProblem(value)).toBeNull()
  })
})
