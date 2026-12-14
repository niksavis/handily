import { elapsedText } from './activity'
import {
  type SnapshotWindow,
  type SnapshotWindows,
  WINDOW_KINDS,
  WINDOW_SPAN_S,
  type WindowKind,
  epochSeconds,
  knownRateOf,
  roomOf,
  validWindow,
} from './usage-snapshot'

export const USAGE_READ_EVERY_MS = 15_000
const USAGE_STALE_S = 30 * 60
const FULL_PERCENT = 100
const ON_TRACK_PERCENT = 90
const SECOND_MS = 1000
const HOUR_S = 3600
const SEP = ' · '

export type UsageRead = { windows: SnapshotWindows } | undefined

export type UsageMark = 'good' | 'warn' | 'none'

export type UsageText = {
  mark: UsageMark
  head: string
  isFresh: boolean
  rows: readonly string[]
  folded: string | undefined
  inline: string | undefined
}

const NAMES: Readonly<Record<WindowKind, string>> = { five_hour: '5h', seven_day: '7d' }

const NO_READING: UsageText = {
  mark: 'none',
  head: 'no reading yet',
  isFresh: false,
  rows: ['limits show after the first reply'],
  folded: undefined,
  inline: undefined,
}

type Pace =
  | { kind: 'none'; leftS: number }
  | { kind: 'full'; rate: number; fullS: number; leftS: number }
  | { kind: 'reset'; rate: number; projected: number; leftS: number }

type Shown = { kind: WindowKind; window: SnapshotWindow; pace: Pace }

function percentText(value: number): string {
  return `${String(Math.round(value))}%`
}

function rateText(rate: number): string {
  const shown = rate > 0 && rate < 1 ? rate.toFixed(1) : String(Math.round(rate))
  return `+${shown}%/h`
}

function timeText(seconds: number): string {
  return elapsedText(seconds * SECOND_MS)
}

function paceOf(kind: WindowKind, window: SnapshotWindow, nowS: number): Pace {
  const leftS = window.resets_at - nowS
  const rate = knownRateOf(kind, window, nowS)
  if (rate === undefined || leftS <= 0) return { kind: 'none', leftS }
  const room = FULL_PERCENT - window.used_percentage
  const fullS = rate > 0 ? (room / rate) * HOUR_S : Number.POSITIVE_INFINITY
  if (fullS < leftS) return { kind: 'full', rate, fullS, leftS }
  return { kind: 'reset', rate, projected: window.used_percentage + (rate * leftS) / HOUR_S, leftS }
}

function isFiveHourSlow(one: Shown): boolean {
  return (
    one.kind === 'five_hour' && one.pace.kind === 'reset' && one.pace.projected < ON_TRACK_PERCENT
  )
}

function usedText({ kind, window }: Shown): string {
  return `${NAMES[kind]} ${percentText(window.used_percentage)}`
}

function aheadText(one: Shown): string {
  const { pace } = one
  if (pace.kind === 'full') {
    return one.kind === 'five_hour'
      ? `waits ${timeText(pace.leftS - pace.fullS)}`
      : `full ~${timeText(pace.fullS)}`
  }
  if (pace.kind === 'reset' && isFiveHourSlow(one)) {
    return `${percentText(FULL_PERCENT - pace.projected)} unused at reset ${timeText(pace.leftS)}`
  }
  if (pace.kind === 'reset')
    return `~${percentText(pace.projected)} at reset ${timeText(pace.leftS)}`
  return pace.leftS > 0 ? `reset in ${timeText(pace.leftS)}` : 'reset'
}

function rowText(one: Shown): string {
  if (one.pace.kind === 'none') return [usedText(one), aheadText(one)].join(SEP)
  return [usedText(one), rateText(one.pace.rate), aheadText(one)].join(SEP)
}

function inlinePart(one: Shown): string {
  const { pace } = one
  if (pace.kind === 'none') return usedText(one)
  const ahead =
    pace.kind === 'full' ? `full ~${timeText(pace.fullS)}` : `~${percentText(pace.projected)}`
  return [usedText(one), rateText(pace.rate), ahead].join(' ')
}

type Verdict = { mark: UsageMark; words: string }

function fiveHourVerdict(one: Shown | undefined): Verdict {
  if (one === undefined) return { mark: 'none', words: '5h no pace yet' }
  const { pace } = one
  if (pace.kind === 'full') {
    return { mark: 'warn', words: `5h too fast${SEP}full ~${timeText(pace.fullS)}` }
  }
  if (pace.kind === 'none') return { mark: 'none', words: '5h no pace yet' }
  if (pace.projected < ON_TRACK_PERCENT) return { mark: 'none', words: '5h slow' }
  return { mark: 'good', words: '5h on track' }
}

