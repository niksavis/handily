import type { On } from 'claude-code'
import { describe, expect, test, type Engine } from 'claude-code/testing'
import {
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
  board,
} from './fixtures/board-kit'
import type { BoardList } from './types'
import { type Jump, jumpText, takeFill } from './hooks/jump'
import { MOVED_FOR_MS } from './hooks/moved'
import { type FillEnd, fillAskText, parseFillAsk } from './hooks/remote'
import { parseShared } from './hooks/shared'

const OTHER_ID = 'b0000000-0000-4000-8000-000000000002'
const OWN_FILE = `${TEST_BOARDS_DIR}/${OWN_SESSION_ID}.json`
const OTHER_FILE = `${TEST_BOARDS_DIR}/${OTHER_ID}.json`
const SURFACES = ['terminal', 'desktop'] as const
const APPROVE_TEXT =
  'I approve: run git push origin v0.40.0 in the handily repository, once, after CI is green on main.'
const PUSH = {
  tool: TOOL_ASSIGN,
  kind: 'decide',
  title: 'Push the tag?',
  options: ['go', 'not now'],
  approve: {
    command: 'git push origin v0.40.0',
    target: 'the handily repository',
    condition: 'CI is green on main.',
  },
} as const

type Box = { draft: string; fills: string[] }

function askingWorld(on: On, draft = '', isRefused = false) {
  on('session.id', () => ({ value: OWN_SESSION_ID }))
  on('session.info', () => ({ value: { transcriptPath: '/test-state/transcript.jsonl' } }))
  on('session.receive', (_$, e) => ({ text: e.text }))
  const seen = world(on, { hasOwnPromptHook: true })
  const entered = enteredPrompts(on)
  const box: Box = { draft, fills: [] }
  on('prompt.read', () => ({ value: { text: box.draft, cursor: box.draft.length } }))
  on('prompt.fill', (_$, e) => {
    if (isRefused) return { isFilled: false }
    box.fills.push(e.text)
    box.draft = e.mode === 'append' ? `${box.draft}${e.text}` : e.text
    return { isFilled: true }
  })
  return { seen, entered, box }
}

async function receive($: Engine, seen: World, text: string, plugin = PLUGIN) {
  const taken = await $.session.receive({ origin: { kind: 'peer', plugin }, text })
  await seen.clock.advance(1)
  await seen.clock.settle()
  return taken
}

function ownFile(seen: World) {
  return parseShared(OWN_SESSION_ID, seen.files.get(OWN_FILE) ?? '', seen.clock.now())
}

function decisionCount(seen: World): number {
  return [...seen.files.keys()].filter((path) => path.startsWith(`${TEST_DECISIONS_DIR}/`)).length
}

function pushAsk(seen: World, text = APPROVE_TEXT): string {
  return fillAskText({ task: 1, askedAt: seen.clock.now(), text, press: 'press-1' })
}

