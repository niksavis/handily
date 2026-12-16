import type { On } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import {
  type Drawn,
  MACHINE,
  OWN_SESSION_ID,
  PANE,
  PLUGIN,
  SURFACES,
  TEST_BOARDS_DIR,
  TOOL_ASSIGN,
  TOOL_CLOSE,
  TOOL_KEEP,
  drawnOf,
  enteredPrompts,
  mountTab,
  paneProps,
  screenOf,
  start,
  withWorkitems,
  world,
} from './fixtures/board-kit'
import { MOVED_FOR_MS, PRESSED_FOR_MS } from './hooks/moved'

const OTHER_ID = 'b0000000-0000-4000-8000-000000000002'
const PICK = { kind: 'decide', options: ['Postgres', 'SQLite'] }
const COLUMNS = 60
const ATTACKS = 2
const STEPS_AT_MOST = 12
const PANE_ROWS = [24, 28, 36, 48, 200]
const SEEDS = [1, 4, 7, 11, 12, 14]
const ANSWER = /^(?:for-(?:pick|accept|done|reject-now|unneeded|said)|shared-(?:pick|done)):/u

type Engine = Parameters<typeof start>[0]
type Surface = (typeof SURFACES)[number]
type Placed = { key: string; hotkey: string | undefined; line: number }
type Pressed = Placed & { at: number }

function taskOf(key: string): string {
  return key
    .replace(/^(?:for|shared)-[a-z-]+:/u, '')
    .replace(/^(\d+):.*$/u, '$1')
    .replace(/:\d$/u, '')
}

function randomOf(seed: number): (below: number) => number {
  let state = seed * 7919 + 17
  return (below) => {
    state = (state * 48_271) % 2_147_483_647
    return state % below
  }
}

function lineKeys(element: Drawn, width: number): Drawn[][] {
  if (element.type === 'Button') return [[element]]
  if (element.type !== 'Box') return screenOf(element, width).map(() => [])
  const indent = Number(element.props.paddingLeft ?? 0) + Number(element.props.marginLeft ?? 0)
  const children = element.children.map((child) => lineKeys(child, width - indent))
  if (element.props.flexDirection === 'column') return children.flat()
  return [children.flat(2)]
}

async function buttonsOf(ui: {
  find: (query: { type: string }) => Promise<unknown>
}): Promise<Placed[]> {
  const root = drawnOf(await ui.find({ type: 'Box' }))
  if (root === null) throw new Error('the pane drew no Box')
  return lineKeys(root, COLUMNS).flatMap((buttons, line) =>
    buttons.map(({ props }) => ({
      key: String(props.key),
      hotkey: typeof props.hotkey === 'string' ? props.hotkey : undefined,
      line,
    })),
  )
}

function isSamePlace(a: Placed, b: Placed): boolean {
  return a.line === b.line || (a.hotkey !== undefined && a.hotkey === b.hotkey)
}

function intruders(now: readonly Placed[], was: readonly Placed[]): Placed[] {
  const answers = was.filter(({ key }) => ANSWER.test(key))
  return now.filter(
    (one) =>
      ANSWER.test(one.key) &&
      answers.some((old) => isSamePlace(old, one) && taskOf(old.key) !== taskOf(one.key)),
  )
}

function isUnder(element: Drawn, key: string): boolean {
  return element.props.key === key || element.children.some((child) => isUnder(child, key))
}

type Ui = { find: (query: { type: string }) => Promise<unknown> }

async function rowText(ui: Ui, key: string): Promise<string> {
  const root = drawnOf(await ui.find({ type: 'Box' }))
  const row = root?.children.find((child) => isUnder(child, key))
  return row === undefined ? '' : screenOf(row, COLUMNS).join(' ')
}

