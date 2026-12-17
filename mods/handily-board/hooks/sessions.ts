import type { ProcessRunInit, ProcessRunResult, RenderSurface, Timer } from 'claude-code'
import type { OpenPane } from './board'
import {
  ownSession,
  POLL_INTERVAL_MS,
  readStore,
  storeRows,
  storeSetting,
  type Snapshot,
  type StoreHost,
  type StoreOutcome,
  type StoreRow,
} from './store'
import { type ClaudeSession, lastListText } from './running'
import { needsNote, withNeeds, type NeedsOutcome } from './steerly'
import { withoutIdle } from './waiting'

export type SessionsHost = {
  now: () => Promise<number>
  sessionId: () => Promise<string>
  surfaces: () => Promise<readonly RenderSurface[]>
  home: () => Promise<string | undefined>
  panes: () => Promise<readonly OpenPane[]>
  store: StoreHost
  run: (argv: readonly string[], init: ProcessRunInit) => Promise<ProcessRunResult>
  redraw: () => void
  every: (ms: number, fn: () => void) => Timer
  after: (ms: number, fn: () => void) => Timer
  debug: (line: string) => void
}

export type WaitingLists = {
  needs: NeedsOutcome | undefined
  claude: readonly ClaudeSession[] | null
  claudeOldAt: number | undefined
}

type MachineHost = SessionsHost & { readWaiting: () => Promise<void> }

export type StoreOptions = { store: unknown; answerWindow: unknown }

export type FillShown = { text: string; refusal: string | null }

export type Machine = {
  paneId: string
  poll: Timer | undefined
  inFlight: Promise<void> | undefined
  path: string | undefined
  readAt: number | undefined
  outcome: StoreOutcome | undefined
  snapshot: Snapshot | undefined
  fills: Map<string, FillShown>
}

export function newMachine(paneId: string): Machine {
  return {
    paneId,
    poll: undefined,
    inFlight: undefined,
    path: undefined,
    readAt: undefined,
    outcome: undefined,
    snapshot: undefined,
    fills: new Map(),
  }
}

export type MachineView =
  | { kind: 'desktop' }
  | { kind: 'unset' }
  | { kind: 'refused'; reason: string }
  | { kind: 'loading' }
  | { kind: 'missing'; shown: string }
  | { kind: 'failed'; reason: string }
  | {
      kind: 'rows'
      snapshot: Snapshot
      rows: readonly StoreRow[]
      failure: string | null
      canAnswer: boolean
    }

export type NeedsView = { rows: readonly StoreRow[]; notes: readonly string[] }

export type MachineRead = { view: MachineView; now: number; needs: NeedsView }

function stopPolling(machine: Machine): void {
  machine.poll?.cancel()
  machine.poll = undefined
}

async function readPath(
  host: SessionsHost,
  machine: Machine,
  path: string,
  now: number,
): Promise<void> {
  const outcome = await readStore(host.store, path, now)
  if (machine.path !== path) return
  machine.outcome = outcome
  if (outcome.kind === 'read') machine.snapshot = outcome.snapshot
  if (outcome.kind === 'missing') machine.snapshot = undefined
  host.redraw()
}

async function readShownPane(host: MachineHost, machine: Machine): Promise<void> {
  const pane = (await host.panes()).find((open) => open.id === machine.paneId)
  if (!pane) {
    stopPolling(machine)
    return
  }
  if (!pane.isShown) return
  const now = await host.now()
  machine.readAt = now
  if (machine.path !== undefined) await readPath(host, machine, machine.path, now)
  await host.readWaiting()
  host.redraw()
}

function readOnce(host: MachineHost, machine: Machine): Promise<void> {
  if (machine.inFlight) return machine.inFlight
  const running = readShownPane(host, machine).finally(() => {
    machine.inFlight = undefined
  })
  machine.inFlight = running
  return running
}

function readTick(host: MachineHost, machine: Machine): () => void {
  return () => {
    readOnce(host, machine).catch((error: unknown) => {
      host.debug(`handily-board: the read of the session store failed: ${String(error)}`)
    })
  }
}

