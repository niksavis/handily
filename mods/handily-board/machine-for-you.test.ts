import { describe, expect, test } from 'claude-code/testing'
import {
  MACHINE,
  TEST_BOARDS_DIR,
  TOOL_ASSIGN,
  TOOL_CLOSE,
  board,
  enteredPrompts,
  mountTab,
  screen,
  startOn,
  withWorkitems,
  world,
  type World,
} from './fixtures/board-kit'

const SURFACES = ['terminal', 'desktop'] as const

function putOther(
  seen: World,
  now: number,
  title: string,
  takesAnswer: boolean,
  how?: string,
): void {
  const closed = { id: 3, how, asked_at: now - 360_000, at: now }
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
      closed_for_person: how === undefined ? [] : [closed],
      for_person: [
        {
          id: how === undefined ? 3 : 4,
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
      `a closed task of this session and one of another session both show the done sign, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        const now = seen.clock.now()
        putOther(seen, now, 'Which port does staging use?', true)
        await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title: 'Restart the dev server' })
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const first = await mountTab($, surface, MACHINE, 'dock', 60)
        await seen.clock.settle()
        await first.unmount()
        const ui = await mountTab($, surface, MACHINE, 'dock', 60)
        const lines = async () => (await screen(ui, 60)).map((line) => line.trimEnd())
        expect(await lines()).toContain('For you  ◆ 2 open')
        const note = 'The server is up.'
        await $.tool.call({ tool: TOOL_CLOSE, id: 1, how: 'claude_did', note })
        putOther(seen, now, 'Which branch does staging use?', true, 'chose')
        await seen.clock.advance(21_000)
        await seen.clock.settle()
        const after = await lines()
        expect(after).toContain('For you  ◆ 1 open · ✓ 2 closed')
        expect(after).toContain('✓ this session asks  done')
        expect(after).toContain('✓ session docs asks  answered')
        expect(after.filter((line) => line.startsWith('◆'))).toEqual([
          '◆ session docs asks  decide  6m',
        ])
        await ui.unmount()
      },
    )

    test(
      `a task of this session shows its last ending, and an old close does not come back after a prompt, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on, { hasOwnPromptHook: true })
        on('session.id', () => ({ value: 'own' }))
        enteredPrompts(on)
        await startOn($, surface)
        await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title: 'Restart the dev server' })
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const text = async () => {
          const ui = await mountTab($, surface, MACHINE, 'dock', 60)
          await seen.clock.settle()
          const drawn = (await screen(ui, 60)).join('\n')
          await ui.unmount()
          return drawn
        }
        expect(await text()).toContain('◆ this session asks')
        await board($, 'done 1')
        expect(await text()).toContain('✓ this session asks  done')
        await board($, 'undo 1')
        await board($, 'reject 1 no')
        expect(await text()).toContain('■ this session asks  rejected')
        await board($, 'undo 1')
        expect(await text()).toContain('◆ this session asks')
        await board($, 'done 1')
        await $.prompt.submit({ text: 'go on', wait: false, origin: { kind: 'composer' } })
        await seen.clock.settle()
        expect(await text()).not.toContain('this session asks')
      },
    )

    test(
      `a task that closed while this tab was not shown does not come back, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title: 'Restart the dev server' })
        expect(await board($, 'machine')).toBe('Board opened: this machine.')
        const first = await mountTab($, surface, MACHINE, 'dock', 60)
        await seen.clock.settle()
        expect((await screen(first, 60)).join('\n')).toContain('◆ this session asks')
        await first.unmount()
        await $.tool.call({ tool: TOOL_CLOSE, id: 1, how: 'claude_did', note: 'It is up.' })
        await seen.clock.advance(130_000)
        await seen.clock.settle()
        const again = await mountTab($, surface, MACHINE, 'dock', 60)
        expect((await screen(again, 60)).join('\n')).not.toContain('this session asks')
        await again.unmount()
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
