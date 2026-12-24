import type { On, RenderPropsOf, TurnStepChunk, TurnStepResult } from 'claude-code'
import { describe, expect, test, type Engine } from 'claude-code/testing'
import { COLUMNS, treeOf } from './fixtures/layout'
import { nodesOf, sketchOf } from './fixtures/sketch'
import { COUNT_SHOWN_EVERY_MS } from './hooks/holdback'

const PLUGIN = 'handily-reply-view'
const VIEWPORT = { columns: COLUMNS, rows: 60, isFullscreen: true }
const STEP = { turnId: 'turn-1', index: 0, model: 'opus', messageCount: 1 }
const RESULT: TurnStepResult = {
  turnId: 'turn-1',
  index: 0,
  answer: '',
  toolUses: [],
  stopReason: 'end_turn',
  usage: null,
}
const SPINNER: RenderPropsOf['Spinner'] = {
  word: 'Sauteing',
  message: null,
  suffix: '…',
  mode: 'responding',
}
const CODE = '```ts\nconst a = 1\n```'
const LONG_ANSWER_LINES = 54
const LONG_ANSWER = Array.from(
  { length: LONG_ANSWER_LINES },
  (_, at) => `Line ${String(at + 1)}`,
).join('\n')
const DRAWS_OF_A_PRESS_AT_MOST = 4
const SHORT_SESSION = 10
const LONG_SESSION = 1_000
const TIME_FACTOR_AT_MOST = 1.5

type Reads = {
  draws: number
  folds: number
  placed: string[]
  hold?: (() => Promise<void>) | undefined
}

