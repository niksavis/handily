import type { On } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import {
  MACHINE,
  OWN_SESSION_ID,
  PANE,
  PLUGIN,
  SURFACES,
  TEST_BOARDS_DIR,
  TOOL_ASSIGN,
  TOOL_CLOSE,
  TOOL_KEEP,
  enteredPrompts,
  mountTab,
  paneProps,
  screen,
  start,
  withWorkitems,
  world,
} from './fixtures/board-kit'
import {
  MOVED_FOR_MS,
  MOVED_SIGN,
  MOVED_SIGN_SHORT,
  MOVED_TICK_MS,
  PRESSED_FOR_MS,
  isPlaceTaken,
  REFUSED_FOR_MS,
  movedLeft,
  movedRows,
} from './hooks/moved'

const OTHER_ID = 'b0000000-0000-4000-8000-000000000002'
const KEEP_REASON = 'The question is open until the team has read the long report about the costs.'
const PICK = { kind: 'decide', options: ['Postgres', 'SQLite'] }

type Engine = Parameters<typeof start>[0]
type Surface = (typeof SURFACES)[number]
type Setup = {
  surface: Surface
  own?: readonly string[]
  shared?: readonly number[]
  columns?: number
  bodyRows?: number
  pane?: string
  held?: string
  isWaiting?: boolean
}

