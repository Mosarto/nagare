import { describe, expect, test } from 'bun:test'
import {
  bufferedEnd,
  canSkipIntro,
  completesEpisode,
  countdownFraction,
  countdownLeft,
  formatTime,
  INTRO_JUMP_SEC,
  introTarget,
  keyAction,
  keyAllowed,
  ratioOf,
  sanitizePrefs,
  seekBy,
  seekToTenth,
  speedLabel,
  upNextVisible,
  volumeBy,
} from '../../src/logic/player'

describe('time and seek maths', () => {
  test('formats mm:ss and h:mm:ss', () => {
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(65.9)).toBe('01:05')
    expect(formatTime(3725)).toBe('1:02:05')
    expect(formatTime(Number.NaN)).toBe('00:00')
  })
  test('seeking clamps to the duration', () => {
    expect(seekBy(5, -10, 100)).toBe(0)
    expect(seekBy(95, 10, 100)).toBe(100)
    expect(seekBy(50, 10, 100)).toBe(60)
  })
  test('tenths and ratios', () => {
    expect(seekToTenth(5, 1000)).toBe(500)
    expect(seekToTenth(0, 1000)).toBe(0)
    expect(ratioOf(30, 120)).toBe(0.25)
    expect(ratioOf(30, 0)).toBe(0)
  })
  test('volume steps stay in range', () => {
    expect(volumeBy(0.98, 1)).toBe(1)
    expect(volumeBy(0.02, -1)).toBe(0)
    expect(volumeBy(0.5, 1)).toBe(0.55)
  })
  test('finds the buffered end around the position', () => {
    expect(
      bufferedEnd(
        [
          [0, 10],
          [30, 60],
        ],
        35,
      ),
    ).toBe(60)
    expect(bufferedEnd([[0, 10]], 35)).toBe(0)
  })
  test('speed label', () => {
    expect(speedLabel(1)).toBe('Normal')
    expect(speedLabel(1.5)).toBe('1,5x')
  })
})

describe('skip opening', () => {
  const base = { position: 10, duration: 1400, isMovie: false, skipped: false }
  test('shows inside the first three minutes of a long episode', () => {
    expect(canSkipIntro(base)).toBe(true)
    expect(canSkipIntro({ ...base, position: 179 })).toBe(true)
    expect(canSkipIntro({ ...base, position: 180 })).toBe(false)
  })
  test('never for movies, short videos or after skipping', () => {
    expect(canSkipIntro({ ...base, isMovie: true })).toBe(false)
    expect(canSkipIntro({ ...base, duration: 599 })).toBe(false)
    expect(canSkipIntro({ ...base, skipped: true })).toBe(false)
  })
  test('jumps 85 seconds, clamped to the duration', () => {
    expect(introTarget(10, 1400)).toBe(10 + INTRO_JUMP_SEC)
    expect(introTarget(10, 60)).toBe(60)
  })
})

describe('up next', () => {
  const base = { position: 0, duration: 1400, ended: false, hasNext: true, dismissed: false }
  test('appears in the last 20 seconds or on end', () => {
    expect(upNextVisible({ ...base, position: 1379 })).toBe(false)
    expect(upNextVisible({ ...base, position: 1380 })).toBe(true)
    expect(upNextVisible({ ...base, ended: true })).toBe(true)
  })
  test('needs a next episode and respects cancel', () => {
    expect(upNextVisible({ ...base, ended: true, hasNext: false })).toBe(false)
    expect(upNextVisible({ ...base, ended: true, dismissed: true })).toBe(false)
  })
  test('never appears before the finished threshold, so it cannot mark an episode early', () => {
    expect(upNextVisible({ ...base, duration: 100, position: 85 })).toBe(false)
    expect(upNextVisible({ ...base, duration: 100, position: 92 })).toBe(true)
  })
  test('completes an episode only past the threshold or on end', () => {
    expect(completesEpisode(60, 100, false)).toBe(false)
    expect(completesEpisode(92, 100, false)).toBe(true)
    expect(completesEpisode(10, 100, true)).toBe(true)
    expect(completesEpisode(5, 0, false)).toBe(false)
  })
  test('ignores clips too short to have a tail', () => {
    expect(upNextVisible({ ...base, duration: 30, position: 20 })).toBe(false)
  })
  test('counts 8 seconds', () => {
    expect(countdownLeft(0)).toBe(8)
    expect(countdownLeft(1)).toBe(8)
    expect(countdownLeft(1001)).toBe(7)
    expect(countdownLeft(8000)).toBe(0)
    expect(countdownFraction(4000)).toBe(0.5)
  })
})

