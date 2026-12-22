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
const STEPS = 5
const BLOCKED_AT_LEAST = 2
const NEAR_THE_END_MS = 1000
const PANE_ROWS = [24, 28, 36, 48, 200]
const SEEDS = {
  terminal: [7, 12, 15, 21, 48, 52, 120, 150, 155],
  desktop: [12, 21, 37, 48, 52, 120, 150, 155, 161],
}
const ANSWER = /^(?:for-(?:pick|accept|done|reject-now|unneeded|said)|shared-(?:pick|done)):/u
const SETTLED = /\b(?:received|answered|closed|not needed)\b|(?<!not )\bsent\b/u
const KEEP_REASON = 'The question is open until the team has read the long report about the costs.'

type Engine = Parameters<typeof start>[0]
type Surface = (typeof SURFACES)[number]
type Ui = { find: (query: { type: string }) => Promise<unknown> }
type Place = { top: number; rows: number; hotkeys: string[] }
type TaskRow = Place & { key: string; buttons: string[]; text: string }
type Press = Place & { key: string; at: number; order: number }

function randomOf(seed: number): (below: number) => number {
  let state = seed * 7919 + 17
  return (below) => {
    state = (state * 48_271) % 2_147_483_647
    return state % below
  }
}

function buttonsIn(element: Drawn): Drawn[] {
  return element.type === 'Button' ? [element] : element.children.flatMap(buttonsIn)
}

async function rootOf(ui: Ui): Promise<Drawn> {
  const root = drawnOf(await ui.find({ type: 'Box' }))
  if (root === null) throw new Error('the pane drew no Box')
  return root
}

async function rowsOf(ui: Ui): Promise<TaskRow[]> {
  let top = 0
  return (await rootOf(ui)).children.flatMap((child) => {
    const lines = screenOf(child, COLUMNS)
    const place = { top, rows: lines.length }
    top += lines.length
    const found = buttonsIn(child)
    const buttons = found.map(({ props }) => String(props.key)).filter((key) => ANSWER.test(key))
    if (buttons.length === 0) return []
    const hotkeys = found.flatMap(({ props }) =>
      typeof props.hotkey === 'string' ? [props.hotkey] : [],
    )
    return [{ ...place, hotkeys, buttons, key: String(child.props.key), text: lines.join(' ') }]
  })
}

function isOver(a: Place, b: Place): boolean {
  return a.top < b.top + b.rows && b.top < a.top + a.rows
}

function isSamePlace(a: Place, b: Place): boolean {
  return isOver(a, b) || a.hotkeys.some((hotkey) => b.hotkeys.includes(hotkey))
}

