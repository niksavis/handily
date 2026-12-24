import { describe, expect, test, type Engine } from 'claude-code/testing'
import {
  assignFour,
  board,
  bySurface,
  engineRows,
  item,
  mainTurnEnds,
  mainTurnStarts,
  mountTasks,
  okSnapshot,
  OWN_SESSION_ID,
  PLUGIN,
  publish,
  ROW_BUTTONS,
  screen,
  startOn,
  SURFACES,
  TEST_BOARDS_DIR,
  TOOL_ADD,
  TOOL_ASSIGN,
  TOOL_UPDATE,
  withDefaults,
  withWorkitems,
  world,
  type World,
} from './fixtures/board-kit'
import { agentInfo } from './fixtures/agent-info'
import { UNFOCUSED_KEYS } from './hooks/keys'

const OTHER_ID = 'b0000000-0000-4000-8000-000000000002'
const FOCUS_ASKED = /^handily-board: the focus did not move to (\S+): /u
const TICK = 10_000
const WIDTHS = [30, 44, 80]
const PRESS_POINTS_AT_MOST = 10
const LONG_TITLE = 'Ask the person which of the two tab designs is better'

type Shown = Awaited<ReturnType<typeof mountTasks>>

async function addTasks($: Engine, count: number): Promise<void> {
  const titles = Array.from({ length: count }, (_, index) => `Step ${String(index + 1)}`)
  for (let from = 0; from < count; from += 20) {
    await $.tool.call({ tool: TOOL_ADD, titles: titles.slice(from, from + 20) })
  }
}

