import type { On } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import {
  MACHINE,
  OWN_SESSION_ID,
  PANE,
  SURFACES,
  TEST_BOARDS_DIR,
  TOOL_ASSIGN,
  TOOL_CLOSE,
  TOOL_KEEP,
  enteredPrompts,
  mountTab,
  screen,
  start,
  withWorkitems,
  world,
} from './fixtures/board-kit'
import { coverButtons, newCovers } from './hooks/cover'
import { MOVED_FOR_MS, MOVED_SIGN, PRESSED_FOR_MS } from './hooks/moved'

const OTHER_ID = 'b0000000-0000-4000-8000-000000000002'
const COLUMNS = 60
const WIDTH = 12
const POSTGRES = 'for-pick:1:1'
const SQLITE = 'for-pick:1:2'

type Engine = Parameters<typeof start>[0]
type Surface = (typeof SURFACES)[number]

const coverOf = (key: string) => `cover:${key}`

async function boardOf($: Engine, on: On, surface: Surface = 'terminal', pane = PANE) {
  const sent: string[] = []
  on('session.id', () => ({ value: OWN_SESSION_ID }))
  on('session.send', (_$, e) => {
    sent.push(e.text)
    return { isDelivered: true as const }
  })
  const seen = world(on, { hasOwnPromptHook: true })
  const entered = enteredPrompts(on)
  await start($)
  const at = seen.clock.now()
  seen.files.set(
    `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
    JSON.stringify({
      format: 'handily.board',
      writer: 'handily-board',
      v: 1,
      updated_at: at,
      session: OTHER_ID,
      name: 'steerly',
      for_person: [
        {
          id: 5,
          kind: 'decide',
          title: 'Shared?',
          options: ['North', 'South'],
          recommended: null,
          asked_at: at,
          takes_answer: true,
        },
      ],
    }),
  )
  const assign = (title: string) =>
    $.tool.call({ tool: TOOL_ASSIGN, kind: 'decide', title, options: ['Postgres', 'SQLite'] })
  await assign('Which store?')
  const warm = await mountTab($, surface, pane, 'dock', COLUMNS)
  await seen.clock.settle()
  await warm.unmount()
  const ui = await mountTab($, surface, pane, 'dock', COLUMNS)
  await seen.clock.advance(MOVED_FOR_MS)
  await seen.clock.settle()
  const click = async (key: string, from: number, to: number) => {
    const at = { in: coverOf(key), y: 0, button: 'left' as const }
    await ui.resize({ in: coverOf(key), columns: WIDTH, rows: 1 })
    await ui.pointer({ ...at, type: 'down', x: from })
    await ui.pointer({ ...at, type: 'move', x: to })
    await ui.pointer({ ...at, type: 'up', x: to })
    await seen.clock.settle()
  }
  const shared = (option: number) => `shared-pick:${OTHER_ID}:5:${String(at)}:${String(option)}`
  return { seen, ui, sent, entered, assign, click, shared }
}

describe('A click that moves before the button comes up', () => {
  test(
    'a click that moves one cell on an option answers that task once',
    withWorkitems,
    async ($, on) => {
      const { ui, entered, click } = await boardOf($, on)
      await click(SQLITE, 3, 4)
      expect(entered).toHaveLength(1)
      expect(entered[0]?.text).toContain('Which store?')
      expect(entered[0]?.text).toContain('SQLite')
      await ui.unmount()
    },
  )

  test(
    'a click that moves one cell answers the task of another session',
    withWorkitems,
    async ($, on) => {
      const { ui, sent, entered, click, shared } = await boardOf($, on)
      await click(shared(1), 3, 4)
      expect(entered).toEqual([])
      expect(sent).toHaveLength(1)
      expect(sent[0]).toContain('"task":5')
      expect(sent[0]).toContain('"text":"South"')
      await ui.unmount()
    },
  )

  test('the this machine pane takes a click that moves one cell', withWorkitems, async ($, on) => {
    const { ui, sent, click, shared } = await boardOf($, on, 'terminal', MACHINE)
    await click(shared(0), 3, 4)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toContain('"text":"North"')
    await ui.unmount()
  })

  test('a button that comes up beside the option answers nothing', withWorkitems, async ($, on) => {
    const { ui, sent, entered, click } = await boardOf($, on)
    await click(SQLITE, 3, WIDTH)
    await click(SQLITE, 0, -1)
    expect([...sent, ...entered]).toEqual([])
    await ui.unmount()
  })

  test(
    'a button that went down elsewhere or is not the left one answers nothing',
    withWorkitems,
    async ($, on) => {
      const { ui, sent, entered } = await boardOf($, on)
      const at = { in: coverOf(SQLITE), x: 3, y: 0 }
      await ui.resize({ in: coverOf(SQLITE), columns: WIDTH, rows: 1 })
      await ui.pointer({ ...at, type: 'up', button: 'left' })
      await ui.pointer({ ...at, type: 'down', button: 'right' })
      await ui.pointer({ ...at, type: 'up', button: 'right' })
      expect([...sent, ...entered]).toEqual([])
      await ui.unmount()
    },
  )

  test(
    'a click on a row that just moved answers nothing and says so',
    withWorkitems,
    async ($, on) => {
      const { ui, seen, entered, assign, click } = await boardOf($, on)
      await assign('Which cache?')
      await seen.clock.settle()
      await click('for-pick:2:1', 3, 4)
      expect(entered).toEqual([])
      expect(seen.toasts.join('\n')).toContain('Press not sent')
      await ui.unmount()
    },
  )

  test(
    'a click on reopen in a held row counts for the place where the button is drawn',
    withWorkitems,
    async ($, on) => {
      const { ui, seen, entered, assign, click } = await boardOf($, on)
      await assign('Which cache?')
      await assign('Which queue?')
      await seen.clock.settle()
      await seen.clock.advance(MOVED_FOR_MS)
      await click('for-pick:3:1', 3, 4)
      expect(entered).toHaveLength(1)
      await seen.clock.advance(PRESSED_FOR_MS)
      await $.tool.call({ tool: TOOL_CLOSE, id: 2, how: 'not_needed', note: 'It is done.' })
      await screen(ui, COLUMNS)
      await seen.clock.advance(MOVED_FOR_MS)
      await click('for-reopen:2', 3, 4)
      await $.tool.call({
        tool: TOOL_KEEP,
        id: 1,
        reason: 'The question is open until the team has read the long report about the costs.',
      })
      await screen(ui, COLUMNS)
      await seen.clock.advance(MOVED_FOR_MS)
      await click(POSTGRES, 3, 4)
      expect(entered).toHaveLength(1)
      expect((await screen(ui, COLUMNS)).join('\n')).toContain(MOVED_SIGN)
      await ui.unmount()
    },
  )

  test(
    'a click on a button that has another label by now answers nothing and says so',
    withWorkitems,
    async ($, on) => {
      const { ui, seen, entered } = await boardOf($, on)
      await ui.post({ label: 'MySQL' }, { in: coverOf(POSTGRES) })
      await seen.clock.settle()
      expect(entered).toEqual([])
      expect(seen.toasts.join('\n')).toContain('the button just changed')
      await ui.unmount()
    },
  )
})

describe('The button below the cover', () => {
  test('the pointer over a button shows its label', withWorkitems, async ($, on) => {
    const { ui } = await boardOf($, on)
    const inCover = { in: coverOf(SQLITE) }
    await ui.pointer({ ...inCover, type: 'enter', x: 0, y: 0 })
    expect(await ui.find({ ...inCover, type: 'Text', text: '[ SQLite ]' })).toBeDefined()
    await ui.pointer({ ...inCover, type: 'leave', x: 0, y: 0 })
    expect(await ui.find({ ...inCover, type: 'Text', text: '[ SQLite ]' })).toBeUndefined()
    await ui.unmount()
  })

  test('covers that are off leave the plain button', () => {
    const element = () => ({ type: 'Box' as const })
    const Button = () => ({ type: 'Box' as const })
    const elements = { Box: element, Client: element, Button }
    expect(coverButtons(elements, { panes: new Map(), isOff: true }, PANE).Button).toBe(Button)
    expect(coverButtons(elements, newCovers(), PANE).Button).not.toBe(Button)
  })

  test('the desktop draws no cover and the button works', withWorkitems, async ($, on) => {
    const { ui, seen, entered } = await boardOf($, on, 'desktop')
    expect(await ui.find({ type: 'Client' })).toBeUndefined()
    await ui.press({ key: SQLITE })
    await seen.clock.settle()
    expect(entered).toHaveLength(1)
    await ui.unmount()
  })
})
