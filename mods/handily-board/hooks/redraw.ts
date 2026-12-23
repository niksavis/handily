import { type EngineInterface, update } from 'claude-code'
import type { BoardFindings } from '../types'
import { EMPTY_FINDINGS } from './findings'

const FINDINGS = { plugin: 'handily-board', key: 'findings' } as const

const asked = { count: 0, isRunning: false, isRetryDue: false }

function retrySoon($: EngineInterface): void {
  if (asked.isRetryDue) return
  asked.isRetryDue = true
  $.clock.after(0, () => {
    asked.isRetryDue = false
    void countDraws($, true)
  })
}

async function countDraws($: EngineInterface, isRetry: boolean): Promise<void> {
  const { count } = asked
  asked.isRunning = true
  try {
    await update($, FINDINGS, (current = EMPTY_FINDINGS) => ({
      ...current,
      draws: (current.draws ?? 0) + 1,
    }))
  } catch (error) {
    if (isRetry) {
      $.ui.log(`handily-board: the board was not drawn again: ${String(error)}`, { to: 'debug' })
    } else retrySoon($)
  } finally {
    asked.isRunning = false
  }
  if (asked.count !== count) redrawBoard($)
}

export function redrawBoard($: EngineInterface): void {
  asked.count += 1
  if (!asked.isRunning) void countDraws($, false)
}

export async function drawnWithBoard($: EngineInterface): Promise<BoardFindings> {
  return (await $.state.get(FINDINGS)).value ?? EMPTY_FINDINGS
}
