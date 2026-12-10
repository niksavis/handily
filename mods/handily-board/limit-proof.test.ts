import type { SessionRateLimit } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import { type WarnHost, newWarnKeep, warnLimits } from './hooks/limit-warn'
import { NO_READINGS, withReadings } from './hooks/pace'
import type { ToastParts } from './hooks/toast'

const RESETS_AT = new Date(1797325200 * 1000).toISOString()
const RECORDED = [
  [1796842681, 67],
  [1796908590, 82],
] as const

function sevenDay(percentUsed: number): SessionRateLimit {
  return { kind: 'seven_day', percentUsed, resetsAt: RESETS_AT }
}

function emptyStoreHost(now: number, toasts: ToastParts[]): WarnHost {
  const store = new Map<string, unknown>()
  return {
    now: () => Promise.resolve(now),
    sessionId: () => Promise.resolve('live-proof'),
    storeGet: (key) => Promise.resolve(store.get(key)),
    storeSet: (key, value) => {
      store.set(key, value)
      return Promise.resolve()
    },
    storeDelete: (key) => {
      store.delete(key)
      return Promise.resolve()
    },
    storeKeys: () => Promise.resolve([...store.keys()]),
    after: (_ms, fn) => {
      fn()
      return { cancel: () => undefined }
    },
    random: () => 0,
    showToast: (parts) => {
      toasts.push(parts)
    },
    debug: () => undefined,
  }
}

async function settled(): Promise<void> {
  for (let turn = 0; turn < 10; turn += 1) await Promise.resolve()
}

describe('the limit toast on the usage recorded on 2026-12-10 (handily-eh6mbu)', () => {
  test('the 7d reading of 82 percent shows one toast that names the limit, once per cycle', async () => {
    const readings = RECORDED.reduce(
      (kept, [at, percent]) => withReadings(kept, [sevenDay(percent)], at * 1000),
      NO_READINGS,
    )
    const [, [lastAt, lastPercent]] = RECORDED
    const now = lastAt * 1000
    const toasts: ToastParts[] = []
    const host = emptyStoreHost(now, toasts)
    const keep = newWarnKeep()
    await warnLimits(host, keep, [sevenDay(lastPercent)], readings)
    await settled()
    await warnLimits(host, keep, [sevenDay(lastPercent)], readings)
    await settled()
    expect(JSON.stringify(toasts)).toBe(
      '[[[{"mark":"waitsForYou"}," 7d limit at 80%"],"full ~21h at this pace · resets in 4d"]]',
    )
  })
})
