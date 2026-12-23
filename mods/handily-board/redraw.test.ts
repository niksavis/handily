import { describe, expect, test, type Plugin } from 'claude-code/testing'
import {
  board,
  engineRows,
  fakeWorkitems,
  MACHINE,
  mountTasks,
  OWN_SESSION_ID,
  PANE,
  paneProps,
  PLUGIN,
  start,
  SURFACES,
  TOOL_ADD,
  world,
} from './fixtures/board-kit'

const STEP_MS = 50
const HELD_COLUMNS = 60

function slowMachineTab(): Plugin {
  return {
    name: 'slow-machine-tab',
    tier: 'prepend',
    register(on) {
      const first = { isHeld: false }
      on('ui.render', { component: 'Pane', requestId: 'sessions' }, async ($, e, next) => {
        const drawn = await next(e)
        if (e.props.bodyColumns !== 60 || first.isHeld) return drawn
        first.isHeld = true
        await $.clock.sleep(200)
        return drawn
      })
    },
  }
}

describe('a redraw that a pane asks for while it still draws', () => {
  for (const surface of SURFACES) {
    test(
      `reaches the band within a second after the draw ends, on ${surface}`,
      { plugins: [fakeWorkitems, slowMachineTab()] },
      async ($, on) => {
        const seen = world(on)
        engineRows(on)
        const store = new Map<string, unknown>()
        on('session.id', () => ({ value: OWN_SESSION_ID }))
        on('store.get', (_$, e) => ({ value: store.get(e.key) }))
        on('store.keys', () => ({ value: [...store.keys()] }))
        on('store.set', (_$, e) => {
          store.set(e.key, e.value)
          return { value: undefined }
        })
        await start($)
        await $.tool.call({ tool: TOOL_ADD, title: 'Read the design' })
        expect(await board($, '')).toBe('Board opened: this session.')
        const tasks = await mountTasks($, surface)
        const band = await $.ui.mount({
          plugin: PLUGIN,
          surface,
          component: 'AbovePrompt',
          props: {
            hasSurvey: false,
            isCollapsed: false,
            isWorking: false,
            maxRows: 10,
            bodyColumns: 75,
            scroll: { offset: 0, bodyRows: 10 },
            view: {},
          },
        })
        const mountMachine = (columns: number) =>
          $.ui.mount({
            plugin: PLUGIN,
            surface,
            component: 'Pane',
            requestId: MACHINE,
            props: paneProps('dock', columns),
          })
        seen.shown = MACHINE
        const before = await mountMachine(41)
        await seen.clock.advance(1000)
        await before.unmount()
        seen.shown = PANE
        await tasks.unmount()
        const again = await mountTasks($, surface)
        await seen.clock.advance(STEP_MS)
        expect(await band.find({ key: 'band' })).toBeUndefined()
        seen.shown = MACHINE
        const draw = { isDone: false }
        const drawing = mountMachine(HELD_COLUMNS).finally(() => {
          draw.isDone = true
        })
        let steps = 0
        for (; !draw.isDone && steps < 40; steps += 1) await seen.clock.advance(STEP_MS)
        const machine = await drawing
        expect(steps).toBeGreaterThan(1)
        await seen.clock.advance(1000)
        expect(await band.find({ key: 'band' })).toBeDefined()
        await machine.unmount()
        await again.unmount()
        await band.unmount()
      },
    )
  }
})
