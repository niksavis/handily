import type { On } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import {
  OWN_SESSION_ID,
  PANE,
  PLUGIN,
  TEST_BOARDS_DIR,
  TEST_DECISIONS_DIR,
  TOOL_ASSIGN,
  enteredPrompts,
  joinedWords,
  mountTab,
  screen,
  start,
  withWorkitems,
  world,
  type World,
} from './fixtures/board-kit'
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
    'the choice is recorded with via remote, and the prompt is not the words of the person',
    withWorkitems,
    async ($, on) => {
      const { seen, entered } = remoteWorld(on)
      await start($)
      await askDecide($)
      const text = chose(seen, 'SQLite')
      expect((await receive($, seen, text)).consumed).toContain('task 1')
      expect(entered.map((one) => one.origin)).toEqual([{ kind: 'plugin', name: PLUGIN }])
      expect(entered[0]?.text).toContain('from the board of another session: "SQLite"')
      expect(entered[0]?.text).toContain('It approves no action.')
      expect(decisions(seen)).toMatchObject([{ chose: { text: 'SQLite' }, via: 'remote' }])
      expect((await receive($, seen, text)).consumed).toContain('refused')
      expect(entered).toHaveLength(1)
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

describe('When the person answers a task of another session on the board, the answer goes to that session', () => {
  for (const surface of SURFACES) {
    test(
      `an option button sends the choice, and a task that needs its own window has no button, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const sent: { to: string; text: string }[] = []
        on('session.send', (_$, e) => {
          sent.push({ to: e.to, text: e.text })
          return { isDelivered: true as const }
        })
        const { seen } = remoteWorld(on)
        await start($)
        const now = seen.clock.now()
        const shared = { kind: 'decide', options: OPTIONS, asked_at: now }
        seen.files.set(
          `${TEST_BOARDS_DIR}/${OTHER_ID}.json`,
          JSON.stringify({
            format: 'handily.board',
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
        expect(joinedWords(await screen(ui, 60))).toContain('answer in the session steerly')
        await ui.press({ key: `shared-pick:${OTHER_ID}:3:${String(now)}:1` })
        await seen.clock.settle()
        expect(sent).toHaveLength(1)
        expect(sent[0]?.to).toContain(OTHER_ID)
        expect(parseRemote(sent[0]?.text ?? '')).toEqual({
          task: 3,
          askedAt: now,
          verb: 'chose',
          text: 'SQLite',
        })
        expect(joinedWords(await screen(ui, 60))).toContain('sent, steerly takes it now')
      },
    )
  }
})