describe('When another board asks for the approval text, the asking session fills its own prompt box and sends nothing', () => {
  test(
    'the exact approval text stands in the empty box, the task stays open and no prompt is sent',
    withWorkitems,
    async ($, on) => {
      const { seen, entered, box } = askingWorld(on)
      await start($)
      await $.tool.call(PUSH)
      await seen.clock.settle()
      expect(ownFile(seen)?.tasks).toMatchObject([
        { id: 1, takesAnswer: false, approval: { option: 'go', text: APPROVE_TEXT } },
      ])
      expect((await receive($, seen, pushAsk(seen))).consumed).toContain('task 1: filled')
      expect(box.draft).toBe(APPROVE_TEXT)
      expect(entered).toEqual([])
      expect(ownFile(seen)?.fills).toEqual([{ press: 'press-1', end: 'filled' }])
      expect(JSON.stringify(await $.tool.call({ tool: TOOL_LIST }))).toContain('Push the tag?')
      expect(ownFile(seen)?.tasks).toHaveLength(1)
      expect(decisionCount(seen)).toBe(0)
      await receive($, seen, pushAsk(seen))
      expect(box.fills).toEqual([APPROVE_TEXT])
    },
  )

  test(
    'two messages at the same time fill the text once and both get a reply',
    withWorkitems,
    async ($, on) => {
      const { seen, box } = askingWorld(on)
      await start($)
      await $.tool.call(PUSH)
      const ask = { task: 1, askedAt: seen.clock.now(), text: APPROVE_TEXT }
      await Promise.all(
        ['one', 'two'].map((press) => receive($, seen, fillAskText({ ...ask, press }))),
      )
      expect(box.draft).toBe(APPROVE_TEXT)
      expect(ownFile(seen)?.fills).toHaveLength(2)
      expect(ownFile(seen)?.fills?.every(({ end }) => end === 'filled')).toBe(true)
    },
  )

  test('a draft in the box stays as it is', withWorkitems, async ($, on) => {
    const { seen, box } = askingWorld(on, 'my half sentence')
    await start($)
    await $.tool.call(PUSH)
    await receive($, seen, pushAsk(seen))
    expect(box).toMatchObject({ draft: 'my half sentence', fills: [] })
    expect(ownFile(seen)?.fills).toEqual([{ press: 'press-1', end: 'draft' }])
  })

  test('a refused fill answers failed', withWorkitems, async ($, on) => {
    const { seen, box } = askingWorld(on, '', true)
    await start($)
    await $.tool.call(PUSH)
    await receive($, seen, pushAsk(seen))
    expect(box.draft).toBe('')
    expect(ownFile(seen)?.fills).toEqual([{ press: 'press-1', end: 'failed' }])
  })

  test(
    'a task that is closed in the meantime fills nothing and answers answered',
    withWorkitems,
    async ($, on) => {
      const { seen, box } = askingWorld(on)
      await start($)
      await $.tool.call(PUSH)
      const ask = pushAsk(seen)
      await $.tool.call({ tool: TOOL_CLOSE, id: 1, how: 'not_needed', note: 'The tag exists.' })
      await receive($, seen, ask)
      expect(box.fills).toEqual([])
      expect(ownFile(seen)?.fills).toEqual([{ press: 'press-1', end: 'answered' }])
    },
  )

  test(
    'another text, another time of the question or a task that another board may answer fills nothing',
    withWorkitems,
    async ($, on) => {
      const { seen, box } = askingWorld(on)
      await start($)
      await $.tool.call(PUSH)
      const askedAt = seen.clock.now()
      await $.tool.call({
        tool: TOOL_ASSIGN,
        kind: 'decide',
        title: 'Which cache store for now?',
        options: ['go: Postgres', 'SQLite'],
      })
      const ask = { task: 1, askedAt, text: APPROVE_TEXT, press: 'press-2' }
      const asks = [
        { ...ask, text: APPROVE_TEXT.replace('v0.40.0', 'v0.41.0') },
        { ...ask, askedAt: askedAt - 1 },
        { ...ask, task: 2, text: 'Decision on task 2' },
      ]
      for (const one of asks) {
        await receive($, seen, fillAskText(one))
        expect(ownFile(seen)?.fills?.at(-1)).toEqual({ press: 'press-2', end: 'changed' })
      }
      expect(ownFile(seen)?.tasks.find(({ id }) => id === 2)).toMatchObject({
        takesAnswer: true,
        approval: null,
      })
      expect(box.fills).toEqual([])
    },
  )

  test('a message of another plugin fills nothing', withWorkitems, async ($, on) => {
    const { seen, box } = askingWorld(on)
    await start($)
    await $.tool.call(PUSH)
    expect((await receive($, seen, pushAsk(seen), 'another-plugin')).consumed).toBeUndefined()
    expect(box.fills).toEqual([])
  })
})

