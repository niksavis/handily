import { describe, expect, test } from 'claude-code/testing'
import { withLive } from './hooks/live'
import type { ClaudeSession } from './hooks/running'
import type { SharedBoard } from './hooks/shared'
import type { DerivedState, SessionRow, StoreRow } from './hooks/store'

const NOW = 1_800_000_000_000
const OWN = 'own-session'

function claude(id: string, state: ClaudeSession['state'], fields: Partial<ClaudeSession> = {}) {
  return {
    id,
    name: id,
    pid: 9000,
    attachId: undefined,
    isBackground: false,
    hasDialog: false,
    state,
    text: '',
    ...fields,
  } satisfies ClaudeSession
}

function board(id: string, fields: Partial<SharedBoard> = {}): SharedBoard {
  return {
    id,
    name: id,
    doing: null,
    tasks: [],
    state: null,
    waitsOn: null,
    failures: [],
    updatedAt: NOW - 30_000,
    ...fields,
  }
}

function sessions(rows: readonly StoreRow[]): SessionRow[] {
  return rows.flatMap((row) => (row.kind === 'session' ? [row] : []))
}

function storeRow(id: string, state: DerivedState, ageMs: number): SessionRow {
  const [row] = sessions(withLive([], [claude(id, 'working', { name: id })], [], NOW, OWN))
  if (row === undefined) throw new Error('no row')
  return { ...row, state, ageMs }
}

function summary(rows: readonly StoreRow[]) {
  return sessions(rows).map((row) => ({
    id: row.session.id,
    name: row.session.name,
    state: row.state,
    ageMs: row.ageMs,
    waitingOn: row.session.waitingOn,
  }))
}

describe('withLive joins the store rows, claude agents and the shared board files by session id', () => {
  test('an id in all three sources gives one row with the strongest state and the board wait', () => {
    const rows = withLive(
      [storeRow('docs', 'quiet', 40 * 60_000)],
      [claude('docs', 'working')],
      [board('docs', { state: 'waiting', waitsOn: 'gh run watch 18842' })],
      NOW,
      OWN,
    )
    expect(summary(rows)).toEqual([
      {
        id: 'docs',
        name: 'docs',
        state: 'waiting',
        ageMs: 30_000,
        waitingOn: 'gh run watch 18842',
      },
    ])
  })

  test('a dead store row stays dead when claude agents says working', () => {
    const rows = withLive(
      [storeRow('gone', 'dead', 25 * 60_000)],
      [claude('gone', 'working')],
      [],
      NOW,
      OWN,
    )
    expect(summary(rows)).toEqual([
      { id: 'gone', name: 'gone', state: 'dead', ageMs: 25 * 60_000, waitingOn: null },
    ])
  })

  test('a claude session that waits is needs you with its text, and an unnamed one shows 8 characters of its id', () => {
    const rows = withLive(
      [],
      [
        claude('f00dfeed-1234', 'idle'),
        claude('asker', 'waiting', { text: 'Allow npm test?' }),
        claude('maybe', 'unknown'),
      ],
      [],
      NOW,
      OWN,
    )
    expect(summary(rows).map(({ name, state, waitingOn }) => [name, state, waitingOn])).toEqual([
      ['asker', 'needsYou', 'Allow npm test?'],
      ['maybe', 'mayWait', null],
      ['f00dfeed', 'idle', null],
    ])
  })

  test('a board with doing and no state is working, and a board with neither adds no row', () => {
    const rows = withLive(
      [],
      [],
      [board('busy', { doing: 'write the reader' }), board('empty')],
      NOW,
      OWN,
    )
    expect(summary(rows).map(({ id, state }) => [id, state])).toEqual([['busy', 'working']])
  })

  test('a live row for this session is marked as own', () => {
    const rows = sessions(withLive([], [claude(OWN, 'working')], [], NOW, OWN))
    expect(rows.map((row) => row.isOwn)).toEqual([true])
  })
})
