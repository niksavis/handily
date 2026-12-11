import type { BoardActivity, BoardList, BoardTask, BoardTestsRun } from '../types'
import { maskedCredentials } from './credentials'
import {
  type StateEnvHost,
  type StateRule,
  sessionFile,
  stateEnvOf,
  stateFolder,
} from './decisions'

export const HISTORY_RULE: StateRule = {
  variable: 'HANDILY_HISTORY_DIR',
  folder: 'handily-board/history',
}
export const HISTORY_VERSION = 1
export const HISTORY_AGE_MS = 30 * 24 * 60 * 60 * 1000
export const HISTORY_MAX_ROWS = 1000
export const HISTORY_MAX_BYTES = 512 * 1024

export type HistoryVariable = 'HANDILY_HISTORY_DIR'

export type HistorySession = { name: string; id: string; project: string }

type MissingReason = 'never_started' | 'no_ledger' | 'no_reader'

export type HistoryRow = {
  v: typeof HISTORY_VERSION
  at: string
  project: string
  session: string
  sessionId: string
  task: { id: number; title: string; by: BoardTask['by']; item: string | null }
  started_at: string | null
  took_ms: number | null
  calls: number | null
  cost: { usd: number; split: boolean; unknown_price: boolean } | null
  tokens: {
    input: number
    output: number
    cache_read: number
    cache_write: number
    split: boolean
  } | null
  tests: {
    runs: number
    runner?: string
    passed?: number
    failed?: number
    total?: number
    at?: string
  } | null
  why: Partial<Record<'took_ms' | 'calls' | 'cost' | 'tokens' | 'tests', MissingReason>>
}

export type HistoryHost = StateEnvHost<HistoryVariable> & {
  session: () => Promise<HistorySession>
  exists: (path: string) => Promise<boolean>
  read: (path: string) => Promise<string>
  write: (path: string, text: string) => Promise<void>
  log: (line: string) => void
}

export type HistoryKeep = { queue: Promise<void> }

export function historyKeep(): HistoryKeep {
  return { queue: Promise.resolve() }
}

function isOwnDone(task: BoardTask | undefined): boolean {
  return task !== undefined && task.for !== 'person' && task.status === 'completed'
}

export function finishedTasks(before: BoardList, after: BoardList): BoardTask[] {
  return after.tasks.filter(
    (task) => isOwnDone(task) && !isOwnDone(before.tasks.find((one) => one.id === task.id)),
  )
}

function iso(at: number): string {
  return new Date(at).toISOString()
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function testRunsOf(value: unknown): readonly BoardTestsRun[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return []
    const run = item as { endedAt?: unknown; agent?: unknown; outcome?: unknown }
    const outcome = run.outcome as { kind?: unknown } | null | undefined
    if (!isNumber(run.endedAt) || typeof outcome?.kind !== 'string') return []
    const fields = run.outcome as Record<string, unknown>
    return [
      {
        endedAt: run.endedAt,
        agent: typeof run.agent === 'string' ? run.agent : null,
        outcome: {
          kind: outcome.kind,
          ...(typeof fields.runner === 'string' ? { runner: fields.runner } : {}),
          ...(isNumber(fields.passed) ? { passed: fields.passed } : {}),
          ...(isNumber(fields.failed) ? { failed: fields.failed } : {}),
          ...(isNumber(fields.total) ? { total: fields.total } : {}),
        },
      },
    ]
  })
}

function testsOf(
  startedAt: number,
  now: number,
  runs: readonly BoardTestsRun[],
): NonNullable<HistoryRow['tests']> {
  const inside = runs.filter((run) => run.endedAt >= startedAt && run.endedAt <= now)
  const last = inside
    .filter(
      (run) =>
        run.outcome.kind === 'tests' &&
        run.outcome.passed !== undefined &&
        run.outcome.failed !== undefined &&
        run.outcome.total !== undefined,
    )
    .sort((a, b) => b.endedAt - a.endedAt)[0]
  if (last === undefined) return { runs: inside.length }
  return {
    runs: inside.length,
    ...(typeof last.outcome.runner === 'string' ? { runner: last.outcome.runner } : {}),
    passed: last.outcome.passed ?? 0,
    failed: last.outcome.failed ?? 0,
    total: last.outcome.total ?? 0,
    at: iso(last.endedAt),
  }
}