function isStill(now: TaskRow, before: readonly TaskRow[]): boolean {
  const was = before.find(({ key }) => key === now.key)
  return was?.top === now.top && was.rows === now.rows && was.hotkeys.join() === now.hotkeys.join()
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
  const { seen, ui, ...board } = await boardOf($, on, surface, pane, one(PANE_ROWS) ?? 200)
  const wrong: string[] = []
  const trace: string[] = []
  let presses: Press[] = []
  let refusals: Press[] = []
  let shared = [3, 4]
  let nextShared = 5
  let nextOwn = 5
  let blockedCount = 0
  const recent = () => presses.filter(({ at }) => seen.clock.now() - at < PRESSED_FOR_MS)
  const isBlocked = (row: TaskRow) =>
    recent().some(
      (press) =>
        press.key !== row.key &&
        isSamePlace(press, row) &&
        !refusals.some(
          (refusal) =>
            refusal.key === row.key && refusal.order > press.order && isSamePlace(refusal, press),
        ),
    )
  const steady = async () => {
    let before: TaskRow[]
    let after = await rowsOf(ui)
    do {
      before = after
      await seen.clock.advance(MOVED_FOR_MS)
      await seen.clock.settle()
      after = await rowsOf(ui)
    } while (!after.every((row) => isStill(row, before)))
  }
  const hit = async (row: TaskRow, isMoved: boolean) => {
    const isSettled = SETTLED.test(row.text)
    const isRefused = !isSettled && (isMoved || isBlocked(row))
    if (!isMoved && isRefused) blockedCount += 1
    const fault = (what: string) => {
      wrong.push(`${what}: ${row.key} at line ${String(row.top)} after ${trace.join(', ')}`)
    }
    const before = board.answers()
    const toastsBefore = seen.toasts.length
    await ui.press({ key: one(row.buttons) ?? '' })
    await seen.clock.settle()
    const isAnswered = board.answers() > before
    const entry = { ...row, at: seen.clock.now(), order: presses.length + refusals.length }
    if (isRefused) refusals.push(entry)
    else presses.push(entry)
    trace.push(`${isRefused ? 'refused' : 'press'} ${row.key} at ${String(row.top)}`)
    if (isRefused && isAnswered)
      fault(isMoved ? 'answered a moved row' : 'answered a pressed place')
    if (isSettled) {
      if (isAnswered) fault('answered a settled row')
      const toasts = seen.toasts.slice(toastsBefore).join()
      if (toasts.includes('press again')) fault('asked for another press on a settled row')
      return
    }
    if (!isRefused && !isAnswered) fault('refused with no cause')
    const now = (await rowsOf(ui)).find(({ key }) => key === row.key)
    if (isRefused && now?.text.includes('press again') !== true) fault('no reason in the row')
  }
  const ownId = () => 1 + random(nextOwn - 1)
  const close = async (id: number) => {
    await $.tool.call({ tool: TOOL_CLOSE, id, how: 'not_needed', note: 'It is done.' })
  }
  const assign = async () => {
    await board.assign(nextOwn)
    nextOwn += 1
  }
  const changes = [
    async () => {
      trace.push('assign')
      await assign()
    },
    async () => {
      const id = ownId()
      trace.push(`close ${String(id)}`)
      await close(id)
    },
    async () => {
      const id = ownId()
      trace.push(`close ${String(id)} and assign`)
      await close(id)
      await assign()
    },
    async () => {
      const id = ownId()
      trace.push(`keep ${String(id)}`)
      await $.tool.call({ tool: TOOL_KEEP, id, reason: KEEP_REASON })
    },
    async () => {
      shared = random(2) === 0 ? shared.slice(1) : [...shared, nextShared]
      nextShared += 1
      trace.push(`share ${shared.join(' ')}`)
      board.share(shared)
      await seen.clock.advance(6000)
      await seen.clock.settle()
      await steady()
    },
    async () => {
      const folds = (await rootOf(ui)).children.filter(({ type, props }) =>
        type === 'Button' ? /^for-(?:more|answered)$/u.test(String(props.key)) : false,
      )
      const key = one(folds)?.props.key
      if (typeof key !== 'string') return
      trace.push(key)
      await ui.press({ key })
      await seen.clock.settle()
    },
  ]
  const attack = async () => {
    const isNearTheEnd = recent().some(
      ({ at }) => seen.clock.now() - at > PRESSED_FOR_MS - NEAR_THE_END_MS,
    )
    if (isNearTheEnd) return
    const rows = await rowsOf(ui)
    const blocked = rows.filter(isBlocked)
    const sameDigit = blocked.filter((row) => !recent().some((press) => isOver(press, row)))
    const again = rows.filter(({ key }) => presses.some((press) => press.key === key))
    const target =
      one(sameDigit) ?? one([blocked, blocked, blocked, again, rows][random(5)] ?? []) ?? one(rows)
    if (target !== undefined) await hit(target, false)
  }
  for (let step = 0; step < STEPS; step += 1) {
    await steady()
    if (random(12) === 0) {
      trace.push('prompt')
      await $.prompt.submit({ text: 'go on', wait: false, origin: { kind: 'composer' } })
      presses = []
      refusals = []
      await steady()
    }
    await attack()
    await steady()
    const before = await rowsOf(ui)
    await one(changes)?.()
    const isShare = trace.at(-1)?.startsWith('share') === true
    const moved = (await rowsOf(ui)).filter((row) => !isStill(row, before))
    const target = one(moved)
    if (!isShare && target !== undefined && random(3) === 0) await hit(target, true)
    await steady()
    await attack()
  }
  await ui.unmount()
  return { blockedCount, wrong }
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
        const rows = await rowsOf(ui)
        for (const [index, { buttons }] of rows.entries()) {
          await ui.press({ key: buttons[0] ?? '' })
          await seen.clock.settle()
          expect(answers()).toBe(index + 1)
          await seen.clock.advance(1000)
        }
        expect(rows.length).toBeGreaterThan(4)
        await ui.unmount()
      },
    )

    describe(`When tasks come, go and move in any order, on ${surface} in the pane ${pane}`, () => {
      for (const seed of SEEDS[surface]) {
        test(
          `no press answers a task that just came to its place or to the place of the last press, order ${String(seed)} on ${surface} in ${pane}`,
          withWorkitems,
          async ($, on) => {
            const { blockedCount, wrong } = await attacked($, on, surface, pane, seed)
            expect(wrong).toEqual([])
            expect(blockedCount).toBeGreaterThanOrEqual(BLOCKED_AT_LEAST)
          },
        )
      }
    })
  }
}
