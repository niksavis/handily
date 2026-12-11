import { byAttention } from './cards'
import type { ClaudeSession } from './running'
import type { SharedBoard } from './shared'
import type { DerivedState, SessionRow, StoreRow } from './store'

const STATE_ORDER: readonly DerivedState[] = [
  'dead',
  'needsYou',
  'unsure',
  'waiting',
  'working',
  'mayWait',
  'quiet',
  'idle',
  'stale',
]

const SHORT_ID = 8
export const UNSURE_AFTER_READS = 2

type Live = {
  id: string
  name: string
  state: DerivedState
  ageMs: number
  waitingOn: string | null
}

function stronger(one: DerivedState, other: DerivedState): DerivedState {
  return STATE_ORDER.indexOf(one) <= STATE_ORDER.indexOf(other) ? one : other
}

function claudeState(session: ClaudeSession): DerivedState {
  switch (session.state) {
    case 'waiting':
      return 'needsYou'
    case 'working':
      return 'working'
    case 'idle':
      return 'idle'
    case 'unknown':
      return 'mayWait'
  }
}

function boardState(board: SharedBoard): DerivedState | undefined {
  if (board.state === 'waiting') return 'waiting'
  if (board.state === 'working' || board.doing !== null) return 'working'
  return board.state === 'idle' ? 'idle' : undefined
}

function liveRow(live: Live, ownId: string): SessionRow {
  return {
    kind: 'session',
    key: `session:${live.id}`,
    session: {
      id: live.id,
      updatedAt: 0,
      name: live.name,
      project: null,
      vendor: 'claude',
      platform: null,
      pid: null,
      pidStart: null,
      state: null,
      stateAt: null,
      now: null,
      nowAt: null,
      next: null,
      waitingOn: live.waitingOn,
      item: null,
      last: null,
      lastAt: null,
      lastOk: null,
      mtimeMs: 0,
      isDead: false,
    },
    state: live.state,
    isOwn: live.id === ownId,
    ageMs: live.ageMs,
    isClockAhead: false,
    nowAgeMs: null,
    lastAgeMs: null,
  }
}

function joined(row: SessionRow, live: Live): SessionRow {
  const state = stronger(row.state, live.state)
  const waitingOn = row.session.waitingOn ?? live.waitingOn
  if (state === row.state && waitingOn === row.session.waitingOn) return row
  return {
    ...row,
    state,
    ageMs: state === row.state || !Number.isFinite(live.ageMs) ? row.ageMs : live.ageMs,
    session: { ...row.session, waitingOn },
  }
}

function livesOf(
  claude: readonly ClaudeSession[],
  boards: readonly SharedBoard[],
  now: number,
): Live[] {
  const ofBoards = boards.flatMap((board): Live[] => {
    const state = boardState(board)
    if (state === undefined) return []
    const ageMs = Math.max(now - board.updatedAt, 0)
    return [{ id: board.id, name: board.name, state, ageMs, waitingOn: board.waitsOn }]
  })
  const ofClaude = claude.map((session): Live => ({
    id: session.id,
    name: session.name === session.id ? session.id.slice(0, SHORT_ID) : session.name,
    state: claudeState(session),
    ageMs: Number.POSITIVE_INFINITY,
    waitingOn: session.state === 'waiting' && session.text !== '' ? session.text : null,
  }))
  return [...ofBoards, ...ofClaude]
}

function isUnsure(row: StoreRow, wholeReads: readonly (readonly string[])[]): row is SessionRow {
  if (row.kind !== 'session' || row.isOwn || row.state !== 'working') return false
  if (row.session.vendor !== 'claude' || wholeReads.length < UNSURE_AFTER_READS) return false
  return wholeReads.every((ids) => !ids.includes(row.session.id))
}

export function withLive(
  rows: readonly StoreRow[],
  claude: readonly ClaudeSession[],
  boards: readonly SharedBoard[],
  now: number,
  ownId: string,
  wholeReads: readonly (readonly string[])[] = [],
): StoreRow[] {
  const joinedRows = rows.map((row): StoreRow =>
    isUnsure(row, wholeReads) ? { ...row, state: 'unsure' } : row,
  )
  const at = new Map<string, number>()
  for (const [index, row] of joinedRows.entries()) {
    if (row.kind === 'session' && !at.has(row.session.id)) at.set(row.session.id, index)
  }
  for (const live of livesOf(claude, boards, now)) {
    const index = at.get(live.id)
    const row = index === undefined ? undefined : joinedRows[index]
    if (index === undefined || row?.kind !== 'session') {
      at.set(live.id, joinedRows.length)
      joinedRows.push(liveRow(live, ownId))
    } else {
      joinedRows[index] = joined(row, live)
    }
  }
  return joinedRows.sort(byAttention)
}
