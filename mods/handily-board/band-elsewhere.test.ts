import type { On } from 'claude-code'
import { describe, expect, test, type Engine } from 'claude-code/testing'
import {
  OWN_SESSION_ID,
  PANE,
  PLUGIN,
  TEST_BOARDS_DIR,
  TOOL_ADD,
  board,
  drawnOf,
  engineRows,
  expectEngineRow,
  mountTab,
  screen,
  screenOf,
  start,
  withToolIds,
  withWorkitems,
  world,
  type World,
} from './fixtures/board-kit'

const SURFACES = ['terminal', 'desktop'] as const
type Surface = (typeof SURFACES)[number]

const STEERLY_ID = 'b0000000-0000-4000-8000-000000000002'
const ENDED_ID = 'b0000000-0000-4000-8000-000000000003'
const MINUTE = 60_000
const ROW_KEY = 'band-elsewhere'
const BUTTON_KEY = 'band-elsewhere-board'

function boardFile(
  id: string,
  name: string,
  updatedAt: number,
  tasks: readonly { title: string; askedAt: number }[],
  endedAt: number | null = null,
): string {
  return JSON.stringify({
    format: 'handily.board',
    writer: 'handily-board',
    v: 1,
    session: id,
    name,
    updated_at: updatedAt,
    ended_at: endedAt,
    for_person: tasks.map(({ title, askedAt }, at) => ({
      id: at + 1,
      kind: 'decide',
      title,
      options: ['release', 'wait'],
      asked_at: askedAt,
    })),
  })
}

function putBoard(seen: World, id: string, text: string): void {
  seen.files.set(`${TEST_BOARDS_DIR}/${id}.json`, text)
}

function laneWaits(now: number, since: number): string {
  const session = {
    state: 'waiting',
    tool: 'claude',
    id: 's-1',
    name: 'lane-a',
    folder: 'lane-a',
    text: 'permission prompt',
    since: since / 1000,
  }
  return JSON.stringify({ version: 1, sessions: [session], notes: [], problems: [] })
}

function ownSession(on: On): World {
  on('session.id', () => ({ value: OWN_SESSION_ID }))
  const seen = world(on)
  engineRows(on)
  return seen
}

function bandProps(bodyColumns: number) {
  return {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  }
}

async function mountBand($: Engine, surface: Surface, bodyColumns: number) {
  return $.ui.mount({
    plugin: PLUGIN,
    surface,
    component: 'AbovePrompt',
    props: bandProps(bodyColumns),
  })
}

async function bandLines($: Engine, seen: World, surface: Surface, bodyColumns = 75) {
  const first = await mountBand($, surface, bodyColumns)
  await seen.clock.settle()
  await seen.clock.advance(1_500)
  await seen.clock.settle()
  await first.unmount()
  const ui = await mountBand($, surface, bodyColumns)
  const band = drawnOf(await ui.find({ key: 'band' }))
  const row = await ui.find({ key: ROW_KEY })
  await ui.unmount()
  const lines = band === null ? [] : screenOf(band, bodyColumns).map((line) => line.trimEnd())
  return { lines, hasRow: row !== undefined }
}

function seedTwo(seen: World): void {
  const now = seen.clock.now()
  putBoard(
    seen,
    STEERLY_ID,
    boardFile(STEERLY_ID, 'steerly', now, [
      { title: 'Release steerly 0.2.0?', askedAt: now - 6 * MINUTE },
    ]),
  )
  seen.needs = laneWaits(now, now - 2 * MINUTE)
}

