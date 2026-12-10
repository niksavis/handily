import type { FsEntry } from 'claude-code'
import type { BoardList, BoardTask, BoardTaskKind } from '../types'
import { stateEnvOf, stateFolder, type StateEnvHost, type StateRule } from './decisions'
import { type FailureKind, FAILURES_KEPT } from './failures'
import { isGoneError } from './liveness'
import { needsOwnWindow } from './remote'
import { isRecord } from './store'
import { isForPerson, recommendedOption } from './tasks'

export const SHARE_EVERY_MS = 60_000
export const SHARED_FOR_MS = 3 * SHARE_EVERY_MS
export const SHARED_READ_EVERY_MS = 5_000
export const SHARED_RULE: StateRule = {
  variable: 'HANDILY_BOARDS_DIR',
  folder: 'handily-board/boards',
}
const SHARED_FORMAT = 'handily.board'
const SHARED_VERSION = 1
const FILES_AT_MOST = 50
const BYTES_AT_MOST = 64 * 1024
const TASKS_AT_MOST = 20
const OPTIONS_AT_MOST = 4
const TEXT_AT_MOST = 200
const NAME_AT_MOST = 40
const SHORT_ID = 4
const FILE_NAME = /^[A-Za-z0-9_-]{1,128}\.json$/u
const KINDS: readonly BoardTaskKind[] = ['do', 'answer', 'decide']
const STATES: readonly SharedState[] = ['working', 'waiting', 'idle']
const FAILURE_KINDS: readonly FailureKind[] = ['commit', 'push', 'ci', 'tests']
const WAITS_ON_AT_MOST = 40

export type SharedState = 'working' | 'waiting' | 'idle'

export type SharedFailure = { kind: FailureKind; at: number; passedAt: number | null }

export type SharedBeat = {
  state: SharedState
  waitsOn: string | null
  failures: readonly SharedFailure[]
}

export const IDLE_BEAT: SharedBeat = { state: 'idle', waitsOn: null, failures: [] }

export type SharedVariable = 'HANDILY_BOARDS_DIR' | 'XDG_STATE_HOME' | 'HOME' | 'LOCALAPPDATA'

export type SharedTask = {
  id: number
  kind: BoardTaskKind
  title: string
  options: readonly string[]
  recommended: number | null
  askedAt: number | null
  takesAnswer: boolean
}

export type SharedBoard = {
  id: string
  name: string
  doing: string | null
  tasks: readonly SharedTask[]
  state: SharedState | null
  waitsOn: string | null
  failures: readonly SharedFailure[]
  updatedAt: number
}

export type ShareHost = StateEnvHost<SharedVariable> & {
  now: () => Promise<number>
  session: () => Promise<{ id: string; name: string }>
  write: (path: string, text: string) => Promise<void>
  debug: (line: string) => void
}

export type SharedReadHost = StateEnvHost<SharedVariable> & {
  list: (path: string) => Promise<readonly FsEntry[]>
  read: (path: string) => Promise<string>
  debug: (line: string) => void
}

export type ShareKeep = {
  title: string | undefined
  text: string
  at: number
  hasOpen: boolean
  queue: Promise<void>
}

export function shareKeep(): ShareKeep {
  return { title: undefined, text: '', at: 0, hasOpen: false, queue: Promise.resolve() }
}

function cut(text: string, atMost: number): string {
  return Array.from(text).slice(0, atMost).join('')
}

function isOpenForPerson(task: BoardTask): boolean {
  return isForPerson(task) && task.result === undefined && task.isWithdrawn !== true
}

export function openTasks(list: BoardList): SharedTask[] {
  return list.tasks
    .filter(isOpenForPerson)
    .slice(0, TASKS_AT_MOST)
    .map((task) => ({
      id: task.id,
      kind: task.kind ?? 'do',
      title: task.title,
      options: task.options ?? [],
      recommended: recommendedOption(task) ?? null,
      askedAt: task.askedAt ?? null,
      takesAnswer: !needsOwnWindow(task),
    }))
}

function doingOf(list: BoardList): string | null {
  const task = list.tasks.find((one) => one.status === 'in_progress' && !isForPerson(one))
  return task === undefined ? null : task.title
}

async function writeShared(
  host: ShareHost,
  keep: ShareKeep,
  tasks: readonly SharedTask[],
  doing: string | null,
  beat: SharedBeat,
): Promise<void> {
  const hasOpen = tasks.length > 0 || doing !== null
  const now = await host.now()
  const text = JSON.stringify([doing, tasks, beat])
  if (text === keep.text && now - keep.at < SHARE_EVERY_MS / 2) return
  const rule = stateFolder(await stateEnvOf(host, 'HANDILY_BOARDS_DIR'), SHARED_RULE)
  if ('refusal' in rule) {
    host.debug(`handily-board: the open tasks are not shared: ${rule.refusal}`)
    return
  }
  const { id, name } = await host.session()
  const file = `${id}.json`
  if (!FILE_NAME.test(file)) {
    host.debug('handily-board: the open tasks are not shared: the session id is not a plain name')
    return
  }
  await host.write(
    `${rule.folder}/${file}`,
    JSON.stringify({
      format: SHARED_FORMAT,
      v: SHARED_VERSION,
      session: id,
      name: keep.title ?? name,
      updated_at: now,
      doing,
      state: beat.state,
      waits_on: beat.waitsOn === null ? null : cut(beat.waitsOn, WAITS_ON_AT_MOST),
      failures: beat.failures.slice(0, FAILURES_KEPT).map(({ kind, at, passedAt }) => ({
        kind,
        at,
        passed_at: passedAt,
      })),
      for_person: tasks.map(({ askedAt, takesAnswer, ...task }) => ({
        ...task,
        asked_at: askedAt,
        takes_answer: takesAnswer,
      })),
    }),
  )
  keep.text = text
  keep.at = now
  keep.hasOpen = hasOpen
}

