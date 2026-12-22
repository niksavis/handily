import type { ProcessRunInit, ProcessRunResult } from 'claude-code'
import { byAttention } from './cards'
import { isGoneError } from './liveness'
import { isRecord, type SessionRow, type StoreRow, type StoreSession, type Vendor } from './store'

export const NEEDS_VERSION = 1
export const NEEDS_ARGV = ['steer-it', 'needs', '--json'] as const
export const NEEDS_SESSIONS_AT_MOST = 200
const NEEDS_TIMEOUT_MS = 10_000
const USAGE_ERROR = 2
const NAME_AT_MOST = 65
const FOLDER_AT_MOST = 40
const TEXT_AT_MOST = 200
const MS_PER_SECOND = 1000

const STATES = ['waiting', 'working', 'unknown', 'idle', 'stopped'] as const
const TOOLS: readonly Vendor[] = ['claude', 'codex', 'copilot']

type NeedsState = (typeof STATES)[number]

export type NeedsSession = {
  state: NeedsState
  tool: Vendor
  id: string
  name: string
  folder: string
  text: string
  since: number | null
}

export type NeedsOutcome =
  | { kind: 'read'; sessions: readonly NeedsSession[]; problems: readonly string[] }
  | { kind: 'missing' }
  | { kind: 'old' }
  | { kind: 'failed' }

export type NeedsHost = {
  run: (argv: readonly string[], init: ProcessRunInit) => Promise<ProcessRunResult>
  home: () => Promise<string | undefined>
  debug: (line: string) => void
}

function cut(text: string, atMost: number): string {
  return Array.from(text).slice(0, atMost).join('')
}

function textOf(value: unknown, atMost: number): string | undefined {
  return typeof value === 'string' ? cut(value, atMost) : undefined
}

function sinceOf(value: unknown): number | null | undefined {
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return value * MS_PER_SECOND
}

function sessionOf(value: unknown): NeedsSession | undefined {
  if (!isRecord(value) || typeof value.state !== 'string') return undefined
  const state = STATES.find((one) => one === value.state) ?? 'unknown'
  const tool = TOOLS.find((one) => one === value.tool)
  const id = textOf(value.id, TEXT_AT_MOST)
  const name = textOf(value.name, NAME_AT_MOST)
  const folder = textOf(value.folder, FOLDER_AT_MOST)
  const text = textOf(value.text, TEXT_AT_MOST)
  const since = sinceOf(value.since)
  if (tool === undefined || since === undefined) return undefined
  if (id === undefined || name === undefined || folder === undefined || text === undefined) {
    return undefined
  }
  return { state, tool, id, name, folder, text, since }
}

export function parseNeeds(stdout: string, debug: (line: string) => void): NeedsOutcome {
  let value: unknown
  try {
    value = JSON.parse(stdout)
  } catch {
    debug('handily-board: the output of STEER-IT is not JSON')
    return { kind: 'failed' }
  }
  if (!isRecord(value) || value.version !== NEEDS_VERSION || !Array.isArray(value.sessions)) {
    debug(`handily-board: the output of STEER-IT is not version ${String(NEEDS_VERSION)}`)
    return { kind: 'failed' }
  }
  const raw: readonly unknown[] = value.sessions.slice(0, NEEDS_SESSIONS_AT_MOST)
  const sessions = raw.flatMap((one) => sessionOf(one) ?? [])
  if (sessions.length < raw.length) {
    debug(
      `handily-board: ${String(raw.length - sessions.length)} sessions of STEER-IT were not read`,
    )
  }
  const listed: readonly unknown[] = Array.isArray(value.problems) ? value.problems : []
  const problems = listed.flatMap((one) => textOf(one, TEXT_AT_MOST) ?? [])
  return { kind: 'read', sessions, problems }
}

export async function readNeeds(host: NeedsHost): Promise<NeedsOutcome> {
  let result: ProcessRunResult
  try {
    const cwd = (await host.home()) ?? '/'
    result = await host.run(NEEDS_ARGV, { cwd, timeoutMs: NEEDS_TIMEOUT_MS })
  } catch (error) {
    host.debug(`handily-board: STEER-IT did not run: ${String(error)}`)
    return isGoneError(error) ? { kind: 'missing' } : { kind: 'failed' }
  }
  if (result.exitCode === USAGE_ERROR) return { kind: 'old' }
  return parseNeeds(result.stdout, host.debug)
}

function emptySession(session: NeedsSession, id: string): StoreSession {
  return {
    id,
    updatedAt: session.since ?? 0,
    name: session.name.trim() === '' ? session.tool : session.name,
    project: session.folder === '' ? null : session.folder,
    vendor: session.tool,
    platform: null,
    pid: null,
    pidStart: null,
    state: null,
    stateAt: null,
    now: null,
    nowAt: null,
    next: null,
    waitingOn: session.text === '' ? null : session.text,
    item: null,
    last: null,
    lastAt: null,
    lastOk: null,
  }
}

function ageOf(session: NeedsSession, now: number): number {
  return session.since === null ? Number.POSITIVE_INFINITY : Math.max(now - session.since, 0)
}

function newRow(session: NeedsSession, index: number, now: number, ownId: string): SessionRow {
  const id = session.id === '' ? `steerly-${String(index)}` : session.id
  return {
    kind: 'session',
    key: `steerly:${session.tool}:${id}`,
    session: { ...emptySession(session, id), mtimeMs: 0, isDead: false },
    state: session.state === 'waiting' ? 'needsYou' : 'mayWait',
    isOwn: session.id !== '' && session.id === ownId,
    ageMs: ageOf(session, now),
    isClockAhead: false,
    nowAgeMs: null,
    lastAgeMs: null,
  }
}

function waitingRow(row: SessionRow, session: NeedsSession, now: number): SessionRow {
  if (row.state === 'dead' || row.state === 'needsYou') return row
  return {
    ...row,
    state: 'needsYou',
    ageMs: ageOf(session, now),
    session: {
      ...row.session,
      waitingOn: row.session.waitingOn ?? (session.text === '' ? null : session.text),
    },
  }
}

export function withNeeds(
  rows: readonly StoreRow[],
  sessions: readonly NeedsSession[],
  now: number,
  ownId: string,
): StoreRow[] {
  const merged = new Map(rows.map((row) => [row.key, row]))
  for (const [index, session] of sessions.entries()) {
    if (session.state !== 'waiting' && session.state !== 'unknown') continue
    const known = session.id === '' ? undefined : merged.get(`session:${session.id}`)
    if (known === undefined) {
      const row = newRow(session, index, now, ownId)
      merged.set(row.key, row)
    } else if (known.kind === 'session' && session.state === 'waiting') {
      merged.set(known.key, waitingRow(known, session, now))
    }
  }
  return [...merged.values()].sort(byAttention)
}

export function needsNote(outcome: NeedsOutcome | undefined): string | null {
  switch (outcome?.kind) {
    case undefined:
      return null
    case 'missing':
      return 'No steer-it command. Install STEER-IT.'
    case 'old':
      return 'STEER-IT is too old for this board.'
    case 'failed':
      return 'STEER-IT gave no list of sessions.'
    case 'read':
      return outcome.problems.length === 0 ? null : `STEER-IT: ${outcome.problems.join(' ')}`
  }
}
