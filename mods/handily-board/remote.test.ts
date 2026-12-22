import type { On } from 'claude-code'
import { describe, expect, mock, test } from 'claude-code/testing'
import {
  MACHINE,
  OWN_SESSION_ID,
  PANE,
  PLUGIN,
  TEST_BOARDS_DIR,
  TEST_DECISIONS_DIR,
  TOOL_ASSIGN,
  TOOL_CLOSE,
  TOOL_LIST,
  enteredPrompts,
  joinedWords,
  mountTab,
  screen,
  start,
  withWorkitems,
  world,
  type World,
} from './fixtures/board-kit'
import { DRAWN_WITHIN_MS, SHOWN_CHECK_MS, drawnOrGone, isPaneShown } from './hooks/draws'
import { MOVED_FOR_MS } from './hooks/moved'
import { type RemoteAnswer, needsOwnWindow, parseRemote, remoteText } from './hooks/remote'

const OTHER_ID = 'b0000000-0000-4000-8000-000000000002'
const OPTIONS = ['Postgres', 'SQLite']
const TITLE = 'Which cache store for now?'
const SURFACES = ['terminal', 'desktop'] as const

type Engine = Parameters<typeof start>[0]

function remoteWorld(on: On, held?: string) {
  on('session.id', () => ({ value: OWN_SESSION_ID }))
  on('session.info', () => ({ value: { transcriptPath: '/test-state/transcript.jsonl' } }))
  on('session.receive', (_$, e) => ({ text: e.text }))
  const seen = world(on, { hasOwnPromptHook: true })
  return { seen, entered: enteredPrompts(on, held) }
}

function enveloped(answer: RemoteAnswer): string {
  return `<cross-session-message from="uds:/run/1.sock" from-name="other">\n${remoteText(answer)}\n</cross-session-message>`
}

async function receive($: Engine, seen: World, text: string, plugin: string | undefined = PLUGIN) {
  const origin = { kind: 'peer' as const, ...(plugin === '' ? {} : { plugin }) }
  const taken = await $.session.receive({ origin, text })
  await seen.clock.advance(1)
  await seen.clock.settle()
  return taken
}

function chose(seen: World, text: string): string {
  return enveloped({ task: 1, askedAt: seen.clock.now(), verb: 'chose', text })
}

function decisions(seen: World): unknown[] {
  return [...seen.files]
    .filter(([path]) => path.startsWith(`${TEST_DECISIONS_DIR}/`))
    .flatMap(([, text]) => text.trimEnd().split('\n'))
    .map((line) => JSON.parse(line) as unknown)
}

async function askDecide($: Engine, title = TITLE): Promise<void> {
  await $.tool.call({ tool: TOOL_ASSIGN, kind: 'decide', title, options: OPTIONS })
}

describe('When an answer comes from the board of another session, the session that asked records it and its Claude gets it', () => {
  test(
    'a plain choice is recorded with via remote and reads as the answer of the person, not as an approval',
    withWorkitems,
    async ($, on) => {
      const { seen, entered } = remoteWorld(on)
      await start($)
      await askDecide($)
      const text = chose(seen, 'SQLite')
      expect((await receive($, seen, text)).consumed).toContain('task 1')
      expect(entered.map((one) => one.origin)).toEqual([{ kind: 'plugin', name: PLUGIN }])
      expect(entered[0]?.text).toContain('from the board of another session: "SQLite"')
      expect(entered[0]?.text).toContain('Take it as the answer of the person to this question')
      expect(entered[0]?.text).toContain('It approves no action.')
      expect(decisions(seen)).toMatchObject([{ chose: { text: 'SQLite' }, via: 'remote' }])
      expect((await receive($, seen, text)).consumed).toContain('refused')
      expect(entered).toHaveLength(1)
    },
  )

  test(
    'the answer is not the words of the person, so Claude cannot close a task with them',
    withWorkitems,
    async ($, on) => {
      const { seen, entered } = remoteWorld(on)
      await start($)
      await askDecide($)
      await askDecide($, 'Which queue for now?')
      await receive($, seen, chose(seen, 'SQLite'))
      expect(entered.map((one) => one.context)).toEqual([[]])
      const close = async (id: number) =>
        JSON.stringify(
          await $.tool.call({ tool: TOOL_CLOSE, id, how: 'person_did', option: 2, said: 'SQLite' }),
        )
      expect(await close(1)).toContain('an answer from another board already closed task 1')
      expect(await close(2)).toContain('no prompt of the person')
      const listed = JSON.stringify(await $.tool.call({ tool: TOOL_LIST }))
      expect(listed).toContain('from another board')
      expect(decisions(seen)).toMatchObject([{ task: { id: 1 }, via: 'remote' }])
      expect(decisions(seen)).toHaveLength(1)
    },
  )

  test(
    'a prompt that the session holds back leaves the task open',
    withWorkitems,
    async ($, on) => {
      const { seen } = remoteWorld(on, 'the session is paused.')
      await start($)
      await askDecide($)
      await receive($, seen, chose(seen, 'SQLite'))
      expect(decisions(seen)).toEqual([])
      const ui = await mountTab($, 'terminal', PANE, 'dock', 60)
      expect(joinedWords(await screen(ui, 60))).toContain('For you ◆ 1 open')
    },
  )
})