describe('When a task has an approval text, the shared board file holds it only for the user', () => {
  for (const [mode, isStored] of [
    ['-rw-------', true],
    ['-rw-------.', true],
    ['-rw-------+', false],
    ['-rw-r-----', false],
    ['-rw----r--', false],
  ] as const) {
    test(
      `a file with the mode ${mode} ${isStored ? 'holds' : 'never holds'} the text`,
      withWorkitems,
      async ($, on) => {
        const { seen } = askingWorld(on)
        seen.fileMode = mode
        await start($)
        await $.tool.call(PUSH)
        await seen.clock.settle()
        expect(ownFile(seen)?.tasks[0]?.approval?.text).toBe(isStored ? APPROVE_TEXT : undefined)
        expect((seen.files.get(OWN_FILE) ?? '').includes('I approve')).toBe(isStored)
      },
    )
  }

  test('a text that the secret scan matches is not stored', withWorkitems, async ($, on) => {
    const { seen } = askingWorld(on)
    await start($)
    await $.tool.call({
      tool: TOOL_ASSIGN,
      kind: 'decide',
      title: 'Push with --token=abc123 now?',
      options: ['go: push it', 'wait'],
    })
    await seen.clock.settle()
    expect(ownFile(seen)?.tasks).toMatchObject([{ takesAnswer: false, approval: null }])
  })
})

type Shared = { name?: string; title?: string; text?: string | null; askedAt?: number }

function putOther(seen: World, shared: Shared = {}, fill: unknown = null, isOpen = true): void {
  const { name = 'dev', title = 'Push the tag?', text = APPROVE_TEXT, askedAt = 1_000 } = shared
  const task = {
    id: 3,
    kind: 'decide',
    title,
    options: ['go', 'not now'],
    asked_at: askedAt,
    takes_answer: false,
    approval: text === null ? null : { option: 'go', text },
  }
  seen.files.set(
    OTHER_FILE,
    JSON.stringify({
      format: 'handily.board',
      writer: 'handily-board',
      v: 1,
      session: OTHER_ID,
      name,
      updated_at: seen.clock.now(),
      for_person: isOpen ? [task] : [],
      closed_for_person: isOpen ? [] : [{ id: 3, how: 'chose', asked_at: askedAt, at: 1_000 }],
      fills: fill === null ? [] : [{ press: 'older', end: 'draft' }, fill],
    }),
  )
}

const JUMP_KEY = `shared-jump:${OTHER_ID}:3:1000`

async function pressingBoard(
  $: Engine,
  on: On,
  surface: (typeof SURFACES)[number],
  shared: Shared,
  answer: (seen: World, press: string) => void,
) {
  const sent: string[] = []
  on('session.id', () => ({ value: OWN_SESSION_ID }))
  const seen = world(on)
  on('env.get', { name: 'HOME' }, () => ({ value: '/test-home' }))
  on('session.send', (_$, e) => {
    sent.push(e.text)
    answer(seen, parseFillAsk(e.text)?.press ?? '')
    return { isDelivered: true as const }
  })
  seen.claude = JSON.stringify([
    { pid: 7, sessionId: OTHER_ID, name: 'dev', kind: 'interactive', status: 'idle' },
  ])
  await start($)
  putOther(seen, shared)
  const first = await mountTab($, surface, PANE, 'dock', 60)
  await seen.clock.settle()
  await first.unmount()
  const ui = await mountTab($, surface, PANE, 'dock', 60)
  await seen.clock.advance(MOVED_FOR_MS)
  const words = async () => joinedWords(await screen(ui, 60))
  const press = async () => {
    await ui.press({ key: JUMP_KEY })
    await seen.clock.advance(600)
    await seen.clock.settle()
  }
  return { seen, sent, ui, words, press }
}

function inHerdr(seen: World): void {
  seen.herdrPane = 'w1:p1'
  seen.herdrAgents = [{ agent: 'claude', agent_session: { value: OTHER_ID }, tab_id: 'w1:t4' }]
}

const FILL_RESULTS: readonly (readonly [FillEnd, string])[] = [
  ['filled', 'dev is open and filled: press Enter there'],
  ['draft', 'dev is open, not filled: it has a draft'],
  ['dialog', 'dev is open, not filled: a dialog is open'],
]

