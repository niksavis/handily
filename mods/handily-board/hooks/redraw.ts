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

export function redrawBoard($: EngineInterface): void {
  asked.count += 1
  if (!asked.isRunning) void countDraws($)
}

export async function drawnWithBoard($: EngineInterface): Promise<BoardFindings> {
  return (await $.state.get(FINDINGS)).value ?? EMPTY_FINDINGS
}