describe('When a task can ask for an approval, the board that asked refuses an answer from another board', () => {
  test('a push task stays open, and no prompt is sent', withWorkitems, async ($, on) => {
    const { seen, entered } = remoteWorld(on)
    await start($)
    await askDecide($, 'Push the branch now?')
    expect((await receive($, seen, chose(seen, 'SQLite'))).consumed).toContain('refused')
    expect(entered).toEqual([])
    expect(decisions(seen)).toEqual([])
    expect(seen.toasts.flat().join(' ')).toContain('Remote answer refused')
  })

  test(
    'a task with a cut title stays open, and no prompt is sent',
    withWorkitems,
    async ($, on) => {
      const { seen, entered } = remoteWorld(on)
      await start($)
      await askDecide($, `${TITLE} ${'Postgres or SQLite for the cache. '.repeat(7)}`)
      expect((await receive($, seen, chose(seen, 'SQLite'))).consumed).toContain('refused')
      expect(entered).toEqual([])
      expect(decisions(seen)).toEqual([])
    },
  )

  test('each kind of owner decision is named, and a plain question is not', () => {
    const task = (title: string) => ({
      id: 1,
      title,
      status: 'pending' as const,
      by: 'model' as const,
      item: null,
    })
    const owned = [
      'Push main?',
      'Tag v1?',
      'Release 0.2?',
      'Delete the bucket?',
      'Allow the permission prompt?',
      'Confirm the goal?',
      'Change the rules?',
    ]
    expect(owned.filter((title) => !needsOwnWindow(task(title)))).toEqual([])
    expect(needsOwnWindow({ ...task(TITLE), approves: 'npm run check' })).toBe(true)
    expect(
      ['Which port does staging use?', TITLE].filter((title) => needsOwnWindow(task(title))),
    ).toEqual([])
  })

  test(
    'a message that a model wrote is not an answer and reaches Claude as a message',
    withWorkitems,
    async ($, on) => {
      const { seen, entered } = remoteWorld(on)
      await start($)
      await askDecide($)
      const text = chose(seen, 'SQLite')
      expect((await receive($, seen, text, '')).text).toBe(text)
      expect((await receive($, seen, text, 'another-mod')).text).toBe(text)
      expect(entered).toEqual([])
      expect(decisions(seen)).toEqual([])
    },
  )
})

describe('When an answer waits for the row to be drawn, it leaves at the draw, at the close of its pane or after 10 seconds', () => {
  const never = new Promise<void>(() => undefined)

  async function endsAt(
    on: On,
    drawn: (sleep: (ms: number) => Promise<void>) => Promise<void>,
    isShownAt: (now: number) => boolean | Promise<boolean>,
  ): Promise<number | undefined> {
    const clock = mock.clock(on, { now: 0 })
    const end: { at: number | undefined } = { at: undefined }
    const sleep = (ms: number) => clock.sleep(ms)
    void drawnOrGone({
      drawn: drawn(sleep),
      sleep,
      isShown: () => Promise.resolve(isShownAt(clock.now())),
    }).then(() => {
      end.at = clock.now()
    })
    for (let step = 0; step < 48; step += 1) await clock.advance(SHOWN_CHECK_MS)
    return end.at
  }

  test('a draw after 7 seconds ends the wait at 7 seconds', async (_$, on) => {
    expect(
      await endsAt(
        on,
        (sleep) => sleep(7_000),
        () => true,
      ),
    ).toBe(7_000)
  })

  test('a pane that closes after 1 second ends the wait at the next check', async (_$, on) => {
    expect(
      await endsAt(
        on,
        () => never,
        (now) => now <= 1_000,
      ),
    ).toBe(1_000 + SHOWN_CHECK_MS)
  })

  test('with no draw and an open pane the wait ends after 10 seconds', async (_$, on) => {
    expect(DRAWN_WITHIN_MS).toBe(10_000)
    expect(
      await endsAt(
        on,
        () => never,
        () => true,
      ),
    ).toBe(10_000)
  })

  test('a pane check that never answers does not hold the wait longer than 10 seconds', async (_$, on) => {
    expect(
      await endsAt(
        on,
        () => never,
        () => new Promise<boolean>(() => undefined),
      ),
    ).toBe(10_000)
  })

  test('a pane counts as open only when its own tab is the shown one', () => {
    const pane = (id: string, isShown: boolean) => ({ id, isShown, isPlaced: true })
    expect(isPaneShown([pane(PANE, true)], PANE)).toBe(true)
    expect(isPaneShown([pane(PANE, false), pane(MACHINE, true)], PANE)).toBe(false)
    expect(isPaneShown([], PANE)).toBe(false)
  })
})

