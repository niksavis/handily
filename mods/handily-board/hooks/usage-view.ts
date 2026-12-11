import { elapsedText } from './activity'
import {
  type SnapshotWindow,
  type SnapshotWindows,
  WINDOW_KINDS,
  type WindowKind,
  epochSeconds,
  rateOf,
  validWindow,
} from './usage-snapshot'

export const USAGE_READ_EVERY_MS = 15_000
const USAGE_STALE_S = 30 * 60
const FULL_PERCENT = 100
const SECOND_MS = 1000
const HOUR_S = 3600

export type UsageRead = { windows: SnapshotWindows } | undefined

export type UsageText = { head: string; isFresh: boolean; rows: readonly string[] }

const NAMES: Readonly<Record<WindowKind, string>> = { five_hour: '5h', seven_day: '7d' }

type Shown = { kind: WindowKind; window: SnapshotWindow }

function percentText(value: number): string {
  return `${String(Math.round(value))}%`
}

function aheadText(window: SnapshotWindow, kind: WindowKind, nowS: number): string {
  const rate = rateOf(kind, window, nowS)
  const leftS = window.resets_at - nowS
  if (leftS <= 0) return 'reset'
  const used = window.used_percentage
  const fullS = rate > 0 ? ((FULL_PERCENT - used) / rate) * HOUR_S : Number.POSITIVE_INFINITY
  if (fullS < leftS) return `full ~${elapsedText(fullS * SECOND_MS)}`
  const projected = used + (rate * leftS) / HOUR_S
  return `~${percentText(projected)} at reset ${elapsedText(leftS * SECOND_MS)}`
}

function rateText(rate: number): string {
  const shown = rate > 0 && rate < 1 ? rate.toFixed(1) : String(Math.round(rate))
  return `+${shown}%/h`
}

function freshRow({ kind, window }: Shown, nowS: number): string {
  const rate = rateOf(kind, window, nowS)
  return [
    `${NAMES[kind]} ${percentText(window.used_percentage)}`,
    rateText(rate),
    aheadText(window, kind, nowS),
  ].join(' · ')
}

export function usageText(read: UsageRead, nowMs: number): UsageText | undefined {
  const shown: Shown[] = WINDOW_KINDS.flatMap((kind) => {
    const window = validWindow(read?.windows[kind])
    return window === undefined ? [] : [{ kind, window }]
  })
  if (shown.length === 0) return undefined
  const nowS = epochSeconds(nowMs)
  const readAt = Math.max(...shown.map(({ window }) => window.read_at))
  const ageS = Math.max(nowS - readAt, 0)
  const age = `reading ${elapsedText(ageS * SECOND_MS)} old`
  if (ageS > USAGE_STALE_S) {
    const last = shown.map(
      ({ kind, window }) => `${NAMES[kind]} ${percentText(window.used_percentage)}`,
    )
    return { head: `${age} · no verdict`, isFresh: false, rows: [last.join(' · ')] }
  }
  return { head: age, isFresh: true, rows: shown.map((one) => freshRow(one, nowS)) }
}
