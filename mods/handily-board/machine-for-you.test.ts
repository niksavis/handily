import { describe, expect, test } from 'claude-code/testing'
import {
  MACHINE,
  TEST_BOARDS_DIR,
  TOOL_ASSIGN,
  board,
  mountTab,
  screen,
  startOn,
  withWorkitems,
  world,
  type World,
} from './fixtures/board-kit'

const SURFACES = ['terminal', 'desktop'] as const

function putOther(seen: World, now: number, title: string, takesAnswer: boolean): void {
  seen.files.set(
    `${TEST_BOARDS_DIR}/docs-id.json`,
    JSON.stringify({
      format: 'handily.board',
      writer: 'handily-board',
      v: 1,
      session: 'docs-id',
      name: 'docs',
      updated_at: now,
      doing: null,
      for_person: [
        {
          id: 3,
          kind: 'decide',
          title,
          options: ['8443', '8080'],
          recommended: 1,
          asked_at: now - 360_000,
          takes_answer: takesAnswer,
        },
      ],
    }),
  )
}

for (const surface of SURFACES) {
  describe(`the For you block of the machine tab on ${surface}`, () => {
    test(
      `open tasks of this and other sessions show newest first with session, kind, age and keys, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        putOther(seen, seen.clock.now(), 'Which port does staging use?', true)
        await seen.clock.advance(60_000)
        await $.tool.call({
          tool: TOOL_ASSIGN,
          kind: 'decide',
          title: 'Which colour for the band?',
          options: ['blue', 'green'],
          recommended: 2,
        })
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const first = await mountTab($, surface, MACHINE, 'dock', 41)
        await seen.clock.settle()
        await first.unmount()
        const ui = await mountTab($, surface, MACHINE, 'dock', 41)
        const lines = (await screen(ui, 41)).map((line) => line.trimEnd())
        expect(lines.slice(0, 9)).toEqual([
          'For you  ◆ 2 open',
          '◆ this session asks  decide  0s',
          '  Which colour for the band?',
          '  [ blue ]',
          '  [ 6: ★ green ]',
          '◆ session docs asks  decide  7m',
          '  Which port does staging use?',
          '  [ 7: ★ 8443 ]',
          '  [ 8080 ]',
        ])
        await ui.unmount()
      },
    )

    test(
      `a task that only its own session may answer shows one button that only opens it, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        putOther(seen, seen.clock.now(), 'Release api 1.4.0?', false)
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const ui = await mountTab($, surface, MACHINE, 'dock', 41)
        const lines = (await screen(ui, 41)).map((line) => line.trimEnd())
        expect(lines.slice(0, 5)).toEqual([
          'For you  ◆ 1 open',
          '◆ session docs asks  decide  6m',
          '  Release api 1.4.0?',
          '  options: 8443 | 8080',
          '  [ 6: open docs ]',
        ])
        await ui.unmount()
      },
    )
  })
}
