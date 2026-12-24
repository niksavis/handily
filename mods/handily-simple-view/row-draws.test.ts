import type { On, RenderPropsOf } from 'claude-code'
import { describe, expect, mock, test, type Engine } from 'claude-code/testing'

const PLUGIN = 'handily-simple-view'
const TERMINAL = { columns: 150, rows: 40, isFullscreen: true } as const
const SESSION = { cwd: '/work/app', surface: 'terminal', isInteractive: true } as const

type Beneath = { drawn: string[]; copies: number; opens: number; isPaneShown: boolean }

function engineBeneath(on: On): Beneath {
  mock.clock(on, { now: 1_000_000 })
  const beneath: Beneath = { drawn: [], copies: 0, opens: 0, isPaneShown: true }
  const opened: string[] = []
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('config.list', () => ({ value: [] }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('ui.render', () => ({ type: 'engine', ref: 0 }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.open', (_$, { id }) => {
    opened.push(id)
    beneath.opens += 1
    return { value: { isPlaced: true as const } }
  })
  on('ui.panes', () => ({
    value: opened.map((id) => ({
      id,
      title: id,
      isShown: beneath.isPaneShown,
      isFocused: false,
      isPlaced: true,
    })),
  }))
  on('ui.copy', () => {
    beneath.copies += 1
    return { value: { isCopied: true as const } }
  })
  on('state.get', { plugin: 'handily-quiet-items', key: 'rows' }, (_$, e, next) => {
    beneath.drawn.push(e.id)
    return next(e)
  })
  return beneath
}

function rowProps(id: string): RenderPropsOf['ToolUse'] {
  return {
    tool_use_id: id,
    tool: 'Bash',
    input: { command: 'npm test', description: 'Run the unit tests' },
    isRunning: false,
    isErrored: false,
    isInterrupted: false,
    output: { stdout: 'one\ntwo\nthree\n', stderr: '', interrupted: false },
  }
}

async function mountRow($: Engine, id: string) {
  return $.ui.mount({
    plugin: PLUGIN,
    surface: 'terminal',
    component: 'ToolUse',
    props: rowProps(id),
    requestId: `row-${id}`,
    viewport: TERMINAL,
  })
}

type Row = Awaited<ReturnType<typeof mountRow>>

async function labelOf(row: Row): Promise<unknown> {
  await row.drawn()
  return (await row.find({ key: 'fold' }))?.props.label
}

async function rowsDrawnBy(beneath: Beneath, press: () => Promise<void>): Promise<string[]> {
  beneath.drawn.length = 0
  await press()
  return [...new Set(beneath.drawn)].sort()
}

describe('the rows that a press draws again', () => {
  test(
    'a press on more or copy draws only the pressed row after 10 rows and after 100',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const beneath = engineBeneath(on)
      await $.session.start(SESSION)
      let count = 0
      const drawnAfter = async (rows: number) => {
        while (count < rows) {
          count += 1
          await (await mountRow($, `call-${String(count)}`)).drawn()
        }
        const pressed = await mountRow($, `pressed-${String(rows)}`)
        await pressed.drawn()
        const byCopy = await rowsDrawnBy(beneath, async () => {
          await pressed.press({ key: 'copy' })
          await pressed.drawn()
        })
        const byMore = await rowsDrawnBy(beneath, async () => {
          await pressed.press({ key: 'fold' })
          expect(await labelOf(pressed)).toEqual('shown')
        })
        return { byCopy, byMore }
      }
      expect(await drawnAfter(10)).toEqual({ byCopy: ['pressed-10'], byMore: ['pressed-10'] })
      expect(await drawnAfter(100)).toEqual({
        byCopy: ['pressed-100'],
        byMore: ['pressed-10', 'pressed-100'],
      })
      expect(beneath.copies).toBe(2)
    },
  )

  test('the second of two quick presses is the one row that reads shown', async ($, on) => {
    engineBeneath(on)
    const held = { isHeld: false }
    let release: (value?: unknown) => void = () => undefined
    const gate = new Promise((resolve) => {
      release = resolve
    })
    on('state.set', { plugin: PLUGIN, key: 'shown', id: 'first' }, async (_$, e, next) => {
      if (e.value) {
        held.isHeld = true
        await gate
      }
      return next(e)
    })
    await $.session.start(SESSION)
    const open = await mountRow($, 'open')
    const first = await mountRow($, 'first')
    const second = await mountRow($, 'second')
    await open.press({ key: 'fold' })
    expect(await labelOf(open)).toEqual('shown')
    const firstPress = first.press({ key: 'fold' })
    for (let round = 0; !held.isHeld && round < 100; round += 1) await second.drawn()
    expect(held.isHeld).toBe(true)
    const secondPress = second.press({ key: 'fold' })
    for (let round = 0; round < 100; round += 1) await second.drawn()
    release()
    await Promise.all([firstPress, secondPress])
    expect(await labelOf(open)).toEqual('more')
    expect(await labelOf(first)).toEqual('more')
    expect(await labelOf(second)).toEqual('shown')
  })

  test('a refused row mark leaves the call tab open and the next press mends it', async ($, on) => {
    const beneath = engineBeneath(on)
    let isRefused = true
    on('state.set', { plugin: PLUGIN, key: 'shown', id: 'open' }, (_$, e, next) =>
      isRefused && !e.value ? { deny: 'the state is full' } : next(e),
    )
    await $.session.start(SESSION)
    const open = await mountRow($, 'open')
    const second = await mountRow($, 'second')
    const third = await mountRow($, 'third')
    await open.press({ key: 'fold' })
    beneath.isPaneShown = false
    const opens = beneath.opens
    await second.press({ key: 'fold' })
    expect(beneath.opens).toBe(opens + 1)
    expect(await labelOf(second)).toEqual('shown')
    isRefused = false
    await third.press({ key: 'fold' })
    expect(await labelOf(open)).toEqual('more')
    expect(await labelOf(second)).toEqual('more')
    expect(await labelOf(third)).toEqual('shown')
  })

  test('a row mark that is always refused does not stop the marks of the other rows', async ($, on) => {
    engineBeneath(on)
    on('state.set', { plugin: PLUGIN, key: 'shown', id: 'stuck' }, (_$, e, next) =>
      e.value ? next(e) : { deny: 'the state is full' },
    )
    on('state.set', { plugin: PLUGIN, key: 'shown', id: 'silent' }, (_$, e, next) =>
      e.value ? { deny: 'the state is full' } : next(e),
    )
    await $.session.start(SESSION)
    const stuck = await mountRow($, 'stuck')
    const second = await mountRow($, 'second')
    const third = await mountRow($, 'third')
    const silent = await mountRow($, 'silent')
    await stuck.press({ key: 'fold' })
    await second.press({ key: 'fold' })
    await third.press({ key: 'fold' })
    expect(await labelOf(second)).toEqual('more')
    expect(await labelOf(third)).toEqual('shown')
    await silent.press({ key: 'fold' })
    expect(await labelOf(third)).toEqual('more')
    expect(await labelOf(silent)).toEqual('more')
  })

  test('the row of a call that a reload keeps in the call tab reads shown', async ($, on) => {
    engineBeneath(on)
    on('state.get', { plugin: PLUGIN, key: 'viewing' }, () => ({
      value: { value: { tool_use_id: 'kept', version: 3 }, version: 1 },
    }))
    await $.session.start(SESSION)
    expect(await labelOf(await mountRow($, 'kept'))).toEqual('shown')
    expect(await labelOf(await mountRow($, 'other'))).toEqual('more')
  })
})
