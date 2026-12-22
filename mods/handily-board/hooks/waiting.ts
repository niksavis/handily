import type { ProcessRunInit, ProcessRunResult } from 'claude-code'
import type { NeedsOutcome, NeedsSession } from './steerly'
import { isRecord } from './store'
import type { ClaudeSession } from './running'

export const ATTACH_VARIABLE = 'HANDILY_ATTACH'
export const ATTACH_LINE = `steer-it attach -- "$${ATTACH_VARIABLE}" && exit`
const ATTACH_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u
const HERDR_ID = /^\w[\w:.-]{0,63}$/u
const HERDR_TIMEOUT_MS = 10_000

export type HerdrHost = {
  run: (argv: readonly string[], init: ProcessRunInit) => Promise<ProcessRunResult>
  pane: () => Promise<string | undefined>
  debug: (line: string) => void
}

export type Attachable = Pick<NeedsSession, 'tool' | 'id' | 'name'> & {
  attachId?: string | undefined
}

export type WaitingSession = NeedsSession & {
  isAttachable: boolean
  attachId: string | undefined
  place: string | undefined
}

export function withoutIdle(
  sessions: readonly NeedsSession[],
  claude: readonly ClaudeSession[],
  claudeOldAt?: number,
): readonly NeedsSession[] {
  const idle = new Set(claude.flatMap(({ id, state }) => (state === 'idle' ? [id] : [])))
  const isNewer = ({ since }: NeedsSession) =>
    claudeOldAt !== undefined && (since === null || since > claudeOldAt)
  return sessions.filter((one) => one.tool !== 'claude' || !idle.has(one.id) || isNewer(one))
}

export function waitingSessions(
  outcome: NeedsOutcome | undefined,
  ownId: string,
  claude: readonly ClaudeSession[],
  places: Readonly<Record<string, string>>,
  claudeOldAt?: number,
): readonly WaitingSession[] {
  if (outcome?.kind !== 'read') return []
  return withoutIdle(outcome.sessions, claude, claudeOldAt)
    .filter((one) => one.state === 'waiting' && one.id !== ownId)
    .map((one) => {
      const known = one.tool === 'claude' ? claude.find(({ id }) => id === one.id) : undefined
      const attachId = known?.isBackground === true ? known.attachId : undefined
      const isAttachable =
        attachId !== undefined || (canAttach(one) && known?.isBackground !== false)
      return { ...one, isAttachable, attachId, place: places[one.id] }
    })
}

export function isNeedsFault(outcome: NeedsOutcome | undefined): boolean {
  return outcome?.kind === 'old' || outcome?.kind === 'failed'
}

export function waitingKey(session: NeedsSession): string {
  return `waits:${session.tool}:${session.id}:${session.name}:${String(session.since)}`
}

export function canAttach(session: Pick<NeedsSession, 'tool' | 'name'>): boolean {
  return session.tool === 'claude' && ATTACH_NAME.test(session.name)
}

export function attachCommand(session: Attachable): string {
  return session.attachId === undefined
    ? `steer-it attach ${session.name}`
    : `claude attach ${session.attachId}`
}

function idOf(value: unknown, field: string): string | undefined {
  const id = isRecord(value) ? value[field] : undefined
  return typeof id === 'string' && HERDR_ID.test(id) ? id : undefined
}

function createdTab(stdout: string): { pane: string; tab: string } | undefined {
  let value: unknown
  try {
    value = JSON.parse(stdout)
  } catch {
    return undefined
  }
  const result = isRecord(value) && isRecord(value.result) ? value.result : {}
  const pane = idOf(result.root_pane, 'pane_id')
  const tab = idOf(result.tab, 'tab_id')
  return pane === undefined || tab === undefined ? undefined : { pane, tab }
}

export async function openInHerdr(host: HerdrHost, session: Attachable): Promise<boolean> {
  if (!canAttach(session)) return false
  const herdr = async (...args: readonly string[]) => {
    const result = await host.run(['herdr', ...args], { timeoutMs: HERDR_TIMEOUT_MS })
    if (result.exitCode !== 0) throw new Error(`herdr ${args.slice(0, 2).join(' ')} failed`)
    return result.stdout
  }
  try {
    if ((await host.pane()) === undefined) return false
    const { name } = session
    const env = `${ATTACH_VARIABLE}=${name}`
    const created = createdTab(
      await herdr('tab', 'create', '--focus', '--label', name, '--env', env),
    )
    if (created === undefined) throw new Error('herdr named no new tab')
    try {
      await herdr('pane', 'run', created.pane, ATTACH_LINE)
    } catch (error) {
      await herdr('tab', 'close', created.tab)
      throw error
    }
    return true
  } catch (error) {
    host.debug(`handily-board: the session was not opened in Herdr: ${String(error)}`)
    return false
  }
}
