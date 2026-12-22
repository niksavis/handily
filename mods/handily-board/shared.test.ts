import type { On } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import {
  MACHINE,
  OWN_SESSION_ID,
  PANE,
  PLUGIN,
  drawnOf,
  paneProps,
  screenOf,
  board,
  TEST_BOARDS_DIR,
  TOOL_ADD,
  TOOL_ASSIGN,
  TOOL_CLOSE,
  TOOL_UPDATE,
  mountTab,
  screen,
  start,
  withWorkitems,
  world,
  type World,
} from './fixtures/board-kit'
import { attachPid } from './hooks/attach'
import type { BoardTask } from './types'
import { SHARED_FOR_MS, SHARE_EVERY_MS, closedTasks, parseShared } from './hooks/shared'

const OTHER_ID = 'b0000000-0000-4000-8000-000000000002'
const OWN_FILE = `${TEST_BOARDS_DIR}/${OWN_SESSION_ID}.json`
const HEAD = 'For you in other sessions'
const OLD_LIST = /^claude agents: last list \d+s ago\.$/u
const SURFACES = ['terminal', 'desktop'] as const

function otherFile(now: number, name = 'steerly', title = 'Release steerly 0.2.0?'): string {
  return JSON.stringify({
    format: 'handily.board',
    writer: 'handily-board',
    v: 1,
    session: OTHER_ID,
    name,
    updated_at: now,
    for_person: [
      { id: 3, kind: 'decide', title, options: ['release', 'wait'], asked_at: now - 120_000 },
    ],
  })
}

function sharedWorld(on: On): World {
  on('session.id', () => ({ value: OWN_SESSION_ID }))
  return world(on)
}

function putOther(seen: World, text: string): void {
  seen.files.set(`${TEST_BOARDS_DIR}/${OTHER_ID}.json`, text)
}

async function pane(
  $: Parameters<typeof mountTab>[0],
  seen: World,
  surface: (typeof SURFACES)[number] = 'terminal',
): Promise<string[]> {
  const first = await mountTab($, surface, PANE, 'dock', 60)
  await seen.clock.settle()
  await seen.clock.advance(1_000)
  await seen.clock.settle()
  await first.unmount()
  const ui = await mountTab($, surface, PANE, 'dock', 60)
  const lines = await screen(ui, 60)
  await ui.unmount()
  return lines
}

