import { type EngineInterface, type Timer, update } from 'claude-code'
import type { BoardFindings } from '../types'
import { EMPTY_FINDINGS } from './findings'

const FINDINGS = { plugin: 'handily-board', key: 'findings' } as const

const RETRY_AFTER_MS = [0, 50, 100, 200, 500, 1000, 2000, 5000] as const

const asked: { count: number; isRunning: boolean; tries: number; retry: Timer | undefined } = {
  count: 0,
  isRunning: false,
  tries: 0,
  retry: undefined,
}

function noteWritten(): void {
  asked.retry?.cancel()
  asked.retry = undefined
  asked.tries = 0
}

function retryLater($: EngineInterface, error: unknown): void {
  if (asked.retry !== undefined) return
  const wait = RETRY_AFTER_MS[asked.tries]
  if (wait === undefined) {
    asked.tries = 0
    $.ui.log(`handily-board: the board was not drawn again: ${String(error)}`, { to: 'debug' })
    return
  }
  asked.tries += 1
  asked.retry = $.clock.after(wait, () => {
    asked.retry = undefined
    if (!asked.isRunning) void countDraws($)
  })
}

async function countDraws($: EngineInterface): Promise<void> {
  const { count } = asked
  asked.isRunning = true
  try {
    await update($, FINDINGS, (current = EMPTY_FINDINGS) => ({
      ...current,
      draws: (current.draws ?? 0) + 1,
    }))
    noteWritten()
  } catch (error) {
    retryLater($, error)
  } finally {
    asked.isRunning = false
  }
  if (asked.count !== count) redrawBoard($)
}

const TIME_STEP_MS = 60_000
const FRESH_FOR_MS = 70_000
const TICK_DRAWN_WITHIN_MS = 250
const TICK_EARLY_MS = 1_000

const shown: { tickAt: number | undefined; changedAt: number; drawnAt: number } = {
  tickAt: undefined,
  changedAt: 0,
  drawnAt: 0,
}

export function noteBoardDrawn(now: number): void {
  const { tickAt } = shown
  const isTick = tickAt !== undefined && now >= tickAt && now - tickAt < TICK_DRAWN_WITHIN_MS
  if (!isTick) shown.changedAt = now
  shown.drawnAt = now
}

export function isTimeDue(now: number): boolean {
  const isFresh = now - shown.changedAt < FRESH_FOR_MS
  return isFresh || now - shown.drawnAt >= TIME_STEP_MS - TICK_EARLY_MS
}

export function isAgeInSeconds(starts: readonly (number | null)[]): boolean {
  return starts.some((start) => start !== null && shown.drawnAt - start < TIME_STEP_MS)
}

export function boardDrawnAt(): number {
  return shown.drawnAt
}

export function redrawOnTick($: EngineInterface, now: number): void {
  shown.tickAt = now
  redrawBoard($)
}

export function redrawBoard($: EngineInterface): void {
  asked.count += 1
  if (!asked.isRunning) void countDraws($)
}

export async function drawnWithBoard($: EngineInterface): Promise<BoardFindings> {
  return (await $.state.get(FINDINGS)).value ?? EMPTY_FINDINGS
}
