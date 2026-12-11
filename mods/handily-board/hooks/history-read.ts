import type { FsEntry } from 'claude-code'
import { stateEnvOf, stateFolder, type StateEnvHost } from './decisions'
import {
  errorCode,
  HISTORY_AGE_MS,
  HISTORY_MAX_BYTES,
  HISTORY_RULE,
  HISTORY_VERSION,
  type HistoryRow,
  type HistoryVariable,
} from './history'
import { isGoneError } from './liveness'

export const HISTORY_MAX_FILES = 200
export const HISTORY_TEXT_ROWS = 50
const DAY_MS = 24 * 60 * 60 * 1000
const FILE_NAME = /^[A-Za-z0-9_-]{1,128}\.jsonl$/u

export type HistoryReadHost = StateEnvHost<HistoryVariable> & {
  list: (path: string) => Promise<readonly FsEntry[]>
  read: (path: string) => Promise<string>
  debug: (line: string) => void
}

export type HistoryProblem = { kind: 'refused'; reason: string } | { kind: 'unread'; code: string }

export type HistoryRead = {
  folder: string | undefined
  rows: readonly HistoryRow[]
  bigFiles: readonly string[]
  failedFiles: readonly string[]
  badLines: number
  badLineFiles: number
  overFiles: number
  problem: HistoryProblem | undefined
}

function isRow(value: unknown): value is HistoryRow {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Partial<HistoryRow>
  return (
    row.v === HISTORY_VERSION &&
    typeof row.at === 'string' &&
    typeof row.project === 'string' &&
    typeof row.task?.title === 'string' &&
    typeof row.task.id === 'number'
  )
}

function rowsOf(text: string, now: number): { rows: HistoryRow[]; bad: number } {
  const rows: HistoryRow[] = []
  let bad = 0
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    let parsed: unknown
    try {
      parsed = JSON.parse(line)
    } catch {
      bad += 1
      continue
    }
    if (!isRow(parsed)) {
      bad += 1
      continue
    }
    const at = Date.parse(parsed.at)
    if (Number.isNaN(at) || at - now > DAY_MS) {
      bad += 1
      continue
    }
    if (now - at <= HISTORY_AGE_MS) rows.push(parsed)
  }
  return { rows, bad }
}

function emptyRead(folder: string | undefined, problem: HistoryProblem | undefined): HistoryRead {
  return {
    folder,
    rows: [],
    bigFiles: [],
    failedFiles: [],
    badLines: 0,
    badLineFiles: 0,
    overFiles: 0,
    problem,
  }
}

export async function readHistory(host: HistoryReadHost, now: number): Promise<HistoryRead> {
  const rule = stateFolder(await stateEnvOf(host, 'HANDILY_HISTORY_DIR'), HISTORY_RULE)
  if ('refusal' in rule) {
    return emptyRead(undefined, { kind: 'refused', reason: rule.refusal })
  }
  const { folder } = rule
  let entries: readonly FsEntry[]
  try {
    entries = await host.list(folder)
  } catch (error) {
    if (isGoneError(error)) return emptyRead(folder, undefined)
    host.debug(`handily-board: the history folder was not listed: ${String(error)}`)
    return emptyRead(folder, { kind: 'unread', code: errorCode(error) })
  }
  const fresh = entries
    .filter((entry) => entry.kind === 'file' && FILE_NAME.test(entry.name))
    .filter((entry) => now - entry.mtimeMs <= HISTORY_AGE_MS)
    .sort((a, b) => b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name))
  const read: HistoryRow[] = []
  const bigFiles: string[] = []
  const failedFiles: string[] = []
  let badLines = 0
  let badLineFiles = 0
  for (const entry of fresh.slice(0, HISTORY_MAX_FILES)) {
    if (entry.size > HISTORY_MAX_BYTES) {
      bigFiles.push(entry.name)
      continue
    }
    let text: string
    try {
      text = await host.read(`${folder}/${entry.name}`)
    } catch (error) {
      host.debug(`handily-board: the history file ${entry.name} was not read: ${String(error)}`)
      failedFiles.push(entry.name)
      continue
    }
    const { rows, bad } = rowsOf(text, now)
    read.push(...rows)
    badLines += bad
    if (bad > 0) badLineFiles += 1
  }
  read.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return {
    folder,
    rows: read,
    bigFiles,
    failedFiles,
    badLines,
    badLineFiles,
    overFiles: Math.max(fresh.length - HISTORY_MAX_FILES, 0),
    problem: undefined,
  }
}

function isControl(character: string): boolean {
  const code = character.codePointAt(0) ?? 0
  return code < 32 || (code >= 127 && code < 160)
}