export async function shareTasks(
  host: ShareHost,
  keep: ShareKeep,
  list: BoardList | undefined,
  beat: SharedBeat = IDLE_BEAT,
): Promise<void> {
  const tasks = list === undefined ? [] : openTasks(list)
  const doing = list === undefined ? null : doingOf(list)
  const run = async () => {
    try {
      await writeShared(host, keep, tasks, doing, beat)
    } catch (error) {
      host.debug(`handily-board: the open tasks were not shared: ${String(error)}`)
    }
  }
  const done = keep.queue.then(run, run)
  keep.queue = done
  await done
}

function taskOf(value: unknown): SharedTask | undefined {
  if (!isRecord(value) || typeof value.title !== 'string') return undefined
  const { id, asked_at: askedAt, recommended } = value
  const kind = KINDS.find((one) => one === value.kind)
  if (kind === undefined || typeof id !== 'number' || !Number.isInteger(id)) return undefined
  const raw: readonly unknown[] = Array.isArray(value.options) ? value.options : []
  const options = raw
    .flatMap((one) => (typeof one === 'string' ? [cut(one, TEXT_AT_MOST)] : []))
    .slice(0, OPTIONS_AT_MOST)
  const isOption = options.some((_option, index) => index + 1 === recommended)
  return {
    id,
    kind,
    title: cut(value.title, TEXT_AT_MOST),
    options,
    recommended: kind === 'decide' && isOption ? Number(recommended) : null,
    askedAt: typeof askedAt === 'number' && Number.isFinite(askedAt) ? askedAt : null,
    takesAnswer: value.takes_answer === true && value.title.length <= TEXT_AT_MOST,
  }
}

function failureOf(value: unknown): SharedFailure | undefined {
  if (!isRecord(value)) return undefined
  const kind = FAILURE_KINDS.find((one) => one === value.kind)
  const { at, passed_at: passedAt } = value
  if (kind === undefined || typeof at !== 'number' || !Number.isFinite(at)) return undefined
  const passed = typeof passedAt === 'number' && Number.isFinite(passedAt) ? passedAt : null
  return { kind, at, passedAt: passed }
}

function failuresOf(value: unknown): SharedFailure[] {
  const listed: readonly unknown[] = Array.isArray(value) ? value.slice(0, FAILURES_KEPT) : []
  return listed.flatMap((one) => failureOf(one) ?? [])
}

export function parseShared(id: string, text: string, now: number): SharedBoard | undefined {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return undefined
  }
  if (!isRecord(value) || value.format !== SHARED_FORMAT || value.v !== SHARED_VERSION) {
    return undefined
  }
  const { name, updated_at: at, for_person: tasks } = value
  if (value.session !== id || typeof name !== 'string' || typeof at !== 'number') return undefined
  if (Math.abs(now - at) > SHARED_FOR_MS || !Array.isArray(tasks)) return undefined
  const listed: readonly unknown[] = tasks.slice(0, TASKS_AT_MOST)
  return {
    id,
    name: cut(name, NAME_AT_MOST),
    doing: typeof value.doing === 'string' ? cut(value.doing, TEXT_AT_MOST) : null,
    tasks: listed.flatMap((one) => taskOf(one) ?? []),
    state: STATES.find((one) => one === value.state) ?? null,
    waitsOn: typeof value.waits_on === 'string' ? cut(value.waits_on, WAITS_ON_AT_MOST) : null,
    failures: failuresOf(value.failures),
    updatedAt: at,
  }
}

function named(boards: readonly SharedBoard[]): SharedBoard[] {
  const counts = new Map<string, number>()
  for (const board of boards) counts.set(board.name, (counts.get(board.name) ?? 0) + 1)
  return boards.map((board) =>
    (counts.get(board.name) ?? 0) > 1
      ? { ...board, name: `${board.name} ${board.id.slice(0, SHORT_ID)}` }
      : board,
  )
}

export async function readShared(
  host: SharedReadHost,
  ownId: string,
  now: number,
): Promise<readonly SharedBoard[]> {
  const rule = stateFolder(await stateEnvOf(host, 'HANDILY_BOARDS_DIR'), SHARED_RULE)
  if ('refusal' in rule) return []
  let entries: readonly FsEntry[]
  try {
    entries = await host.list(rule.folder)
  } catch (error) {
    if (!isGoneError(error)) {
      host.debug(`handily-board: the shared tasks were not listed: ${String(error)}`)
    }
    return []
  }
  const fresh = entries
    .filter((entry) => entry.kind === 'file' && FILE_NAME.test(entry.name))
    .filter((entry) => entry.name !== `${ownId}.json` && entry.size <= BYTES_AT_MOST)
    .filter((entry) => now - entry.mtimeMs <= SHARED_FOR_MS)
    .sort((a, b) => b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name))
  const boards: SharedBoard[] = []
  for (const entry of fresh.slice(0, FILES_AT_MOST)) {
    try {
      const id = entry.name.replace(/\.json$/u, '')
      const board = parseShared(id, await host.read(`${rule.folder}/${entry.name}`), now)
      if (
        board !== undefined &&
        (board.tasks.length > 0 ||
          board.doing !== null ||
          board.failures.length > 0 ||
          board.state !== null)
      )
        boards.push(board)
    } catch (error) {
      host.debug(`handily-board: the shared tasks of ${entry.name} were not read: ${String(error)}`)
    }
  }
  return named(boards).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
}