describe('When two sessions each have one open task for the person, each board shows both tasks', () => {
  for (const surface of SURFACES) {
    test(
      `the task of the other session has its session name and takes no answer here, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = sharedWorld(on)
        await start($)
        await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title: 'Rotate the key' })
        putOther(seen, otherFile(seen.clock.now()))
        const lines = await pane($, seen, surface)
        const text = lines.join('\n')
        expect(text).toContain('Rotate the key')
        const at = lines.findIndex((line) => line.startsWith(HEAD))
        expect(lines.slice(at, at + 5)).toEqual([
          `${HEAD}  ◆ 1 open`,
          '◆ session steerly asks  decide  2m',
          '  Release steerly 0.2.0?',
          '  options: release | wait',
          '  [ 6: open steerly ]',
        ])
      },
    )
  }
})

describe('When 8 sessions have open tasks for the person, the board shows every task', () => {
  test(
    '8 other sessions with 20 tasks each are all drawn, and none is counted as more',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      const now = seen.clock.now()
      for (const session of Array.from({ length: 8 }, (_, at) => `c000000${String(at)}`)) {
        const tasks = Array.from({ length: 20 }, (_, at) => ({
          id: at + 1,
          kind: 'do',
          title: `Task ${String(at + 1)} of ${session}`,
          options: [],
          asked_at: now,
        }))
        seen.files.set(
          `${TEST_BOARDS_DIR}/${session}.json`,
          JSON.stringify({
            format: 'handily.board',
            writer: 'handily-board',
            v: 1,
            session,
            name: session,
            updated_at: now,
            for_person: tasks,
          }),
        )
      }
      const ui = await mountTab($, 'terminal', PANE, 'dock', 60)
      await seen.clock.settle()
      const text = (await screen(ui, 60)).join('\n')
      await ui.unmount()
      expect(text).toContain(`${HEAD}  ◆ 160 open`)
      expect(text).toContain('Task 20 of c0000007')
      expect(text).not.toContain('more in other sessions')
    },
  )
})

describe('When a session has an open task for the person, it shares the task in its own file', () => {
  test(
    'the file holds the open task, and a closed task leaves it with its ending and no text',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title: 'Rotate the key' })
      const shared = parseShared(OWN_SESSION_ID, seen.files.get(OWN_FILE) ?? '', seen.clock.now())
      expect(shared?.tasks.map((task) => [task.id, task.kind, task.title])).toEqual([
        [1, 'do', 'Rotate the key'],
      ])
      await $.tool.call({ tool: TOOL_CLOSE, id: 1, how: 'not_needed', note: 'done elsewhere' })
      const after = parseShared(OWN_SESSION_ID, seen.files.get(OWN_FILE) ?? '', seen.clock.now())
      expect(after?.tasks).toEqual([])
      const at = seen.clock.now()
      expect(after?.closed).toEqual([{ id: 1, how: 'dropped', at, askedAt: at }])
      expect(seen.files.get(OWN_FILE)).not.toContain('Rotate the key')
      expect(seen.files.get(OWN_FILE)).not.toContain('done elsewhere')
      expect(parseShared(OTHER_ID, otherFile(at), at)?.closed).toEqual([])
    },
  )
})

describe('When only one session runs, the board looks as it does today', () => {
  test(
    'a session with no open task shares no task, and the board shows no other session',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      expect((await pane($, seen)).join('\n')).not.toContain(HEAD)
      const own = parseShared(OWN_SESSION_ID, seen.files.get(OWN_FILE) ?? '', seen.clock.now())
      expect(own?.tasks ?? []).toEqual([])
    },
  )
})

describe('When a session ends or its file is not usable, the other boards stop showing its tasks', () => {
  test('an old file, another version, a wrong session and broken JSON are refused', () => {
    const now = 10 * SHARED_FOR_MS
    expect(parseShared(OTHER_ID, otherFile(now), now)?.tasks).toHaveLength(1)
    expect(parseShared(OTHER_ID, otherFile(now - SHARED_FOR_MS - 1), now)).toBeUndefined()
    expect(parseShared('someone-else', otherFile(now), now)).toBeUndefined()
    expect(parseShared(OTHER_ID, otherFile(now).replace('"v":1', '"v":2'), now)).toBeUndefined()
    expect(parseShared(OTHER_ID, '{', now)).toBeUndefined()
  })

  test(
    'a control character in the title of another session is drawn as an escape',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      putOther(seen, otherFile(seen.clock.now(), 'steerly', 'a\u{1b}[2Jb'))
      const text = (await pane($, seen)).join('\n')
      expect(text).toContain(HEAD)
      expect(text).not.toContain('\u{1b}')
    },
  )
})

const ENDINGS = [
  { how: 'done', row: '✓ session steerly asks  done', color: 'success' },
  { how: 'answered', row: '✓ session steerly asks  answered', color: 'success' },
  { how: 'chose', row: '✓ session steerly asks  answered', color: 'success' },
  { how: 'dropped', row: '✓ session steerly asks  not needed', color: 'success' },
  { how: 'rejected', row: '■ session steerly asks  rejected', color: 'error' },
  { how: 'withdrawn', row: '○ session steerly asks  withdrawn', color: undefined },
  { how: undefined, row: '✓ session steerly asks  closed', color: 'success' },
] as const

function twoTasks(now: number, how?: string): string {
  const askedAt = now - 120_000
  const task = { kind: 'decide', options: ['release', 'wait'], asked_at: askedAt }
  const first = { ...task, id: 3, title: 'Release steerly 0.2.0?' }
  const second = { ...task, id: 4, title: 'Rotate the key?' }
  return JSON.stringify({
    ...{ format: 'handily.board', writer: 'handily-board', v: 1, session: OTHER_ID },
    ...{ name: 'steerly', updated_at: now },
    for_person: how === undefined ? [first, second] : [second],
    closed_for_person: how === undefined ? [] : [{ id: 3, how, asked_at: askedAt, at: now }],
  })
}

describe('When a task of another session closes while the board shows it, the row shows how it ended', () => {
  for (const surface of SURFACES) {
    for (const { how, row, color } of ENDINGS) {
      test(
        `a task that ended as ${how ?? 'unknown'} loses the waiting sign, and the open task keeps it, on ${surface}`,
        withWorkitems,
        async ($, on) => {
          const seen = sharedWorld(on)
          await start($)
          const now = seen.clock.now()
          putOther(seen, twoTasks(now))
          await board($, '')
          const warm = await mountTab($, surface, PANE, 'dock', 60)
          await seen.clock.settle()
          await warm.unmount()
          const ui = await mountTab($, surface, PANE, 'dock', 60)
          const lines = async () => (await screen(ui, 60)).map((line) => line.trimEnd())
          const before = await lines()
          expect(before).toContain(`${HEAD}  ◆ 2 open`)
          putOther(seen, twoTasks(now, how ?? 'unknown'))
          await seen.clock.advance(21_000)
          await seen.clock.settle()
          const after = await lines()
          expect(after).toContain(row)
          expect(after.filter((line) => line.startsWith('◆ session steerly asks'))).toHaveLength(1)
          expect(after.indexOf('  Rotate the key?')).toBe(before.indexOf('  Rotate the key?'))
          const isCounted = row.startsWith('✓') || row.startsWith('■')
          expect(after).toContain(`${HEAD}  ◆ 1 open${isCounted ? ' · ✓ 1 closed' : ''}`)
          const mark = await ui.find({ type: 'Text', text: `${row.slice(0, 1)} ` })
          expect(mark?.props.color).toBe(color)
          await ui.unmount()
        },
      )
    }
  }

  test(
    'at 40 columns the head keeps the open count, and the closed row keeps its mark and word',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      const now = seen.clock.now()
      putOther(seen, twoTasks(now))
      await board($, '')
      const warm = await mountTab($, 'terminal', PANE, 'dock', 40)
      await seen.clock.settle()
      await warm.unmount()
      const ui = await mountTab($, 'terminal', PANE, 'dock', 40)
      putOther(seen, twoTasks(now, 'dropped'))
      await seen.clock.advance(21_000)
      await seen.clock.settle()
      const lines = (await screen(ui, 40)).map((line) => line.trimEnd())
      const at = lines.indexOf(`${HEAD}  ◆ 1 open`)
      expect(lines.slice(at, at + 3)).toEqual([
        `${HEAD}  ◆ 1 open`,
        '✓ session steerly asks  not needed',
        '  Release steerly 0.2.0?',
      ])
      await ui.unmount()
    },
  )

  test(
    'with no open task the head shows no waiting sign, and the row leaves after 5 minutes',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      const now = seen.clock.now()
      putOther(seen, otherFile(now))
      await board($, '')
      const warm = await mountTab($, 'terminal', PANE, 'dock', 60)
      await seen.clock.settle()
      await warm.unmount()
      const ui = await mountTab($, 'terminal', PANE, 'dock', 60)
      const share = async () => {
        const at = seen.clock.now()
        const ended = { id: 3, how: 'done', asked_at: now - 120_000, at: now }
        const file = JSON.parse(otherFile(at)) as Record<string, unknown>
        putOther(seen, JSON.stringify({ ...file, for_person: [], closed_for_person: [ended] }))
        await seen.clock.advance(60_000)
        await seen.clock.settle()
        return (await screen(ui, 60)).join('\n')
      }
      const text = await share()
      expect(text).toContain(`${HEAD}  ✓ 1 closed`)
      expect(text).toContain('✓ session steerly asks  done')
      expect(text).not.toContain('◆ session')
      await share()
      await share()
      await share()
      await share()
      await share()
      expect(await share()).not.toContain('session steerly asks')
      await ui.unmount()
    },
  )
})

const LONG_AGO = -700_000
const DOCS_ID = 'c0000000-0000-4000-8000-000000000003'

async function watched(
  $: Parameters<typeof mountTab>[0],
  on: On,
  { tasks, pane: id = PANE, columns = 60 }: { tasks: object[]; pane?: string; columns?: number },
) {
  const sent: string[] = []
  on('session.send', (_$, e) => {
    sent.push(e.text)
    return { isDelivered: false as const, reason: 'the session is busy.' }
  })
  const seen = sharedWorld(on)
  await start($)
  const now = seen.clock.now()
  const put = (open: object[], closed: object[] = [], session = OTHER_ID, ended?: number) => {
    seen.files.set(
      `${TEST_BOARDS_DIR}/${session}.json`,
      JSON.stringify({
        ...{ format: 'handily.board', writer: 'handily-board', v: 1, session },
        ...{ name: session === OTHER_ID ? 'dev' : 'docs', updated_at: seen.clock.now() },
        ...{ ended_at: ended ?? null, state: 'idle' },
        for_person: open.map((task) => ({
          kind: 'do',
          asked_at: now,
          takes_answer: true,
          ...task,
        })),
        closed_for_person: closed.map((one) => ({ asked_at: now, at: seen.clock.now(), ...one })),
      }),
    )
  }
  const later = async (ms: number) => {
    await seen.clock.advance(ms)
    await seen.clock.settle()
  }
  put(tasks)
  await board($, id === MACHINE ? 'machine' : '')
  const warm = await mountTab($, 'terminal', id, 'dock', columns)
  await seen.clock.settle()
  await warm.unmount()
  const ui = await mountTab($, 'terminal', id, 'dock', columns)
  await later(1_000)
  const lines = async () => (await screen(ui, columns)).map((line) => line.trimEnd())
  return { seen, sent, ui, put, later, lines, now }
}

describe('When a closed row stays on the board, it keeps its sign and its place', () => {
  test(
    'an answer that did not arrive shows how the task ended after it is answered there',
    withWorkitems,
    async ($, on) => {
      const task = { id: 3, kind: 'decide', title: 'Which port?', options: ['8443', '8080'] }
      const own = await watched($, on, { tasks: [task] })
      await own.ui.press({ key: `shared-pick:${OTHER_ID}:3:${String(own.now)}:0` })
      await own.seen.clock.settle()
      expect(await own.lines()).toContain('◆ session dev asks  not sent')
      own.put([], [{ id: 3, how: 'chose' }])
      await own.later(21_000)
      expect(await own.lines()).toContain('✓ session dev asks  answered')
      expect((await own.lines()).join('\n')).not.toContain('not sent')
      await own.ui.unmount()
    },
  )

  test(
    'a rejected row stays rejected after its file forgets it, and each close starts the 5 minutes again',
    withWorkitems,
    async ($, on) => {
      const [one, two] = [
        { id: 3, title: 'Task one' },
        { id: 4, title: 'Task two' },
      ]
      const own = await watched($, on, { tasks: [one, two] })
      own.put([two], [{ id: 3, how: 'rejected' }])
      for (const ms of [120_000, 120_000]) {
        await own.later(ms)
        own.put([two], [{ id: 3, how: 'rejected' }])
        expect(await own.lines()).toContain('■ session dev asks  rejected')
      }
      for (const ms of [120_000, 70_000]) {
        own.put([], [{ id: 4, how: 'done' }])
        await own.later(ms)
        expect(await own.lines()).toContain('■ session dev asks  rejected')
        expect(await own.lines()).toContain('✓ session dev asks  done')
      }
      await own.ui.unmount()
    },
  )

  test(
    'a row of a session that ended shows closed with no waiting sign',
    withWorkitems,
    async ($, on) => {
      const own = await watched($, on, { tasks: [{ id: 3, title: 'Task one' }] })
      own.put([{ id: 5, title: 'Task of docs' }], [], DOCS_ID)
      await own.later(21_000)
      own.put([], [{ id: 3, how: 'done' }])
      await own.later(21_000)
      expect((await own.lines()).join('\n')).toContain('◆ session docs asks')
      own.put([], [], DOCS_ID, own.seen.clock.now())
      await own.later(21_000)
      expect(await own.lines()).toContain('○ session docs asks  closed')
      expect(await own.lines()).toContain(`${HEAD}  ✓ 1 closed`)
      await own.ui.unmount()
    },
  )

  test(
    'an ending that changes between two reads shows the last one',
    withWorkitems,
    async ($, on) => {
      const own = await watched($, on, { tasks: [{ id: 3, title: 'Task one' }] })
      own.put([], [{ id: 3, how: 'done' }])
      await own.later(21_000)
      expect(await own.lines()).toContain('✓ session dev asks  done')
      own.put([], [{ id: 3, how: 'rejected' }])
      await own.later(21_000)
      expect(await own.lines()).toContain('■ session dev asks  rejected')
      own.put([])
      await own.later(21_000)
      expect(await own.lines()).toContain('■ session dev asks  rejected')
      await own.ui.unmount()
    },
  )

  test('closed rows free their digit keys for the open tasks', withWorkitems, async ($, on) => {
    const ask = { kind: 'decide', options: ['a', 'b'], recommended: 1 }
    const [one, two] = [
      [3, 4, 5, 6].map((id) => ({ ...ask, id, title: `Old ${String(id)}` })),
      [7, 8].map((id) => ({ ...ask, id, title: `New ${String(id)}` })),
    ]
    const own = await watched($, on, { tasks: one })
    expect((await own.lines()).join('\n')).toContain('[ 9: ★ a ]')
    own.put(
      two,
      one.map(({ id }) => ({ id, how: 'chose' })),
    )
    await own.later(21_000)
    const keys = (await own.lines()).filter((line) => line.includes('★ a'))
    expect(keys).toEqual(['  [ 6: ★ a ]', '  [ 7: ★ a ]'])
    await own.ui.unmount()
  })

  test(
    'a task that an older board closed stays closed after its session ends, also after a failed send',
    withWorkitems,
    async ($, on) => {
      const task = { id: 3, kind: 'decide', title: 'Which port?', options: ['8443', '8080'] }
      const own = await watched($, on, { tasks: [task] })
      await own.ui.press({ key: `shared-pick:${OTHER_ID}:3:${String(own.now)}:0` })
      await own.seen.clock.settle()
      own.put([])
      await own.later(21_000)
      expect(await own.lines()).toContain('✓ session dev asks  closed')
      own.put([], [], OTHER_ID, own.seen.clock.now())
      await own.later(21_000)
      expect(await own.lines()).toContain('✓ session dev asks  closed')
      expect(await own.lines()).toContain(`${HEAD}  ✓ 1 closed`)
      await own.ui.unmount()
    },
  )

  test(
    'a text sent from the field of a closed task is refused with the reason',
    withWorkitems,
    async ($, on) => {
      const own = await watched($, on, {
        tasks: [{ id: 3, kind: 'answer', title: 'Which port?' }],
      })
      own.put([], [{ id: 3, how: 'answered' }])
      await own.later(21_000)
      expect(await own.lines()).toContain('✓ session dev asks  answered')
      const key = `shared-answer:${OTHER_ID}:3:${String(own.now)}`
      await own.ui.input({ key, text: '8443' })
      await own.seen.clock.settle()
      expect(own.sent).toEqual([])
      expect(own.seen.toasts.flat().join(' ')).toContain('the task is closed')
      await own.ui.unmount()
    },
  )

  for (const columns of [30, 32, 34, 36, 40]) {
    test(
      `the next row keeps its line at ${String(columns)} columns when the task above closes`,
      withWorkitems,
      async ($, on) => {
        const tasks = [
          { id: 3, kind: 'answer', title: 'Task one', asked_at: LONG_AGO },
          { id: 4, title: 'Task two', asked_at: LONG_AGO },
        ]
        const own = await watched($, on, { tasks, pane: MACHINE, columns })
        const before = (await own.lines()).indexOf('  Task two')
        expect(before).toBeGreaterThan(0)
        own.put(tasks.slice(1), [{ id: 3, how: 'dropped', asked_at: LONG_AGO }])
        await own.later(21_000)
        expect((await own.lines()).join('\n')).toContain('not needed')
        expect((await own.lines()).indexOf('  Task two')).toBe(before)
        await own.ui.unmount()
      },
    )
  }

  test('the file keeps the tasks that closed last, in the order of the close', () => {
    const task = (id: number, at: number): BoardTask => ({
      ...{
        id,
        title: 'T',
        status: 'completed',
        for: 'person',
        askedAt: 1,
        by: 'model',
        item: null,
      },
      result: { verb: 'done', text: null, at, isSent: true },
    })
    const tasks = [task(1, 900), ...Array.from({ length: 25 }, (_, at) => task(at + 2, 100 + at))]
    const closed = closedTasks({ tasks, nextId: 30 }, 1_000)
    expect(closed).toHaveLength(20)
    expect(closed.at(-1)?.id).toBe(1)
    expect(closed[0]?.id).toBe(8)
  })
})

function waits(now: number, id: string, name: string, fields: Record<string, unknown> = {}) {
  const since = (now - 120_000) / 1000
  const text = 'permission prompt'
  return { state: 'waiting', tool: 'claude', id, name, folder: 'docs', text, since, ...fields }
}

function needs(...sessions: readonly unknown[]): string {
  return JSON.stringify({ version: 1, sessions, notes: [], problems: [] })
}

describe('When STEER-IT reports sessions that wait, the block shows each one and opens it on a press', () => {
  for (const surface of SURFACES) {
    test(
      `1 session is drawn, opens in a new Herdr tab and leaves when it waits no more, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = sharedWorld(on)
        seen.herdrPane = 'w1:p1'
        await start($)
        const now = seen.clock.now()
        const own = waits(now, OWN_SESSION_ID, 'me')
        seen.needs = needs(
          waits(now, 's-1', 'lane-a'),
          own,
          waits(now, 's-2', 'b', { state: 'idle' }),
        )
        const lines = await pane($, seen, surface)
        const at = lines.findIndex((line) => line.startsWith(HEAD))
        expect(lines.slice(at, at + 3)).toEqual([
          `${HEAD}  ◆ 1 open`,
          '◆ lane-a  waits  2m',
          '  permission prompt',
        ])
        expect(lines[at + 3]).toContain('6: open lane-a')
        const ui = await mountTab($, surface, PANE, 'dock', 60)
        await ui.press({ key: `waits:claude:s-1:lane-a:${String(now - 120_000)}` })
        await seen.clock.settle()
        expect(seen.herdr).toEqual([
          [
            'herdr',
            'tab',
            'create',
            '--focus',
            '--label',
            'lane-a',
            '--env',
            'HANDILY_ATTACH=lane-a',
          ],
          ['herdr', 'pane', 'run', 'w1:p2', 'steer-it attach -- "$HANDILY_ATTACH" && exit'],
        ])
        seen.needs = needs()
        await seen.clock.advance(20_000)
        await ui.unmount()
        expect((await pane($, seen, surface)).join('\n')).not.toContain('lane-a')
      },
    )
  }

  test(
    'a session that a Herdr tab already shows gets the newest of its tabs and no new one',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      seen.herdrPane = 'w1:p1'
      const agent = { agent: 'claude', agent_session: null }
      seen.herdrAgents = [
        { ...agent, tab_id: 'w1:t5' },
        { ...agent, tab_id: 'w1:t6' },
      ]
      await start($)
      const now = seen.clock.now()
      seen.claude = JSON.stringify([runs(OTHER_ID, 'lane-a', 'background', 'busy')])
      seen.needs = needs(waits(now, 's-1', 'lane-a'))
      await pane($, seen)
      const ui = await mountTab($, 'terminal', PANE, 'dock', 60)
      await ui.press({ key: `waits:claude:s-1:lane-a:${String(now - 120_000)}` })
      await ui.press({ key: `runs:claude:${OTHER_ID}` })
      await seen.clock.settle()
      const focus = ['herdr', 'tab', 'focus', 'w1:t6']
      expect(seen.herdr).toEqual([focus, focus])
      await ui.unmount()
    },
  )

  test(
    'outside Herdr the press copies the command, and a hostile name has no button',
    withWorkitems,
    async ($, on) => {
      const copied: string[] = []
      on('ui.copy', (_$, e) => {
        copied.push(e.text)
        return { value: { isCopied: true as const } }
      })
      const seen = sharedWorld(on)
      await start($)
      const now = seen.clock.now()
      const names = ['lane-a', 'x; rm y', '--tool', 'n'.repeat(70)]
      seen.needs = needs(...names.map((name, index) => waits(now, `s-${String(index)}`, name)))
      const text = (await pane($, seen)).join('\n')
      expect(text).toContain(`${HEAD}  ◆ 4 open`)
      expect(text.match(/answer in the session/gu)).toHaveLength(3)
      const ui = await mountTab($, 'terminal', PANE, 'dock', 60)
      await ui.press({ key: `waits:claude:s-0:lane-a:${String(now - 120_000)}` })
      await seen.clock.settle()
      expect(copied).toEqual(['steer-it attach lane-a'])
      expect(seen.herdr).toEqual([])
    },
  )
})

