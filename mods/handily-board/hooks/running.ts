import { elapsedText } from './activity'
import type { SharedBoard } from './shared'
import { type NeedsHost, type NeedsSession, NEEDS_SESSIONS_AT_MOST } from './steerly'
import { isRecord } from './store'
import { canAttach } from './waiting'

export const AGENTS_ARGV = ['claude', 'agents', '--json'] as const
const AGENTS_TIMEOUT_MS = 10_000
const TEXT_AT_MOST = 200
const ATTACH_ID = /^[A-Za-z0-9][\w-]{0,63}$/u

export type RunningState = 'waiting' | 'working' | 'unknown' | 'idle'

export type RunningSession = Pick<NeedsSession, 'tool' | 'id' | 'name'> & {
  attachId?: string | undefined
  key: string
  state: RunningState
  text: string
  isAttachable: boolean
}

export type ClaudeSession = {
  id: string
  name: string
  pid: number
  attachId: string | undefined
  isBackground: boolean
  hasDialog: boolean
  state: RunningState
  text: string
}

const ORDER: readonly RunningState[] = ['waiting', 'working', 'unknown', 'idle']

function textOf(value: unknown): string {
  return typeof value === 'string' ? Array.from(value).slice(0, TEXT_AT_MOST).join('') : ''
}

function stateOf(entry: Record<string, unknown>): RunningState {
  if (entry.status === 'idle' && textOf(entry.waitingFor).trim() === '') return 'idle'
  if (entry.status === 'waiting' || entry.state === 'blocked') return 'waiting'
  if (entry.status === 'busy') return 'working'
  return 'unknown'
}

function claudeSession(entry: unknown): ClaudeSession[] {
  if (!isRecord(entry) || typeof entry.pid !== 'number') return []
  const id = textOf(entry.sessionId)
  if (id === '') return []
  const name = textOf(entry.name)
  return [
    {
      id,
      name: name === '' ? id : name,
      pid: entry.pid,
      attachId: typeof entry.id === 'string' && ATTACH_ID.test(entry.id) ? entry.id : undefined,
      isBackground: entry.kind === 'background',
      hasDialog: entry.status === 'waiting',
      state: stateOf(entry),
      text: textOf(entry.waitingFor),
    },
  ]
}

export type ClaudeRead = { sessions: readonly ClaudeSession[]; isWhole: boolean }

export async function readClaudeWhole(host: NeedsHost): Promise<ClaudeRead | null> {
  try {
    const cwd = (await host.home()) ?? '/'
    const result = await host.run(AGENTS_ARGV, { cwd, timeoutMs: AGENTS_TIMEOUT_MS })
    const entries: unknown = JSON.parse(result.stdout)
    if (!Array.isArray(entries)) return null
    const listed: readonly unknown[] = entries.slice(0, NEEDS_SESSIONS_AT_MOST)
    const isWhole =
      result.exitCode === 0 && !result.isStdoutTruncated && entries.length <= NEEDS_SESSIONS_AT_MOST
    return { sessions: listed.flatMap(claudeSession), isWhole }
  } catch (error) {
    host.debug(`handily-board: the running sessions were not read: ${String(error)}`)
    return null
  }
}

export function updatedByNeeds(
  claude: readonly ClaudeSession[],
  needs: readonly NeedsSession[],
): readonly ClaudeSession[] {
  const states = new Map(
    needs.filter(({ tool }) => tool === 'claude').map(({ id, state }) => [id, state]),
  )
  return claude.flatMap((one) => {
    const state = states.get(one.id)
    if (one.state !== 'waiting' || state === undefined || state === 'waiting') return [one]
    return state === 'stopped' ? [] : [{ ...one, state, hasDialog: false, text: '' }]
  })
}

export function lastListText(at: number, now: number): string {
  return `claude agents: last list ${elapsedText(now - at)} ago.`
}

export async function readClaude(host: NeedsHost): Promise<readonly ClaudeSession[] | null> {
  return (await readClaudeWhole(host))?.sessions ?? null
}

export function runningSessions(
  claude: readonly ClaudeSession[],
  needs: readonly NeedsSession[],
  boards: readonly SharedBoard[],
  ownId: string,
): RunningSession[] {
  const doing = new Map(boards.map((board) => [board.id, board.doing]))
  const last = new Map(needs.map((one) => [one.id, one.text]))
  const ofClaude = claude
    .filter((one) => one.id !== ownId)
    .map((one): RunningSession => {
      const current = one.state === 'waiting' ? one.text : doing.get(one.id)
      const text = current === undefined || current === null ? (last.get(one.id) ?? '') : current
      const { id, name, state } = one
      const tool = 'claude'
      const isAttachable =
        one.isBackground &&
        (canAttach({ tool, name }) || (state === 'waiting' && one.attachId !== undefined))
      const attachId = one.isBackground && state === 'waiting' ? one.attachId : undefined
      return { key: `runs:claude:${id}`, tool, id, name, state, text, isAttachable, attachId }
    })
  const ofOthers = needs.flatMap((one, index): RunningSession[] => {
    const { tool, id, name, state, text } = one
    if (tool === 'claude' || state === 'stopped') return []
    const key = `runs:${tool}:${id === '' ? String(index) : id}`
    return [{ key, tool, id, name, state, text, isAttachable: false }]
  })
  return [...ofClaude, ...ofOthers].sort(
    (a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.name.localeCompare(b.name),
  )
}
