import { describe, expect, test, type Plugin } from 'claude-code/testing'
import { PANE, TOOL_ASSIGN, fakeWorkitems, mountTab, startOn, world } from './fixtures/board-kit'
import {
  type DecisionHost,
  type DecisionSession,
  decisionKeep,
  sessionFile,
  decisionsFolder,
  newDecisionLines,
  noteDecisions,
} from './hooks/decisions'
import type { BoardList, BoardResult, BoardTask } from './types'

const AT = Date.UTC(2026, 10, 29, 19, 30)
const SESSION: DecisionSession = {
  name: 'app',
  id: 'a1b2c3d4-0000-4000-8000-000000000001',
  cwd: '/work/app',
  transcript: '/home/someone/.claude/projects/app/a1b2.jsonl',
}
const FOLDER = '/state/handily-board/decisions'
const FILE = `${FOLDER}/${SESSION.id}.jsonl`

function decide(id: number, result?: Partial<BoardResult>): BoardTask {
  return {
    id,
    title: `Push tag v0.${String(id)}?`,
    status: 'pending',
    for: 'person',
    kind: 'decide',
    options: ['push', 'wait'],
    by: 'model',
    item: null,
    ...(result === undefined
      ? {}
      : { result: { verb: 'chose', text: 'push', at: AT, isSent: true, ...result } }),
  }
}

function listOf(...tasks: BoardTask[]): BoardList {
  return { tasks, nextId: tasks.length + 1 }
}

function memoryHost(
  env: Record<string, string>,
  files: Map<string, string>,
  logs: string[],
): DecisionHost {
  return {
    variable: (name) => Promise.resolve(env[name]),
    isWindows: () => Promise.resolve(false),
    session: () => Promise.resolve(SESSION),
    exists: (path) => Promise.resolve(files.has(path)),
    read: (path) => Promise.resolve(files.get(path) ?? ''),
    write: (path, text) => {
      files.set(path, text)
      return Promise.resolve()
    },
    log: (line) => {
      logs.push(line)
    },
  }
}

describe('decisions file', () => {
  test('a sent board pick of a decide task writes one line with every field of version 1', async () => {
    const files = new Map<string, string>()
    const host = memoryHost({ XDG_STATE_HOME: '/state' }, files, [])
    await noteDecisions(host, decisionKeep(), listOf(decide(1, {})))
    const lines = (files.get(FILE) ?? '').trimEnd().split('\n')
    expect(lines.length).toBe(1)
    expect(JSON.parse(lines[0] ?? '')).toEqual({
      v: 1,
      at: '2026-11-29T19:30:00.000Z',
      session: 'app',
      sessionId: SESSION.id,
      cwd: '/work/app',
      transcript: SESSION.transcript,
      task: { id: 1, title: 'Push tag v0.1?', options: ['push', 'wait'] },
      chose: { number: 1, text: 'push' },
      said: null,
      via: 'board',
    })
  })

  test('a task_close by Claude with the words of the person writes them as said and via chat', () => {
    const task = decide(2, {
      text: 'wait',
      by: 'claude',
      how: 'person_did',
      said: 'wait with it',
      isSent: true,
    })
    const [line] = newDecisionLines(listOf(task), SESSION, '')
    expect(line?.said).toBe('wait with it')
    expect(line?.via).toBe('chat')
    expect(line?.chose).toEqual({ number: 2, text: 'wait' })
  })

  test('an unsent board pick, an open task, a rejected task and a do task write nothing', () => {
    const doTask: BoardTask = { ...decide(5, {}), kind: 'do' }
    const list = listOf(
      decide(1, { isSent: false }),
      decide(2),
      decide(3, { verb: 'rejected', text: null }),
      doTask,
    )
    expect(newDecisionLines(list, SESSION, '')).toEqual([])
  })

  test('a second write of the same answer adds no second line', async () => {
    const files = new Map<string, string>()
    const host = memoryHost({ HOME: '/home/someone' }, files, [])
    const keep = decisionKeep()
    const path = `/home/someone/.local/state/handily-board/decisions/${SESSION.id}.jsonl`
    await noteDecisions(host, keep, listOf(decide(1, {})))
    await noteDecisions(host, keep, listOf(decide(1, {}), decide(2, { text: 'wait' })))
    const lines = (files.get(path) ?? '').trimEnd().split('\n')
    expect(lines.map((one) => (JSON.parse(one) as { task: { id: number } }).task.id)).toEqual([
      1, 2,
    ])
  })

  test('a relative folder writes nothing and logs the refusal', async () => {
    const files = new Map<string, string>()
    const logs: string[] = []
    await noteDecisions(
      memoryHost({ HANDILY_DECISIONS_DIR: 'state' }, files, logs),
      decisionKeep(),
      listOf(decide(1, {})),
    )
    expect(files.size).toBe(0)
    expect(logs).toEqual([
      'handily-board: no decisions file: HANDILY_DECISIONS_DIR is not an absolute path',
    ])
  })

  test('a write that fails is logged and does not throw', async () => {
    const logs: string[] = []
    const host: DecisionHost = {
      ...memoryHost({ XDG_STATE_HOME: '/state' }, new Map(), logs),
      write: () => Promise.reject(new Error('EACCES')),
    }
    await noteDecisions(host, decisionKeep(), listOf(decide(1, {})))
    expect(logs).toEqual(['handily-board: the decisions file was not written: Error: EACCES'])
  })

  test('the folder rule prefers HANDILY_DECISIONS_DIR, then LOCALAPPDATA on Windows', () => {
    expect(decisionsFolder({ decisionsDir: '/own/', stateHome: '/state' })).toEqual({
      folder: '/own',
    })
    expect(
      decisionsFolder({ localAppData: 'C:\\Users\\me\\AppData\\Local', isWindows: true }),
    ).toEqual({
      folder: 'C:\\Users\\me\\AppData\\Local/handily-board/decisions',
    })
    expect(sessionFile(FOLDER, '../x')).toBeUndefined()
  })
})

