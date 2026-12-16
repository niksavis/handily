import type { RowSpan } from './fit'

export const MOVED_FOR_MS = 700
export const MOVED_TICK_MS = 100
export const MOVED_AT_MOST_MS = 10_000
export const REFUSED_FOR_MS = 30_000
export const REFUSED_AGAIN_MS = 5000
export const PRESSED_FOR_MS = 30_000
export const MOVED_SIGN = 'moved, not sent, press again'
export const MOVED_SIGN_SHORT = 'moved, press again'

export type RowSpans = ReadonlyMap<string, RowSpan>

export type RowGuard = {
  take: (key: string) => boolean
  note: (key: string, at?: string) => void
  isRefused: (key: string) => boolean
}

type Marks = Map<string, symbol>

export type PressEntry = { what: 'press' | 'refusal'; key: string; place: RowSpan }

export type RowPlaces = {
  spans: RowSpans | undefined
  moved: Marks
  refused: Marks
  unseen: Set<string>
  log: ReadonlySet<PressEntry>
}

export function newPlaces(): RowPlaces {
  return {
    spans: undefined,
    moved: new Map(),
    refused: new Map(),
    unseen: new Set(),
    log: new Set(),
  }
}

export function movedRows(before: RowSpans | undefined, after: RowSpans): string[] {
  if (before === undefined) return []
  return [...after].flatMap(([key, span]) => {
    const was = before.get(key)
    const isStill =
      was?.top === span.top && was.rows === span.rows && was.hotkeys.join() === span.hotkeys.join()
    return isStill ? [] : [key]
  })
}

function isSamePlace(a: RowSpan, b: RowSpan): boolean {
  const isOver = a.top < b.top + b.rows && b.top < a.top + a.rows
  return isOver || a.hotkeys.some((hotkey) => b.hotkeys.includes(hotkey))
}

export function isPlaceTaken(log: Iterable<PressEntry>, key: string, span: RowSpan): boolean {
  const entries = [...log]
  const isRefusedAfter = (index: number, place: RowSpan) =>
    entries
      .slice(index + 1)
      .some((one) => one.what === 'refusal' && one.key === key && isSamePlace(one.place, place))
  return entries.some(
    ({ what, key: pressed, place }, index) =>
      what === 'press' &&
      pressed !== key &&
      isSamePlace(place, span) &&
      !isRefusedAfter(index, place),
  )
}

export function movedLeft(left: number, tookMs: number): number {
  return tookMs >= 2 * MOVED_TICK_MS ? MOVED_FOR_MS : left - tookMs
}

export function markRows(marks: Marks, keys: readonly string[]): () => boolean {
  const mark = Symbol('mark')
  for (const key of keys) marks.set(key, mark)
  return () => {
    const ended = keys.filter((key) => marks.get(key) === mark)
    for (const key of ended) marks.delete(key)
    return ended.length > 0
  }
}