for (const surface of SURFACES) {
  describe(`the row of a task that only its own session may answer, on ${surface}`, () => {
    test(
      `the row names the session, shows the full text and has one button with a key, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const { ui, words } = await pressingBoard($, on, surface, {}, () => undefined)
        const text = await words()
        expect(text).toContain('◆ session dev asks decide')
        expect(text).toContain(`fills: ${APPROVE_TEXT}`)
        expect(text).toContain('6: open dev, fill go')
        expect((await ui.find({ key: JUMP_KEY }))?.props).toMatchObject({ hotkey: '6' })
        await ui.unmount()
      },
    )

    test(
      `two presses on one drawn row send one message, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const { seen, sent, ui } = await pressingBoard($, on, surface, {}, () => undefined)
        inHerdr(seen)
        await Promise.all([ui.press({ key: JUMP_KEY }), ui.press({ key: JUMP_KEY })])
        await seen.clock.advance(600)
        await seen.clock.settle()
        expect(sent).toHaveLength(1)
        await ui.unmount()
      },
    )

    for (const [end, line] of FILL_RESULTS) {
      test(
        `a press opens the Herdr tab once and the row then says ${end}, on ${surface}`,
        withWorkitems,
        async ($, on) => {
          const { seen, sent, ui, words, press } = await pressingBoard(
            $,
            on,
            surface,
            {},
            (world, id) => {
              putOther(world, {}, { press: id, end })
            },
          )
          inHerdr(seen)
          await press()
          expect(seen.herdr).toEqual([['herdr', 'tab', 'focus', 'w1:t4']])
          expect(sent.map(parseFillAsk)).toMatchObject([
            { task: 3, askedAt: 1_000, text: APPROVE_TEXT },
          ])
          const text = await words()
          expect(text).toContain(line)
          expect(text).toContain('Push the tag?')
          await ui.unmount()
        },
      )
    }

    test(
      `a task that was answered in the meantime says so on its row, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const { seen, ui, words, press } = await pressingBoard($, on, surface, {}, (world, id) => {
          putOther(world, {}, { press: id, end: 'answered' }, false)
        })
        inHerdr(seen)
        await press()
        expect(await words()).toContain('already answered in dev')
        expect(await ui.find({ key: JUMP_KEY })).toBeUndefined()
        await ui.unmount()
      },
    )

    test(
      `a changed text shows on the row and the next press sends the new text, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const text = APPROVE_TEXT.replace('v0.40.0', 'v0.41.0')
        const { seen, sent, ui, words, press } = await pressingBoard(
          $,
          on,
          surface,
          {},
          (world, id) => {
            putOther(world, { text }, { press: id, end: 'changed' })
          },
        )
        inHerdr(seen)
        await press()
        const shown = await words()
        expect(shown).toContain(`fills: ${text}`)
        expect(shown).not.toContain(APPROVE_TEXT)
        expect(shown).toContain('not filled: the text changed. Read it above and press again')
        await seen.clock.advance(MOVED_FOR_MS)
        await press()
        expect(sent.map((one) => parseFillAsk(one)?.text)).toEqual([APPROVE_TEXT, text])
        await ui.unmount()
      },
    )
  })
}

