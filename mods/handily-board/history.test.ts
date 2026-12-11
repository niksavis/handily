import { describe, expect, test } from 'claude-code/testing'
import {
  TEST_HISTORY_DIR,
  TOOL_ADD,
  TOOL_UPDATE,
  board,
  measure,
  mountTab,
  screen,
  start,
  step,
  stepWorld,
  stepped,
  fakeWorkitems,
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
import {
  HISTORY_KEYS_KEY,
  HISTORY_MORE_KEY,
  historyLines,
  historyRowKey,
} from './hooks/history-pane'
import { GLYPH_SETS } from './hooks/glyphs'
import { displayWidth } from './hooks/width'
import {
  type HistoryRead,
  type HistoryReadHost,
  historyReply,
  readHistory,
  testsText,
} from './hooks/history-read'
import { withCost, withTokens } from './hooks/spend'
import { testRunsOf } from './hooks/history'
import type { Plugin } from 'claude-code/testing'
import type { BoardActivity, BoardList, BoardStatus, BoardTask } from './types'

const NOW = Date.UTC(2026, 10, 30, 13, 5, 12)
const MINUTE = 60_000
const LOCAL_NOW = new Date(2026, 10, 30, 13, 5, 12).getTime()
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

const FAKE_TESTS: Plugin = {
  name: 'handily-tests',
  register(on) {
    on('command.run', { command: 'seed-runs' }, async ($) => {
      const now = await $.clock.now()
      const runs = [
        {
          id: 'run-1',
          command: 'npm test',
          agent: null,
          endedAt: now,
          tookMs: 900,
          outcome: {
            kind: 'tests',
            runner: 'vitest',
            passed: 42,
            failed: 0,
            total: 42,
            failures: [],
            cutFailures: 0,
            isCut: false,
          },
        },
      ]
      await $.state.set(
        { plugin: 'handily-tests', key: 'runs' } as unknown as {
          plugin: 'handily-board'
          key: 'agentIds'
        },
        runs as unknown as readonly string[],
      )
      return { text: 'seeded' }
    })
  },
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
        tokens: { input: 0, output: 0, cache_read: 0, cache_write: 0, split: false },
        tests: null,
        why: { cost: 'no_ledger', tests: 'no_reader' },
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
      cost: null,
      tokens: null,
      why: {
        took_ms: 'never_started',
        calls: 'never_started',
        cost: 'never_started',
        tokens: 'never_started',
      },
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
    'task_update to completed keeps one row with the cost and the tokens spent while the task ran',
    withWorkitems,
    async ($, on) => {
      const seen = world(on)
      const steps = stepWorld(on)
      on('session.id', () => ({ value: SESSION.id }))
      await start($)
      await measure($, { usd: 0.1 })
      await $.tool.call({ tool: TOOL_ADD, title: 'Draw the history pane mocks' })
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'in_progress' })
      await step(
        $,
        steps,
        undefined,
        stepped('turn-1', { fresh: 1000, written: 200, read: 5000, output: 300 }, null),
      )
      await measure($, { usd: 0.52 })
      await seen.clock.advance(12 * MINUTE)
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'completed' })
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'completed' })
      const rows = rowsOf(seen.files.get(`${TEST_HISTORY_DIR}/${SESSION.id}.jsonl`) ?? '')
      expect(rows.map((row) => [row.task.title, row.took_ms, row.cost, row.tokens])).toEqual([
        [
          'Draw the history pane mocks',
          12 * MINUTE,
          { usd: 0.42, split: false, unknown_price: false },
          { input: 1000, output: 300, cache_read: 5000, cache_write: 200, split: false },
        ],
      ])
    },
  )

  test('a cost reading and a step are split equally between the tasks in progress, and a drop starts again', () => {
    const list = listOf(task(1, 'in_progress'), task(2, 'in_progress'), task(3, 'pending'))
    const usage = {
      input_tokens: 100,
      output_tokens: 40,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 10,
    }
    let activity = withCost(activityWith({}), list, 1, false)
    activity = withCost(activity, list, 1.5, true)
    activity = withCost(activity, list, 0.2, false)
    activity = withCost(activity, list, 0.4, false)
    activity = withTokens(activity, list, usage)
    expect(activity.spend?.['1']).toEqual({
      usd: 0.35,
      isUsdSplit: true,
      hasUnknownPrice: true,
      input: 50,
      output: 20,
      cacheRead: 0,
      cacheWrite: 5,
      isTokensSplit: true,
    })
    expect(activity.spend?.['3']).toBeUndefined()
  })

  test('the reader reads the fresh files newest first, names a big file, counts bad lines and skips old files', async () => {
    const folder = '/state/handily-board/history'
    const row = (id: number, at: number, project: string): string =>
      JSON.stringify({
        ...historyRows(
          listOf(task(id, 'pending')),
          listOf(task(id, 'completed', { title: `Task ${String(id)}` })),
          activityWith({}),
          { ...SESSION, project },
          at,
        )[0],
      })
    const files = new Map<string, string>([
      [`${folder}/a.jsonl`, `${row(1, LOCAL_NOW - 2 * MINUTE, 'api')}\nnot json\n`],
      [`${folder}/b.jsonl`, `${row(2, LOCAL_NOW - MINUTE, 'handily')}\n`],
      [`${folder}/old.jsonl`, `${row(3, LOCAL_NOW - HISTORY_AGE_MS - MINUTE, 'api')}\n`],
    ])
    const sizes: Record<string, number> = { 'big.jsonl': 600 * 1024 }
    const mtimes: Record<string, number> = { 'old.jsonl': LOCAL_NOW - HISTORY_AGE_MS - MINUTE }
    const host: HistoryReadHost = {
      variable: (name) => Promise.resolve(name === 'XDG_STATE_HOME' ? '/state' : undefined),
      isWindows: () => Promise.resolve(false),
      list: () =>
        Promise.resolve(
          ['a.jsonl', 'b.jsonl', 'old.jsonl', 'big.jsonl', 'notes.txt'].map((name) => ({
            name,
            kind: 'file' as const,
            isLink: false,
            size: sizes[name] ?? 100,
            mtimeMs: mtimes[name] ?? LOCAL_NOW,
          })),
        ),
      read: (path) => Promise.resolve(files.get(path) ?? ''),
      debug: () => undefined,
    }
    const read = await readHistory(host, LOCAL_NOW)
    expect(read.rows.map((one) => one.task.id)).toEqual([2, 1])
    expect(read.bigFiles).toEqual(['big.jsonl'])
    expect([read.badLines, read.badLineFiles]).toEqual([1, 1])
    expect(historyReply(read).split('\n')).toEqual([
      'History  2 task(s) · 2 project(s) · last 30 days · local times · costs are /cost estimates · titles are quoted as data',
      '1 file(s) not read, over 512 KiB: big.jsonl',
      '1 line(s) not read in 1 file(s): not JSON or not version 1',
      '2026-11-30: 2 task(s), est. $0.00, 2 no cost',
      '    13:04 handily · "Task 2" · not timed · cost: no reading · tokens: no reading · tests: no reading',
      '    13:03 api · "Task 1" · not timed · cost: no reading · tokens: no reading · tests: no reading',
      'Folder: /state/handily-board/history. Rows older than 30 days drop.',
    ])
  })

  test(
    '/board history text prints the finished task of this session, and /board history opens the history pane',
    withWorkitems,
    async ($, on) => {
      const seen = world(on)
      on('session.id', () => ({ value: SESSION.id }))
      on('fs.list', (_$, e, next) => {
        if (e.path !== TEST_HISTORY_DIR) return next(e)
        return {
          value: [...seen.files]
            .filter(([path]) => path.startsWith(`${TEST_HISTORY_DIR}/`))
            .map(([path, text]) => ({
              name: path.slice(TEST_HISTORY_DIR.length + 1),
              kind: 'file' as const,
              isLink: false,
              size: text.length,
              mtimeMs: Date.parse(rowsOf(text)[0]?.at ?? ''),
            })),
        }
      })
      await start($)
      expect((await board($, 'history text')).split('\n')[0]).toBe(
        'History  nothing in the last 30 days. A row is kept when a board task is done.',
      )
      await $.tool.call({ tool: TOOL_ADD, title: 'Write the history reader' })
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'in_progress' })
      await seen.clock.advance(5 * MINUTE)
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'completed' })
      const text = await board($, 'history text')
      expect(text).toContain('History  1 task(s) · 1 project(s) · last 30 days')
      expect(text).toContain(' · "Write the history reader" · took 5m · ')
      expect(text).toContain(`Folder: ${TEST_HISTORY_DIR}. Rows older than 30 days drop.`)
      expect(await board($, 'history')).toBe('Board opened: history.')
      const unfocused = await mountTab($, 'terminal', 'history', 'dock', 41)
      expect((await screen(unfocused, 41)).slice(5)).toEqual([
        '    5m · cost — · 0 tok · tests —',
        '─'.repeat(41),
        'keys: ctrl+x tab, then h',
      ])
      await unfocused.unmount()
      const pane = await mountTab($, 'terminal', 'history', 'dock', 41, true)
      const lines = await screen(pane, 41)
      expect(lines.slice(0, 3)).toEqual([
        'History  1 task · 1 project · 30 days',
        'est. $0.00 · 1 no cost',
        '─'.repeat(41),
      ])
      expect(lines[3]).toBe('Today  1 task · est. $0.00 · 1 no cost')
      expect(lines[4]).toMatch(/^▸ \d\d:\d\d app {7}Write the history read…$/u)
      expect(lines.slice(5)).toEqual([
        '    5m · cost — · 0 tok · tests —',
        '─'.repeat(41),
        'h: keys · Enter: open · Esc: leave',
      ])
      await pane.press({ key: HISTORY_KEYS_KEY })
      const keyed = await screen(pane, 41)
      expect(keyed.slice(7)).toEqual([
        'Keys',
        'up, down, Tab: move between the rows and…',
        'Enter: opens or closes a row, or presses…',
        'm: adds 20 older rows',
        'h: shows or hides these keys',
        'Esc: gives the keyboard back',
        'ctrl+x tab: gives the keyboard to the pa…',
        '/board history text prints the rows.',
        'h: keys · Enter: open · Esc: leave',
      ])
      await pane.press({ key: HISTORY_KEYS_KEY })
      expect((await screen(pane, 41)).slice(7)).toEqual(['h: keys · Enter: open · Esc: leave'])
      const row = await pane.find({ type: 'Button', text: /Write the history read/u })
      await pane.press({ key: row?.key ?? '' })
      const opened = await screen(pane, 41)
      expect(opened[4]).toMatch(/^▾ \d\d:\d\d app {7}Write the history read…$/u)
      expect(opened.slice(5, 9)).toEqual([
        '  Write the history reader',
        `    task 1 · session ${opened[6]?.slice('    task 1 · session '.length) ?? ''}`,
        opened[7] ?? '',
        '    took 5m · cost —',
      ])
      expect(opened[7]).toMatch(/^ {4}by claude · started \d\d:\d\d · \d+ tools$/u)
      await pane.unmount()
      expect(await board($, 'history now')).toContain('Unknown argument "history now"')
      const keys = await board($, 'keys')
      expect(keys).toContain(
        'Keys of the history pane:\n  up, down, Tab  move between the rows and the buttons',
      )
      expect(keys).toContain(
        '  6 to 9          presses the recommended button of an open task for you',
      )
    },
  )

  test('the pane shows 20 rows and an m button for the older ones, and a larger count shows them all', () => {
    const rows = Array.from({ length: 25 }, (_, index) =>
      historyRows(
        listOf(task(index + 1, 'pending')),
        listOf(task(index + 1, 'completed')),
        activityWith({}),
        SESSION,
        LOCAL_NOW - index * MINUTE,
      ),
    ).flat()
    const read: HistoryRead = {
      folder: '/state/handily-board/history',
      rows,
      bigFiles: [],
      failedFiles: [],
      badLines: 0,
      badLineFiles: 0,
      overFiles: 0,
      problem: undefined,
    }
    const first = historyLines(read, LOCAL_NOW, 41, { open: new Set(), count: 20 })
    expect(first.filter((line) => line.kind === 'row').length).toBe(20)
    expect(first.find((line) => line.key === 'sum')).toMatchObject({
      text: 'rows 1-20 of 25 · est. $0.00 · 25 no cost',
    })
    expect(first.find((line) => line.kind === 'more')).toMatchObject({
      key: HISTORY_MORE_KEY,
      label: 'm: +5 older · to 2026-11-30',
    })
    const all = historyLines(read, LOCAL_NOW, 41, { open: new Set(), count: 40 })
    expect(all.filter((line) => line.kind === 'row').length).toBe(25)
    expect(all.some((line) => line.kind === 'more')).toBe(false)
  })

  test('from 76 columns the pane draws one table line per task under a column head', () => {
    const started = LOCAL_NOW - 12 * MINUTE
    const activity: BoardActivity = {
      ...activityWith({
        '3': { startedAt: started, startCalls: 0, endedAt: LOCAL_NOW, endCalls: 9 },
      }),
      spendUsd: 1,
      spend: {
        '3': {
          usd: 0.42,
          isUsdSplit: false,
          hasUnknownPrice: false,
          input: 14_000,
          output: 31_000,
          cacheRead: 1_700_000,
          cacheWrite: 52_000,
          isTokensSplit: false,
        },
      },
    }
    const rows = historyRows(
      listOf(task(3, 'in_progress', { title: 'Draw the history pane mocks' })),
      listOf(task(3, 'completed', { title: 'Draw the history pane mocks' })),
      activity,
      { ...SESSION, project: 'handily' },
      LOCAL_NOW,
    )
    const read: HistoryRead = {
      folder: '/state/handily-board/history',
      rows,
      bigFiles: [],
      failedFiles: [],
      badLines: 0,
      badLineFiles: 0,
      overFiles: 0,
      problem: undefined,
    }
    for (const columns of [76, 116]) {
      const lines = historyLines(read, LOCAL_NOW, columns, { open: new Set(), count: 20 })
      for (const line of lines) {
        const text = line.kind === 'text' ? line.text : line.label
        expect(displayWidth(text) <= columns, `"${text}" is wider than ${String(columns)}`).toBe(
          true,
        )
      }
      const head = lines.find((line) => line.key === 'columns')
      expect(head?.kind === 'text' ? head.text : '').toMatch(
        /^ {2}time {2}project {3}task +took +cost +(tokens|tok) {2}tests +$/u,
      )
      const row = lines.find((line) => line.kind === 'row')
      expect(row?.kind === 'row' ? row.label : '').toMatch(
        /^▸ 13:05 handily {3}Draw the history pane mocks +12m +\$0\.42 +1\.8M {2}tests — +$/u,
      )
    }
  })

  test('below 41 columns the pane drops the word tasks, the tokens and the footer labels', () => {
    const started = LOCAL_NOW - 12 * MINUTE
    const activity: BoardActivity = {
      ...activityWith({
        '3': { startedAt: started, startCalls: 0, endedAt: LOCAL_NOW, endCalls: 9 },
      }),
      spendUsd: 1,
      spend: {
        '3': {
          usd: 0.42,
          isUsdSplit: false,
          hasUnknownPrice: false,
          input: 14_000,
          output: 31_000,
          cacheRead: 1_700_000,
          cacheWrite: 52_000,
          isTokensSplit: false,
        },
      },
    }
    const rows = historyRows(
      listOf(task(3, 'in_progress', { title: 'Draw the history pane mocks' })),
      listOf(task(3, 'completed', { title: 'Draw the history pane mocks' })),
      activity,
      { ...SESSION, project: 'handily' },
      LOCAL_NOW,
    )
    const read: HistoryRead = {
      folder: '/state/handily-board/history',
      rows,
      bigFiles: [],
      failedFiles: [],
      badLines: 0,
      badLineFiles: 0,
      overFiles: 0,
      problem: undefined,
    }
    const lines = historyLines(read, LOCAL_NOW, 30, { open: new Set(), count: 20 }).map((line) =>
      line.kind === 'text' ? line.text : line.label,
    )
    expect(lines).toEqual([
      'History  1 task · 1 project',
      '30 days · est. $0.42',
      '─'.repeat(30),
      'Today  1 · est. $0.42',
      '▸ 13:05 handily   Draw the hi…',
      '    12m · $0.42 · tests —',
      '─'.repeat(30),
      'keys · Enter · Esc',
    ])
  })

  test('a row keeps the last test run inside the task, a task with no run keeps none, and no reader keeps null', () => {
    const started = NOW - 12 * MINUTE
    const activity = activityWith({
      '3': { startedAt: started, startCalls: 0, endedAt: NOW, endCalls: 4 },
    })
    const run = (endedAt: number, passed: number, failed: number) => ({
      endedAt,
      agent: null,
      outcome: { kind: 'tests', runner: 'vitest', passed, failed, total: passed + failed },
    })
    const rowWith = (runs?: Parameters<typeof historyRows>[5]) =>
      historyRows(
        listOf(task(3, 'in_progress')),
        listOf(task(3, 'completed')),
        activity,
        SESSION,
        NOW,
        runs,
      )[0]
    expect(
      rowWith([run(started - MINUTE, 1, 0), run(NOW - 5 * MINUTE, 40, 2), run(NOW - MINUTE, 42, 0)])
        ?.tests,
    ).toEqual({
      runs: 2,
      runner: 'vitest',
      passed: 42,
      failed: 0,
      total: 42,
      at: new Date(NOW - MINUTE).toISOString(),
    })
    expect(rowWith([run(started - MINUTE, 1, 0)])?.tests).toEqual({ runs: 0 })
    expect(rowWith(undefined)).toMatchObject({ tests: null, why: { tests: 'no_reader' } })
    expect(
      testRunsOf([{ endedAt: 'x', outcome: { kind: 'tests' } }, { endedAt: 5, outcome: null }, 7]),
    ).toEqual([])
  })

  test(
    'the board reads the runs that handily-tests keeps and draws the passed count of the task',
    { plugins: [fakeWorkitems, FAKE_TESTS] },
    async ($, on) => {
      const seen = world(on)
      on('session.id', () => ({ value: SESSION.id }))
      await start($)
      await $.tool.call({ tool: TOOL_ADD, title: 'Run the tests' })
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'in_progress' })
      await seen.clock.advance(2 * MINUTE)
      await $.command.run({
        command: 'seed-runs',
        args: '',
        origin: { kind: 'sdk' },
        presentation: { isFullscreen: false, columns: 80 },
      })
      await seen.clock.advance(MINUTE)
      await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'completed' })
      const rows = rowsOf(seen.files.get(`${TEST_HISTORY_DIR}/${SESSION.id}.jsonl`) ?? '')
      expect(rows.map((row) => row.tests)).toMatchObject([
        { runs: 1, runner: 'vitest', passed: 42, failed: 0, total: 42 },
      ])
      expect(rows[0] === undefined ? '' : testsText(rows[0])).toBe('tests: 42 of 42 passed')
    },
  )
})

