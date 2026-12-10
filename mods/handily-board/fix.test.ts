import { describe, expect, test } from 'claude-code/testing'
import {
  MACHINE,
  board,
  mountTab,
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
  })
}