for (const surface of SURFACES) {
  describe(`the band row for other sessions on ${surface}`, () => {
    test(
      `with the tab closed, one row counts the task and the wait of other sessions and names the oldest, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        seedTwo(seen)
        const wide = await bandLines($, seen, surface, 75)
        expect(wide.lines).toEqual([
          '◆ session steerly asks: Release steerly 0.2.0? · +1 more          [ board ]',
        ])
        const narrow = await bandLines($, seen, surface, 40)
        expect(narrow.lines).toEqual(['◆ session steerly asks · +1    [ board ]'])
        const narrower = await bandLines($, seen, surface, 34)
        expect(narrower.lines).toEqual(['◆ session steerly asks   [ board ]'])
        const least = await bandLines($, seen, surface, 32)
        expect(least.lines).toEqual(['◆ session steerly asks [ board ]'])
        const count = await bandLines($, seen, surface, 31)
        expect(count.lines).toEqual(['◆ 2 in other sessions [ board ]'])
      },
    )

    test(
      `the board button of the row opens the this session tab and the row acts on nothing else, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        seedTwo(seen)
        await bandLines($, seen, surface)
        const ui = await mountBand($, surface, 75)
        const row = await ui.find({ key: ROW_KEY })
        expect(row).toBeDefined()
        expect(
          (await ui.findAll({ type: 'Button' })).map((button) => button.props.key ?? button.key),
        ).toEqual([BUTTON_KEY])
        await ui.press({ key: BUTTON_KEY })
        expect(seen.opens[0]).toEqual({ id: PANE, title: 'this session', focus: true })
        await ui.unmount()
        expect(seen.files.get(`${TEST_BOARDS_DIR}/${STEERLY_ID}.json`)).toContain(
          'Release steerly 0.2.0?',
        )
      },
    )

    test(
      `the row comes first and the own task row of the band stays under it, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        await $.tool.call({ tool: TOOL_ADD, title: 'Read the design' })
        seedTwo(seen)
        const { lines } = await bandLines($, seen, surface)
        expect(lines[0]).toMatch(
          /^◆ session steerly asks: Release steerly 0\.2\.0\? · \+1 more +\[ board \]$/u,
        )
        expect(lines[1]).toMatch(/^○ 1 Read the design .*\[ board \]$/u)
      },
    )

    test(`no row while the this session tab is shown, ${surface}`, withWorkitems, async ($, on) => {
      const seen = ownSession(on)
      await start($)
      seedTwo(seen)
      expect((await bandLines($, seen, surface)).hasRow).toBe(true)
      expect(await board($, '')).toBe('Board opened: this session.')
      const ui = await mountBand($, surface, 75)
      expectEngineRow(await ui.drawn())
      await ui.unmount()
    })

    test(
      `no row after the task is answered and the wait ends, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        seedTwo(seen)
        expect((await bandLines($, seen, surface)).hasRow).toBe(true)
        const now = seen.clock.now()
        putBoard(seen, STEERLY_ID, boardFile(STEERLY_ID, 'steerly', now, []))
        seen.needs = JSON.stringify({ version: 1, sessions: [], notes: [], problems: [] })
        await seen.clock.advance(20_000)
        expect((await bandLines($, seen, surface)).hasRow).toBe(false)
      },
    )

    test(
      `no row for an ended or a stale board file, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        const now = seen.clock.now()
        const task = [{ title: 'Release steerly 0.2.0?', askedAt: now - MINUTE }]
        putBoard(seen, ENDED_ID, boardFile(ENDED_ID, 'gone', now, task, now))
        putBoard(seen, STEERLY_ID, boardFile(STEERLY_ID, 'steerly', now - 10 * MINUTE, task))
        expect((await bandLines($, seen, surface)).hasRow).toBe(false)
      },
    )

    test(
      `no row with the band setting off, on ${surface}`,
      { ...withToolIds, options: { band: 'off' } },
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        seedTwo(seen)
        const ui = await mountBand($, surface, 75)
        await seen.clock.settle()
        await seen.clock.advance(1_500)
        expectEngineRow(await ui.drawn())
        await ui.unmount()
      },
    )

    test(
      `a task that another session asks while the tab stays closed shows within 20 s, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        expect((await bandLines($, seen, surface)).hasRow).toBe(false)
        const now = seen.clock.now()
        putBoard(
          seen,
          STEERLY_ID,
          boardFile(STEERLY_ID, 'steerly', now, [
            { title: 'Release steerly 0.2.0?', askedAt: now },
          ]),
        )
        await seen.clock.advance(20_000)
        expect((await bandLines($, seen, surface)).hasRow).toBe(true)
      },
    )
  })
}

function seedLanes(seen: World, count: number): void {
  const now = seen.clock.now()
  for (let at = 0; at < count; at += 1) {
    const id = `c0000000-0000-4000-8000-${String(at).padStart(12, '0')}`
    putBoard(
      seen,
      id,
      boardFile(id, `lane-${String(at)}`, now, [
        { title: `Task of lane ${String(at)}`, askedAt: now - at * 1_000 },
      ]),
    )
  }
}

async function tabHead($: Engine, seen: World, surface: Surface): Promise<string | undefined> {
  const ui = await mountTab($, surface, PANE, 'dock', 60)
  await seen.clock.settle()
  const lines = await screen(ui, 60)
  await ui.unmount()
  return lines.find((line) => line.startsWith('For you in other sessions'))
}

for (const surface of SURFACES) {
  describe(`the count of other sessions at the board file cap on ${surface}`, () => {
    test(
      `with 60 fresh board files the band row and the tab block head read 50+, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        seedLanes(seen, 60)
        const { lines } = await bandLines($, seen, surface)
        expect(lines[0]).toMatch(
          /^◆ session lane-49 asks: Task of lane 49 · \+49\+ more +\[ board \]$/u,
        )
        expect(await tabHead($, seen, surface)).toBe('For you in other sessions  ◆ 50+ open')
      },
    )

    test(
      `with 3 fresh board files the band row and the tab block head read 3, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = ownSession(on)
        await start($)
        seedLanes(seen, 3)
        const { lines } = await bandLines($, seen, surface)
        expect(lines[0]).toMatch(/^◆ session lane-2 asks: Task of lane 2 · \+2 more +\[ board \]$/u)
        expect(await tabHead($, seen, surface)).toBe('For you in other sessions  ◆ 3 open')
      },
    )
  })
}

describe('the band row reads 200 board files', () => {
  test(
    'with 200 other sessions of one task each, the row counts the 50 board files that the board reads as 50+, within 2 s of wall time',
    withWorkitems,
    async ($, on) => {
      const seen = ownSession(on)
      await start($)
      const now = seen.clock.now()
      for (let at = 0; at < 200; at += 1) {
        const id = `c0000000-0000-4000-8000-${String(at).padStart(12, '0')}`
        putBoard(
          seen,
          id,
          boardFile(id, `lane-${String(at)}`, now, [
            { title: `Task of lane ${String(at)}`, askedAt: now - at * 1_000 },
          ]),
        )
      }
      const startedAt = Date.now()
      const { lines } = await bandLines($, seen, 'terminal')
      const tookMs = Date.now() - startedAt
      expect(lines[0]).toMatch(
        /^◆ session lane-49 asks: Task of lane 49 · \+49\+ more +\[ board \]$/u,
      )
      expect(tookMs).toBeLessThan(2_000)
    },
  )
})