const PANE_NOW = new Date(2026, 10, 30, 14, 20).getTime()

function mockRow(
  hour: number,
  minute: number,
  title: string,
  more: Partial<HistoryRow> = {},
): HistoryRow {
  const at = new Date(2026, 10, 30, hour, minute)
  return {
    v: 1,
    at: at.toISOString(),
    project: 'handily',
    session: 'board-history',
    sessionId: SESSION.id,
    task: { id: 3, title, by: 'model', item: null },
    started_at: new Date(at.getTime() - 12 * MINUTE).toISOString(),
    took_ms: 12 * MINUTE,
    calls: 41,
    cost: { usd: 0.42, split: false, unknown_price: false },
    tokens: {
      input: 14_012,
      output: 31_220,
      cache_read: 1_702_400,
      cache_write: 52_310,
      split: false,
    },
    tests: {
      runs: 1,
      runner: 'vitest',
      passed: 42,
      failed: 0,
      total: 42,
      at: new Date(at.getTime() - 2 * MINUTE).toISOString(),
    },
    why: {},
    ...more,
  }
}

function readOf(rows: readonly HistoryRow[], more: Partial<HistoryRead> = {}): HistoryRead {
  return {
    folder: '/state/handily-board/history',
    rows,
    bigFiles: [],
    failedFiles: [],
    badLines: 0,
    badLineFiles: 0,
    overFiles: 0,
    problem: undefined,
    ...more,
  }
}

