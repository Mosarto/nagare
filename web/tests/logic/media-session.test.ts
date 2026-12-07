import { describe, expect, test } from 'bun:test'
import { positionState, seekOffset, sessionMetadata } from '../../src/logic/media-session'

describe('media session mapping', () => {
  test('puts the episode first and the series as the artist', () => {
    expect(sessionMetadata({ series: 'Cinderwake', episode: 'Episódio 3', image: 'a.jpg' })).toEqual({
      title: 'Episódio 3',
      artist: 'Cinderwake',
      album: 'Nagare',
      artwork: [{ src: 'a.jpg' }],
    })
  })
  test('a movie shows its own name and no artwork when there is no image', () => {
    const meta = sessionMetadata({ series: 'Filme', episode: null, image: null })
    expect(meta.title).toBe('Filme')
    expect(meta.artist).toBe('')
    expect(meta.artwork).toEqual([])
  })
  test('position state rejects unknown durations and clamps the rest', () => {
    expect(positionState(Number.NaN, 1, 1)).toBeNull()
    expect(positionState(0, 1, 1)).toBeNull()
    expect(positionState(100, 130, 0)).toEqual({ duration: 100, position: 100, playbackRate: 1 })
    expect(positionState(100, -4, 1.5)).toEqual({ duration: 100, position: 0, playbackRate: 1.5 })
  })
  test('seek offsets fall back to ten seconds', () => {
    expect(seekOffset({}, 10)).toBe(10)
    expect(seekOffset({ seekOffset: 30 }, 10)).toBe(30)
    expect(seekOffset({ seekOffset: -1 }, 10)).toBe(10)
  })
})
