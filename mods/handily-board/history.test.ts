import { describe, expect, test } from 'claude-code/testing'
import {
  TEST_HISTORY_DIR,
  TOOL_ADD,
  TOOL_UPDATE,
  start,
  withWorkitems,
  world,
} from './fixtures/board-kit'
import {
  HISTORY_AGE_MS,
  HISTORY_MAX_ROWS,
  type HistoryHost,
  type HistoryRow,
  type HistorySession,
  historyKeep,
  historyRows,
  historyText,
  noteHistory,
} from './hooks/history'
import type { BoardActivity, BoardList, BoardStatus, BoardTask } from './types'

const NOW = Date.UTC(2026, 10, 30, 13, 5, 12)
const MINUTE = 60_000
const SESSION: HistorySession = {
  name: 'board-history',
  id: '3f2a9c1e-0000-4000-8000-000000000003',
  project: 'board-history',
}
const FILE = `/state/handily-board/history/${SESSION.id}.jsonl`

function task(id: number, status: BoardStatus, more: Partial<BoardTask> = {}): BoardTask {
  return { id, title: `Task ${String(id)}`, status, by: 'model', item: null, ...more } as BoardTask
}

function listOf(...tasks: BoardTask[]): BoardList {
  return { tasks, nextId: tasks.length + 1 }
}

function activityWith(clocks: BoardActivity['clocks']): BoardActivity {
  return { calls: 0, firstAt: null, last: null, perTool: [], sincePlan: 0, noteAt: null, clocks }
}

function memoryHost(
  env: Record<string, string>,
  files: Map<string, string>,
  logs: string[],
): HistoryHost {
  return {
    variable: (name) => Promise.resolve(env[name]),
    isWindows: () => Promise.resolve(false),
    session: () => Promise.resolve(SESSION),
    exists: (path) => Promise.resolve(files.has(path)),
    read: (path) => Promise.resolve(files.get(path) ?? ''),
    write: (path, text) => {
      files.set(path, text)
      return Promise.resolve()
    },
    log: (line) => {
      logs.push(line)
    },
  }
}

function rowsOf(text: string): HistoryRow[] {
  return text
    .trimEnd()
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as HistoryRow)
}

describe('history file', () => {
  test('a task done after work writes one row with every field of version 1', async () => {
    const files = new Map<string, string>()
    const started = NOW - 12 * MINUTE
    const activity = activityWith({
      '3': { startedAt: started, startCalls: 4, endedAt: NOW, endCalls: 45 },
    })
    const rows = historyRows(
      listOf(task(3, 'in_progress', { title: 'Draw the history pane mocks' })),
      listOf(task(3, 'completed', { title: 'Draw the history pane mocks' })),
      activity,
      SESSION,
      NOW,
    )
    await noteHistory(memoryHost({ XDG_STATE_HOME: '/state' }, files, []), historyKeep(), rows, NOW)
    expect(rowsOf(files.get(FILE) ?? '')).toEqual([
      {
        v: 1,
        at: '2026-11-30T13:05:12.000Z',
        project: 'board-history',
        session: 'board-history',
        sessionId: SESSION.id,
        task: { id: 3, title: 'Draw the history pane mocks', by: 'model', item: null },
        started_at: '2026-11-30T12:53:12.000Z',
        took_ms: 12 * MINUTE,
        calls: 41,
        cost: null,
        tokens: null,
        tests: null,
        why: { cost: 'no_reader', tokens: 'no_reader', tests: 'no_reader' },
      },
    ])
  })

  test('a task done from pending has no time, and tasks for the person or done before write nothing', () => {
    const before = listOf(task(1, 'pending'), task(2, 'completed'), task(3, 'pending'))
    const after = listOf(
      task(1, 'completed'),
      task(2, 'completed'),
      task(3, 'completed', { for: 'person', kind: 'do' }),
    )
    const rows = historyRows(before, after, activityWith({}), SESSION, NOW)
    expect(rows.map((row) => row.task.id)).toEqual([1])
    expect(rows[0]).toMatchObject({
      started_at: null,
      took_ms: null,
      calls: null,
      why: { took_ms: 'never_started', calls: 'never_started' },
    })
  })

  test('a write drops rows older than 30 days, replaces a task done again and keeps at most 1000 rows', () => {
    const old = historyRows(
      listOf(task(1, 'pending')),
      listOf(task(1, 'completed')),
      activityWith({}),
      SESSION,
      NOW - HISTORY_AGE_MS - MINUTE,
    )
    const clock = {
      startedAt: NOW - 20 * MINUTE,
      startCalls: 0,
      endedAt: NOW - 10 * MINUTE,
      endCalls: 3,
    }
    const first = historyRows(
      listOf(task(2, 'in_progress')),
      listOf(task(2, 'completed')),
      activityWith({ '2': clock }),
      SESSION,
      NOW - 10 * MINUTE,
    )
    const again = historyRows(
      listOf(task(2, 'in_progress')),
      listOf(task(2, 'completed')),
      activityWith({ '2': { ...clock, endedAt: NOW, endCalls: 7 } }),
      SESSION,
      NOW,
    )
    const written = historyText(historyText(historyText('', old, NOW), first, NOW), again, NOW)
    expect(rowsOf(written).map((row) => [row.task.id, row.calls])).toEqual([[2, 7]])
    const many = Array.from({ length: HISTORY_MAX_ROWS + 5 }, (_, index) =>
      historyRows(
        listOf(task(index + 1, 'pending')),
        listOf(task(index + 1, 'completed')),
        activityWith({}),
        SESSION,
        NOW,
      ),
    ).flat()
    const capped = rowsOf(historyText('', many, NOW))
    expect(capped.length).toBe(HISTORY_MAX_ROWS)
    expect(capped[0]?.task.id).toBe(6)
  })

  test('a relative folder writes nothing and logs the refusal, and a failed write is logged', async () => {
    const rows = historyRows(
      listOf(task(1, 'pending')),
      listOf(task(1, 'completed')),
      activityWith({}),
      SESSION,
      NOW,
    )
    const files = new Map<string, string>()
    const logs: string[] = []
    await noteHistory(
      memoryHost({ HANDILY_HISTORY_DIR: 'state' }, files, logs),
      historyKeep(),
      rows,
      NOW,
    )
    expect(files.size).toBe(0)
    const failing: HistoryHost = {
      ...memoryHost({ XDG_STATE_HOME: '/state' }, files, logs),
      write: () => Promise.reject(new Error('EACCES')),
    }
    await noteHistory(failing, historyKeep(), rows, NOW)
    expect(logs).toEqual([
      'handily-board: no history file: HANDILY_HISTORY_DIR is not an absolute path',
      'handily-board: the history file was not written: Error: EACCES',
    ])
  })

  test(
    'task_update to completed keeps one row in the history file of the session',
    withWorkitems,
    async ($, on) => {
      const seen = world(on)
      on('session.id', () => ({ value: SESSION.id }))
      await start($)
      await $.tool.call({ tool: TOOL_ADD, title: 'Draw the history pane mocks' })
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'in_progress' })
      await seen.clock.advance(12 * MINUTE)
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'completed' })
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'completed' })
      const rows = rowsOf(seen.files.get(`${TEST_HISTORY_DIR}/${SESSION.id}.jsonl`) ?? '')
      expect(rows.map((row) => [row.task.title, row.took_ms])).toEqual([
        ['Draw the history pane mocks', 12 * MINUTE],
      ])
    },
  )
})