const readResults: Plugin = {
  name: 'read-results',
  register(on) {
    on('command.run', { command: 'read-results' }, async ($) => {
      const { value } = await $.state.get({ plugin: 'handily-board', key: 'list' })
      return { text: JSON.stringify(value?.tasks.map((task) => task.result?.at)) }
    })
  },
}

describe('When the person presses some seconds after the last draw, the board stores the time of the press', () => {
  const PRESSED_AFTER_MS = 7_000

  for (const surface of ['terminal', 'desktop'] as const) {
    test(
      `a decision, an answer and a rejection each hold the time of the press, on ${surface}`,
      { plugins: [fakeWorkitems, readResults] },
      async ($, on) => {
        const seen = world(on)
        on('session.id', () => ({ value: 'own' }))
        await startOn($, surface)
        await $.tool.call({
          tool: TOOL_ASSIGN,
          kind: 'decide',
          title: 'Which port?',
          options: ['1', '2'],
        })
        await $.tool.call({ tool: TOOL_ASSIGN, kind: 'answer', title: 'Which name?' })
        await $.tool.call({ tool: TOOL_ASSIGN, kind: 'do', title: 'Read the notes' })
        const ui = await mountTab($, surface, PANE, 'dock', 60)
        const pressedAt: number[] = []
        const pressLater = async (press: () => Promise<unknown>) => {
          await seen.clock.advance(PRESSED_AFTER_MS)
          pressedAt.push(seen.clock.now())
          await press()
          await seen.clock.settle()
        }
        await pressLater(() => ui.press({ key: 'for-pick:1:2' }))
        await pressLater(() => ui.input({ key: 'answer:2', text: 'staging' }))
        await ui.press({ key: 'for-reject:3' })
        await pressLater(() => ui.input({ key: 'reason:3', text: 'not now' }))
        await ui.unmount()
        const { text = '' } = await $.command.run({
          command: 'read-results',
          args: '',
          origin: { kind: 'sdk' },
          presentation: { isFullscreen: false, columns: 120 },
        })
        expect(JSON.parse(text)).toEqual([pressedAt[0], pressedAt[1], pressedAt[2]])
      },
    )
  }
})
