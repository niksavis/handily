import type { ProcessRunInit, ProcessRunResult, Timer } from 'claude-code'
import { type ClaudeSession, readClaude } from './running'
import type { NeedsHost } from './steerly'
import { isRecord } from './store'

export const ATTACH_CHECK_MS = 1_000
const RUN_TIMEOUT_MS = 10_000
const PROCESS_ARGV = ['ps', '-eww', '-o', 'pid=', '-o', 'ppid=', '-o', 'args='] as const
const IN_TERMINAL: ProcessRunInit & { terminal: true } = { terminal: true }
const PROCESS_LINE = /^\s*(\d+)\s+(\d+)\s+(.*)$/u
const LABEL_AT_MOST = 40

export type AttachHost = NeedsHost & {
  every: (ms: number, fn: () => void) => Timer
  ownPid: () => Promise<string | undefined>
}

type Process = { pid: string; parent: string; args: string }

function processes(stdout: string): Process[] {
  return stdout.split('\n').flatMap((line) => {
    const [, pid, parent, args] = PROCESS_LINE.exec(line) ?? []
    return pid === undefined || parent === undefined || args === undefined
      ? []
      : [{ pid, parent, args: args.trim() }]
  })
}

export function attachPid(stdout: string, ownPid: string, attachId: string): string | undefined {
  const all = processes(stdout)
  const parents = new Map(all.map((one) => [one.pid, one.parent]))
  const isBelow = (pid: string): boolean => {
    const seen = new Set<string>()
    let at = parents.get(pid)
    while (at !== undefined && !seen.has(at)) {
      if (at === ownPid) return true
      seen.add(at)
      at = parents.get(at)
    }
    return false
  }
  const matches = all.filter((one) => one.args.endsWith(` attach ${attachId}`) && isBelow(one.pid))
  return matches.find((one) => !matches.some((other) => other.parent === one.pid))?.pid
}

async function endAttach(host: AttachHost, attachId: string): Promise<void> {
  const ownPid = await host.ownPid()
  if (ownPid === undefined) return
  const { stdout } = await host.run(PROCESS_ARGV, { timeoutMs: RUN_TIMEOUT_MS })
  const pid = attachPid(stdout, ownPid, attachId)
  if (pid !== undefined) await host.run(['kill', '-TERM', pid], { timeoutMs: RUN_TIMEOUT_MS })
}

export async function answerHere(
  host: AttachHost,
  session: { id: string; attachId: string },
): Promise<boolean> {
  let isChecking = false
  let isAnswered = false
  const check = async () => {
    if (isChecking) return
    isChecking = true
    try {
      const one = (await readClaude(host))?.find(({ id }) => id === session.id)
      if (one === undefined || one.state === 'waiting') return
      isAnswered = true
      await endAttach(host, session.attachId)
    } catch (error) {
      host.debug(`handily-board: the opened session was not closed: ${String(error)}`)
    } finally {
      isChecking = false
    }
  }
  const timer = host.every(ATTACH_CHECK_MS, () => {
    void check()
  })
  try {
    const { exitCode } = await host.run(['claude', 'attach', session.attachId], IN_TERMINAL)
    return exitCode === 0 || isAnswered
  } catch (error) {
    host.debug(`handily-board: the session was not opened here: ${String(error)}`)
    return false
  } finally {
    timer.cancel()
  }
}

type PlaceHost = {
  run: (argv: readonly string[], init: ProcessRunInit) => Promise<ProcessRunResult>
  debug: (line: string) => void
}

function listOf(stdout: string, field: string): readonly Record<string, unknown>[] {
  const value: unknown = JSON.parse(stdout)
  const result = isRecord(value) && isRecord(value.result) ? value.result[field] : undefined
  const entries: readonly unknown[] = Array.isArray(result) ? result : []
  return entries.filter(isRecord)
}

async function herdrTabs(host: PlaceHost): Promise<ReadonlyMap<string, string>> {
  const init = { timeoutMs: RUN_TIMEOUT_MS }
  const [agents, tabs] = await Promise.all([
    host.run(['herdr', 'agent', 'list'], init),
    host.run(['herdr', 'tab', 'list'], init),
  ])
  const labels = new Map(listOf(tabs.stdout, 'tabs').map((tab) => [tab.tab_id, tab.label]))
  return new Map(
    listOf(agents.stdout, 'agents').flatMap((agent) => {
      const id = isRecord(agent.agent_session) ? agent.agent_session.value : undefined
      const label = labels.get(agent.tab_id)
      return typeof id === 'string' && typeof label === 'string' && label !== ''
        ? [[id, Array.from(label).slice(0, LABEL_AT_MOST).join('')] as const]
        : []
    }),
  )
}

export async function readPlaces(
  host: PlaceHost,
  claude: readonly ClaudeSession[],
  isInHerdr: boolean,
): Promise<Readonly<Record<string, string>>> {
  const elsewhere = claude.filter((one) => one.state === 'waiting' && !one.isBackground)
  if (elsewhere.length === 0) return {}
  let tabs: ReadonlyMap<string, string> = new Map()
  if (isInHerdr) {
    try {
      tabs = await herdrTabs(host)
    } catch (error) {
      host.debug(`handily-board: the Herdr tabs were not read: ${String(error)}`)
    }
  }
  const places: Record<string, string> = {}
  for (const { id, pid } of elsewhere) {
    const tab = tabs.get(id)
    if (tab !== undefined) {
      places[id] = `open in the Herdr tab ${tab}`
      continue
    }
    try {
      const found = await host.run(['ps', '-o', 'tty=', '-p', String(pid)], {
        timeoutMs: RUN_TIMEOUT_MS,
      })
      const tty = found.stdout.trim()
      if (/^[a-z]+[\w/]*$/iu.test(tty)) places[id] = `open in the terminal ${tty}`
    } catch (error) {
      host.debug(`handily-board: the terminal of a session was not read: ${String(error)}`)
    }
  }
  return places
}