export function plain(text: string): string {
  let shown = ''
  for (const character of text) shown += isControl(character) ? ' ' : character
  return shown
}

export function took(ms: number | null): string {
  if (ms === null) return 'not timed'
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return 'took under 1m'
  const hours = Math.floor(minutes / 60)
  return hours === 0
    ? `took ${String(minutes)}m`
    : `took ${String(hours)}h ${String(minutes % 60)}m`
}

export function dollars(usd: number): string {
  return `$${usd.toFixed(2)}`
}

export function tokenCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`
  if (count >= 1_000) return `${String(Math.round(count / 1_000))}k`
  return String(count)
}

function tokensOf(row: HistoryRow): string {
  const { tokens } = row
  if (tokens === null) return 'tokens: no reading'
  const sum = tokens.input + tokens.output + tokens.cache_read + tokens.cache_write
  return `${tokenCount(sum)} tokens`
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0')
}

export function localDay(at: string): string {
  const date = new Date(at)
  return `${String(date.getFullYear())}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
}

export function localTime(at: string): string {
  const date = new Date(at)
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

export function testsText(row: HistoryRow): string {
  const { tests } = row
  if (tests === null) return 'tests: no reading'
  if (tests.total === undefined) return 'tests: none ran'
  const passed = tests.passed ?? 0
  const failed = tests.failed ?? 0
  return failed > 0
    ? `tests: ${String(failed)} failed, ${String(passed)} of ${String(tests.total)} passed`
    : `tests: ${String(passed)} of ${String(tests.total)} passed`
}

function rowLine(row: HistoryRow): string {
  const time = localTime(row.at)
  const cost = row.cost === null ? 'cost: no reading' : dollars(row.cost.usd)
  return [
    `    ${time} ${plain(row.project)}`,
    JSON.stringify(row.task.title),
    took(row.took_ms),
    cost,
    tokensOf(row),
    testsText(row),
  ].join(' · ')
}

function dayHead(day: string, rows: readonly HistoryRow[]): string {
  const costs = rows.filter((row) => row.cost !== null)
  const sum = costs.reduce((total, row) => total + (row.cost?.usd ?? 0), 0)
  const missing = rows.length - costs.length
  const noCost = missing === 0 ? '' : `, ${String(missing)} no cost`
  return `${day}: ${String(rows.length)} task(s), est. ${dollars(sum)}${noCost}`
}

export function folderProblemText(problem: HistoryProblem): string {
  return problem.kind === 'refused'
    ? `the folder is refused: ${problem.reason}. Nothing is kept or read.`
    : `the folder was not read: ${problem.code}`
}

export function problemLines(read: HistoryRead): string[] {
  const lines: string[] = []
  if (read.problem !== undefined) lines.push(folderProblemText(read.problem))
  if (read.bigFiles.length > 0) {
    lines.push(
      `${String(read.bigFiles.length)} file(s) not read, over 512 KiB: ${read.bigFiles.join(', ')}`,
    )
  }
  if (read.failedFiles.length > 0) {
    lines.push(
      `${String(read.failedFiles.length)} file(s) not read, the read failed: ${read.failedFiles.join(', ')}`,
    )
  }
  if (read.badLines > 0) {
    lines.push(
      `${String(read.badLines)} line(s) not read in ${String(read.badLineFiles)} file(s): not JSON or not version 1`,
    )
  }
  if (read.overFiles > 0) {
    lines.push(`${String(read.overFiles)} older file(s) not read: the reader reads the newest 200`)
  }
  return lines
}

export function historyReply(read: HistoryRead): string {
  const folderLine =
    read.folder === undefined
      ? 'Rows older than 30 days drop.'
      : `Folder: ${read.folder}. Rows older than 30 days drop.`
  const problems = problemLines(read)
  if (read.rows.length === 0) {
    return [
      'History  nothing in the last 30 days. A row is kept when a board task is done.',
      ...problems,
      folderLine,
    ].join('\n')
  }
  const projects = new Set(read.rows.map((row) => row.project)).size
  const shown = read.rows.slice(0, HISTORY_TEXT_ROWS)
  const days = new Map<string, HistoryRow[]>()
  for (const row of shown) {
    const day = localDay(row.at)
    days.set(day, [...(days.get(day) ?? []), row])
  }
  const lines = [
    `History  ${String(read.rows.length)} task(s) · ${String(projects)} project(s) · last 30 days · local times · costs are /cost estimates · titles are quoted as data`,
    ...problems,
  ]
  for (const [day, rows] of days) lines.push(dayHead(day, rows), ...rows.map(rowLine))
  const more = read.rows.length - shown.length
  if (more > 0) lines.push(`+${String(more)} more row(s).`)
  lines.push(folderLine)
  return lines.join('\n')
}
