import { describe, expect, test } from 'claude-code/testing'
import { withLive } from './hooks/live'
import { type ClaudeSession, readClaudeWhole } from './hooks/running'
import type { NeedsHost } from './hooks/steerly'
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

function withVendor(row: SessionRow, vendor: SessionRow['session']['vendor']): SessionRow {
  return { ...row, session: { ...row.session, vendor } }
}

function states(rows: readonly StoreRow[]): [string, DerivedState][] {
  return sessions(rows).map((row) => [row.session.id, row.state])
}

describe('withLive marks a working claude store session unsure when two whole reads of claude agents miss it', () => {
  test('two whole reads without the id give unsure, and one read or an id in either read keeps working', () => {
    const rows = [storeRow('gone', 'working', 60_000), storeRow('seen', 'working', 60_000)]
    expect(states(withLive(rows, [], [], NOW, OWN, [['other']]))).toEqual([
      ['gone', 'working'],
      ['seen', 'working'],
    ])
    expect(states(withLive(rows, [], [], NOW, OWN, [['other'], ['seen']]))).toEqual([
      ['gone', 'unsure'],
      ['seen', 'working'],
    ])
  })

  test('a codex session, this session and a quiet session never turn unsure', () => {
    const rows = [
      withVendor(storeRow('codex-1', 'working', 60_000), 'codex'),
      { ...storeRow(OWN, 'working', 60_000), isOwn: true },
      storeRow('resting', 'quiet', 60_000),
    ]
    expect(states(withLive(rows, [], [], NOW, OWN, [[], []]))).toEqual([
      [OWN, 'working'],
      ['codex-1', 'working'],
      ['resting', 'quiet'],
    ])
  })
})

function agentsHost(stdout: string, isStdoutTruncated: boolean): NeedsHost {
  return {
    run: () =>
      Promise.resolve({
        stdout,
        stderr: '',
        exitCode: 0,
        isStdoutTruncated,
        isStderrTruncated: false,
      }),
    home: () => Promise.resolve('/home/person'),
    debug: () => undefined,
  }
}

describe('readClaudeWhole says whether claude agents was read whole', () => {
  test('a full list is whole, and a truncated output or a list over 200 entries is not', async () => {
    const one = JSON.stringify([{ pid: 1, sessionId: 'a', status: 'busy' }])
    const many = JSON.stringify(
      Array.from({ length: 201 }, (_, index) => ({ pid: index, sessionId: `s${String(index)}` })),
    )
    expect((await readClaudeWhole(agentsHost(one, false)))?.isWhole).toBe(true)
    expect((await readClaudeWhole(agentsHost(one, true)))?.isWhole).toBe(false)
    expect((await readClaudeWhole(agentsHost(many, false)))?.isWhole).toBe(false)
  })
})