function textsOf(lines: readonly ReturnType<typeof historyLines>[number][]): string[] {
  return lines.map((line) => (line.kind === 'text' ? line.text : line.label))
}

const DRAWN = mockRow(14, 5, 'Draw the history pane mocks')
const DRAWN_LINES = [
  'Today  1 task · est. $0.42',
  '▸ 14:05 handily   Draw the history pane…',
  '    12m · $0.42 · 1.8M tok · ✓ 42 passed',
]

describe('history pane mock states', () => {
  test('26.2: the empty pane wraps its text when docked and keeps one line inline', () => {
    expect(textsOf(historyLines(readOf([]), PANE_NOW, 41))).toEqual([
      'History  nothing in the last 30 days',
      'A row is kept when a board task is done:',
      'the project, the task, the time, the',
      'cost, the tokens and the tests. Rows',
      'older than 30 days drop.',
      '─'.repeat(41),
      'keys · Esc: leave',
    ])
    expect(textsOf(historyLines(readOf([]), PANE_NOW, 116))).toEqual([
      'History  nothing in the last 30 days · a row is kept when a board task is done · rows older than 30 days drop',
      'keys · Esc: leave',
    ])
  })

  test('26.2: while the files are read the pane draws the rows of this session from memory', () => {
    expect(
      textsOf(historyLines(undefined, PANE_NOW, 41, { open: new Set(), count: 20, own: [DRAWN] })),
    ).toEqual([
      'History  reading the history files…',
      'this session first, from memory',
      '─'.repeat(41),
      ...DRAWN_LINES,
      '─'.repeat(41),
      'keys · Enter: open · Esc: leave',
    ])
  })

  test('26.5: each read problem takes its own marked line, and a write that failed keeps the rows of this session', () => {
    const older = mockRow(11, 58, 'Pin the board release')
    const lines = historyLines(
      readOf([older], { bigFiles: ['9c1e2f00-aaaa.jsonl'], badLines: 3, badLineFiles: 2 }),
      PANE_NOW,
      41,
      { open: new Set(), count: 20, own: [DRAWN], ownProblem: 'EACCES' },
    )
    expect(textsOf(lines)).toEqual([
      'History  2 tasks · 1 project · 30 days',
      'est. $0.84',
      '■ 1 file not read: 9c1e….jsonl is over',
      '  512 KiB',
      '◆ 3 lines not read in 2 files: not JSON',
      '  or not version 1',
      '◆ rows of this session not kept: EACCES',
      '  they show here until the session ends',
      '─'.repeat(41),
      'Today  2 tasks · est. $0.84',
      '▸ 14:05 handily   Draw the history pane…',
      '    12m · $0.42 · 1.8M tok · ✓ 42 passed',
      '▸ 11:58 handily   Pin the board release',
      '    12m · $0.42 · 1.8M tok · ✓ 42 passed',
      '─'.repeat(41),
      'keys · Enter: open · Esc: leave',
    ])
    expect(
      lines.slice(2, 8).map((line) => (line.kind === 'text' ? line.color : undefined)),
    ).toEqual(['error', 'error', 'warning', 'warning', 'warning', 'warning'])
  })

  test('26.5: a folder that was not read or is refused replaces the head, and this session shows from memory', () => {
    expect(
      textsOf(
        historyLines(readOf([], { problem: { kind: 'unread', code: 'EACCES' } }), PANE_NOW, 41, {
          open: new Set(),
          count: 20,
          own: [DRAWN],
        }),
      ),
    ).toEqual([
      'History  ■ the folder was not read',
      '  EACCES: /state/handily-board/history',
      '  this session shows from memory',
      '─'.repeat(41),
      ...DRAWN_LINES,
      '─'.repeat(41),
      'keys · Enter: open · Esc: leave',
    ])
    expect(
      textsOf(
        historyLines(
          readOf([], {
            folder: undefined,
            problem: { kind: 'refused', reason: 'HANDILY_HISTORY_DIR is not an absolute path' },
          }),
          PANE_NOW,
          41,
          { open: new Set(), count: 20, own: [DRAWN] },
        ),
      ),
    ).toEqual([
      'History  ◆ the folder is refused:',
      '  HANDILY_HISTORY_DIR is not an absolute',
      '  path. Nothing is kept or read. Set an',
      '  absolute path, or unset it.',
      '─'.repeat(41),
      ...DRAWN_LINES,
      '─'.repeat(41),
      'keys · Enter: open · Esc: leave',
    ])
  })

  test('26.9: the problem lines take the nerd marks', () => {
    const nerd = GLYPH_SETS.nerd
    const lines = textsOf(
      historyLines(readOf([DRAWN], { bigFiles: ['9c1e2f00-aaaa.jsonl'] }), PANE_NOW, 41, {
        open: new Set(),
        count: 20,
        ownProblem: 'EACCES',
        marks: { done: nerd.done, blocked: nerd.blocked, warning: nerd.waitsForYou },
      }),
    )
    expect(lines.slice(2, 6)).toEqual([
      `${nerd.blocked} 1 file not read: 9c1e….jsonl is over`,
      '  512 KiB',
      `${nerd.waitsForYou} rows of this session not kept: EACCES`,
      '  they show here until the session ends',
    ])
  })

  test('26.4: an opened row names the reason of each missing value', () => {
    const split = mockRow(14, 5, 'Draw the history pane mocks', {
      cost: { usd: 0.42, split: true, unknown_price: false },
    })
    const never = mockRow(11, 58, 'Rename the band setting', {
      session: 'handily',
      task: { id: 7, title: 'Rename the band setting', by: 'person', item: null },
      started_at: null,
      took_ms: null,
      calls: null,
      cost: null,
      tokens: null,
      tests: null,
      why: {
        took_ms: 'never_started',
        calls: 'never_started',
        cost: 'never_started',
        tokens: 'never_started',
        tests: 'never_started',
      },
    })
    const noCost = mockRow(10, 20, 'Bump the lint rules', {
      project: 'api',
      session: 'api',
      task: { id: 2, title: 'Bump the lint rules', by: 'model', item: null },
      took_ms: 6 * MINUTE,
      cost: null,
      tokens: {
        input: 40_000,
        output: 20_000,
        cache_read: 170_000,
        cache_write: 10_000,
        split: false,
      },
      tests: null,
      why: { cost: 'no_reader', tests: 'no_reader' },
    })
    const lines = textsOf(
      historyLines(readOf([split, never, noCost]), PANE_NOW, 41, {
        open: new Set([historyRowKey(split), historyRowKey(never), historyRowKey(noCost)]),
        count: 20,
      }),
    )
    expect(lines.slice(3)).toEqual([
      'Today  3 tasks · est. $0.42 · 2 no cost',
      '▾ 14:05 handily   Draw the history pane…',
      '  Draw the history pane mocks',
      '    task 3 · session board-history',
      '    by claude · started 13:53 · 41 tools',
      '    took 12m · est. $0.42',
      '    part of the cost split with others',
      '    tokens 1.8M: in 14k · out 31k',
      '      cache read 1.7M · cache write 52k',
      '    tests ✓ 42 of 42 passed',
      '      vitest · the last run, 14:03',
      '▾ 11:58 handily   Rename the band setting',
      '  Rename the band setting',
      '    task 7 · session handily · by you',
      '    not timed · cost — · tok — · tests —',
      '    all four: never in progress',
      '▾ 10:20 api       Bump the lint rules',
      '  Bump the lint rules',
      '    task 2 · session api',
      '    by claude · started 10:08 · 41 tools',
      '    took 6m · cost —',
      '    tokens 240k: in 40k · out 20k',
      '      cache read 170k · cache write 10k',
      '    cost —: this host keeps no cost',
      '    tests —: handily-tests not read',
      '─'.repeat(41),
      'keys · Enter: open · Esc: leave',
    ])
  })

  test('26.6 and 26.7: the inline tests cell shows passed of total below 116 columns, and the wide footer names /board', () => {
    const failed = mockRow(13, 40, 'Fix the login redirect', {
      project: 'api',
      tests: { runs: 1, runner: 'vitest', passed: 55, failed: 2, total: 57 },
    })
    const at80 = textsOf(historyLines(readOf([DRAWN, failed]), PANE_NOW, 76))
    expect(
      at80
        .filter((text) => text.startsWith('▸'))
        .map((text) => text.slice(text.search(/ [✓■] /u) + 1).trimEnd()),
    ).toEqual(['✓ 42/42', '■ 2 failed'])
    const marks80 = at80
      .filter((text) => text.startsWith('▸'))
      .map((text) => text.search(/ [✓■] /u))
    expect(new Set(marks80).size).toBe(1)
    expect(at80.at(-1)).toBe('keys · Enter: open · Esc: leave')
    const at120 = textsOf(historyLines(readOf([DRAWN, failed]), PANE_NOW, 116))
    expect(
      at120
        .filter((text) => text.startsWith('▸'))
        .map((text) => text.slice(text.search(/ [✓■] /u) + 1).trimEnd()),
    ).toEqual(['✓ 42 passed', '■ 2 failed'])
    const marks120 = at120
      .filter((text) => text.startsWith('▸'))
      .map((text) => text.search(/ [✓■] /u))
    expect(new Set(marks120).size).toBe(1)
    expect(at120.at(-1)).toBe('keys · Enter: open · Esc: leave · /board: this session')
  })

  test('the rows of this session that the files do not hold yet are drawn with the read rows', () => {
    const older = mockRow(11, 58, 'Pin the board release')
    const lines = historyLines(readOf([older]), PANE_NOW, 41, {
      open: new Set(),
      count: 20,
      own: [DRAWN, older],
    })
    expect(lines.filter((line) => line.kind === 'row').length).toBe(2)
  })
})