function runs(id: string, name: string, kind: string, status: string) {
  return { pid: 7, sessionId: id, name, kind, status }
}

describe('When a session needs the person, the Fix block of the machine tab shows it with a key that opens it', () => {
  for (const surface of SURFACES) {
    test(
      `the waiting session heads Fix with what it waits for and 6, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = sharedWorld(on)
        seen.herdrPane = 'w1:p1'
        await start($)
        const now = seen.clock.now()
        seen.needs = needs(waits(now, 's-1', 'lane-a'))
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const first = await mountTab($, surface, MACHINE, 'dock', 60)
        await seen.clock.settle()
        await seen.clock.advance(1_000)
        await seen.clock.settle()
        await first.unmount()
        const ui = await mountTab($, surface, MACHINE, 'dock', 60)
        const lines = (await screen(ui, 60)).map((line) => line.trimEnd())
        expect(lines.slice(0, 3)).toEqual([
          'Fix  ◆ 1 blocked',
          '◆ lane-a  waits  2m',
          '  permission prompt',
        ])
        expect(lines[3]).toContain('6: open lane-a')
        await ui.press({ key: `waits:claude:s-1:lane-a:${String(now - 120_000)}` })
        await seen.clock.settle()
        expect(seen.herdr[0]?.slice(0, 3)).toEqual(['herdr', 'tab', 'create'])
        await ui.unmount()
      },
    )
  }
})

describe('When claude agents lists a session as idle and it asks nothing, the session is not for the person', () => {
  const blocked = { state: 'blocked', id: 'f00dfeed' }
  const idle = { ...runs('s-1', 'lane-a', 'background', 'idle'), ...blocked }
  const asksNothing = { text: 'your next message' }

  for (const surface of SURFACES) {
    test(
      `an idle blocked session shows as idle under Other sessions and on the machine tab, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = sharedWorld(on)
        await start($)
        seen.claude = JSON.stringify([idle])
        seen.needs = needs(waits(seen.clock.now(), 's-1', 'lane-a', asksNothing))
        const lines = await pane($, seen, surface)
        expect(lines.join('\n')).not.toContain(HEAD)
        expect(lines).toContain('○ [ lane-a ]  idle  your next message')
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const ui = await mountTab($, surface, MACHINE, 'dock', 60)
        await seen.clock.settle()
        await seen.clock.advance(1_000)
        await seen.clock.settle()
        await ui.unmount()
        const again = await mountTab($, surface, MACHINE, 'dock', 60)
        const machine = (await screen(again, 60)).join('\n')
        await again.unmount()
        expect(machine).toContain('lane-a')
        expect(machine).not.toContain('needs you')
        expect(machine).not.toContain('1 blocked')
      },
    )
  }

  const asking = [
    { name: 'an open dialog', claude: [{ ...idle, status: 'waiting' }] },
    { name: 'a waitingFor text', claude: [{ ...idle, waitingFor: 'input needed' }] },
    { name: 'no entry in claude agents', claude: [] },
  ]
  for (const { name, claude } of asking) {
    test(`a session with ${name} stays for the person`, withWorkitems, async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      seen.claude = JSON.stringify(claude)
      seen.needs = needs(waits(seen.clock.now(), 's-1', 'lane-a', asksNothing))
      const lines = await pane($, seen)
      expect(lines).toContain(`${HEAD}  ◆ 1 open`)
      expect(lines).toContain('◆ lane-a  waits  2m')
    })
  }

  test(
    'a session with a task for the person keeps the task for the person while it is idle',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      const now = seen.clock.now()
      seen.claude = JSON.stringify([{ ...idle, sessionId: OTHER_ID }])
      seen.needs = needs(waits(now, OTHER_ID, 'lane-a', asksNothing))
      putOther(seen, otherFile(now))
      const lines = await pane($, seen)
      expect(lines).toContain(`${HEAD}  ◆ 1 open`)
      expect(lines).toContain('  Release steerly 0.2.0?')
    },
  )
})

