import type { BoardList, BoardResult, BoardTask } from '../types'
import { isAbsolutePath } from './usage-snapshot'

export const DECISIONS_FOLDER = 'handily-board/decisions'
export const DECISIONS_VERSION = 1
const XDG_FALLBACK = '.local/state'

export type DecisionVariable = 'HANDILY_DECISIONS_DIR' | 'XDG_STATE_HOME' | 'HOME' | 'LOCALAPPDATA'

export type DecisionEnv = {
  decisionsDir?: string | undefined
  stateHome?: string | undefined
  home?: string | undefined
  localAppData?: string | undefined
  isWindows?: boolean
}

export type DecisionSession = {
  name: string
  id: string
  cwd: string
  transcript: string
}

export type DecisionLine = {
  v: typeof DECISIONS_VERSION
  at: string
  session: string
  sessionId: string
  cwd: string
  transcript: string
  task: { id: number; title: string; fullTitle?: string; options: readonly string[] }
  chose: { number: number; text: string }
  said: string | null
  via: 'chat' | 'board' | 'remote'
}

export type DecisionHost = {
  variable: (name: DecisionVariable) => Promise<string | undefined>
  isWindows: () => Promise<boolean>
  session: () => Promise<DecisionSession>
  exists: (path: string) => Promise<boolean>
  read: (path: string) => Promise<string>
  write: (path: string, text: string) => Promise<void>
  log: (line: string) => void
}

export type DecisionKeep = { queue: Promise<void> }

export function decisionKeep(): DecisionKeep {
  return { queue: Promise.resolve() }
}

function given(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value
}

function under(base: string, rest: string): string {
  return `${base.replace(/[\\/]+$/u, '')}/${rest}`
}

export type StateRule = { variable: string; folder: string }

export type StateEnv = {
  own?: string | undefined
  stateHome?: string | undefined
  home?: string | undefined
  localAppData?: string | undefined
  isWindows?: boolean
}

export const DECISIONS_RULE: StateRule = {
  variable: 'HANDILY_DECISIONS_DIR',
  folder: DECISIONS_FOLDER,
}

export function stateFolder(
  env: StateEnv,
  rule: StateRule,
): { folder: string } | { refusal: string } {
  const isWindows = env.isWindows === true
  const own = given(env.own)
  if (own !== undefined) {
    return isAbsolutePath(own, isWindows)
      ? { folder: own.replace(/(?<=.)[\\/]+$/u, '') }
      : { refusal: `${rule.variable} is not an absolute path` }
  }
  if (isWindows) {
    const localAppData = given(env.localAppData)
    return localAppData !== undefined && isAbsolutePath(localAppData, isWindows)
      ? { folder: under(localAppData, rule.folder) }
      : { refusal: 'LOCALAPPDATA is not an absolute path' }
  }
  const stateHome = given(env.stateHome)
  if (stateHome !== undefined && isAbsolutePath(stateHome, isWindows)) {
    return { folder: under(stateHome, rule.folder) }
  }
  const home = given(env.home)
  return home !== undefined && isAbsolutePath(home, isWindows)
    ? { folder: under(home, `${XDG_FALLBACK}/${rule.folder}`) }
    : { refusal: 'no absolute XDG_STATE_HOME and no absolute HOME' }
}

export function decisionsFolder(env: DecisionEnv): { folder: string } | { refusal: string } {
  const { decisionsDir, ...rest } = env
  return stateFolder({ ...rest, own: decisionsDir }, DECISIONS_RULE)
}

export function sessionFile(folder: string, sessionId: string): string | undefined {
  return /^[A-Za-z0-9_-]{1,128}$/u.test(sessionId) ? under(folder, `${sessionId}.jsonl`) : undefined
}

function isFinalChoice(task: BoardTask): boolean {
  const { result } = task
  return (
    task.for === 'person' &&
    task.kind === 'decide' &&
    task.isWithdrawn !== true &&
    result !== undefined &&
    result.verb === 'chose' &&
    result.isHeld !== true &&
    result.text !== null &&
    (result.isSent || result.by === 'claude')
  )
}