async function boardOf($: Engine, on: On, setup: Setup) {
  const { surface, own = [], shared = [], columns = 60, bodyRows = 200, pane = PANE } = setup
  const sent: string[] = []
  on('session.id', () => ({ value: OWN_SESSION_ID }))
  on('session.info', () => ({ value: { transcriptPath: '/test-state/transcript.jsonl' } }))
  on('session.send', (_$, e) => {
    sent.push(e.text)
    return { isDelivered: true as const }
  })
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  on('prompt.fill', () => ({ isFilled: false }))
  const seen = world(on, { hasOwnPromptHook: true })
  const entered = enteredPrompts(on, setup.held)
  await start($)
  const now = seen.clock.now()
  if (setup.isWaiting === true) {
    const lane = { state: 'waiting', tool: 'claude', id: 's-1', name: 'lane-a', folder: 'docs' }
    const sessions = [{ ...lane, text: 'permission prompt', since: now / 1000 - 120 }]
    seen.herdrPane = 'w1:p1'
    seen.needs = JSON.stringify({ version: 1, sessions, notes: [], problems: [] })
  }
  const share = (ids: readonly number[]) => {
    const tasks = ids.map((id) => ({
      ...PICK,
      id,
      title: `Shared ${String(id)}?`,
      recommended: null,
      asked_at: now,
      takes_answer: true,
    }))
    const head = { format: 'handily.board', writer: 'handily-board', v: 1, updated_at: now }
    seen.files.set(
      `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
      JSON.stringify({ ...head, session: OTHER_ID, name: 'steerly', for_person: tasks }),
    )
  }
  share(shared)
  const warm = await mountTab($, surface, pane, 'dock', columns)
  await seen.clock.settle()
  await warm.unmount()
  const assign = (title: string) =>
    $.tool.call({ tool: TOOL_ASSIGN, ...PICK, title, recommended: 1 })
  for (const title of own) await assign(title)
  const ui = await $.ui.mount({
    plugin: PLUGIN,
    surface,
    component: 'Pane',
    requestId: pane,
    props: { ...paneProps('dock', columns), scroll: { offset: 0, bodyRows } },
  })
  await seen.clock.settle()
  await seen.clock.advance(MOVED_FOR_MS)
  const lines = () => screen(ui, columns)
  const rowOf = async (text: string) => (await lines()).findIndex((line) => line.includes(text))
  const close = (id: number) =>
    $.tool.call({ tool: TOOL_CLOSE, id, how: 'not_needed', note: 'It is done.' })
  const sharedPick = (id: number) => ({
    key: `shared-pick:${OTHER_ID}:${String(id)}:${String(now)}:1`,
  })
  const ownPick = (id: number) => ({
    key: `shared-pick:this-session:${String(id)}:${String(now)}:0`,
  })
  const digits = async () => {
    const buttons = await Promise.all(
      [1, 2, 3, 4].map((id) => ui.find({ key: `for-pick:${String(id)}:1` })),
    )
    return buttons.map((button) => button?.props.hotkey)
  }
  return {
    seen,
    ui,
    sent,
    entered,
    share,
    assign,
    lines,
    rowOf,
    close,
    sharedPick,
    ownPick,
    digits,
  }
}

const OWN = ['Own one?', 'Own two?', 'Own three?', 'Own four?']

describe('How long a moved row takes no press', () => {
  test('a tick in time counts down, and a late tick starts the time again', () => {
    expect(movedLeft(MOVED_FOR_MS, MOVED_TICK_MS)).toBe(MOVED_FOR_MS - MOVED_TICK_MS)
    expect(movedLeft(MOVED_TICK_MS, MOVED_TICK_MS)).toBe(0)
    expect(movedLeft(MOVED_TICK_MS, 900)).toBe(MOVED_FOR_MS)
  })
})

describe('Which places a press log keeps for 30 seconds', () => {
  const at = (top: number, hotkeys: string[] = []) => ({ top, rows: 4, hotkeys })
  const press = (key: string, place = at(0)) => ({ what: 'press' as const, key, place })
  const refusal = (key: string, place = at(0)) => ({ what: 'refusal' as const, key, place })

  test('another task is refused once on the lines or the digit key of a press', () => {
    expect(isPlaceTaken([press('a')], 'a', at(0))).toBe(false)
    expect(isPlaceTaken([press('a')], 'b', at(3))).toBe(true)
    expect(isPlaceTaken([press('a')], 'b', at(4))).toBe(false)
    expect(isPlaceTaken([press('a', at(0, ['6']))], 'b', at(9, ['6']))).toBe(true)
    expect(isPlaceTaken([press('a'), refusal('b')], 'b', at(0))).toBe(false)
  })

  test('a later press on the same task does not free its first place', () => {
    expect(isPlaceTaken([press('a'), press('a', at(9))], 'b', at(0))).toBe(true)
  })

  test('a refusal of one task does not free the place for the next one', () => {
    expect(isPlaceTaken([press('a'), refusal('b')], 'c', at(0))).toBe(true)
  })

  test('a refusal from before the press does not count', () => {
    expect(isPlaceTaken([refusal('b'), press('a')], 'b', at(0))).toBe(true)
    expect(isPlaceTaken([refusal('b'), press('a'), refusal('b')], 'b', at(0))).toBe(false)
  })

  test('a refusal at another place does not count', () => {
    expect(isPlaceTaken([press('a'), refusal('b', at(9))], 'b', at(0))).toBe(true)
  })
})

describe('Which rows moved between two draws', () => {
  const span = (top: number, hotkeys: string[] = []) => ({ top, rows: 3, hotkeys })

  test('a row with a new top line moved, and a row that stays did not', () => {
    const before = new Map([
      ['a', span(0)],
      ['b', span(3)],
    ])
    expect(movedRows(before, before)).toEqual([])
    expect(movedRows(before, new Map([['b', span(0)]]))).toEqual(['b'])
  })

  test('a new row and a row with a new height or digit key moved, but no row of the first draw', () => {
    const before = new Map([['a', span(0)]])
    expect(movedRows(before, new Map([['b', span(3)]]))).toEqual(['b'])
    expect(movedRows(before, new Map([['a', { ...span(0), rows: 4 }]]))).toEqual(['a'])
    expect(movedRows(before, new Map([['a', span(0, ['6'])]]))).toEqual(['a'])
    expect(movedRows(undefined, before)).toEqual([])
  })
})

for (const surface of SURFACES) {
  describe(`When a row moves before a press, on ${surface}`, () => {
    test(
      `a press within 700 ms after Claude closed the task above sends nothing and the row says so, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: OWN.slice(0, 3) })
        const below = await own.rowOf('Own three?')
        await own.close(1)
        const moved = await own.rowOf('Own three?')
        expect(moved).toBeLessThan(below)
        await own.seen.clock.advance(MOVED_FOR_MS - 1)
        await own.ui.press({ key: 'for-pick:2:1' })
        await own.seen.clock.settle()
        expect(own.entered).toEqual([])
        expect((await own.lines()).join('\n')).toContain(MOVED_SIGN)
        expect(await own.rowOf('Own three?')).toBe(moved)
        expect(own.seen.toasts.join('\n')).toContain('Press not sent')
        await own.seen.clock.advance(REFUSED_FOR_MS)
        expect((await own.lines()).join('\n')).not.toContain(MOVED_SIGN)
        await own.ui.press({ key: 'for-pick:2:1' })
        await own.seen.clock.settle()
        expect(own.entered).toHaveLength(1)
        expect(own.entered[0]?.text).toContain('Own two?')
        await own.ui.unmount()
      },
    )

    test(
      `a task that comes out of the fold under the pointer takes no press within 700 ms, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: OWN })
        await own.close(3)
        await own.lines()
        await own.ui.press({ key: 'for-pick:4:1' })
        await own.seen.clock.settle()
        expect(own.entered).toEqual([])
        await own.ui.unmount()
      },
    )

    test(
      `a new task that takes the place and the digit key of a waiting session takes no press within 700 ms, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, isWaiting: true })
        await own.seen.clock.advance(1000)
        await own.seen.clock.settle()
        expect((await own.lines()).join('\n')).toContain('6: ')
        await own.assign('Own one?')
        expect((await own.digits())[0]).toBe('6')
        await own.ui.press({ key: 'for-pick:1:1' })
        await own.seen.clock.settle()
        expect(own.entered).toEqual([])
        await own.ui.unmount()
      },
    )

    test(
      `a task that gets a line above its options takes no press within 700 ms, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: ['Own one?'] })
        await $.prompt.submit({ text: 'why?', wait: false, origin: { kind: 'composer' } })
        await own.lines()
        await own.seen.clock.advance(MOVED_FOR_MS)
        const options = await own.rowOf('Postgres')
        await $.tool.call({ tool: TOOL_KEEP, id: 1, reason: 'The question is open.' })
        expect(await own.rowOf('Postgres')).toBeGreaterThan(options)
        const before = own.entered.length
        await own.ui.press({ key: 'for-pick:1:1' })
        await own.seen.clock.settle()
        expect(own.entered).toHaveLength(before)
        await own.ui.unmount()
      },
    )

    test(
      `a press on a moved task of another session sends nothing and the row says so, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: ['Own one?'], shared: [3, 4] })
        await own.close(1)
        await own.lines()
        await own.ui.press(own.sharedPick(4))
        await own.seen.clock.settle()
        expect(own.sent).toEqual([])
        expect((await own.lines())[(await own.rowOf('Shared 4?')) - 1]).toContain(MOVED_SIGN_SHORT)
        await own.seen.clock.advance(MOVED_FOR_MS)
        await own.ui.press(own.sharedPick(4))
        await own.seen.clock.settle()
        expect(own.sent).toHaveLength(1)
        await own.ui.unmount()
      },
    )
  })

  describe(`When another task comes to a pressed place, on ${surface}`, () => {
    test(
      `a refusal from before the press does not free the place, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: ['Own one?'], shared: [3, 4, 5] })
        await own.assign('Own two?')
        await own.lines()
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        expect(own.sent).toEqual([])
        await own.close(2)
        await own.lines()
        await own.seen.clock.advance(MOVED_FOR_MS)
        const third = await own.rowOf('Shared 3?')
        const pressed = await own.rowOf('Shared 4?')
        await own.ui.press(own.sharedPick(4))
        await own.seen.clock.settle()
        expect(own.sent).toHaveLength(1)
        await $.tool.call({ tool: TOOL_KEEP, id: 1, reason: KEEP_REASON })
        expect(await own.rowOf('Shared 3?')).toBeGreaterThan(third)
        expect(pressed - (await own.rowOf('Shared 3?'))).toBeLessThan(pressed - third)
        await own.seen.clock.advance(MOVED_FOR_MS)
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        expect(own.sent).toHaveLength(1)
        expect((await own.lines())[(await own.rowOf('Shared 3?')) - 1]).toContain(MOVED_SIGN_SHORT)
        await own.seen.clock.advance(MOVED_FOR_MS)
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        expect(own.sent).toHaveLength(2)
        await own.ui.unmount()
      },
    )

    test(
      `a press on an answered task counts for its place, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: OWN.slice(0, 2) })
        await own.ui.press({ key: 'for-pick:2:1' })
        await own.seen.clock.settle()
        expect(own.entered).toHaveLength(1)
        await own.seen.clock.advance(PRESSED_FOR_MS)
        await own.ui.press({ key: 'for-pick:2:1' })
        await own.seen.clock.settle()
        expect(own.entered).toHaveLength(1)
        await $.tool.call({ tool: TOOL_KEEP, id: 1, reason: KEEP_REASON })
        await own.lines()
        await own.seen.clock.advance(MOVED_FOR_MS)
        await own.ui.press({ key: 'for-pick:1:1' })
        await own.seen.clock.settle()
        expect(own.entered).toHaveLength(1)
        expect((await own.lines()).join('\n')).toContain(MOVED_SIGN)
        await own.ui.unmount()
      },
    )

    test(
      `a press on a task that Claude closed counts for its place, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: OWN.slice(0, 2) })
        await own.close(1)
        await own.lines()
        await own.seen.clock.advance(MOVED_FOR_MS)
        const pressed = await own.rowOf('Own one?')
        await own.ui.press({ key: 'open:for:1' })
        await own.seen.clock.settle()
        await own.assign('Own five?')
        expect(Math.abs((await own.rowOf('Own five?')) - pressed)).toBeLessThan(2)
        await own.seen.clock.advance(MOVED_FOR_MS)
        await own.ui.press({ key: 'for-pick:3:1' })
        await own.seen.clock.settle()
        expect(own.entered).toEqual([])
        expect((await own.lines()).join('\n')).toContain(MOVED_SIGN)
        await own.ui.unmount()
      },
    )

    test(
      `a press on reopen in a held row counts for its place, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: OWN.slice(0, 3) })
        await own.ui.press({ key: 'for-pick:3:1' })
        await own.seen.clock.settle()
        expect(own.entered).toHaveLength(1)
        await own.seen.clock.advance(PRESSED_FOR_MS)
        await own.close(2)
        await own.lines()
        await own.seen.clock.advance(MOVED_FOR_MS)
        await own.ui.press({ key: 'for-reopen:2' })
        await own.seen.clock.settle()
        await $.tool.call({ tool: TOOL_KEEP, id: 1, reason: KEEP_REASON })
        await own.lines()
        await own.seen.clock.advance(MOVED_FOR_MS)
        await own.ui.press({ key: 'for-pick:1:1' })
        await own.seen.clock.settle()
        expect(own.entered).toHaveLength(1)
        expect((await own.lines()).join('\n')).toContain(MOVED_SIGN)
        await own.ui.unmount()
      },
    )

    test(
      `a press on undo below the list counts for its place, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, {
          surface,
          own: ['Own one?'],
          shared: [3, 4],
          columns: 41,
          held: 'the session is paused.',
        })
        await own.ui.press({ key: 'for-pick:1:1' })
        await own.seen.clock.settle()
        await own.lines()
        await own.seen.clock.advance(PRESSED_FOR_MS)
        const pressed = await own.rowOf('undo')
        expect(pressed).toBeGreaterThan(await own.rowOf('More of task 1:'))
        await own.ui.press({ key: 'for-undo:1' })
        await own.seen.clock.settle()
        const third = await own.rowOf('Shared 3?')
        expect((await own.lines()).slice(third, third + 3)).toContain((await own.lines())[pressed])
        await own.seen.clock.advance(MOVED_FOR_MS)
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        expect(own.sent).toEqual([])
        await own.ui.unmount()
      },
    )

    test(
      `a press on a moved task that is closed asks for no other press, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, own: ['Own one?'], shared: [3, 4] })
        await own.ui.press(own.sharedPick(4))
        await own.seen.clock.settle()
        own.share([4])
        await own.seen.clock.advance(60_000)
        await own.seen.clock.settle()
        const before = await own.rowOf('Shared 3?')
        expect((await own.lines())[before - 1]).toContain('closed')
        await $.tool.call({ tool: TOOL_KEEP, id: 1, reason: KEEP_REASON })
        expect(await own.rowOf('Shared 3?')).toBeGreaterThan(before)
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        expect(own.sent).toHaveLength(1)
        expect(own.seen.toasts.join('\n')).not.toContain('press again')
        await own.ui.unmount()
      },
    )
  })

  describe(`When a send fails, on ${surface}`, () => {
    for (const columns of [32, 38, 41]) {
      test(
        `the answered row keeps its height at ${String(columns)} columns and says that the answer was not sent, on ${surface}`,
        withWorkitems,
        async ($, on) => {
          const own = await boardOf($, on, {
            surface,
            own: OWN.slice(0, 3),
            columns,
            held: 'the session is paused.',
          })
          const before = [await own.rowOf('Own two?'), await own.rowOf('Own three?')]
          await own.ui.press({ key: 'for-pick:1:1' })
          await own.seen.clock.settle()
          expect(own.entered).toEqual([])
          expect([await own.rowOf('Own two?'), await own.rowOf('Own three?')]).toEqual(before)
          const row = (await own.lines()).slice(0, before[0])
          expect(row.join('\n')).toContain('not sent')
          expect((await own.lines()).join('\n')).toContain('More of task 1:')
          expect(await own.ui.find({ key: 'for-undo:1' })).toBeDefined()
          await own.ui.unmount()
        },
      )
    }

    test(
      `the machine pane says not sent, not answered, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, {
          surface,
          own: ['Own one?'],
          pane: MACHINE,
          held: 'the session is paused.',
        })
        const at = (await own.rowOf('Own one?')) - 1
        await own.ui.press(own.ownPick(1))
        await own.seen.clock.settle()
        expect(own.entered).toEqual([])
        expect((await own.lines())[at]).toContain('not sent')
        expect((await own.lines())[at]).not.toContain('answered')
        await own.ui.unmount()
      },
    )
  })

  describe(`While a pressed task of another session is held, on ${surface}`, () => {
    for (const bodyRows of [36, 200]) {
      test(
        `a shown task that Claude closes moves no row, and the digit keys stay with ${String(bodyRows)} rows, on ${surface}`,
        withWorkitems,
        async ($, on) => {
          const own = await boardOf($, on, { surface, own: OWN, shared: [3, 4], bodyRows })
          await own.ui.press(own.sharedPick(4))
          await own.seen.clock.settle()
          const row = await own.rowOf('Shared 4?')
          const digits = await own.digits()
          await own.close(1)
          expect(await own.rowOf('Shared 4?')).toBe(row)
          expect(await own.digits()).toEqual(digits)
          await own.ui.unmount()
        },
      )
    }

    test(`the fold button still opens the fold, on ${surface}`, withWorkitems, async ($, on) => {
      const own = await boardOf($, on, { surface, own: OWN, shared: [3] })
      await own.ui.press(own.sharedPick(3))
      await own.seen.clock.settle()
      expect(await own.ui.find({ key: 'for-pick:4:1' })).toBeUndefined()
      await own.ui.press({ key: 'for-more' })
      await own.seen.clock.settle()
      expect(await own.ui.find({ key: 'for-pick:4:1' })).toBeDefined()
      await own.ui.unmount()
    })

    test(
      `the held row stays after 30 seconds until the next typed prompt, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, shared: [3, 4] })
        const row = await own.rowOf('Shared 4?')
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        own.share([4])
        await own.seen.clock.advance(60_000)
        await own.seen.clock.settle()
        expect(await own.rowOf('Shared 4?')).toBe(row)
        expect((await own.lines())[(await own.rowOf('Shared 3?')) - 1]).toContain('answered')
        await $.prompt.submit({ text: 'go on', wait: false, origin: { kind: 'composer' } })
        expect(await own.rowOf('Shared 3?')).toBe(-1)
        expect(await own.rowOf('Shared 4?')).toBeLessThan(row)
        await own.ui.unmount()
      },
    )

    test(
      `an answer that the other session took but did not use can be pressed again after 30 seconds, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const own = await boardOf($, on, { surface, shared: [3] })
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        expect(own.sent).toHaveLength(1)
        await own.seen.clock.advance(31_000)
        await own.ui.press(own.sharedPick(3))
        await own.seen.clock.settle()
        expect(own.sent).toHaveLength(2)
        await own.ui.unmount()
      },
    )
  })
}