describe('When the press cannot fill or open, the row says what to do', () => {
  test('outside Herdr the line names the terminal', withWorkitems, async ($, on) => {
    const { seen, ui, words, press } = await pressingBoard($, on, 'terminal', {}, (world, id) => {
      putOther(world, {}, { press: id, end: 'filled' })
    })
    await press()
    expect(await words()).toContain(
      'no Herdr. dev is filled: go to the terminal pts/7 and press Enter',
    )
    expect(seen.herdr).toEqual([])
    await ui.unmount()
  })

  test(
    'a task with no approval text opens the session and sends no message',
    withWorkitems,
    async ($, on) => {
      const { seen, sent, ui, words, press } = await pressingBoard(
        $,
        on,
        'terminal',
        { text: null },
        () => undefined,
      )
      inHerdr(seen)
      expect(await words()).toContain('6: open dev ]')
      await press()
      expect(await words()).toContain('dev is open: answer there')
      expect(sent).toEqual([])
      await board($, '')
      const height = (await screen(ui, 60)).length
      putOther(seen, { text: null }, null, false)
      await seen.clock.advance(11_000)
      await seen.clock.settle()
      expect(await words()).toContain('✓ session dev asks answered')
      expect(await words()).toContain('dev is open: answer there')
      expect(await screen(ui, 60)).toHaveLength(height)
      await ui.unmount()
    },
  )

  test('a session that does not answer in 10 s says so', withWorkitems, async ($, on) => {
    const { seen, ui, words, press } = await pressingBoard($, on, 'terminal', {}, () => undefined)
    inHerdr(seen)
    await press()
    expect(await words()).toContain('opening dev')
    await seen.clock.advance(10_000)
    await seen.clock.settle()
    expect(await words()).toContain('dev is open but did not answer: look at its prompt box')
    await ui.unmount()
  })

  test('a long session name wraps and is never cut', withWorkitems, async ($, on) => {
    const name = 'the-session-for-the-release-of-the-board-and-all-of-its-other-mods'
    const { ui } = await pressingBoard($, on, 'terminal', { name }, () => undefined)
    const lines = await screen(ui, 60)
    const at = lines.findIndex((line) => line.startsWith('◆ session'))
    const head = lines.slice(at, at + 3).map((line) => line.trim())
    expect(head.join('').replaceAll(' ', '')).toContain(`◆session${name}asks`)
    expect(lines.every((line) => line.trimEnd().length <= 60)).toBe(true)
    await ui.unmount()
  })
})

describe('the prompt box of the asking session', () => {
  const list: BoardList = {
    nextId: 2,
    tasks: [
      {
        id: 1,
        title: 'Push the tag?',
        status: 'pending',
        by: 'model',
        item: null,
        for: 'person',
        kind: 'decide',
        options: ['go: push it', 'wait'],
        askedAt: 5,
      },
    ],
  }
  const text = 'Decision on task 1, "Push the tag?": "go: push it"'
  const ask = { task: 1, askedAt: 5, text }

  test('a dialog, a late landing and a draft typed in the same moment have their own end', async () => {
    const cases: readonly (readonly [string, boolean, string | undefined, FillEnd])[] = [
      ['', false, 'dialog', 'dialog'],
      [text, false, 'unanswered', 'filled'],
      ['', false, 'unanswered', 'unsure'],
      ['', false, 'no_composer', 'failed'],
      [`typed${text}`, true, undefined, 'mixed'],
    ]
    for (const [after, isFilled, refusal, end] of cases) {
      const reads = ['', after]
      const box = {
        read: () => Promise.resolve(reads.shift() ?? ''),
        fill: () => Promise.resolve({ isFilled, refusal }),
      }
      expect(await takeFill(box, list, ask)).toBe(end)
    }
  })
})

describe('the result line of a press', () => {
  const open: Jump = { at: 0, isOpen: true, isInHerdr: true, terminal: undefined, end: undefined }
  const closed: Jump = { ...open, isOpen: false }
  test('each end has its own words', () => {
    const cases: readonly (readonly [Jump, string])[] = [
      [open, 'opening dev'],
      [{ ...open, end: 'failed' }, 'dev is open, not filled: its prompt box did not take the text'],
      [{ ...open, end: 'mixed' }, 'dev is open: its box holds a draft and the text. Read it there'],
      [{ ...open, end: 'unsure' }, 'dev is open: look if the text is in its prompt box'],
      [{ ...open, end: 'lost' }, 'dev is open, not filled: it did not take the message'],
      [{ ...closed, end: 'filled' }, 'dev is filled: go to its terminal and press Enter'],
      [{ ...closed, end: 'draft' }, 'dev is not filled: it has a draft; go to its terminal'],
      [{ ...closed, end: 'none' }, 'answer in dev: go to its terminal'],
      [{ ...closed, end: 'lost' }, 'not sent to dev: go to its terminal'],
      [
        { ...closed, end: 'silent', terminal: 'pts/7' },
        'dev did not answer: go to the terminal pts/7',
      ],
    ]
    for (const [jump, text] of cases) expect(jumpText('dev', jump)).toBe(text)
  })
})