function engineBeneath(on: On): Reads {
  const reads: Reads = { draws: 0, folds: 0, placed: [] }
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('settings.read', () => ({ value: {} }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('ui.render', () => ({ type: 'engine', ref: 0 }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.place', (_$, { id }) => {
    reads.placed.push(id)
    return { value: { isPlaced: true, requestId: id } }
  })
  on('state.get', { plugin: PLUGIN, key: 'copied' }, async (_$, e, next) => {
    reads.draws += 1
    await reads.hold?.()
    return next(e)
  })
  on('state.get', { plugin: PLUGIN, key: 'openedFolds' }, (_$, e, next) => {
    reads.folds += 1
    return next(e)
  })
  return reads
}

function mountAnswer($: Engine, index: number, text: string) {
  return $.ui.mount({
    plugin: PLUGIN,
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text, isFirstOfReply: true },
    requestId: `reply-${String(index)}`,
    viewport: VIEWPORT,
  })
}

function answerOf(index: number): string {
  return [`Answer ${String(index)} took **3** ms.`, table(3), CODE, CODE].join('\n\n')
}

function table(rows: number): string {
  const lines = Array.from(
    { length: rows },
    (_, at) => `| row ${String(at)} | ${String(at)} | done |`,
  )
  return ['| Name | Count | State |', '| --- | --- | --- |', ...lines].join('\n')
}

function mountSite<C extends 'Spinner' | 'Placed'>(
  $: Engine,
  component: C,
  props: RenderPropsOf[C],
  id: string,
) {
  return $.ui.mount({
    plugin: PLUGIN,
    surface: 'terminal',
    component,
    props,
    requestId: id,
    viewport: VIEWPORT,
  })
}

function newGate() {
  let open = () => {}
  const passed = new Promise<void>((resolve) => {
    open = resolve
  })
  return {
    passed,
    open: () => {
      open()
    },
  }
}

async function streamOf($: Engine, on: On, chunks: readonly string[]) {
  let now = 1_000
  on('clock.now', () => ({ value: now }))
  const steps: (() => void)[] = []
  const reached: (() => void)[] = []
  const arrivals = chunks.map(
    () =>
      new Promise<void>((resolve) => {
        reached.push(resolve)
      }),
  )
  on('turn.step', async function* () {
    for (const [index, text] of chunks.entries()) {
      yield { kind: 'text', index: 0, text } satisfies TurnStepChunk
      const opened = new Promise<void>((resolve) => {
        steps.push(resolve)
      })
      reached[index]?.()
      await opened
    }
    return RESULT
  })
  await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
  const early = await mountSite($, 'Spinner', SPINNER, 'spinner')
  await early.unmount()
  const done = (async () => {
    for await (const chunk of $.turn.step(STEP)) expect(chunk.kind).toBe('text')
  })()
  await arrivals[0]
  return {
    passTo: async (index: number) => {
      now += COUNT_SHOWN_EVERY_MS
      steps[index - 1]?.()
      await arrivals[index]
    },
    end: async () => {
      steps.at(-1)?.()
      await done
    },
  }
}

describe('the cost of a reply that streams', () => {
  test(
    'a new line count draws the spinner line and not the finished parts again',
    { timeoutMs: 10_000 },
    async ($, on) => {
      const reads = engineBeneath(on)
      const stream = await streamOf($, on, ['One.\n\nTwo', '\nthree', '\n\nFour'])
      const id = reads.placed[0] ?? ''
      const place = await mountSite($, 'Placed', { id, plugin: PLUGIN }, id)
      const before = reads.draws
      await stream.passTo(1)
      await place.drawn()
      expect(before).toBeGreaterThan(0)
      expect(reads.draws).toBe(before)
      await stream.passTo(2)
      expect(sketchOf(await place.drawn(), COLUMNS)).toEqual(['● One.', '', '  Two', '  three'])
      expect(reads.draws).toBeGreaterThan(before)
      await stream.end()
    },
  )

  test(
    'a part that ends while the parts before it draw shows without a new line count',
    { timeoutMs: 10_000 },
    async ($, on) => {
      const reads = engineBeneath(on)
      const stream = await streamOf($, on, ['One.\n\nTwo', '\n\nThree'])
      const id = reads.placed[0] ?? ''
      const drawing = newGate()
      const opened = newGate()
      reads.hold = async () => {
        drawing.open()
        await opened.passed
      }
      const mounting = mountSite($, 'Placed', { id, plugin: PLUGIN }, id)
      await drawing.passed
      reads.hold = undefined
      await stream.passTo(1)
      opened.open()
      const place = await mounting
      expect(sketchOf(await place.drawn(), COLUMNS)).toEqual(['● One.', '', '  Two'])
      await stream.end()
    },
  )
})

describe('the cost of an answer', () => {
  test('an answer reads no kept fold until a fold was pressed', async ($, on) => {
    const reads = engineBeneath(on)
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    await (await mountAnswer($, 1, answerOf(1))).drawn()
    expect(reads).toEqual({ draws: 1, folds: 0, placed: [] })
  })

  test(
    'a press on a fold draws at most 4 answers after 10 answers and after 100',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const reads = engineBeneath(on)
      await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
      let count = 0
      const pressAfter = async (answers: number) => {
        while (count < answers) {
          count += 1
          await (await mountAnswer($, count, 'Done.')).drawn()
        }
        count += 1
        const pressed = await mountAnswer($, count, LONG_ANSWER)
        await pressed.drawn()
        const before = reads.draws
        await pressed.press({ key: 'fold' })
        expect(sketchOf(await pressed.drawn(), COLUMNS).length).toBeGreaterThan(LONG_ANSWER_LINES)
        return reads.draws - before
      }
      expect(await pressAfter(10)).toBeLessThanOrEqual(DRAWS_OF_A_PRESS_AT_MOST)
      expect(await pressAfter(100)).toBeLessThanOrEqual(DRAWS_OF_A_PRESS_AT_MOST)
    },
  )

  test('one more table row adds the row, its cells and its rules and no other element', () => {
    const elements = (rows: number) =>
      nodesOf(JSON.parse(treeOf(table(rows), { columns: COLUMNS, isWhole: true }))).length
    expect((elements(12) - elements(4)) / 8).toBeLessThanOrEqual(8)
  })

  test(
    'an answer after 1000 answers costs at most 1.5 times what it costs after 10',
    { timeoutMs: 15_000 },
    async ($, on) => {
      const reads = engineBeneath(on)
      await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
      let count = 0
      const draw = async (text: string) => {
        count += 1
        const answer = await mountAnswer($, count, text)
        await answer.drawn()
        await answer.unmount()
      }
      const cost = async () => {
        const before = reads.draws
        let ms = Infinity
        for (let round = 0; round < 10; round += 1) {
          const started = performance.now()
          for (let at = 0; at < 2; at += 1) await draw(answerOf(count))
          ms = Math.min(ms, performance.now() - started)
        }
        return { ms, draws: reads.draws - before }
      }
      while (count < SHORT_SESSION) await draw(answerOf(count))
      const short = await cost()
      while (count < LONG_SESSION) {
        const mounts = Array.from({ length: 50 }, () => {
          count += 1
          return mountAnswer($, count, 'Done.')
        })
        await Promise.all(mounts.map(async (mounted) => (await mounted).unmount()))
      }
      const long = await cost()
      expect(long.draws).toBe(short.draws)
      expect(long.ms / short.ms).toBeLessThanOrEqual(TIME_FACTOR_AT_MOST)
    },
  )
})