function isTooFast(one: Shown | undefined): boolean {
  return one?.pace.kind === 'full'
}

export function usageText(read: UsageRead, nowMs: number): UsageText {
  const nowS = epochSeconds(nowMs)
  const shown: Shown[] = WINDOW_KINDS.flatMap((kind) => {
    const window = validWindow(read?.windows[kind])
    return window === undefined ? [] : [{ kind, window, pace: paceOf(kind, window, nowS) }]
  })
  if (shown.length === 0) return NO_READING
  const readAt = Math.max(...shown.map(({ window }) => window.read_at))
  const ageS = Math.max(nowS - readAt, 0)
  const age = timeText(ageS)
  const used = shown.map(usedText).join(SEP)
  if (ageS > USAGE_STALE_S) {
    return {
      mark: 'none',
      head: `reading ${age} old${SEP}no verdict`,
      isFresh: false,
      rows: [`${used} at ${clockOf(readAt)}`],
      folded: undefined,
      inline: undefined,
    }
  }
  const fiveHour = shown.find((one) => one.kind === 'five_hour')
  const week = shown.find((one) => one.kind === 'seven_day')
  const verdict = fiveHourVerdict(fiveHour)
  const isWeekFast = isTooFast(week)
  const mark: UsageMark = isWeekFast ? 'warn' : verdict.mark
  const head = isWeekFast
    ? [verdict.words, '7d too fast', age].join(SEP)
    : verdict.mark === 'warn'
      ? verdict.words
      : [verdict.words, `reading ${age} old`].join(SEP)
  return {
    mark,
    head,
    isFresh: true,
    rows: [...shown.map(rowText), ...roomRows(read)],
    folded: used,
    inline: [verdict.words, ...shown.map(inlinePart), age].join(SEP),
  }
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0')
}

function clockOf(atS: number): string {
  const date = new Date(atS * SECOND_MS)
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

function roomRows(read: UsageRead): string[] {
  const room = read === undefined ? undefined : roomOf(read.windows)
  if (room === undefined) return []
  return [`7d room ${String(room.windows)} × 5h${SEP}~${percentText(room.share)} each`]
}

type WindowVerdict = 'too fast' | 'on track' | 'slow' | 'no pace yet'

function verdictOf(kind: WindowKind, pace: Pace): WindowVerdict {
  if (pace.kind === 'full') return 'too fast'
  if (pace.kind === 'none') return 'no pace yet'
  if (kind === 'seven_day') return 'on track'
  return pace.projected < ON_TRACK_PERCENT ? 'slow' : 'on track'
}

function projectedOf(window: SnapshotWindow, pace: Pace): number | null {
  if (pace.kind === 'none') return null
  return Math.round(window.used_percentage + (pace.rate * Math.max(pace.leftS, 0)) / HOUR_S)
}

export function usageFileOf(read: UsageRead, nowMs: number): Record<string, unknown> | null {
  if (read === undefined) return null
  const nowS = epochSeconds(nowMs)
  const shown: Shown[] = WINDOW_KINDS.flatMap((kind) => {
    const window = validWindow(read.windows[kind])
    return window === undefined ? [] : [{ kind, window, pace: paceOf(kind, window, nowS) }]
  })
  if (shown.length === 0) return null
  const readAt = Math.max(...shown.map(({ window }) => window.read_at))
  const isFresh = nowS - readAt <= USAGE_STALE_S
  const room = isFresh ? roomOf(read.windows) : undefined
  return {
    at: readAt,
    windows: shown.map(({ kind, window, pace }) => {
      const known: Pace = isFresh ? pace : { kind: 'none', leftS: pace.leftS }
      return {
        kind,
        length_s: WINDOW_SPAN_S[kind],
        used: window.used_percentage,
        resets_at: window.resets_at,
        projected: projectedOf(window, known),
        full_at: known.kind === 'full' ? window.read_at + Math.round(known.fullS) : null,
        verdict: verdictOf(kind, known),
        source: 'claude.rateLimits',
      }
    }),
    room:
      room === undefined
        ? null
        : {
            of: 'seven_day',
            per: 'five_hour',
            share: Math.round(room.share),
            windows: room.windows,
          },
  }
}
