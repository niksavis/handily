import { describe, expect, test } from 'claude-code/testing'
import {
  MACHINE,
  PLUGIN,
  TEST_BOARDS_DIR,
  board,
  mountTab,
  paneProps,
  screen,
  startOn,
  withWorkitems,
  world,
} from './fixtures/board-kit'

const SURFACES = ['terminal', 'desktop'] as const

for (const surface of SURFACES) {
  describe(`the Fix block of the machine tab on ${surface}`, () => {
    test(
      `a failed commit shows in Fix, and a later commit that passes marks it passed, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const options: { failingTool?: string } = { failingTool: 'Bash' }
        world(on, options)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        await $.tool.call({ tool: 'Bash', command: 'git status' })
        await $.tool.call({ tool: 'Bash', command: 'git -C lane commit -m x' })
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const failed = await mountTab($, surface, MACHINE, 'dock', 41)
        const before = await screen(failed, 41)
        expect(before.slice(0, 2).map((line) => line.trimEnd())).toEqual([
          'Fix  ■ 1 failed',
          '■ this  commit failed  0s',
        ])
        await failed.unmount()
        delete options.failingTool
        await $.tool.call({ tool: 'Bash', command: 'git commit -m y' })
        const passed = await mountTab($, surface, MACHINE, 'dock', 41)
        const after = await screen(passed, 41)
        expect(after.slice(0, 2).map((line) => line.trimEnd())).toEqual([
          'Fix  ✓ 1 passed again',
          '✓ this  commit passed  0s',
        ])
        await passed.unmount()
      },
    )

    test(
      `a failed command of no listed kind leaves Fix out, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        world(on, { failingTool: 'Bash' })
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        await $.tool.call({ tool: 'Bash', command: 'ls /nowhere' })
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const ui = await mountTab($, surface, MACHINE, 'dock', 41)
        expect((await screen(ui, 41)).some((line) => line.startsWith('Fix'))).toBe(false)
        await ui.unmount()
      },
    )

    test(
      `a failure of another session shows in Fix with its kind and age and no command, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        const now = seen.clock.now()
        seen.files.set(
          `${TEST_BOARDS_DIR}/lane-b-id.json`,
          JSON.stringify({
            format: 'handily.board',
            writer: 'handily-board',
            v: 1,
            session: 'lane-b-id',
            name: 'lane-b',
            updated_at: now,
            doing: null,
            for_person: [],
            state: 'idle',
            waits_on: null,
            failures: [{ kind: 'commit', at: now - 120_000, passed_at: null }],
          }),
        )
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const first = await mountTab($, surface, MACHINE, 'dock', 41)
        await seen.clock.settle()
        await seen.clock.advance(1_000)
        await seen.clock.settle()
        await first.unmount()
        const ui = await mountTab($, surface, MACHINE, 'dock', 41)
        const lines = (await screen(ui, 41)).map((line) => line.trimEnd())
        expect(lines.slice(0, 3)).toEqual([
          'Fix  ■ 1 failed',
          '■ lane-b  commit failed  2m',
          '  the command stays in lane-b',
        ])
        await ui.unmount()
      },
    )
  })
}

const MINUTE = 60_000

type Failure = { kind: string; at: number; passed_at: number | null }

function failuresFile(name: string, now: number, failures: readonly Failure[]): string {
  return JSON.stringify({
    format: 'handily.board',
    writer: 'handily-board',
    v: 1,
    session: `${name}-id`,
    name,
    updated_at: now,
    doing: null,
    for_person: [],
    state: 'idle',
    waits_on: null,
    failures,
  })
}

function failed(kind: string, now: number, minutes: number): Failure {
  return { kind, at: now - minutes * MINUTE, passed_at: null }
}

function passed(kind: string, now: number, minutes: number): Failure {
  return { kind, at: now - (minutes + 1) * MINUTE, passed_at: now - minutes * MINUTE }
}

function eightFailures(files: Map<string, string>, now: number): void {
  files.set(
    `${TEST_BOARDS_DIR}/lane-b-id.json`,
    failuresFile('lane-b', now, [
      failed('commit', now, 1),
      failed('push', now, 2),
      failed('tests', now, 3),
      passed('commit', now, 4),
      passed('tests', now, 5),
    ]),
  )
  files.set(
    `${TEST_BOARDS_DIR}/lane-c-id.json`,
    failuresFile('lane-c', now, [
      failed('ci', now, 10),
      passed('push', now, 6),
      passed('ci', now, 7),
    ]),
  )
}

function waiting(now: number, id: string, name: string) {
  const since = (now - 2 * MINUTE) / 1000
  return {
    state: 'waiting',
    tool: 'claude',
    id,
    name,
    folder: 'docs',
    text: 'permission prompt',
    since,
  }
}

async function fixLinesOf(
  $: Parameters<typeof mountTab>[0],
  surface: (typeof SURFACES)[number],
  seen: ReturnType<typeof world>,
): Promise<string[]> {
  expect(await board($, 'machine')).toBe('Board opened: this machine.')
  const first = await mountTab($, surface, MACHINE, 'dock', 41)
  await seen.clock.settle()
  await seen.clock.advance(1_000)
  await seen.clock.settle()
  await first.unmount()
  const ui = await mountTab($, surface, MACHINE, 'dock', 41)
  const lines = (await screen(ui, 41)).map((line) => line.trimEnd())
  await ui.unmount()
  return lines
}

const CAPPED = [
  'Fix  ■ 4 failed · ✓ 4 passed again',
  '■ lane-b  commit failed  1m',
  '  the command stays in lane-b',
  '■ lane-b  push failed  2m',
  '  the command stays in lane-b',
  '■ lane-b  tests failed  3m',
  '  the command stays in lane-b',
  '■ lane-c  CI watch failed  10m',
  '  the command stays in lane-c',
  '✓ lane-b  commit passed  4m',
  '✓ lane-b  tests passed  5m',
  '[ +2 more · 2 passed again ]',
]

describe('When the Fix block of the this machine tab holds more than 6 failures, the tab shows 6 failures and one button that holds the rest', () => {
  for (const surface of SURFACES) {
    test(
      `8 failures draw the 6 newest, failed first, and a press shows all 8 and a hide button, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        eightFailures(seen.files, seen.clock.now())
        const lines = await fixLinesOf($, surface, seen)
        expect(lines.slice(0, CAPPED.length)).toEqual(CAPPED)
        const ui = await mountTab($, surface, MACHINE, 'dock', 41)
        await ui.press({ key: 'fix:more' })
        await ui.unmount()
        await seen.clock.settle()
        const open = (await screen(await mountTab($, surface, MACHINE, 'dock', 41), 41)).map(
          (line) => line.trimEnd(),
        )
        expect(open.slice(0, CAPPED.length + 2)).toEqual([
          ...CAPPED.slice(0, -1),
          '✓ lane-c  push passed  6m',
          '✓ lane-c  CI watch passed  7m',
          '[ hide ]',
        ])
      },
    )

    test(
      `a blocked session keeps its rows when the cap holds the failures, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        const now = seen.clock.now()
        seen.needs = JSON.stringify({
          version: 1,
          sessions: [waiting(now, 's-1', 'lane-a'), waiting(now, 's-2', 'lane-d')],
          notes: [],
          problems: [],
        })
        eightFailures(seen.files, now)
        const lines = await fixLinesOf($, surface, seen)
        expect(lines[0]).toBe('Fix  ◆ 2 blocked  ■ 4 failed · ✓ 4 passe…')
        expect(lines.filter((line) => /^◆ lane-. {2}waits/.test(line))).toEqual([
          '◆ lane-a  waits  2m',
          '◆ lane-d  waits  2m',
        ])
        expect(lines.filter((line) => /^[■✓] lane-/.test(line))).toHaveLength(6)
        expect(lines).toContain('[ +2 more · 2 passed again ]')
      },
    )

    test(
      `30 failures leave the Usage head in a 120 by 48 window, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        const now = seen.clock.now()
        for (const name of ['lane-b', 'lane-c', 'lane-e']) {
          const many = Array.from({ length: 10 }, (_, index) => passed('tests', now, index + 1))
          seen.files.set(`${TEST_BOARDS_DIR}/${name}-id.json`, failuresFile(name, now, many))
        }
        await fixLinesOf($, surface, seen)
        const ui = await $.ui.mount({
          plugin: PLUGIN,
          surface,
          component: 'Pane',
          requestId: MACHINE,
          props: { ...paneProps('dock', 120), scroll: { offset: 0, bodyRows: 46 } },
        })
        const lines = await screen(ui, 120)
        await ui.unmount()
        expect(lines.length).toBeLessThanOrEqual(46)
        expect(lines.some((line) => line.startsWith('Usage'))).toBe(true)
        expect(lines.some((line) => line.endsWith('rows do not fit'))).toBe(false)
        expect(lines).toContain('[ +24 more · 24 passed again ]')
      },
    )

    test(
      `with 30 failures and 6 tall session cards the Usage head and its row stay in a 120 by 48 window, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        const now = seen.clock.now()
        for (const name of ['lane-b', 'lane-c', 'lane-e']) {
          const many = [
            failed('tests', now, 20),
            ...Array.from({ length: 9 }, (_, index) => passed('tests', now, index + 1)),
          ]
          seen.files.set(`${TEST_BOARDS_DIR}/${name}-id.json`, failuresFile(name, now, many))
        }
        for (const name of ['work-a', 'work-b', 'work-c', 'work-d', 'work-e', 'work-f']) {
          seen.files.set(
            `${TEST_BOARDS_DIR}/${name}-id.json`,
            JSON.stringify({
              format: 'handily.board',
              writer: 'handily-board',
              v: 1,
              session: `${name}-id`,
              name,
              updated_at: now,
              doing: { text: 'builds the store reader', at: now - MINUTE },
              for_person: [],
              state: 'waiting',
              waits_on: 'gh run watch 18842',
              failures: [],
            }),
          )
        }
        await fixLinesOf($, surface, seen)
        const ui = await $.ui.mount({
          plugin: PLUGIN,
          surface,
          component: 'Pane',
          requestId: MACHINE,
          props: { ...paneProps('dock', 120), scroll: { offset: 0, bodyRows: 46 } },
        })
        const lines = await screen(ui, 120)
        await ui.unmount()
        expect(lines.some((line) => line.endsWith('rows do not fit'))).toBe(true)
        const usage = lines.findIndex((line) => line.startsWith('Usage'))
        expect(lines.slice(usage, usage + 2)).toEqual([
          'Usage  ○ no reading yet',
          'limits show after the first reply',
        ])
        expect(usage).toBeGreaterThan(0)
        expect(usage + 1).toBeLessThan(46)
      },
    )
  }
})
