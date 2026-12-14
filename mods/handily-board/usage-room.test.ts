import { describe, expect, test } from 'claude-code/testing'
import { IDLE_BEAT, boardFileOf } from './hooks/shared'
import { roomOf } from './hooks/usage-snapshot'
import { usageFileOf } from './hooks/usage-view'

const NOW_S = 1_800_000_000
const NOW_MS = NOW_S * 1000
const HOUR_S = 3600

const FIVE = {
  used_percentage: 70,
  resets_at: NOW_S + 2 * HOUR_S + 600,
  read_at: NOW_S - 60,
  readings: [
    [NOW_S - 40 * 60, 62],
    [NOW_S - 60, 70],
  ],
}

const WEEK = {
  used_percentage: 31,
  resets_at: NOW_S + 3 * 24 * HOUR_S + 600,
  read_at: NOW_S - 60,
  readings: [
    [NOW_S - 40 * 60, 30],
    [NOW_S - 60, 31],
  ],
}

describe('When the 5h and 7d windows both rose over 30 minutes or more, the board knows the 7d share of one 5h window and the 7d room', () => {
  test('a 7d rise of 1 over a 5h rise of 8 is a share of 12.5 percent and a room of 5 windows at 31 percent used', () => {
    expect(roomOf({ five_hour: FIVE, seven_day: WEEK })).toEqual({ share: 12.5, windows: 5 })
  })

  test('readings that span under 30 minutes give no room', () => {
    const five = {
      ...FIVE,
      readings: [
        [NOW_S - 25 * 60, 64],
        [NOW_S - 60, 70],
      ],
    }
    const week = {
      ...WEEK,
      readings: [
        [NOW_S - 25 * 60, 30],
        [NOW_S - 60, 31],
      ],
    }
    expect(roomOf({ five_hour: five, seven_day: week })).toBeUndefined()
  })

  test('a 7d window that did not rise gives no room', () => {
    const week = {
      ...WEEK,
      readings: [
        [NOW_S - 40 * 60, 31],
        [NOW_S - 60, 31],
      ],
    }
    expect(roomOf({ five_hour: FIVE, seven_day: week })).toBeUndefined()
  })

  test('a 5h reading from before the current 5h window does not count', () => {
    const five = { ...FIVE, readings: [[NOW_S - 4 * HOUR_S, 2], ...FIVE.readings] }
    const week = { ...WEEK, readings: [[NOW_S - 4 * HOUR_S, 20], ...WEEK.readings] }
    expect(roomOf({ five_hour: five, seven_day: week })).toEqual({ share: 12.5, windows: 5 })
  })
})

describe('When the board writes its board file, usage holds one object for each window and the 7d room', () => {
  test('a fresh reading writes the verdict, the projection and the room of each window', () => {
    const usage = usageFileOf({ windows: { five_hour: FIVE, seven_day: WEEK } }, NOW_MS)
    expect(usage).toEqual({
      at: NOW_S - 60,
      windows: [
        {
          kind: 'five_hour',
          length_s: 5 * HOUR_S,
          used: 70,
          resets_at: NOW_S + 2 * HOUR_S + 600,
          projected: 97,
          full_at: null,
          verdict: 'on track',
          source: 'claude.rateLimits',
        },
        {
          kind: 'seven_day',
          length_s: 7 * 24 * HOUR_S,
          used: 31,
          resets_at: NOW_S + 3 * 24 * HOUR_S + 600,
          projected: 54,
          full_at: null,
          verdict: 'on track',
          source: 'claude.rateLimits',
        },
      ],
      room: { of: 'seven_day', per: 'five_hour', share: 13, windows: 5 },
    })
  })

  test('a reading over 30 minutes old writes no projection and no pace yet', () => {
    const old = { ...FIVE, read_at: NOW_S - HOUR_S, readings: [[NOW_S - HOUR_S, 70]] }
    const week = { ...WEEK, read_at: NOW_S - HOUR_S, readings: [[NOW_S - HOUR_S, 31]] }
    const usage = usageFileOf({ windows: { five_hour: old, seven_day: week } }, NOW_MS)
    expect(usage).toMatchObject({
      windows: [
        { kind: 'five_hour', projected: null, full_at: null, verdict: 'no pace yet' },
        { kind: 'seven_day', projected: null, full_at: null, verdict: 'no pace yet' },
      ],
      room: null,
    })
  })

  test('a 5h window that fills before its reset writes too fast and the time it fills from the reading', () => {
    const fast = {
      ...FIVE,
      used_percentage: 90,
      readings: [
        [NOW_S - 40 * 60, 70],
        [NOW_S - 60, 90],
      ],
    }
    const usage = usageFileOf({ windows: { five_hour: fast, seven_day: WEEK } }, NOW_MS)
    const fullS = Math.round((10 / ((20 * HOUR_S) / (39 * 60))) * HOUR_S)
    expect(usage).toMatchObject({
      windows: [
        { kind: 'five_hour', verdict: 'too fast', full_at: NOW_S - 60 + fullS },
        { kind: 'seven_day' },
      ],
    })
  })

  test('a stale reading writes no room even when its readings span 30 minutes', () => {
    const five = {
      ...FIVE,
      read_at: NOW_S - HOUR_S,
      readings: [
        [NOW_S - 100 * 60, 62],
        [NOW_S - HOUR_S, 70],
      ],
    }
    const week = {
      ...WEEK,
      read_at: NOW_S - HOUR_S,
      readings: [
        [NOW_S - 100 * 60, 30],
        [NOW_S - HOUR_S, 31],
      ],
    }
    expect(usageFileOf({ windows: { five_hour: five, seven_day: week } }, NOW_MS)).toMatchObject({
      room: null,
    })
  })

  test('no reading writes null, and the board file carries the usage it is given', () => {
    expect(usageFileOf(undefined, NOW_MS)).toBeNull()
    const usage = usageFileOf({ windows: { five_hour: FIVE, seven_day: WEEK } }, NOW_MS)
    const file = boardFileOf({
      id: 's1',
      name: 'one',
      now: NOW_S,
      endedAt: null,
      doing: null,
      tasks: [],
      beat: IDLE_BEAT,
      usage,
    })
    expect(file.usage).toEqual(usage)
    const none = boardFileOf({
      id: 's1',
      name: 'one',
      now: NOW_S,
      endedAt: null,
      doing: null,
      tasks: [],
      beat: IDLE_BEAT,
    })
    expect(none.usage).toBeNull()
  })
})