describe('keyboard map', () => {
  test('maps the documented keys', () => {
    expect(keyAction({ key: ' ' })).toEqual({ type: 'toggle' })
    expect(keyAction({ key: 'k' })).toEqual({ type: 'toggle' })
    expect(keyAction({ key: 'ArrowLeft' })).toEqual({ type: 'seek', delta: -10 })
    expect(keyAction({ key: 'l' })).toEqual({ type: 'seek', delta: 10 })
    expect(keyAction({ key: 'ArrowUp' })).toEqual({ type: 'volume', direction: 1 })
    expect(keyAction({ key: '7' })).toEqual({ type: 'seekTenth', digit: 7 })
    expect(keyAction({ key: 'F' })).toEqual({ type: 'fullscreen' })
    expect(keyAction({ key: 't' })).toEqual({ type: 'theatre' })
    expect(keyAction({ key: 's' })).toEqual({ type: 'skipIntro' })
    expect(keyAction({ key: 'n' })).toEqual({ type: 'next' })
    expect(keyAction({ key: 'Escape' })).toEqual({ type: 'escape' })
  })
  test('leaves Tab, Enter and modified keys alone', () => {
    expect(keyAction({ key: 'Tab' })).toBeNull()
    expect(keyAction({ key: 'Enter' })).toBeNull()
    expect(keyAction({ key: 'f', ctrl: true })).toBeNull()
    expect(keyAction({ key: 'ArrowLeft', alt: true })).toBeNull()
  })
})

describe('preferences', () => {
  test('defaults for anything missing or wrong', () => {
    expect(sanitizePrefs(null)).toEqual({
      volume: 1,
      muted: false,
      speed: 1,
      theatre: false,
      autoplayNext: true,
    })
    expect(sanitizePrefs({ volume: 7, speed: 3, muted: 'yes' })).toMatchObject({
      volume: 1,
      speed: 1,
      muted: false,
    })
  })
  test('keeps valid values', () => {
    expect(
      sanitizePrefs({ volume: 0.4, speed: 1.5, muted: true, theatre: true, autoplayNext: false }),
    ).toEqual({
      volume: 0.4,
      muted: true,
      speed: 1.5,
      theatre: true,
      autoplayNext: false,
    })
  })
})

describe('which keys the player may take', () => {
  const on = { enabled: true, focusIn: false, pointerIn: false }
  const act = (key: string) => keyAction({ key }) as NonNullable<ReturnType<typeof keyAction>>

  test('with shortcuts on, characters work anywhere and escape always does', () => {
    expect(keyAllowed('k', act('k'), on)).toBe(true)
    expect(keyAllowed(' ', act(' '), on)).toBe(true)
    expect(keyAllowed('Escape', act('Escape'), { ...on, enabled: false })).toBe(true)
  })
  test('up and down take the volume only with focus or pointer in the player', () => {
    expect(keyAllowed('ArrowDown', act('ArrowDown'), on)).toBe(false)
    expect(keyAllowed('ArrowUp', act('ArrowUp'), { ...on, pointerIn: true })).toBe(true)
    expect(keyAllowed('ArrowUp', act('ArrowUp'), { ...on, focusIn: true })).toBe(true)
    expect(keyAllowed('ArrowLeft', act('ArrowLeft'), on)).toBe(true)
  })
  test('with shortcuts off only the arrows with focus inside remain', () => {
    const off = { enabled: false, focusIn: false, pointerIn: true }
    for (const key of ['k', 'j', 'l', 'm', 'f', 't', 's', 'n', '5', ' '])
      expect(keyAllowed(key, act(key), { ...off, focusIn: true })).toBe(false)
    expect(keyAllowed('ArrowUp', act('ArrowUp'), off)).toBe(false)
    expect(keyAllowed('ArrowLeft', act('ArrowLeft'), off)).toBe(false)
    expect(keyAllowed('ArrowDown', act('ArrowDown'), { ...off, focusIn: true })).toBe(true)
  })
})