describe('When the person answers a task of another session on the board, the answer goes to that session', () => {
  for (const surface of SURFACES) {
    test(
      `the key of the recommended option sends it, and the key of a task that needs its own window only opens it, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const sent: { to: string; text: string }[] = []
        on('session.send', (_$, e) => {
          sent.push({ to: e.to, text: e.text })
          return { isDelivered: true as const }
        })
        const { seen } = remoteWorld(on)
        await start($)
        await $.tool.call({
          tool: TOOL_ASSIGN,
          kind: 'decide',
          title: TITLE,
          options: OPTIONS,
          recommended: 1,
        })
        const now = seen.clock.now()
        const shared = { kind: 'decide', options: OPTIONS, recommended: 2, asked_at: now }
        seen.files.set(
          `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
          JSON.stringify({
            format: 'handily.board',
            writer: 'handily-board',
            v: 1,
            session: OTHER_ID,
            name: 'steerly',
            updated_at: now,
            for_person: [
              { ...shared, id: 3, title: TITLE, takes_answer: true },
              { ...shared, id: 4, title: 'Push it?', takes_answer: false },
            ],
          }),
        )
        const first = await mountTab($, surface, PANE, 'dock', 60)
        await seen.clock.settle()
        await first.unmount()
        const ui = await mountTab($, surface, PANE, 'dock', 60)
        await seen.clock.advance(MOVED_FOR_MS)
        expect(joinedWords(await screen(ui, 60))).toContain('8: open steerly')
        const pick = (id: number) => ({
          key: `shared-pick:${OTHER_ID}:${String(id)}:${String(now)}:1`,
        })
        expect((await ui.find(pick(3)))?.props).toMatchObject({ hotkey: '7' })
        expect(await ui.find(pick(4))).toBeUndefined()
        expect(joinedWords(await screen(ui, 60))).toContain('7: ★ SQLite')
        await ui.press(pick(3))
        await seen.clock.settle()
        expect(sent).toHaveLength(1)
        expect(sent[0]?.to).toContain(OTHER_ID)
        expect(parseRemote(sent[0]?.text ?? '')).toEqual({
          task: 3,
          askedAt: now,
          verb: 'chose',
          text: 'SQLite',
        })
        expect(joinedWords(await screen(ui, 60))).toContain('○ session steerly asks sent')
      },
    )

    for (const [tab, name] of [
      [PANE, 'session'],
      [MACHINE, 'machine'],
    ] as const) {
      test(
        `a press in the ${name} tab holds the answer until the new draw is finished, on ${surface}`,
        withWorkitems,
        async ($, on) => {
          const sent: string[] = []
          const draw: { isNext: boolean; sentMeanwhile: number | undefined } = {
            isNext: false,
            sentMeanwhile: undefined,
          }
          on('state.get', { plugin: PLUGIN, key: 'list' }, async (_$, e, next) => {
            if (draw.isNext) {
              draw.isNext = false
              for (let turns = 0; turns < 10_000; turns += 1) await Promise.resolve()
              draw.sentMeanwhile = sent.length
            }
            return next(e)
          })
          on('session.send', (_$, e) => {
            sent.push(e.text)
            return { isDelivered: true as const }
          })
          const { seen } = remoteWorld(on)
          await start($)
          const now = seen.clock.now()
          const one = { kind: 'decide', options: OPTIONS, recommended: null, asked_at: now }
          seen.files.set(
            `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
            JSON.stringify({
              format: 'handily.board',
              writer: 'handily-board',
              v: 1,
              session: OTHER_ID,
              name: 'steerly',
              updated_at: now,
              for_person: [{ ...one, id: 3, title: 'Which cache?', takes_answer: true }],
            }),
          )
          const warm = await mountTab($, surface, tab, 'dock', 60)
          await seen.clock.settle()
          await warm.unmount()
          const ui = await mountTab($, surface, tab, 'dock', 60)
          await seen.clock.advance(MOVED_FOR_MS)
          draw.isNext = true
          await ui.press({ key: `shared-pick:${OTHER_ID}:3:${String(now)}:1` })
          await seen.clock.settle()
          expect(draw.sentMeanwhile).toBe(0)
          expect(sent).toHaveLength(1)
          await ui.unmount()
        },
      )
    }

    test(
      `a press in both tabs on one task of another session sends only the first answer, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const sent: (string | null | undefined)[] = []
        const second: { press: (() => Promise<unknown>) | undefined; ended: Promise<unknown> } = {
          press: undefined,
          ended: Promise.resolve(),
        }
        on('state.get', { plugin: PLUGIN, key: 'list' }, async (_$, e, next) => {
          if (second.press !== undefined) {
            second.ended = second.press()
            second.press = undefined
            for (let turns = 0; turns < 10_000; turns += 1) await Promise.resolve()
          }
          return next(e)
        })
        on('session.send', (_$, e) => {
          sent.push(parseRemote(e.text)?.text)
          return { isDelivered: true as const }
        })
        const { seen } = remoteWorld(on)
        await start($)
        const now = seen.clock.now()
        const one = { kind: 'decide', options: OPTIONS, recommended: null, asked_at: now }
        seen.files.set(
          `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
          JSON.stringify({
            format: 'handily.board',
            writer: 'handily-board',
            v: 1,
            session: OTHER_ID,
            name: 'steerly',
            updated_at: now,
            for_person: [{ ...one, id: 3, title: 'Which cache?', takes_answer: true }],
          }),
        )
        const warm = await mountTab($, surface, PANE, 'dock', 60)
        await seen.clock.settle()
        await warm.unmount()
        const session = await mountTab($, surface, PANE, 'dock', 60)
        const machine = await mountTab($, surface, MACHINE, 'dock', 60)
        await seen.clock.advance(MOVED_FOR_MS)
        const pick = (option: number) => ({
          key: `shared-pick:${OTHER_ID}:3:${String(now)}:${String(option)}`,
        })
        second.press = () => machine.press(pick(1))
        await session.press(pick(0))
        await second.ended
        await seen.clock.settle()
        expect(sent).toEqual([OPTIONS[0]])
        for (const ui of [session, machine]) {
          expect(joinedWords(await screen(ui, 60))).not.toContain('steerly asks received')
          await ui.unmount()
        }
      },
    )

    test(
      `a repeated press on a task of another session sends one answer, and the next task stays in its place when the first one leaves the list, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const sent: string[] = []
        on('session.send', (_$, e) => {
          sent.push(e.text)
          return { isDelivered: true as const }
        })
        const { seen } = remoteWorld(on)
        await start($)
        const now = seen.clock.now()
        const one = { kind: 'decide', options: OPTIONS, asked_at: now, takes_answer: true }
        const share = (tasks: readonly { id: number; title: string }[]) => {
          seen.files.set(
            `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
            JSON.stringify({
              format: 'handily.board',
              writer: 'handily-board',
              v: 1,
              session: OTHER_ID,
              name: 'steerly',
              updated_at: now,
              for_person: tasks.map((task) => ({ ...one, recommended: null, ...task })),
            }),
          )
        }
        const first = { id: 3, title: 'Which cache?' }
        const second = { id: 4, title: 'Which store?' }
        share([first, second])
        const warm = await mountTab($, surface, PANE, 'dock', 60)
        await seen.clock.settle()
        await warm.unmount()
        const ui = await mountTab($, surface, PANE, 'dock', 60)
        await seen.clock.advance(MOVED_FOR_MS)
        const rowOf = async (title: string) =>
          (await screen(ui, 60)).findIndex((line) => line.includes(title))
        const before = await rowOf(second.title)
        expect(before).toBeGreaterThan(await rowOf(first.title))
        const pick = { key: `shared-pick:${OTHER_ID}:3:${String(now)}:1` }
        await Promise.all([ui.press(pick), ui.press(pick)])
        await seen.clock.settle()
        expect(await rowOf(second.title)).toBe(before)
        share([second])
        await screen(ui, 60)
        await seen.clock.settle()
        expect(await rowOf(second.title)).toBe(before)
        await ui.press(pick)
        await seen.clock.settle()
        expect(sent).toHaveLength(1)
        await ui.unmount()
      },
    )

    test(
      `after a press on a task of another session, a new own task adds no line and takes no digit key for 30 seconds, and an answer that does not arrive leaves its row in place and says so, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const sent: string[] = []
        on('session.send', (_$, e) => {
          sent.push(e.text)
          return { isDelivered: false as const, reason: 'it is closed' }
        })
        const { seen } = remoteWorld(on)
        await start($)
        const now = seen.clock.now()
        const one = { kind: 'decide', options: OPTIONS, asked_at: now, takes_answer: true }
        const share = (tasks: readonly { id: number; title: string }[]) => {
          seen.files.set(
            `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
            JSON.stringify({
              format: 'handily.board',
              writer: 'handily-board',
              v: 1,
              session: OTHER_ID,
              name: 'steerly',
              updated_at: now,
              for_person: tasks.map((task) => ({ ...one, recommended: null, ...task })),
            }),
          )
        }
        const first = { id: 3, title: 'Which cache?' }
        const second = { id: 4, title: 'Which store?' }
        share([first, second])
        const warm = await mountTab($, surface, PANE, 'dock', 60)
        await seen.clock.settle()
        await warm.unmount()
        const ui = await mountTab($, surface, PANE, 'dock', 60)
        await seen.clock.advance(MOVED_FOR_MS)
        const rowOf = async (title: string) =>
          (await screen(ui, 60)).findIndex((line) => line.includes(title))
        const before = await rowOf(second.title)
        expect(before).toBeGreaterThan(await rowOf(first.title))
        const pick = { key: `shared-pick:${OTHER_ID}:3:${String(now)}:1` }
        const first1 = await rowOf(first.title)
        await ui.press(pick)
        await seen.clock.settle()
        expect(await rowOf(first.title)).toBe(first1)
        expect(await rowOf(second.title)).toBe(before)
        await seen.clock.advance(1000)
        const go = { kind: 'decide', title: 'Push the tag?', options: ['go', 'not now'] }
        await $.tool.call({ tool: TOOL_ASSIGN, ...go, recommended: 1 })
        expect(await ui.find({ key: 'for-pick:1:1' })).toBeUndefined()
        expect(await rowOf(second.title)).toBe(before)
        const tail = (await screen(ui, 60))[first1 - 1]
        expect(tail).toContain('not sent')
        await ui.press(pick)
        await seen.clock.settle()
        expect(sent).toHaveLength(2)
        await seen.clock.advance(31_000)
        await seen.clock.settle()
        expect(await ui.find({ key: 'for-pick:1:1' })).toBeDefined()
        await ui.unmount()
      },
    )

    test(
      `after a press on a task of another session, a go task behind the fold takes neither a row nor the pressed digit when Claude closes an own task, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        on('session.send', () => ({ isDelivered: true as const }))
        const { seen } = remoteWorld(on)
        await start($)
        const now = seen.clock.now()
        const one = { kind: 'decide', options: OPTIONS, asked_at: now, takes_answer: true }
        const share = (tasks: readonly { id: number; title: string }[]) => {
          seen.files.set(
            `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
            JSON.stringify({
              format: 'handily.board',
              writer: 'handily-board',
              v: 1,
              session: OTHER_ID,
              name: 'steerly',
              updated_at: now,
              for_person: tasks.map((task) => ({ ...one, recommended: null, ...task })),
            }),
          )
        }
        const first = { id: 3, title: 'Which cache?' }
        const second = { id: 4, title: 'Which store?' }
        share([first, second])
        const warm = await mountTab($, surface, PANE, 'dock', 60)
        await seen.clock.settle()
        await warm.unmount()
        const ui = await mountTab($, surface, PANE, 'dock', 60)
        const rowOf = async (title: string) =>
          (await screen(ui, 60)).findIndex((line) => line.includes(title))
        const before = await rowOf(second.title)
        expect(before).toBeGreaterThan(await rowOf(first.title))
        expect(before).toBeGreaterThan(0)
        await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title: 'Rotate the key' })
        const go = { kind: 'decide', options: ['go', 'not now'], recommended: 1 }
        for (const title of ['Push one?', 'Push two?', 'Push three?']) {
          await $.tool.call({ tool: TOOL_ASSIGN, ...go, title })
        }
        expect(await ui.find({ key: 'for-pick:4:1' })).toBeUndefined()
        await seen.clock.advance(MOVED_FOR_MS)
        await ui.press({ key: `shared-pick:${OTHER_ID}:3:${String(now)}:1` })
        await seen.clock.settle()
        await $.tool.call({ tool: TOOL_CLOSE, id: 1, how: 'not_needed', note: 'It is done.' })
        expect(await ui.find({ key: 'for-pick:2:1' })).toBeDefined()
        expect(await ui.find({ key: 'for-pick:4:1' })).toBeUndefined()
        await ui.unmount()
      },
    )
  }
})