export function decisionLine(task: BoardTask, session: DecisionSession): DecisionLine | undefined {
  const { result } = task
  if (!isFinalChoice(task) || result?.text === undefined || result.text === null) return undefined
  const options = task.options ?? []
  const number = options.indexOf(result.text) + 1
  if (number === 0) return undefined
  const said = result.said ?? null
  return {
    v: DECISIONS_VERSION,
    at: new Date(result.at).toISOString(),
    session: session.name,
    sessionId: session.id,
    cwd: session.cwd,
    transcript: session.transcript,
    task: {
      id: task.id,
      title: task.title,
      ...(task.fullTitle === undefined ? {} : { fullTitle: task.fullTitle }),
      options,
    },
    chose: { number, text: result.text },
    said,
    via: viaOf(result),
  }
}

function viaOf(result: BoardResult): DecisionLine['via'] {
  if (result.isRemote === true) return 'remote'
  return result.by === 'claude' || result.isTyped === true ? 'chat' : 'board'
}

function lineKey(id: unknown, at: unknown): string {
  return `${String(id)}@${String(at)}`
}

function writtenKeys(text: string): Set<string> {
  const keys = new Set<string>()
  for (const raw of text.split('\n')) {
    if (raw.trim() === '') continue
    try {
      const parsed: unknown = JSON.parse(raw)
      if (typeof parsed !== 'object' || parsed === null) continue
      const { task, at } = parsed as { task?: { id?: unknown }; at?: unknown }
      keys.add(lineKey(task?.id, at))
    } catch {
      continue
    }
  }
  return keys
}

export function newDecisionLines(
  list: BoardList,
  session: DecisionSession,
  written: string,
): DecisionLine[] {
  const keys = writtenKeys(written)
  return list.tasks.flatMap((task) => {
    const line = decisionLine(task, session)
    if (line === undefined || keys.has(lineKey(line.task.id, line.at))) return []
    keys.add(lineKey(line.task.id, line.at))
    return [line]
  })
}

export function hasFinalChoice(list: BoardList): boolean {
  return list.tasks.some(isFinalChoice)
}

export type StateEnvHost<V extends string> = {
  variable: (name: V | 'XDG_STATE_HOME' | 'HOME' | 'LOCALAPPDATA') => Promise<string | undefined>
  isWindows: () => Promise<boolean>
}

export async function stateEnvOf<V extends string>(
  host: StateEnvHost<V>,
  ownVariable: V,
): Promise<StateEnv> {
  const own = await host.variable(ownVariable)
  if (given(own) !== undefined) return { own }
  const isWindows = await host.isWindows()
  if (isWindows) return { isWindows, localAppData: await host.variable('LOCALAPPDATA') }
  const stateHome = await host.variable('XDG_STATE_HOME')
  if (given(stateHome) !== undefined) return { stateHome }
  return { stateHome, home: await host.variable('HOME') }
}

async function writeDecisions(host: DecisionHost, list: BoardList): Promise<void> {
  if (!hasFinalChoice(list)) return
  const rule = stateFolder(await stateEnvOf(host, 'HANDILY_DECISIONS_DIR'), DECISIONS_RULE)
  if ('refusal' in rule) {
    host.log(`handily-board: no decisions file: ${rule.refusal}`)
    return
  }
  const session = await host.session()
  const path = sessionFile(rule.folder, session.id)
  if (path === undefined) {
    host.log('handily-board: no decisions file: the session id is not a plain name')
    return
  }
  const written = (await host.exists(path)) ? await host.read(path) : ''
  const lines = newDecisionLines(list, session, written)
  if (lines.length === 0) return
  const head = written === '' || written.endsWith('\n') ? written : `${written}\n`
  await host.write(path, `${head}${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
}

export async function noteDecisions(
  host: DecisionHost,
  keep: DecisionKeep,
  list: BoardList,
): Promise<void> {
  const run = async () => {
    try {
      await writeDecisions(host, list)
    } catch (error) {
      host.log(`handily-board: the decisions file was not written: ${String(error)}`)
    }
  }
  const done = keep.queue.then(run, run)
  keep.queue = done
  await done
}