export function historyRow(
  task: BoardTask,
  activity: BoardActivity,
  session: HistorySession,
  now: number,
  testRuns?: readonly BoardTestsRun[],
): HistoryRow {
  const clock = activity.clocks[String(task.id)]
  const spend = activity.spend?.[String(task.id)]
  const tookMs = clock?.endedAt == null ? null : clock.endedAt - clock.startedAt
  const calls = clock?.endCalls == null ? null : clock.endCalls - clock.startCalls
  const hasLedger = activity.spendUsd !== undefined && activity.spendUsd !== null
  const cost =
    clock === undefined || !hasLedger
      ? null
      : {
          usd: Math.round((spend?.usd ?? 0) * 10_000) / 10_000,
          split: spend?.isUsdSplit ?? false,
          unknown_price: spend?.hasUnknownPrice ?? false,
        }
  const tokens =
    clock === undefined
      ? null
      : {
          input: Math.round(spend?.input ?? 0),
          output: Math.round(spend?.output ?? 0),
          cache_read: Math.round(spend?.cacheRead ?? 0),
          cache_write: Math.round(spend?.cacheWrite ?? 0),
          split: spend?.isTokensSplit ?? false,
        }
  const why: HistoryRow['why'] =
    clock === undefined
      ? {
          took_ms: 'never_started',
          calls: 'never_started',
          cost: 'never_started',
          tokens: 'never_started',
          tests: 'never_started',
        }
      : {
          ...(hasLedger ? {} : { cost: 'no_ledger' as const }),
          ...(testRuns === undefined ? { tests: 'no_reader' as const } : {}),
        }
  return {
    v: HISTORY_VERSION,
    at: iso(now),
    project: session.project,
    session: session.name,
    sessionId: session.id,
    task: { id: task.id, title: maskedCredentials(task.title), by: task.by, item: task.item },
    started_at: clock === undefined ? null : iso(clock.startedAt),
    took_ms: tookMs,
    calls,
    cost,
    tokens,
    tests:
      clock === undefined || testRuns === undefined
        ? null
        : testsOf(clock.startedAt, now, testRuns),
    why,
  }
}

function rowKey(row: { task?: { id?: unknown }; started_at?: unknown; at?: unknown }): string {
  return `${String(row.task?.id)}@${String(row.started_at ?? row.at)}`
}

type KeptLine = { text: string; key: string; at: number }

function keptLines(written: string, now: number): KeptLine[] {
  return written.split('\n').flatMap((text) => {
    if (text.trim() === '') return []
    try {
      const parsed: unknown = JSON.parse(text)
      if (typeof parsed !== 'object' || parsed === null) return []
      const row = parsed as { at?: unknown; task?: { id?: unknown }; started_at?: unknown }
      const at = typeof row.at === 'string' ? Date.parse(row.at) : Number.NaN
      if (Number.isNaN(at) || now - at > HISTORY_AGE_MS) return []
      return [{ text, key: rowKey(row), at }]
    } catch {
      return []
    }
  })
}

export function historyText(written: string, rows: readonly HistoryRow[], now: number): string {
  const fresh = new Set(rows.map(rowKey))
  const lines = [
    ...keptLines(written, now)
      .filter((line) => !fresh.has(line.key))
      .map((line) => line.text),
    ...rows.map((row) => JSON.stringify(row)),
  ].slice(-HISTORY_MAX_ROWS)
  const encoder = new TextEncoder()
  let size = lines.reduce((sum, line) => sum + encoder.encode(line).length + 1, 0)
  while (size > HISTORY_MAX_BYTES && lines.length > 1) {
    size -= encoder.encode(lines.shift() ?? '').length + 1
  }
  return lines.length === 0 ? '' : `${lines.join('\n')}\n`
}

export function historyRows(
  before: BoardList,
  after: BoardList,
  activity: BoardActivity,
  session: HistorySession,
  now: number,
  testRuns?: readonly BoardTestsRun[],
): HistoryRow[] {
  return finishedTasks(before, after).map((task) =>
    historyRow(task, activity, session, now, testRuns),
  )
}

async function writeHistory(
  host: HistoryHost,
  rows: readonly HistoryRow[],
  now: number,
): Promise<void> {
  if (rows.length === 0) return
  const rule = stateFolder(await stateEnvOf(host, 'HANDILY_HISTORY_DIR'), HISTORY_RULE)
  if ('refusal' in rule) {
    host.log(`handily-board: no history file: ${rule.refusal}`)
    return
  }
  const session = await host.session()
  const path = sessionFile(rule.folder, session.id)
  if (path === undefined) {
    host.log('handily-board: no history file: the session id is not a plain name')
    return
  }
  const written = (await host.exists(path)) ? await host.read(path) : ''
  await host.write(path, historyText(written, rows, now))
}

const ERROR_CODE = /\bE[A-Z]{2,}\b/u

export function errorCode(error: unknown): string {
  return (
    ERROR_CODE.exec(error instanceof Error ? error.message : String(error))?.[0] ?? 'not readable'
  )
}

export function withOwnRows(own: readonly HistoryRow[], rows: readonly HistoryRow[]): HistoryRow[] {
  const keyOf = (row: HistoryRow) =>
    `${row.sessionId}:${String(row.task.id)}:${row.started_at ?? row.at}`
  const added = new Set(rows.map(keyOf))
  return [...own.filter((row) => !added.has(keyOf(row))), ...rows].slice(-HISTORY_MAX_ROWS)
}

export async function noteHistory(
  host: HistoryHost,
  keep: HistoryKeep,
  rows: readonly HistoryRow[],
  now: number,
): Promise<string | undefined> {
  let problem: string | undefined
  const run = async () => {
    try {
      await writeHistory(host, rows, now)
      problem = undefined
    } catch (error) {
      host.log(`handily-board: the history file was not written: ${String(error)}`)
      problem = errorCode(error)
    }
  }
  const done = keep.queue.then(run, run)
  keep.queue = done
  await done
  return problem
}