describe('When other sessions run, the Agents part shows each one and opens a background one on a press', () => {
  for (const surface of SURFACES) {
    test(
      `the rows show the name, the state and the current task, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = sharedWorld(on)
        seen.herdrPane = 'w1:p1'
        await start($)
        const now = seen.clock.now()
        seen.claude = JSON.stringify([
          runs(OWN_SESSION_ID, 'me', 'background', 'busy'),
          runs(OTHER_ID, 'lane-a', 'background', 'busy'),
          runs('s-2', 'front', 'interactive', 'idle'),
        ])
        seen.needs = needs(
          waits(now, '', '', { state: 'unknown', tool: 'codex', folder: '', text: '' }),
          waits(now, '', '', { state: 'working', tool: 'copilot', folder: '', text: '' }),
          waits(now, '', '', { state: 'resting', tool: 'codex', folder: '', text: '' }),
          waits(now, 's-2', 'front', { state: 'idle', text: 'All done.' }),
        )
        putOther(
          seen,
          JSON.stringify({
            ...JSON.parse(otherFile(now)),
            for_person: [],
            doing: 'Fix the parser',
          }),
        )
        const lines = await pane($, seen, surface)
        const at = lines.findIndex((line) => line.startsWith('Other sessions'))
        expect(lines.slice(at, at + 6)).toEqual([
          'Other sessions  5 open',
          '▶ copilot  working',
          '▶ [ lane-a ]  working  Fix the parser',
          '○ codex  may wait',
          '○ codex  may wait',
          '○ front  idle  All done.',
        ])
        const ui = await mountTab($, surface, PANE, 'dock', 60)
        await ui.press({ key: `runs:claude:${OTHER_ID}` })
        await seen.clock.settle()
        expect(seen.herdr[0]).toContain('HANDILY_ATTACH=lane-a')
        await ui.unmount()
      },
    )
  }

  test(
    'the rows stay with the age of the list when claude agents gives none',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      seen.needs = needs()
      seen.claude = JSON.stringify([runs('s-2', 'front', 'interactive', 'busy')])
      expect(await pane($, seen)).toContain('▶ front  working')
      seen.claude = 'no list'
      await seen.clock.advance(16_000)
      const lines = await pane($, seen)
      expect(lines).toContain('▶ front  working')
      expect(lines.some((line) => OLD_LIST.test(line))).toBe(true)
    },
  )

  test(
    'the age of an empty list shows when claude agents gives none',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      seen.needs = needs()
      seen.claude = '[]'
      expect((await pane($, seen)).some((line) => OLD_LIST.test(line))).toBe(false)
      seen.claude = 'no list'
      await seen.clock.advance(16_000)
      expect((await pane($, seen)).some((line) => OLD_LIST.test(line))).toBe(true)
    },
  )

  test(
    'a session with no open task keeps its board file fresh with its state and its failures',
    withWorkitems,
    async ($, on) => {
      const seen = world(on, { failingTool: 'Bash' })
      on('session.id', () => ({ value: OWN_SESSION_ID }))
      await start($)
      await $.tool.call({ tool: 'Bash', command: 'git push origin lane' })
      await seen.clock.advance(3 * SHARE_EVERY_MS + 1_000)
      await seen.clock.settle()
      const board = parseShared(OWN_SESSION_ID, seen.files.get(OWN_FILE) ?? '', seen.clock.now())
      expect(board?.tasks).toEqual([])
      expect(board?.state).toBe('idle')
      expect(board?.failures.map(({ kind, passedAt }) => ({ kind, passedAt }))).toEqual([
        { kind: 'push', passedAt: null },
      ])
      expect(seen.files.get(OWN_FILE)).not.toContain('origin lane')
    },
  )

  test('a session shares the title of its task in progress', withWorkitems, async ($, on) => {
    const seen = sharedWorld(on)
    await start($)
    await $.tool.call({ tool: TOOL_ADD, title: 'Fix the parser' })
    await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'in_progress' })
    const text = seen.files.get(OWN_FILE) ?? ''
    expect(parseShared(OWN_SESSION_ID, text, seen.clock.now())?.doing).toBe('Fix the parser')
  })
})

describe('When a background session waits, a press opens its own dialog over the board', () => {
  test('the attach process is found below the shell that started it, and no other one', () => {
    const line = 'sh claude attach aaaa1111'
    const listed = [
      ' 10 1 claude',
      ` 20 10 /bin/sh -c x ${line}`,
      ' 21 20 claude attach aaaa1111',
      ' 30 1 claude attach aaaa1111',
      ' 40 10 claude attach bbbb2222',
    ].join('\n')
    expect(attachPid(listed, '10', 'aaaa1111')).toBe('21')
    expect(attachPid(listed, '99', 'aaaa1111')).toBeUndefined()
  })

  test(
    'with two waiting sessions the board returns by itself after each answer',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      on('process.hookEnv', () => ({ value: { CLAUDE_PID: '10' } }))
      await start($)
      const now = seen.clock.now()
      const state = new Map([
        ['s-1', 'waiting'],
        ['s-2', 'waiting'],
      ])
      const list = () => {
        seen.claude = JSON.stringify(
          [...state].map(([id, status]) => ({
            ...runs(id, id === 's-1' ? 'lane-a' : 'lane-b', 'background', status),
            id: `${id}-attach`,
          })),
        )
      }
      list()
      seen.needs = needs(waits(now, 's-1', 'lane-a'), waits(now, 's-2', 'lane-b'))
      const text = (await pane($, seen)).join('\n')
      expect(text).toContain('6: open lane-a')
      expect(text).toContain('7: open lane-b')
      const opened: string[] = []
      for (const [id, name] of [
        ['s-1', 'lane-a'],
        ['s-2', 'lane-b'],
      ] as const) {
        seen.processes = ` 10 1 claude\n 21 10 claude attach ${id}-attach\n`
        let close: (code: number) => void = () => undefined
        seen.attach = (argv) => {
          opened.push(argv.join(' '))
          return new Promise((resolve) => {
            close = resolve
          })
        }
        const ui = await mountTab($, 'terminal', PANE, 'dock', 60)
        await ui.press({ key: `waits:claude:${id}:${name}:${String(now - 120_000)}` })
        await seen.clock.advance(1_000)
        expect(seen.killed).toHaveLength(opened.length - 1)
        state.set(id, 'busy')
        list()
        await seen.clock.advance(1_000)
        await seen.clock.settle()
        expect(seen.killed).toHaveLength(opened.length)
        close(143)
        await seen.clock.settle()
        await ui.unmount()
      }
      expect(opened).toEqual(['claude attach s-1-attach', 'claude attach s-2-attach'])
      expect(seen.killed).toEqual(['-TERM 21', '-TERM 21'])
      expect(seen.herdr).toEqual([])
    },
  )

  test(
    'a session in another terminal has no button, and the row says where it is open',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      const now = seen.clock.now()
      seen.claude = JSON.stringify([runs('s-1', 'front', 'interactive', 'waiting')])
      seen.needs = needs(waits(now, 's-1', 'front'))
      const text = (await pane($, seen)).join('\n')
      expect(text).toContain('open in the terminal pts/7')
      expect(text).not.toContain('6: open front')
      seen.herdrPane = 'w1:p1'
      seen.herdrAgents = [{ agent_session: { value: 's-1' }, tab_id: 'w1:t4' }]
      await seen.clock.advance(20_000)
      expect((await pane($, seen)).join('\n')).toContain('open in the Herdr tab docs')
    },
  )
})

const QUESTION = {
  tool: 'AskUserQuestion' as const,
  questions: [
    {
      question: 'Apple or cherry?',
      header: 'Fruit',
      multiSelect: false,
      options: [
        { label: 'Apple (Recommended)', description: 'A tree fruit.' },
        { label: 'Cherry', description: 'A stone fruit.' },
      ],
    },
  ],
}

describe('When a background session asks a question, its options show as a task on the other board', () => {
  async function ask($: Parameters<typeof mountTab>[0], seen: World, kind: string, text: string) {
    seen.needs = needs()
    seen.claude = JSON.stringify([
      runs(OWN_SESSION_ID, 'me', kind, 'busy'),
      runs(OTHER_ID, 'front', 'interactive', 'idle'),
    ])
    const questions = QUESTION.questions.map((one) => ({ ...one, question: text }))
    return $.tool.call({ ...QUESTION, questions })
  }

  test('the task holds the question and both options', withWorkitems, async ($, on) => {
    const seen = sharedWorld(on)
    await start($)
    const answer = await ask($, seen, 'background', 'Apple or cherry?')
    expect(answer.deny).toContain('task 1')
    const shared = parseShared(OWN_SESSION_ID, seen.files.get(OWN_FILE) ?? '', seen.clock.now())
    expect(shared?.tasks).toMatchObject([
      {
        title: 'Apple or cherry?',
        options: ['Apple', 'Cherry'],
        recommended: 1,
        takesAnswer: true,
      },
    ])
  })

  test(
    'a session with no dialog whose task is on the board is not listed as waiting too',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      const now = seen.clock.now()
      putOther(seen, otherFile(now))
      seen.needs = needs(waits(now, OTHER_ID, 'steerly', { text: 'your next message' }))
      seen.claude = JSON.stringify([runs(OTHER_ID, 'steerly', 'background', 'idle')])
      expect((await pane($, seen)).join('\n')).toContain(`${HEAD}  ◆ 1 open`)
      seen.claude = JSON.stringify([runs(OTHER_ID, 'steerly', 'background', 'waiting')])
      await seen.clock.advance(20_000)
      expect((await pane($, seen)).join('\n')).toContain(`${HEAD}  ◆ 2 open`)
    },
  )

  test(
    'an interactive session and a question that can approve an action keep the dialog',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      const front = await ask($, seen, 'interactive', 'Apple or cherry?')
      const approval = await ask($, seen, 'background', 'Push the branch?')
      expect([front.deny, approval.deny]).toEqual([undefined, undefined])
      const own = parseShared(OWN_SESSION_ID, seen.files.get(OWN_FILE) ?? '', seen.clock.now())
      expect(own?.tasks ?? []).toEqual([])
    },
  )
})

const GOAL_LENGTHS = [200, 130, 103, 101, 96, 96, 127]
const GOAL_WORDS =
  'release the next version with the merged pull requests, every required workflow green on the tagged commit, then the next change shown to the person before it lands on the main branch of the project'

function goalTitle(at: number, length: number): string {
  return `Goal 2026-12-11 project-${String(at + 1)} [0123456789ab]: ${GOAL_WORDS}`.slice(0, length)
}

async function shortPane(
  $: Parameters<typeof mountTab>[0],
  seen: World,
  bodyRows: number,
): Promise<string[]> {
  const mountAt = () =>
    $.ui.mount({
      plugin: PLUGIN,
      surface: 'terminal',
      component: 'Pane',
      requestId: PANE,
      props: { ...paneProps('dock', 60), scroll: { offset: 0, bodyRows } },
    })
  const first = await mountAt()
  await seen.clock.settle()
  await seen.clock.advance(1_000)
  await seen.clock.settle()
  await first.unmount()
  const ui = await mountAt()
  const root = drawnOf(await ui.find({ type: 'Box' }))
  await ui.unmount()
  if (root === null) throw new Error('the pane drew no Box')
  return screenOf(root, 60).map((line) => line.trimEnd())
}

describe('When this board has 7 open decide tasks and the pane is short, a task for the person from another session still shows', () => {
  for (const bodyRows of [32, 40]) {
    test(
      `7 own decide tasks and 1 task of another session at ${String(bodyRows)} rows show the other task and its count`,
      withWorkitems,
      async ($, on) => {
        const seen = sharedWorld(on)
        await start($)
        for (const [at, length] of GOAL_LENGTHS.entries()) {
          await $.tool.call({
            tool: TOOL_ASSIGN,
            kind: 'decide',
            title: goalTitle(at, length),
            options: ['go (confirm)', 'change it'],
            recommended: 1,
          })
        }
        putOther(seen, otherFile(seen.clock.now()))
        const shown = (await shortPane($, seen, bodyRows)).slice(0, bodyRows)
        expect(shown.filter((line) => line.startsWith('For you'))).toEqual([
          'For you  ◆ 7 open · 1 in other sessions',
          'For you in other sessions  ◆ 1 open',
        ])
        expect(shown.some((line) => line.includes('Release steerly 0.2.0?'))).toBe(true)
      },
    )
  }
})

describe('When the head line of For you is longer than the pane, it is shortened to fit', () => {
  const heads = [
    { columns: 42, head: 'For you  ◆ 2 open · 1 to send · 1 other' },
    { columns: 50, head: 'For you  ◆ 2 open · 1 to send · 1 elsewhere' },
    { columns: 60, head: 'For you  ◆ 2 open · 1 to send · 1 in other sessions' },
    { columns: 30, head: 'For you  ◆ 2 open · 1 to send' },
    { columns: 24, head: 'For you  ◆ 2 open' },
  ]
  for (const surface of SURFACES) {
    for (const { columns, head } of heads) {
      test(
        `with open, unsent and other tasks at ${String(columns)} columns, on ${surface}`,
        withWorkitems,
        async ($, on) => {
          const seen = sharedWorld(on)
          await start($)
          for (const title of ['Rotate the key', 'Read the notes', 'Call the bank']) {
            await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title })
          }
          await board($, 'done 3')
          putOther(seen, otherFile(seen.clock.now()))
          await pane($, seen, surface)
          const ui = await mountTab($, surface, PANE, 'dock', columns)
          const root = drawnOf(await ui.find({ key: 'for-you-head' }))
          await ui.unmount()
          if (root === null) throw new Error('the pane drew no head line')
          const [line = ''] = screenOf(root, columns)
          expect(line).toBe(head)
          expect(line.length).toBeLessThanOrEqual(columns)
        },
      )
    }
  }
})

describe('When other sessions have several open tasks for the person, the newest shows first', () => {
  test(
    'a task asked 1 minute ago comes before a task asked 9 minutes ago',
    withWorkitems,
    async ($, on) => {
      const seen = sharedWorld(on)
      await start($)
      const now = seen.clock.now()
      putOther(
        seen,
        JSON.stringify({
          format: 'handily.board',
          writer: 'handily-board',
          v: 1,
          session: OTHER_ID,
          name: 'steerly',
          updated_at: now,
          for_person: [
            { id: 3, kind: 'do', title: 'Older task', options: [], asked_at: now - 540_000 },
            { id: 4, kind: 'do', title: 'Newer task', options: [], asked_at: now - 60_000 },
          ],
        }),
      )
      const lines = await pane($, seen)
      const titles = lines.filter((line) => line.includes(' task') && /Older|Newer/u.test(line))
      expect(titles).toEqual(['  Newer task', '  Older task'])
    },
  )
})