async function boardOf($: Engine, on: On, surface: Surface, pane: string, bodyRows: number) {
  const sent: string[] = []
  on('session.id', () => ({ value: OWN_SESSION_ID }))
  on('session.info', () => ({ value: { transcriptPath: '/test-state/transcript.jsonl' } }))
  on('session.send', (_$, e) => {
    sent.push(e.text)
    return { isDelivered: true as const }
  })
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  on('prompt.fill', () => ({ isFilled: false }))
  const seen = world(on, { hasOwnPromptHook: true })
  const entered = enteredPrompts(on)
  await start($)
  const now = seen.clock.now()
  const share = (ids: readonly number[]) => {
    const tasks = ids.map((id) => ({
      ...PICK,
      id,
      title: `Shared ${String(id)}?`,
      recommended: id % 2 === 0 ? 1 : null,
      asked_at: now,
      takes_answer: true,
    }))
    const head = { format: 'handily.board', writer: 'handily-board', v: 1, updated_at: now }
    seen.files.set(
      `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
      JSON.stringify({ ...head, session: OTHER_ID, name: 'steerly', for_person: tasks }),
    )
  }
  const assign = (id: number) =>
    $.tool.call({ tool: TOOL_ASSIGN, ...PICK, title: `Own ${String(id)}?`, recommended: 1 })
  share([3, 4])
  const warm = await mountTab($, surface, pane, 'dock', COLUMNS)
  await seen.clock.settle()
  await warm.unmount()
  for (const id of [1, 2, 3, 4]) await assign(id)
  const ui = await $.ui.mount({
    plugin: PLUGIN,
    surface,
    component: 'Pane',
    requestId: pane,
    props: { ...paneProps('dock', COLUMNS), scroll: { offset: 0, bodyRows } },
  })
  await seen.clock.settle()
  const answers = () =>
    sent.length + entered.filter(({ text }) => text.includes('Decision on task')).length
  return { seen, ui, share, assign, answers }
}

async function attacked($: Engine, on: On, surface: Surface, pane: string, seed: number) {
  const random = randomOf(seed)
  const one = <Item>(items: readonly Item[]) => items[random(items.length)]
  const board = await boardOf($, on, surface, pane, one(PANE_ROWS) ?? 200)
  const { seen, ui } = board
  const wrong: string[] = []
  const trace: string[] = []
  let shared = [3, 4]
  let nextShared = 5
  let nextOwn = 5
  let attacks = 0
  let pressed: Pressed | undefined
  const press = async ({ key }: Placed) => {
    const before = board.answers()
    await ui.press({ key })
    await seen.clock.settle()
    return board.answers() > before
  }
  const attack = async (how: string, found: readonly Placed[]) => {
    const target = one(found)
    if (target === undefined) return false
    attacks += 1
    pressed = undefined
    const fault = async () => {
      if (await press(target)) return 'answered'
      const row = await rowText(ui, target.key)
      if (/(?<!not )\bsent\b/u.test(row)) return undefined
      if (!row.includes('press again')) return 'refused with no reason in the row'
      await seen.clock.advance(MOVED_FOR_MS)
      await seen.clock.settle()
      return (await press(target)) ? undefined : 'refused twice'
    }
    const said = await fault()
    if (said !== undefined) wrong.push(`${said}, ${how} ${target.key} after ${trace.join(', ')}`)
    return true
  }
  const ownId = () => 1 + random(nextOwn - 1)
  const changes = [
    async () => {
      trace.push(`assign ${String(nextOwn)}`)
      await board.assign(nextOwn)
      nextOwn += 1
    },
    async () => {
      const id = ownId()
      trace.push(`close ${String(id)}`)
      await $.tool.call({ tool: TOOL_CLOSE, id, how: 'not_needed', note: 'It is done.' })
    },
    async () => {
      const id = ownId()
      trace.push(`close ${String(id)} and assign ${String(nextOwn)}`)
      await $.tool.call({ tool: TOOL_CLOSE, id, how: 'not_needed', note: 'It is done.' })
      await board.assign(nextOwn)
      nextOwn += 1
    },
    async () => {
      const id = ownId()
      trace.push(`keep ${String(id)}`)
      const reason = 'The question is open until the team has read the long report about the costs.'
      await $.tool.call({ tool: TOOL_KEEP, id, reason })
    },
    async () => {
      shared = random(2) === 0 ? shared.slice(1) : [...shared, nextShared]
      nextShared += 1
      trace.push(`share ${shared.join(' ')}`)
      board.share(shared)
      await seen.clock.advance(6000)
      await seen.clock.settle()
    },
    async () => {
      const fold = one(
        (await buttonsOf(ui)).filter(({ key }) => /^for-(?:more|answered)$/u.test(key)),
      )
      if (fold === undefined) return
      trace.push(fold.key)
      await press(fold)
    },
  ]
  for (let step = 0; step < STEPS_AT_MOST && attacks < ATTACKS; step += 1) {
    await buttonsOf(ui)
    await seen.clock.advance(MOVED_FOR_MS)
    await seen.clock.settle()
    if (random(8) === 0) {
      trace.push('prompt')
      await $.prompt.submit({ text: 'go on', wait: false, origin: { kind: 'composer' } })
      pressed = undefined
      continue
    }
    const before = await buttonsOf(ui)
    const target = one(before.filter(({ key }) => /^(?:for|shared)-pick:/u.test(key)))
    if (pressed === undefined && target !== undefined) {
      trace.push(`press ${target.key}`)
      if (await press(target)) pressed = { ...target, at: seen.clock.now() }
    }
    const still = await buttonsOf(ui)
    await one(changes)?.()
    const after = await buttonsOf(ui)
    if (!trace.at(-1)?.startsWith('share') && random(2) === 0) {
      if (await attack('at once', intruders(after, still))) continue
    }
    await seen.clock.advance(MOVED_FOR_MS)
    await seen.clock.settle()
    if (pressed === undefined || seen.clock.now() - pressed.at >= PRESSED_FOR_MS) {
      pressed = undefined
      continue
    }
    await attack('on the pressed place', intruders(await buttonsOf(ui), [pressed]))
  }
  await ui.unmount()
  return { attacks, wrong }
}

for (const surface of SURFACES) {
  for (const pane of [PANE, MACHINE]) {
    test(
      `on a quiet list the first press on each task answers it, on ${surface} in ${pane}`,
      withWorkitems,
      async ($, on) => {
        const { seen, ui, answers } = await boardOf($, on, surface, pane, 200)
        await seen.clock.advance(60_000)
        await seen.clock.settle()
        const picks = (await buttonsOf(ui)).filter(({ key }) => /^(?:for|shared)-pick:/u.test(key))
        const firsts = picks.filter(
          (one, index) =>
            picks.findIndex((other) => taskOf(other.key) === taskOf(one.key)) === index,
        )
        for (const [index, { key }] of firsts.entries()) {
          await ui.press({ key })
          await seen.clock.settle()
          expect(answers()).toBe(index + 1)
          await seen.clock.advance(1000)
        }
        expect(firsts.length).toBeGreaterThan(4)
        await ui.unmount()
      },
    )

    describe(`When tasks come, go and move in any order, on ${surface} in the pane ${pane}`, () => {
      for (const seed of SEEDS) {
        test(
          `no press answers a task that just came to its place or to the place of the last press, order ${String(seed)} on ${surface} in ${pane}`,
          withWorkitems,
          async ($, on) => {
            const { attacks, wrong } = await attacked($, on, surface, pane, seed)
            expect(wrong).toEqual([])
            expect(attacks).toBeGreaterThan(0)
          },
        )
      }
    })
  }
}