function putQuestion(seen: World, askedAt: number): void {
  const question = { id: 3, kind: 'decide', title: 'Which day?', options: ['Monday', 'Friday'] }
  seen.files.set(
    `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
    JSON.stringify({
      format: 'handily.board',
      writer: 'handily-board',
      v: 1,
      session: OTHER_ID,
      name: 'dev',
      updated_at: seen.clock.now(),
      for_person: [{ ...question, asked_at: askedAt }],
    }),
  )
}

async function rowsShown(ui: Shown): Promise<string[]> {
  return (await ui.findAll({ type: 'Box' }))
    .map((box) => box.key ?? '')
    .filter((key) => key.startsWith('row:task:'))
    .map((key) => key.slice('row:task:'.length))
}

function focusAsked(seen: World): string[] {
  return seen.logs.flatMap((line) => FOCUS_ASKED.exec(line)?.[1] ?? [])
}

async function pressForNextButton(ui: Shown, seen: World, key: string): Promise<string> {
  const before = await buttonKeys(ui)
  const asked = focusAsked(seen).length
  await ui.press({ key })
  await seen.clock.settle()
  const [next = '', ...more] = focusAsked(seen).slice(asked)
  expect(more).toEqual([])
  expect(before, 'the engine answers at once for a key that is on the screen').not.toContain(next)
  const after = await buttonKeys(ui)
  expect(after).toContain(next)
  expect(after).not.toContain(key)
  return next
}

async function buttonKeys(ui: Shown): Promise<string[]> {
  return (await ui.findAll({ type: 'Button' })).map((button) => button.key ?? '')
}

for (const surface of SURFACES) {
  describe('When no setting is changed, the board shows what waits, works and is done, and no edit buttons', () => {
    test(
      `no row has rm, no add field shows, and the opened row removes its task, on ${surface}`,
      withDefaults,
      async ($, on) => {
        world(on)
        engineRows(on)
        await startOn($, surface)
        await addTasks($, 3)
        for (const columns of WIDTHS) {
          const ui = await mountTasks($, surface, 'dock', columns)
          const lines = (await screen(ui, columns)).join('\n')
          expect(lines).toContain('Step 3')
          expect(lines).not.toContain('rm')
          expect(lines).not.toContain('Add')
          expect(await ui.find({ type: 'Input' })).toBeUndefined()
          await ui.unmount()
        }
        const ui = await mountTasks($, surface)
        await ui.press({ key: 'open:task:2' })
        const keys = await buttonKeys(ui)
        expect(keys.filter((key) => key.startsWith('rm:'))).toEqual(['rm:2'])
        expect(keys.slice(keys.indexOf('open:task:1'))).toEqual([
          'open:task:1',
          'open:task:2',
          'done:2',
          'start:2',
          'up:2:1',
          'down:2:1',
          'copy:2',
          'rm:2',
          'open:task:3',
        ])
        await ui.press({ key: 'rm:2' })
        expect(await rowsShown(ui)).toEqual(['1', '3'])
        await ui.unmount()
      },
    )

    test(
      `an empty board says where a task comes from, on ${surface}`,
      withDefaults,
      async ($, on) => {
        world(on)
        engineRows(on)
        await startOn($, surface)
        const ui = await mountTasks($, surface, 'dock', 30)
        expect((await screen(ui, 30)).join('\n')).toContain('New task: ask in the chat')
        expect(await ui.find({ type: 'Input' })).toBeUndefined()
        await ui.unmount()
      },
    )

    test(
      `the task rows and the empty tab draw these exact lines, on ${surface}`,
      withDefaults,
      async ($, on) => {
        world(on)
        engineRows(on)
        await startOn($, surface)
        const empty = await mountTasks($, surface, 'dock', 41)
        const emptyLines = await screen(empty, 41)
        await empty.unmount()
        await $.tool.call({
          tool: TOOL_ADD,
          titles: ['Write the tab mocks', LONG_TITLE, 'Review the mocks'],
        })
        await $.tool.call({ tool: TOOL_UPDATE, id: 1, status: 'in_progress' })
        const ui = await mountTasks($, surface, 'dock', 41)
        await ui.press({ key: 'open:task:3' })
        const lines = await screen(ui, 41)
        await ui.unmount()
        expect(emptyLines).toEqual(
          bySurface(
            surface,
            [
              '  Session                       ○ idle',
              '  ctx — until the first reply',
              '  limits — until the first reply',
              '  req —',
              '  gate no checks yet',
              '─────────────────────────────────────────',
              '  Tasks  none in this session yet',
              '  Work items are not read yet.',
              '─────────────────────────────────────────',
              'No agents yet.',
              '',
              'New task: ask in the chat',
              UNFOCUSED_KEYS,
            ],
            [
              'Session  ○ idle',
              'ctx — until the first reply',
              'req —',
              'Tasks  none in this session yet',
              'Work items are not read yet.',
              'No agents yet.',
              '',
              'New task: ask in the chat',
            ],
          ),
        )
        const first = lines.findIndex((line) => line.trimStart().startsWith('Tasks'))
        expect(lines.slice(first, first + 9)).toEqual(
          bySurface(
            surface,
            [
              '  Tasks  ▰▱▱ 0/3 · ▶1 ○2',
              '  ▶ 1 Write the tab mocks            0s',
              '      ▸ no tool call yet        0 tools',
              '  ○ 2 Ask the person which of the two …',
              '  ○ 3 Review the mocks',
              '      not started yet',
              '      [ done ] [ start ]',
              '      [ up ] [ down ]',
              '      [ copy ] [ rm ]',
            ],
            [
              'Tasks  ▰▱▱ 0/3 · ▶1 ○2',
              '▶ 1 Write the tab mocks                0s',
              '    ▸ no tool call yet            0 tools',
              '○ 2 Ask the person which of the two tab …',
              '○ 3 Review the mocks',
              '    not started yet',
              '    [ done ] [ start ]',
              '    [ up ] [ down ]',
              '    [ copy ] [ rm ]',
            ],
          ),
        )
      },
    )

    test(
      `one hundred tasks leave at most ten places to press, on ${surface}`,
      withDefaults,
      async ($, on) => {
        world(on)
        engineRows(on)
        await startOn($, surface)
        await addTasks($, 100)
        const ui = await mountTasks($, surface)
        const inputs = await ui.findAll({ type: 'Input' })
        const count = (await buttonKeys(ui)).length + inputs.length
        expect(count <= PRESS_POINTS_AT_MOST, `${String(count)} places to press`).toBe(true)
        await ui.unmount()
      },
    )
  })

  describe('When taskButtons is row, each row has rm and the add field shows', () => {
    test(
      `the setting brings both back, on ${surface}`,
      { ...withDefaults, options: ROW_BUTTONS },
      async ($, on) => {
        world(on)
        engineRows(on)
        await startOn($, surface)
        await addTasks($, 2)
        const ui = await mountTasks($, surface)
        expect((await buttonKeys(ui)).filter((key) => key.startsWith('rm:'))).toEqual([
          'rm:1',
          'rm:2',
        ])
        expect((await ui.find({ type: 'Input' }))?.props.placeholder).toBe('Add a task')
        await ui.unmount()
      },
    )
  })

  describe('When more than six tasks are open, the board shows five and one button opens the rest', () => {
    test(
      `the opened list stays open over later drawings, takes a press on a row behind the fold, and folds back to five, on ${surface}`,
      withDefaults,
      async ($, on) => {
        const seen = world(on)
        engineRows(on)
        await startOn($, surface)
        await addTasks($, 9)
        const ui = await mountTasks($, surface)
        expect(await rowsShown(ui)).toEqual(['1', '2', '3', '4', '5'])
        expect((await ui.find({ key: 'more-open' }))?.text).toBe('+4 more')
        const fold = await pressForNextButton(ui, seen, 'more-open')
        await seen.clock.advance(6 * TICK)
        await $.tool.call({ tool: TOOL_ADD, title: 'Step 10' })
        expect(await rowsShown(ui)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])
        await ui.press({ key: 'open:task:7' })
        await ui.press({ key: 'rm:7' })
        expect(await rowsShown(ui)).toEqual(['1', '2', '3', '4', '5', '6', '8', '9', '10'])
        expect((await ui.find({ key: fold }))?.text).toBe('show first 5')
        expect(await pressForNextButton(ui, seen, fold)).toBe('more-open')
        expect(await rowsShown(ui)).toEqual(['1', '2', '3', '4', '5'])
        await ui.unmount()
      },
    )

    test(
      `the opened list has no fold button while each row behind the fold is open, on ${surface}`,
      withDefaults,
      async ($, on) => {
        const seen = world(on)
        engineRows(on)
        await startOn($, surface)
        await addTasks($, 7)
        const ui = await mountTasks($, surface)
        const fold = await pressForNextButton(ui, seen, 'more-open')
        await ui.press({ key: 'open:task:6' })
        expect(await buttonKeys(ui)).toContain(fold)
        await ui.press({ key: 'open:task:7' })
        expect(await buttonKeys(ui)).not.toContain(fold)
        await ui.press({ key: 'open:task:7' })
        expect(await pressForNextButton(ui, seen, fold)).toBe('more-open')
        expect(await rowsShown(ui)).toEqual(['1', '2', '3', '4', '5', '6'])
        await ui.unmount()
      },
    )

    test(
      `the button for more questions asks for the button of the next drawing too, on ${surface}`,
      withDefaults,
      async ($, on) => {
        const seen = world(on)
        engineRows(on)
        await startOn($, surface)
        await assignFour($)
        const ui = await mountTasks($, surface)
        expect((await ui.find({ key: 'for-more' }))?.text).toBe('+1 more for you')
        const fold = await pressForNextButton(ui, seen, 'for-more')
        expect((await ui.find({ key: fold }))?.text).toBe('first 3 for you')
        expect(await pressForNextButton(ui, seen, fold)).toBe('for-more')
        await ui.unmount()
      },
    )

    test(
      `the button for ended agents asks for the button of the next drawing too, on ${surface}`,
      withDefaults,
      async ($, on) => {
        const seen = world(on)
        engineRows(on)
        await startOn($, surface)
        seen.agents.push(
          agentInfo({ id: 'a1', type: 'Explore', status: 'running', description: '' }),
          agentInfo({ id: 'a2', type: 'Plan', status: 'completed', description: '' }),
        )
        const ui = await mountTasks($, surface)
        const fold = await pressForNextButton(ui, seen, 'group:ended-agents')
        expect((await ui.find({ key: fold }))?.text).toBe('hide 1 ended')
        expect(await pressForNextButton(ui, seen, fold)).toBe('group:ended-agents')
        await ui.unmount()
      },
    )

    test(
      `the button for all tracker items asks for the button of the next drawing too, on ${surface}`,
      { ...withWorkitems, options: {} },
      async ($, on) => {
        const seen = world(on)
        await startOn($, surface)
        const items = Array.from({ length: 12 }, (_, index) =>
          item(`app-${String(index + 10)}`, `Open item ${String(index + 10)}`, 2, 'open'),
        )
        await publish($, okSnapshot(items))
        const ui = await mountTasks($, surface)
        const fold = await pressForNextButton(ui, seen, 'all-items')
        expect((await ui.find({ key: fold }))?.text).toBe('first 10')
        expect(await pressForNextButton(ui, seen, fold)).toBe('all-items')
        await ui.unmount()
      },
    )

    test(`six open tasks need no button, on ${surface}`, withDefaults, async ($, on) => {
      world(on)
      engineRows(on)
      await startOn($, surface)
      await addTasks($, 6)
      const ui = await mountTasks($, surface)
      expect(await rowsShown(ui)).toEqual(['1', '2', '3', '4', '5', '6'])
      expect(await ui.find({ key: 'more-open' })).toBeUndefined()
      await ui.unmount()
    })

    test(
      `tasks in progress and tasks for the person never go behind the button, on ${surface}`,
      withDefaults,
      async ($, on) => {
        world(on)
        engineRows(on)
        await startOn($, surface)
        await addTasks($, 12)
        await $.tool.call({ tool: TOOL_UPDATE, id: 11, status: 'in_progress' })
        await $.tool.call({ tool: TOOL_UPDATE, id: 12, status: 'in_progress' })
        await assignFour($)
        const ui = await mountTasks($, surface)
        const rows = await rowsShown(ui)
        expect(rows).toEqual(['11', '12', '1', '2', '3', '4', '5'])
        const lines = (await screen(ui, 41)).join('\n')
        for (const title of [
          'Rotate the staging API key',
          'Which port does staging use?',
          'Which cache store for now?',
          '4 open',
        ]) {
          expect(lines).toContain(title)
        }
        expect((await ui.find({ key: 'more-open' }))?.text).toBe('+5 more')
        await ui.unmount()
      },
    )
  })

  describe('When nothing changed for a minute, the board draws once a minute and not on each timer tick', () => {
    test(
      `five minutes of rest draw at most five times, and a turn draws on each tick again, on ${surface}`,
      withDefaults,
      async ($, on) => {
        const seen = world(on)
        const drawings = { count: 0 }
        on('state.get', { plugin: PLUGIN, key: 'expanded' }, (_$, e, next) => {
          drawings.count += 1
          return next(e)
        })
        engineRows(on)
        await startOn($, surface)
        expect(await board($, '')).toBe('Board opened: this session.')
        await addTasks($, 3)
        const ui = await mountTasks($, surface)
        await seen.clock.advance(7 * TICK)
        const rested = drawings.count
        for (let tick = 0; tick < 30; tick += 1) await seen.clock.advance(TICK)
        const drawn = drawings.count - rested
        expect(drawn >= 4 && drawn <= 5, `${String(drawn)} drawings`).toBe(true)
        await mainTurnStarts($, 'turn-1')
        const working = drawings.count
        for (let tick = 0; tick < 5; tick += 1) await seen.clock.advance(TICK)
        expect(drawings.count - working >= 5).toBe(true)
        await mainTurnEnds($, 'turn-1')
        await ui.unmount()
      },
    )

    test(
      `the age of a question of this session reads one minute at the next tick, on ${surface}`,
      withDefaults,
      async ($, on) => {
        const seen = world(on)
        engineRows(on)
        await startOn($, surface)
        expect(await board($, '')).toBe('Board opened: this session.')
        const ui = await mountTasks($, surface, 'dock', 60)
        await seen.clock.advance(3_000)
        await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title: 'Rotate the staging API key' })
        await ui.press({ key: 'open:for:1' })
        const age = async () => /asked (\w+) ago/u.exec((await screen(ui, 60)).join('\n'))?.[1]
        await seen.clock.advance(6 * TICK)
        expect(await age()).toBe('57s')
        await seen.clock.advance(TICK)
        expect(await age()).toBe('1m')
        await ui.unmount()
      },
    )

    test(
      `the age of a new question of another session moves in its first minute, on ${surface}`,
      withDefaults,
      async ($, on) => {
        on('session.id', () => ({ value: OWN_SESSION_ID }))
        const seen = world(on)
        engineRows(on)
        await startOn($, surface)
        expect(await board($, '')).toBe('Board opened: this session.')
        const ui = await mountTasks($, surface, 'dock', 60)
        await seen.clock.advance(12 * TICK)
        const askedAt = seen.clock.now()
        for (let tick = 0; tick < 5; tick += 1) {
          putQuestion(seen, askedAt)
          await seen.clock.advance(TICK)
        }
        const text = (await screen(ui, 60)).join('\n')
        const age = Number(/decide +(\d+)s/u.exec(text)?.[1])
        expect(age >= 30, text).toBe(true)
        await ui.unmount()
      },
    )
  })
}
