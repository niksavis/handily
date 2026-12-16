import { describe, expect, test } from 'claude-code/testing'
import { RESET_DROP, mergedWindow, validWindow, windowReadings } from './hooks/usage-snapshot'

const RESETS_AT = 2_000_000
const AT = 1_000_000

function weekAt(percent: number, at = AT): unknown {
  return { used_percentage: percent, resets_at: RESETS_AT, read_at: at, readings: [[at, percent]] }
}

function reading(percent: number, at: number) {
  return { kind: 'seven_day' as const, percent, resetsAt: RESETS_AT, at }
}

describe('a manual weekly reset in the usage snapshot', () => {
  test('a reading at most 10 percent and at least 50 points lower starts a new window with reset_at', () => {
    expect(mergedWindow(weekAt(100), reading(2, AT + 60), AT + 60)).toEqual({
      used_percentage: 2,
      resets_at: RESETS_AT,
      read_at: AT + 60,
      readings: [[AT + 60, 2]],
      reset_at: AT + 60,
    })
  })

  test('a drop smaller than 50 points in the same cycle is still dropped', () => {
    const stored = weekAt(55)
    expect(mergedWindow(stored, reading(6, AT + 60), AT + 60)).toBe(stored)
    const high = weekAt(100)
    expect(mergedWindow(high, reading(20, AT + 60), AT + 60)).toBe(high)
  })

  test('after a reset, a lagging reading 50 points or more higher is dropped and a close one is kept', () => {
    const reset = mergedWindow(weekAt(100), reading(2, AT + 60), AT + 60)
    expect(mergedWindow(reset, reading(2 + RESET_DROP, AT + 120), AT + 120)).toBe(reset)
    expect(mergedWindow(reset, reading(3, AT + 180), AT + 180)).toEqual({
      used_percentage: 3,
      resets_at: RESETS_AT,
      read_at: AT + 180,
      readings: [
        [AT + 60, 2],
        [AT + 180, 3],
      ],
      reset_at: AT + 60,
    })
  })

  test('without a reset, a jump of 50 points in the same cycle is kept', () => {
    expect(mergedWindow(weekAt(10), reading(70, AT + 60), AT + 60)).toMatchObject({
      used_percentage: 70,
    })
  })
})

describe('When a used percent is above 100, the usage snapshot reads it as 100', () => {
  const limit = (percentUsed: number) => ({
    kind: 'five_hour',
    percentUsed,
    resetsAt: new Date(RESETS_AT * 1000).toISOString(),
  })

  test('a reading of the host above 100 is stored as 100', () => {
    const [found] = windowReadings([limit(104)], AT * 1000)
    expect(found).toEqual({ kind: 'five_hour', percent: 100, resetsAt: RESETS_AT, at: AT })
    if (found === undefined) throw new Error('the reading was dropped')
    const stored = { ...found, at: AT + 60 }
    expect(mergedWindow(weekAt(98), stored, AT + 60)).toMatchObject({
      used_percentage: 100,
      read_at: AT + 60,
    })
  })

  test('a stored window and its readings above 100 are read as 100', () => {
    const stored = {
      used_percentage: 104,
      resets_at: RESETS_AT,
      read_at: AT,
      readings: [
        [AT - 60, 99],
        [AT, 104],
      ],
    }
    expect(validWindow(stored)).toEqual({
      used_percentage: 100,
      resets_at: RESETS_AT,
      read_at: AT,
      readings: [
        [AT - 60, 99],
        [AT, 100],
      ],
    })
  })

  test('a percent below 0 or one that is not a finite number is still refused', () => {
    for (const percent of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(windowReadings([limit(percent)], AT * 1000)).toEqual([])
      expect(validWindow(weekAt(percent))).toBeUndefined()
    }
  })
})