function startPolling(host: MachineHost, machine: Machine): void {
  if (machine.poll) return
  machine.poll = host.every(POLL_INTERVAL_MS, readTick(host, machine))
}

function keepPath(machine: Machine, path: string | undefined): void {
  if (machine.path === path) return
  machine.path = path
  machine.readAt = undefined
  machine.outcome = undefined
  machine.snapshot = undefined
  machine.fills.clear()
}

function isDue(machine: Machine, now: number): boolean {
  if (machine.readAt === undefined) return true
  const age = now - machine.readAt
  return age < 0 || age >= POLL_INTERVAL_MS
}

async function homeFor(host: SessionsHost, value: unknown): Promise<string | undefined> {
  if (typeof value !== 'string' || !value.startsWith('~')) return undefined
  try {
    return await host.home()
  } catch (error) {
    host.debug(`handily-board: HOME was not read for the store option: ${String(error)}`)
    return undefined
  }
}

function answerWindowOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

function rowsView(
  snapshot: Snapshot,
  failure: string | null,
  read: { now: number; ownId: string; answerWindow: string | null },
): MachineView {
  const own = ownSession(snapshot, read.ownId)
  return {
    kind: 'rows',
    snapshot,
    rows: storeRows(snapshot, read.now, read.ownId),
    failure,
    canAnswer: read.answerWindow !== null && own?.name === read.answerWindow,
  }
}

function shownView(
  machine: Machine,
  shown: string,
  read: { now: number; ownId: string; answerWindow: string | null },
): MachineView {
  const { outcome, snapshot } = machine
  if (outcome === undefined) return { kind: 'loading' }
  if (outcome.kind === 'missing') return { kind: 'missing', shown }
  if (outcome.kind === 'read') return rowsView(outcome.snapshot, null, read)
  if (snapshot === undefined) return { kind: 'failed', reason: outcome.reason }
  return rowsView(snapshot, outcome.reason, read)
}

function emptySnapshot(at: number): Snapshot {
  return {
    at,
    sessions: [],
    asks: [],
    bad: [],
    overSessions: 0,
    overAsks: 0,
    canCheck: true,
  }
}

function mergedView(
  machine: Machine,
  view: MachineView,
  read: { now: number; ownId: string; waiting: WaitingLists },
): { view: MachineView; needs: NeedsView } {
  const { needs, claude, claudeOldAt } = read.waiting
  const sessions =
    needs?.kind === 'read' ? withoutIdle(needs.sessions, claude ?? [], claudeOldAt) : []
  const oldNote = claudeOldAt === undefined ? null : lastListText(claudeOldAt, read.now)
  const notes = [needsNote(needs), oldNote].filter((note) => note !== null)
  if (view.kind === 'rows') {
    const rows = withNeeds(view.rows, sessions, read.now, read.ownId)
    return { view: { ...view, rows }, needs: { rows: [], notes } }
  }
  const rows = withNeeds([], sessions, read.now, read.ownId)
  if (view.kind !== 'unset' || rows.length === 0) return { view, needs: { rows, notes } }
  const snapshot = emptySnapshot(machine.readAt ?? read.now)
  return {
    view: { kind: 'rows', snapshot, rows, failure: null, canAnswer: false },
    needs: { rows: [], notes },
  }
}

export async function readMachine(
  host: MachineHost,
  machine: Machine,
  options: StoreOptions,
  waiting: WaitingLists,
): Promise<MachineRead> {
  const now = await host.now()
  if (!(await host.surfaces()).includes('terminal')) {
    return { view: { kind: 'desktop' }, now, needs: { rows: [], notes: [] } }
  }
  const setting = storeSetting(options.store, await homeFor(host, options.store))
  keepPath(machine, setting.kind === 'set' ? setting.path : undefined)
  startPolling(host, machine)
  if (isDue(machine, now)) host.after(0, readTick(host, machine))
  const read = {
    now,
    ownId: await host.sessionId(),
    waiting,
    answerWindow: answerWindowOf(options.answerWindow),
  }
  const view = setting.kind === 'set' ? shownView(machine, setting.shown, read) : setting
  return { ...mergedView(machine, view, read), now }
}
