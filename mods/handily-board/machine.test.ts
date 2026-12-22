import type { ConfigRow, On, RenderPropsOf, RenderSurface } from 'claude-code'
import {
  describe,
  expect,
  mock,
  test,
  type Engine,
  type MockClock,
  type Mounted,
} from 'claude-code/testing'
import { isEnded, startOfStat } from './hooks/liveness'
import { refusalText } from './hooks/machine'
import { readAsk, readSession, sessionRow, storeSetting, type FiledSession } from './hooks/store'
import { AGENTS_ARGV } from './hooks/running'
import { NEEDS_ARGV, parseNeeds } from './hooks/steerly'
import { displayWidth } from './hooks/width'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const NOW = Date.parse('2026-11-19T16:00:00.000Z')
const ROOT = '/work/app'
const STORE = '/work/.orch'
const PLUGIN = 'handily-board'
const MACHINE = 'sessions'
const OWN_ID = 'dev'
const SURFACES = ['terminal', 'desktop'] as const
const WITH_STORE = { options: { store: STORE } }
const IN_ANSWER_WINDOW = { options: { store: STORE, answerWindow: 'orchestrator' } }
const OWN_PID = 4242
const SELF_START = 7

type FakeFile = { text: string; mtimeMs: number; size?: number }

type Needs = { stdout: string; exitCode: number } | { deny: string }

type World = {
  needs: Needs
  agents: string | undefined
  runs: (readonly string[])[]
  clock: MockClock
  files: Map<string, FakeFile>
  folders: Set<string>
  surfaces: RenderSurface[]
  panes: Set<string>
  shown: string | undefined
  procs: Map<number, number>
  hasProc: boolean
  listDenial: string | null
  lists: string[]
  reads: string[]
  logs: string[]
  fills: string[]
  isFillRefused: boolean
  submitted: string[]
}

function iso(at: number): string {
  return new Date(at).toISOString()
}

function statOf(pid: number, start: number): string {
  return `${String(pid)} (node (worker)) S ${'0 '.repeat(18)}${String(start)} 0 0`
}

type Fields = Record<string, unknown>

function sessionFile(id: string, agoMs: number, fields: Fields = {}): [string, FakeFile] {
  const body = { v: 1, id, platform: 'linux', updated_at: iso(NOW - agoMs), ...fields }
  return [`${STORE}/sessions/${id}.json`, { text: JSON.stringify(body), mtimeMs: NOW - agoMs }]
}

function askFile(record: string, agoMs: number, fields: Fields = {}): [string, FakeFile] {
  const body = { v: 1, record, opened_at: iso(NOW - agoMs), ...fields }
  return [`${STORE}/asks/${record}.json`, { text: JSON.stringify(body), mtimeMs: NOW - agoMs }]
}

function rawFile(path: string, text: string, size?: number): [string, FakeFile] {
  return [
    `${STORE}/${path}`,
    size === undefined ? { text, mtimeMs: NOW } : { text, mtimeMs: NOW, size },
  ]
}

const RELEASE_ASK = askFile('handily-s3yqhr', 6 * MINUTE, {
  question: 'Release handily-board 0.24.0?',
  options: 'go|not now',
})

const API_LOGIN = sessionFile('api-login', 2 * MINUTE, {
  name: 'api-login',
  project: 'api',
  vendor: 'claude',
  state: 'needs-you',
  state_at: iso(NOW - 2 * MINUTE),
  waiting_on: 'owner go for the 0.24.0 release',
})

const OLD_LANE = sessionFile('old-lane', 25 * MINUTE, {
  name: 'old-lane',
  project: 'handily',
  vendor: 'claude',
  state: 'working',
  now: 'runs npm run check',
  now_at: iso(NOW - 25 * MINUTE),
  pid: 501,
  pid_start: 900,
})

const DEV = sessionFile(OWN_ID, MINUTE, {
  name: 'dev',
  project: 'development',
  vendor: 'claude',
  state: 'working',
  now: 'builds the work overview',
  now_at: iso(NOW - MINUTE),
  next: 'rehearsal 7c after 16:20',
  pid: 502,
  pid_start: 910,
})

const LANE_B = sessionFile('lane-b', 4 * MINUTE, {
  name: 'lane-b',
  project: 'handily',
  vendor: 'codex',
  state: 'working',
  now: 'writes the store reader',
  now_at: iso(NOW - 4 * MINUTE),
})

const DOCS_PASS = sessionFile('docs-pass', 40 * MINUTE, {
  name: 'docs-pass',
  project: 'docs',
  vendor: 'claude',
  state: 'idle',
  now: 'reviewed the README',
  now_at: iso(NOW - 40 * MINUTE),
})

const SCOUT = sessionFile('scout', 3 * HOUR, {
  name: 'scout',
  project: 'app',
  vendor: 'claude',
  state: 'working',
})

const FULL_STORE = [RELEASE_ASK, API_LOGIN, OLD_LANE, DEV, LANE_B, DOCS_PASS, SCOUT]

const LIVE_PROCS: [number, number][] = [
  [501, 999],
  [502, 910],
]

type WorldOptions = {
  files?: readonly [string, FakeFile][]
  surfaces?: RenderSurface[]
  folders?: readonly string[]
  needs?: Needs
  agents?: string
}

function needsOf(sessions: readonly unknown[], problems: readonly string[] = []): Needs {
  return {
    stdout: JSON.stringify({ version: 1, sessions, notes: [], problems }),
    exitCode: 0,
  }
}

function needing(agoMs: number, fields: Fields = {}): Fields {
  return {
    state: 'waiting',
    tool: 'claude',
    id: 'wait-1',
    name: 'lane-c',
    folder: 'handily',
    text: 'input needed',
    since: (NOW - agoMs) / SECOND,
    ...fields,
  }
}

const BOARDS = '/home/person/.local/state/handily/boards'
const SNAPSHOT = '/home/person/.local/state/basicly/usage-snapshots/handily-board.json'

function expectBoardsOnly(seen: World): void {
  expect(seen.lists.filter((path) => path === BOARDS).length).toBeLessThanOrEqual(1)
  expect(seen.reads.filter((path) => !path.startsWith(`${BOARDS}/`))).toEqual([SNAPSHOT])
}

function storeLists(seen: World): string[] {
  return seen.lists.filter((path) => path !== BOARDS)
}

function world(on: On, options: WorldOptions = {}): World {
  const state: World = {
    needs: options.needs ?? needsOf([]),
    agents: options.agents,
    runs: [],
    clock: mock.clock(on, { now: NOW }),
    files: new Map(options.files ?? FULL_STORE),
    folders: new Set(options.folders ?? [`${STORE}/sessions`, `${STORE}/asks`]),
    surfaces: options.surfaces ?? ['terminal', 'desktop'],
    panes: new Set(),
    shown: undefined,
    procs: new Map(LIVE_PROCS),
    hasProc: true,
    listDenial: null,
    lists: [],
    reads: [],
    logs: [],
    fills: [],
    isFillRefused: false,
    submitted: [],
  }
  const store = new Map<string, unknown>()
  on('store.get', (_$, e) => ({ value: store.get(e.key) }))
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('store.delete', (_$, e) => {
    store.delete(e.key)
    return { value: undefined }
  })
  on('store.set', (_$, e) => {
    store.set(e.key, e.value)
    return { value: undefined }
  })
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: OWN_ID }))
  on('session.cwd', () => ({ value: ROOT }))
  on('session.info', () => ({ value: { transcriptPath: '', platform: 'linux' } }))
  on('session.surfaces', () => ({ value: state.surfaces }))
  on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/home/person' : undefined }))
  on('agent.list', () => ({ value: [] }))
  on('tool.register', (_$, e) => ({ value: { tool: `mcp__handily-board__${e.name}` } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('ui.open', (_$, e) => {
    state.panes.add(e.id)
    if (state.shown === undefined || e.focus === true) state.shown = e.id
    return { value: { isPlaced: true as const } }
  })
  on('ui.close', (_$, e) => {
    state.panes.delete(e.id)
    if (state.shown === e.id) state.shown = [...state.panes][0]
    return { value: undefined }
  })
  on('ui.panes', () => ({
    value: [...state.panes].map((id) => ({
      id,
      title: id,
      isShown: id === state.shown,
      isFocused: false,
      isPlaced: true,
    })),
  }))
  on('ui.log', (_$, e) => {
    state.logs.push(e.text)
    return { value: undefined }
  })
  on('fs.list', (_$, e) => {
    state.lists.push(e.path)
    if (state.listDenial !== null) return { deny: state.listDenial }
    const prefix = `${e.path}/`
    const entries = [...state.files]
      .filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
      .map(([path, one]) => ({
        name: path.slice(prefix.length),
        kind: 'file' as const,
        size: one.size ?? new TextEncoder().encode(one.text).length,
        mtimeMs: one.mtimeMs,
        isLink: false,
      }))
    if (entries.length === 0 && !state.folders.has(e.path)) {
      return { deny: `ENOENT: no such file or directory, scandir '${e.path}'` }
    }
    return { value: entries }
  })
  on('fs.read', (_$, e) => {
    state.reads.push(e.path)
    if (e.path === '/proc/self/stat') {
      return state.hasProc
        ? { value: statOf(OWN_PID, SELF_START) }
        : { deny: 'EACCES: permission denied' }
    }
    const pid = /^\/proc\/(\d+)\/stat$/.exec(e.path)?.[1]
    if (pid !== undefined) {
      const start = state.procs.get(Number(pid))
      return start === undefined
        ? { deny: `ENOENT: no such file or directory, open '${e.path}'` }
        : { value: statOf(Number(pid), start) }
    }
    const found = state.files.get(e.path)
    return found === undefined
      ? { deny: `ENOENT: no such file or directory, open '${e.path}'` }
      : { value: found.text }
  })
  on('process.run', (_$, e) => {
    state.runs.push(e.argv)
    if (e.argv[0] === 'claude' && state.agents !== undefined) {
      return {
        value: {
          stdout: state.agents,
          exitCode: 0,
          stderr: '',
          isStdoutTruncated: false,
          isStderrTruncated: false,
        },
      }
    }
    if ('deny' in state.needs) return { deny: state.needs.deny }
    return {
      value: { ...state.needs, stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
    }
  })
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  on('prompt.fill', (_$, e) => {
    if (state.isFillRefused) return { isFilled: false }
    state.fills.push(e.text)
    return { isFilled: true }
  })
  on('prompt.submit', (_$, e) => {
    state.submitted.push(e.text)
    return { text: e.text }
  })
  return state
}

async function board($: Engine, args: string): Promise<string> {
  const result = await $.command.run({
    command: 'board',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 120 },
  })
  return result.text ?? ''
}

type Placement = RenderPropsOf['Pane']['placement']

function paneProps(
  placement: Placement,
  bodyColumns: number,
  bodyRows = 80,
): RenderPropsOf['Pane'] {
  return {
    title: 'this machine',
    isFocused: false,
    bodyColumns,
    placement,
    scroll: { offset: 0, bodyRows },
    view: {},
  }
}

async function mountTab(
  $: Engine,
  surface: RenderSurface,
  placement: Placement,
  columns: number,
  bodyRows = 80,
) {
  return $.ui.mount({
    plugin: PLUGIN,
    surface,
    component: 'Pane',
    requestId: MACHINE,
    props: paneProps(placement, columns, bodyRows),
  })
}

type Drawn = { type: string; props: Record<string, unknown>; text: string; children: Drawn[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function drawnOf(value: unknown): Drawn | null {
  if (!isRecord(value) || typeof value.type !== 'string') return null
  const props = isRecord(value.props) ? value.props : {}
  const raw = Array.isArray(value.children) ? (value.children as unknown[]) : []
  const children = raw.map(drawnOf).filter((child) => child !== null)
  const own = raw.map((child) => (typeof child === 'string' ? child : '')).join('')
  const text =
    value.type === 'Button' && typeof props.label === 'string'
      ? `[ ${props.label} ]`
      : `${own}${children.map((child) => child.text).join('')}`
  return { type: value.type, props, text, children }
}

function numberProp(element: Drawn, name: string): number {
  const value = element.props[name]
  return typeof value === 'number' ? value : 0
}

function screenOf(element: Drawn): string[] {
  if (element.type === 'Text' || element.type === 'Button') return [element.text]
  const indent = numberProp(element, 'paddingLeft')
  const lines =
    element.props.flexDirection === 'row'
      ? [element.children.map((child) => child.text).join('')]
      : element.children.flatMap((child) => screenOf(child))
  return lines.map((line) => `${' '.repeat(indent)}${line}`)
}

async function screen(ui: { find: Mounted['find'] }, columns: number): Promise<string[]> {
  const root = drawnOf(await ui.find({ type: 'Box' }))
  if (root === null) throw new Error('the pane drew no Box')
  const lines = screenOf(root).map((line) => line.trimEnd())
  for (const line of lines) {
    expect(displayWidth(line) <= columns, `"${line}" is wider than ${String(columns)}`).toBe(true)
  }
  return lines
}

async function screenAt(
  $: Engine,
  surface: RenderSurface,
  placement: Placement,
  columns: number,
  bodyRows = 80,
): Promise<string[]> {
  const ui = await mountTab($, surface, placement, columns, bodyRows)
  const lines = await screen(ui, columns)
  await ui.unmount()
  return lines
}

async function showMachine($: Engine, seen: World): Promise<void> {
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  expect(await board($, 'machine')).toBe('Board opened: this machine.')
  const first = await mountTab($, 'terminal', 'dock', 41)
  await first.unmount()
  await seen.clock.settle()
}

async function shownAfterRead($: Engine, seen: World): Promise<void> {
  await showMachine($, seen)
  await seen.clock.advance(12 * SECOND)
}

function sessionListings(seen: World): number {
  return seen.lists.filter((path) => path === `${STORE}/sessions`).length
}

const RULE_41 = '─'.repeat(41)

function noUsage(columns: number): string[] {
  return ['Usage  ○ no reading yet', 'limits show after the first reply', '─'.repeat(columns)]
}

function withNoUsage(lines: readonly string[], columns: number): string[] {
  const at = lines.findIndex((line) => line.startsWith('Sessions'))
  if (at < 0) throw new Error('the expected lines hold no Sessions head')
  return [...lines.slice(0, at), ...noUsage(columns), ...lines.slice(at)]
}

function beforeUsage(lines: readonly string[], columns: number): string[] {
  const at = lines.findIndex((line) => line.startsWith('Usage'))
  expect(lines.slice(at, at + 3)).toEqual(noUsage(columns))
  expect(lines[at + 3]?.startsWith('Sessions')).toBe(true)
  return [...lines.slice(0, at), ...lines.slice(at + 3)]
}

const MOCK_41 = [
  'For you  ◆ 1 open',
  '◆ decide  handily-s3yqhr               6m',
  '  Release handily-board 0.24.0?',
  '  options: go | not now',
  '  answer in the Orchestrator window',
  'Sessions  6 · 1 needs you · 1 dead · 12s',
  '◆ api-login  needs you                 2m',
  '  api · claude',
  '  waits on: owner go for the 0.24.0 rele…',
  RULE_41,
  '■ old-lane  dead                      25m',
  '  handily · claude · process gone',
  '  ▸ runs npm run check · 25m old',
  RULE_41,
  '▶ dev  this  working                   1m',
  '  development · claude',
  '  ▸ builds the work overview',
  '  next: rehearsal 7c after 16:20',
  RULE_41,
  '▶ lane-b  working                      4m',
  '  handily · codex',
  '  ▸ writes the store reader',
  RULE_41,
  '○ docs-pass  quiet                    40m',
  '  docs · claude',
  '  ▸ reviewed the README · 40m old',
  RULE_41,
  '? scout  stale                         3h',
  '  app · claude · last write 3h ago',
]

const MOCK_76 = [
  'For you  ◆ 1 open',
  '◆ decide  handily-s3yqhr                                                  6m',
  '  Release handily-board 0.24.0?',
  '  options: go | not now',
  '  answer in the Orchestrator window',
  'Sessions  6 · 1 needs you · 1 dead · read 12s ago',
  '◆ api-login  needs you       api          waits on: owner go for the 0.…  2m',
  '■ old-lane   dead            handily      process gone · ▸ runs npm run… 25m',
  '▶ dev        this · working  development  ▸ builds the work overview      1m',
  '    next: rehearsal 7c after 16:20',
  '▶ lane-b     working         handily      ▸ writes the store reader · c…  4m',
  '○ docs-pass  quiet           docs         ▸ reviewed the README · 40m o… 40m',
  '? scout      stale           app          last write 3h ago               3h',
]

function expectAskOnce(lines: readonly string[], record: string): void {
  expect(lines.filter((line) => line.includes(record))).toHaveLength(1)
  const sessions = lines.findIndex((line) => line.startsWith('Sessions'))
  expect(sessions).toBeGreaterThan(lines.findIndex((line) => line.includes(record)))
}

const NO_SETTING_CRITERION =
  'When the store setting is unset, the this machine tab names the setting to set and shows no session and no ask.'

describe(NO_SETTING_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`with no store option the tab names the option and lists no folder, on ${surface}`, async ($, on) => {
      const seen = world(on)
      await showMachine($, seen)
      expect(await screenAt($, surface, 'dock', 41)).toEqual(
        withNoUsage(
          [
            'Sessions',
            'No store folder is set. Set the',
            'handily-board option store in /config to',
            'the folder that holds sessions/ and',
            'asks/.',
          ],
          41,
        ),
      )
      expect(storeLists(seen)).toEqual([])
      expect(seen.reads).toEqual([SNAPSHOT])
      expectBoardsOnly(seen)
    })
  }

  test(
    'a relative store path is named as not usable and nothing is read',
    { options: { store: 'work/.orch' } },
    async ($, on) => {
      const seen = world(on, { files: [...FULL_STORE, boardFile('resting-board', {})] })
      await showMachine($, seen)
      expect(await screenAt($, 'terminal', 'inline', 76)).toEqual(
        withNoUsage(
          [
            'Sessions',
            'The handily-board option store in /config is not usable: it is a relative',
            'path.',
            'Set it to the absolute path of the folder that holds sessions/ and asks/.',
          ],
          76,
        ),
      )
      expect(storeLists(seen)).toEqual([])
      expectBoardsOnly(seen)
    },
  )

  test('the store setting refuses a relative path, a control character, a line break, a long path and a value that is not a text', () => {
    expect(storeSetting(undefined, '/home/person')).toEqual({ kind: 'unset' })
    expect(storeSetting('  ', '/home/person')).toEqual({ kind: 'unset' })
    expect(storeSetting('work/.orch', '/home/person')).toEqual({
      kind: 'refused',
      reason: 'it is a relative path',
    })
    expect(storeSetting('/work/\u{7}orch', '/home/person')).toEqual({
      kind: 'refused',
      reason: 'it holds a control character or a line break',
    })
    expect(storeSetting('/work/\norch', '/home/person')).toEqual({
      kind: 'refused',
      reason: 'it holds a control character or a line break',
    })
    expect(storeSetting(`/${'a'.repeat(4096)}`, '/home/person')).toEqual({
      kind: 'refused',
      reason: 'it is longer than 4096 characters',
    })
    expect(storeSetting(42, '/home/person')).toEqual({
      kind: 'refused',
      reason: 'it is not a text',
    })
  })

  test('a leading ~/ expands from HOME, and with no HOME it is refused by name', () => {
    expect(storeSetting('~/work/.orch/', '/home/person/')).toEqual({
      kind: 'set',
      path: '/home/person/work/.orch',
      shown: '~/work/.orch/',
    })
    expect(storeSetting('~/work/.orch', undefined)).toEqual({
      kind: 'refused',
      reason: 'it starts with ~/ and HOME is not set',
    })
  })

  test(
    'a session with only the desktop surface says the store is read only in a terminal session and reads nothing',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        surfaces: ['desktop'],
        files: [...FULL_STORE, boardFile('resting-board', {})],
      })
      await showMachine($, seen)
      expect(await screenAt($, 'desktop', 'dock', 41)).toEqual(
        withNoUsage(['Sessions', 'The store is read only in a terminal', 'session.'], 41),
      )
      expect(storeLists(seen)).toEqual([])
      expectBoardsOnly(seen)
    },
  )
})

const LIST_CRITERION =
  'When the store folder holds session files and ask files, the tab lists open asks first and then every session with its derived state (dead, stale, needs you, working, quiet), its project, its now text with its age past 15 minutes, and its next text, with a refresh every 15 seconds while the tab is shown.'

describe(LIST_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`draws mock d41-full docked at 41 columns, on ${surface}`, WITH_STORE, async ($, on) => {
      const seen = world(on)
      await shownAfterRead($, seen)
      const lines = await screenAt($, surface, 'dock', 41)
      expect(lines).toEqual(withNoUsage(MOCK_41, 41))
      expectAskOnce(lines, 'handily-s3yqhr')
    })

    test(`draws mock i76-full inline at 76 columns, on ${surface}`, WITH_STORE, async ($, on) => {
      const seen = world(on)
      await shownAfterRead($, seen)
      const lines = await screenAt($, surface, 'inline', 76)
      expect(lines).toEqual(withNoUsage(MOCK_76, 76))
      expectAskOnce(lines, 'handily-s3yqhr')
    })
  }

  test('the widget placement draws the Sessions head alone', WITH_STORE, async ($, on) => {
    const seen = world(on)
    await shownAfterRead($, seen)
    expect(await screenAt($, 'terminal', 'widget', 76)).toEqual([
      'Sessions  6 · 2 need you · 1 dead · 12s',
    ])
  })

  test(
    'reads the store every 15 seconds while the tab is shown and never while it is hidden',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on)
      await showMachine($, seen)
      expect(sessionListings(seen)).toBe(1)
      await seen.clock.advance(15 * SECOND)
      expect(sessionListings(seen)).toBe(2)
      await seen.clock.advance(15 * SECOND)
      expect(sessionListings(seen)).toBe(3)
      expect(await board($, '')).toBe('Board opened: this session.')
      await seen.clock.advance(60 * SECOND)
      expect(sessionListings(seen)).toBe(3)
    },
  )

  test('each derived state follows its rule in order', () => {
    const now = NOW
    const base = (fields: Partial<FiledSession>): FiledSession => ({
      id: 'one',
      updatedAt: now - MINUTE,
      name: null,
      project: null,
      vendor: null,
      platform: 'linux',
      pid: null,
      pidStart: null,
      state: null,
      stateAt: null,
      now: null,
      nowAt: null,
      next: null,
      waitingOn: null,
      item: null,
      last: null,
      lastAt: null,
      lastOk: null,
      mtimeMs: now,
      isDead: false,
      ...fields,
    })
    const stateOf = (fields: Partial<FiledSession>) => sessionRow(base(fields), now, 'dev').state
    expect(stateOf({ isDead: true, state: 'needs-you', updatedAt: now - 3 * HOUR })).toBe('dead')
    expect(stateOf({ state: 'needs-you', updatedAt: now - 2 * HOUR })).toBe('stale')
    expect(stateOf({ state: 'working', updatedAt: now - 2 * HOUR + 1 })).toBe('quiet')
    expect(stateOf({ state: 'working', updatedAt: now + 6 * MINUTE })).toBe('stale')
    expect(sessionRow(base({ updatedAt: now + 6 * MINUTE }), now, 'dev').isClockAhead).toBe(true)
    expect(stateOf({ state: 'working', updatedAt: now + 4 * MINUTE })).toBe('working')
    expect(stateOf({ state: 'needs-you' })).toBe('needsYou')
    expect(stateOf({ state: 'working', updatedAt: now - 15 * MINUTE + 1 })).toBe('working')
    expect(stateOf({ state: 'working', updatedAt: now - 15 * MINUTE })).toBe('quiet')
    expect(stateOf({ state: 'idle' })).toBe('quiet')
    expect(stateOf({})).toBe('quiet')
    expect(sessionRow(base({ updatedAt: now + 4 * MINUTE }), now, 'dev').ageMs).toBe(0)
  })

  test(
    'a now text past 15 minutes shows its own age and a newer one shows none',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [
          sessionFile('fresh', MINUTE, {
            name: 'fresh',
            state: 'working',
            now: 'builds',
            now_at: iso(NOW - 14 * MINUTE),
          }),
          sessionFile('older', MINUTE, {
            name: 'older',
            state: 'working',
            now: 'reads',
            now_at: iso(NOW - 16 * MINUTE),
          }),
        ],
      })
      await shownAfterRead($, seen)
      const lines = await screenAt($, 'terminal', 'dock', 41)
      expect(lines).toContain('  ▸ builds')
      expect(lines).toContain('  ▸ reads · 16m old')
    },
  )

  test(
    'a stale session with a clock ahead says so instead of a last write age',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [sessionFile('ahead', -10 * MINUTE, { name: 'ahead', project: 'app' })],
      })
      await shownAfterRead($, seen)
      expect(await screenAt($, 'terminal', 'dock', 41)).toEqual(
        withNoUsage(
          ['Sessions  1 · 12s', '? ahead  stale                         0s', '  app · clock ahead'],
          41,
        ),
      )
    },
  )

  for (const surface of SURFACES) {
    test(
      `a session file with no name shows the first 8 characters of its session id as the row name on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            sessionFile('0f3c9a7e-5b21-4d8e-9c6f-2a1b3c4d5e6f', -10 * MINUTE, { project: 'app' }),
            sessionFile('7d1e2f3a-0000-4000-8000-000000000001', -10 * MINUTE, {
              name: ' ',
              project: 'app',
            }),
          ],
        })
        await shownAfterRead($, seen)
        const lines = await screenAt($, surface, 'dock', 41)
        expect(lines.filter((line) => line.startsWith('? '))).toEqual([
          '? 0f3c9a7e  stale                      0s',
          '? 7d1e2f3a  stale                      0s',
        ])
        expect(lines.join('\n')).not.toContain('0f3c9a7e-')
      },
    )
  }

  test(
    'a store folder that is missing names the folder and the option and retries in 15 seconds',
    { options: { store: '~/work/.orch' } },
    async ($, on) => {
      const seen = world(on, { files: [], folders: [] })
      await shownAfterRead($, seen)
      expect(await screenAt($, 'terminal', 'dock', 41)).toEqual(
        withNoUsage(
          [
            'Sessions',
            'The store folder is missing:',
            '~/work/.orch',
            'Check the option store in /config.',
            '  retry in 15s',
          ],
          41,
        ),
      )
      expect(await screenAt($, 'terminal', 'inline', 76)).toEqual(
        withNoUsage(
          [
            'Sessions',
            'The store folder is missing: ~/work/.orch',
            'Check the option store in /config.  retry in 15s',
          ],
          76,
        ),
      )
      expect(seen.lists).toContain('/home/person/work/.orch/sessions')
    },
  )

  test(
    'an empty store counts 0 and says that no session wrote and no ask is open',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, { files: [] })
      await shownAfterRead($, seen)
      expect(await screenAt($, 'terminal', 'dock', 41)).toEqual(
        withNoUsage(
          ['Sessions  0 · 12s', 'No session has written to the store.', 'No ask is open.'],
          41,
        ),
      )
      expect(await screenAt($, 'terminal', 'inline', 76)).toEqual(
        withNoUsage(
          ['Sessions  0 · read 12s ago', 'No session has written to the store. No ask is open.'],
          76,
        ),
      )
    },
  )

  test(
    'a list that fails keeps the last read with its age and draws its marks dim',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, { files: [API_LOGIN] })
      await showMachine($, seen)
      seen.listDenial = 'EACCES: permission denied'
      await seen.clock.advance(2 * MINUTE)
      const ui = await mountTab($, 'terminal', 'dock', 41)
      expect(await screen(ui, 41)).toEqual(
        withNoUsage(
          [
            'Sessions  1 · 2m',
            'The store was not read: permission',
            'denied. The debug log names the file.',
            '  retry in 15s',
            'Showing the read of 2m ago.',
            '◆ api-login  needs you                 4m',
            '  api · claude',
            '  waits on: owner go for the 0.24.0 rele…',
          ],
          41,
        ),
      )
      const head = drawnOf(await ui.find({ key: 'card:session:api-login:head' }))
      expect(head?.children[0]?.props.dimColor).toBe(true)
      expect(head?.children.map((part) => part.props.color)).not.toContain('warning')
      await ui.unmount()
      expect(seen.logs.some((line) => line.includes('EACCES'))).toBe(true)
    },
  )

  test('a first read that fails says that the store was not read', WITH_STORE, async ($, on) => {
    const seen = world(on)
    seen.listDenial = 'EACCES: permission denied'
    await shownAfterRead($, seen)
    expect(await screenAt($, 'terminal', 'dock', 41)).toEqual(
      withNoUsage(
        [
          'Sessions',
          'The store was not read: permission',
          'denied. The debug log names the file.',
          '  retry in 15s',
        ],
        41,
      ),
    )
  })

  test(
    'of 205 session files and 53 ask files the newest 200 and 50 are read and the rest are counted',
    WITH_STORE,
    async ($, on) => {
      const sessions = Array.from({ length: 205 }, (_, index) =>
        sessionFile(`s${String(index).padStart(3, '0')}`, 3 * HOUR + index * SECOND),
      )
      const asks = Array.from({ length: 53 }, (_, index) =>
        askFile(`handily-a${String(index).padStart(3, '0')}`, 2 * HOUR + index * SECOND, {
          closed_by: 'approved',
          closed_at: iso(NOW - 2 * HOUR),
        }),
      )
      const seen = world(on, { files: [...sessions, ...asks] })
      await shownAfterRead($, seen)
      const read = seen.reads.filter((path) => path.startsWith(STORE))
      expect(read.filter((path) => path.includes('/sessions/'))).toHaveLength(200)
      expect(read.filter((path) => path.includes('/asks/'))).toHaveLength(50)
      expect(read).not.toContain(`${STORE}/sessions/s204.json`)
      expect(read).toContain(`${STORE}/sessions/s000.json`)
      const lines = await screenAt($, 'terminal', 'dock', 41)
      expect(lines[3]).toBe('Sessions  200 · 12s')
      expect(beforeUsage(lines, 41).slice(-2)).toEqual([
        '5 files over the limit of 200 not read',
        '3 ask files over the limit of 50 not read',
      ])
    },
  )

  test(
    'an open ask counts, an ask open for 24 hours is an old ask that does not count, and a closed ask shows dim for 1 hour',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [
          askFile('handily-open1', 23 * HOUR, { question: 'Merge it?' }),
          askFile('handily-cd34', 2 * 24 * HOUR, { question: 'Merge the lane?' }),
          askFile('handily-s3yqhr', 2 * HOUR, {
            question: 'Release handily-board 0.24.0?',
            closed_by: 'approved',
            closed_at: iso(NOW - 3 * MINUTE),
          }),
          askFile('handily-ab12', 2 * HOUR, {
            question: 'Which region should the probe use?',
            closed_by: 'withdrawn',
            closed_at: iso(NOW - 40 * MINUTE),
          }),
          askFile('handily-gone1', 3 * HOUR, {
            question: 'Gone?',
            closed_by: 'approved',
            closed_at: iso(NOW - 61 * MINUTE),
          }),
        ],
      })
      await shownAfterRead($, seen)
      const ui = await mountTab($, 'terminal', 'inline', 76)
      const shown = await screen(ui, 76)
      expectAskOnce(shown, 'handily-open1')
      expect(shown).toEqual(
        withNoUsage(
          [
            'For you  ◆ 1 open',
            '◆ decide  handily-open1                                                  23h',
            '  Merge it?',
            '  answer in the Orchestrator window',
            'Sessions  0 · read 12s ago',
            '? old ask    handily-cd34    Merge the lane? (open, not counted)          2d',
            '✓ approved   handily-s3yqhr  Release handily-board 0.24.0?                3m',
            '○ withdrawn  handily-ab12    Which region should the probe use?          40m',
          ],
          76,
        ),
      )
      const approved = drawnOf(await ui.find({ key: 'card:ask:handily-s3yqhr:head' }))
      expect(approved?.children.map((part) => part.props.color ?? 'dim')).toEqual([
        'success',
        'success',
        'dim',
        'dim',
        'dim',
      ])
      await ui.unmount()
      await seen.clock.advance(21 * MINUTE)
      const later = (await screenAt($, 'terminal', 'inline', 76)).join('\n')
      expect(later).not.toContain('handily-ab12')
      expect(later).toContain('handily-s3yqhr')
    },
  )

  for (const surface of SURFACES) {
    test(
      `a control or bidi character from a file draws escaped, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            sessionFile('lane-a1', 4 * MINUTE, {
              name: 'lane\u{0}a1',
              project: 'handily',
              vendor: 'claude',
              state: 'working',
              now: 'Ship\u{2066} it\u{1b}[31m',
              now_at: iso(NOW - 4 * MINUTE),
            }),
          ],
        })
        await shownAfterRead($, seen)
        expect(await screenAt($, surface, 'dock', 41)).toEqual(
          withNoUsage(
            [
              'Sessions  1 · 12s',
              '▶ lane\\u0000a1  working                4m',
              '  handily · claude',
              '  ▸ Ship\\u2066 it\\u001b[31m',
            ],
            41,
          ),
        )
      },
    )
  }

  test(
    'a file with no v or another v is not read and names the version it reads',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [
          rawFile('sessions/old.json', JSON.stringify({ id: 'old', updated_at: iso(NOW) })),
          rawFile('sessions/new.json', JSON.stringify({ v: 2, id: 'new', updated_at: iso(NOW) })),
          DEV,
        ],
      })
      await shownAfterRead($, seen)
      const lines = await screenAt($, 'terminal', 'dock', 41)
      expect(lines[4]).toBe('▶ dev  this  working                   1m')
      expect(lines).toContain('  new.json: v is 2; this board reads v 1')
      expect(lines).toContain('  old.json: v is missing; this board rea…')
      expect(seen.logs).toContain(
        'handily-board: the store file sessions/old.json was not read: v is missing; this board reads v 1',
      )
    },
  )

  test('a refused optional field is dropped with a debug line and the row still shows', () => {
    const dropped: string[] = []
    const body = {
      v: 1,
      id: 'one',
      updated_at: '2026-11-19T15:00:00+01:00',
      name: 'n'.repeat(41),
      state: 'busy',
      unknown: 1,
    }
    const read = readSession('one.json', JSON.stringify(body), (key, why) => {
      dropped.push(`${key}: ${why}`)
    })
    expect(
      read.kind === 'read' ? [read.value.name, read.value.state, read.value.updatedAt] : null,
    ).toEqual([null, null, Date.parse('2026-11-19T14:00:00Z')])
    expect(dropped).toEqual([
      'name: it is not a text of at most 40 characters',
      'state: it is not working, needs-you or idle',
    ])
    const late = { v: 1, id: 'one', updated_at: 'yesterday' }
    expect(readSession('one.json', JSON.stringify(late), () => undefined)).toEqual({
      kind: 'refused',
      reason: 'updated_at is not an ISO 8601 time',
    })
  })
})

const DEAD_CRITERION =
  'When a session file names a pid and a pid start that no live process matches, the row shows dead; when /proc/self/stat cannot be read, no row is shown dead and the tab says that it has no process check.'

describe(DEAD_CRITERION, () => {
  test(
    'a pid that runs with another start and a pid with no /proc entry both draw dead, and a matching start keeps the written state',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [
          sessionFile('reused', MINUTE, {
            name: 'reused',
            state: 'working',
            pid: 501,
            pid_start: 900,
          }),
          sessionFile('gone', MINUTE, { name: 'gone', state: 'working', pid: 503, pid_start: 1 }),
          sessionFile('alive', MINUTE, {
            name: 'alive',
            state: 'working',
            pid: 502,
            pid_start: 910,
          }),
        ],
      })
      await shownAfterRead($, seen)
      expect(await screenAt($, 'terminal', 'inline', 76)).toEqual(
        withNoUsage(
          [
            'Sessions  3 · 2 dead · read 12s ago',
            '■ gone    dead     process gone                                           1m',
            '■ reused  dead     process gone                                           1m',
            '▶ alive   working                                                         1m',
          ],
          76,
        ),
      )
    },
  )

  test(
    'with no /proc/self/stat no row is dead and the tab says once that it has no process check',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [
          sessionFile('reused', MINUTE, {
            name: 'reused',
            state: 'working',
            pid: 501,
            pid_start: 900,
          }),
          sessionFile('gone', MINUTE, { name: 'gone', state: 'needs-you', pid: 503, pid_start: 1 }),
        ],
      })
      seen.hasProc = false
      await shownAfterRead($, seen)
      expect(await screenAt($, 'terminal', 'dock', 41)).toEqual(
        withNoUsage(
          [
            'Sessions  2 · 1 needs you · 12s',
            'No process check on this system; a',
            'session that ended shows as stale.',
            '◆ gone  needs you                      1m',
            RULE_41,
            '▶ reused  working                      1m',
          ],
          41,
        ),
      )
      expect(seen.reads.filter((path) => /^\/proc\/\d+/.test(path))).toEqual([])
    },
  )

  test(
    'a pid without pid_start, or a pid on another platform, is dropped with a debug line and never dead',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [
          sessionFile('half', MINUTE, { name: 'half', state: 'working', pid: 503 }),
          sessionFile('mac', MINUTE, {
            name: 'mac',
            state: 'working',
            platform: 'darwin',
            pid: 503,
            pid_start: 1,
          }),
        ],
      })
      await shownAfterRead($, seen)
      const lines = await screenAt($, 'terminal', 'dock', 41)
      expect(lines.join('\n')).not.toContain('dead')
      expect(seen.logs).toContain(
        'handily-board: the store file sessions/half.json drops pid and pid_start: they come together',
      )
      expect(seen.logs).toContain(
        'handily-board: the store file sessions/mac.json drops pid and pid_start: they count only on platform linux',
      )
    },
  )

  test('the start of a process is field 22 of its stat, read after the last parenthesis', () => {
    expect(startOfStat(statOf(12, 345))).toBe(345)
    expect(startOfStat('12 (a) b) S 1 2')).toBeNull()
    expect(startOfStat('no parenthesis')).toBeNull()
    expect(isEnded({ canCheck: false, starts: new Map([[1, { kind: 'gone' }]]) }, 1, 5)).toBe(false)
    expect(isEnded({ canCheck: true, starts: new Map([[1, { kind: 'unknown' }]]) }, 1, 5)).toBe(
      false,
    )
  })
})

const ANSWER_CRITERION =
  'When the board runs in the session whose store file name equals the answerWindow setting, a press on an ask option fills the prompt box with the record id and the option label and does not send it; in every other session the ask shows the options read only with the words answer in the Orchestrator window.'

const ORCHESTRATOR = sessionFile(OWN_ID, MINUTE, { name: 'orchestrator', state: 'working' })

describe(ANSWER_CRITERION, () => {
  for (const surface of SURFACES) {
    test(
      `in the answer window a press on an option fills the prompt box with the record and the label and sends nothing, on ${surface}`,
      IN_ANSWER_WINDOW,
      async ($, on) => {
        const seen = world(on, { files: [RELEASE_ASK, ORCHESTRATOR] })
        await shownAfterRead($, seen)
        const ui = await mountTab($, surface, 'dock', 41)
        expect((await screen(ui, 41)).slice(1, 6)).toEqual([
          '◆ decide  handily-s3yqhr               6m',
          '  Release handily-board 0.24.0?',
          '  [ go ]  [ not now ]',
          '  a press fills the prompt box with',
          '  "handily-s3yqhr: go"; Enter sends it',
        ])
        await ui.press({ key: 'machine:ask:handily-s3yqhr:0' })
        await seen.clock.settle()
        expect(seen.fills).toEqual(['handily-s3yqhr: go'])
        expect(seen.submitted).toEqual([])
        await ui.unmount()
        expect((await screenAt($, surface, 'dock', 41)).slice(3, 6)).toEqual([
          '  [ go ]  [ not now ]',
          '  in your prompt box, not sent:',
          '  handily-s3yqhr: go',
        ])
        const inline = await screenAt($, surface, 'inline', 76)
        expectAskOnce(inline, 'handily-s3yqhr: go')
        expect(inline.slice(1, 6)).toEqual([
          '◆ decide  handily-s3yqhr                                                  6m',
          '  Release handily-board 0.24.0?',
          '  [ go ]  [ not now ]',
          '  in your prompt box, not sent:',
          '  handily-s3yqhr: go',
        ])
      },
    )

    test(
      `in another session the options are read only with answer in the Orchestrator window, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, { files: [RELEASE_ASK, ORCHESTRATOR] })
        await shownAfterRead($, seen)
        const ui = await mountTab($, surface, 'dock', 41)
        expect((await screen(ui, 41)).slice(1, 5)).toEqual([
          '◆ decide  handily-s3yqhr               6m',
          '  Release handily-board 0.24.0?',
          '  options: go | not now',
          '  answer in the Orchestrator window',
        ])
        expect(await ui.find({ type: 'Button' })).toBeUndefined()
        await ui.unmount()
      },
    )
  }

  test(
    'an ask with no options fills the record and a colon for the person to finish',
    IN_ANSWER_WINDOW,
    async ($, on) => {
      const seen = world(on, {
        files: [
          askFile('handily-ab12', HOUR, { question: 'Which region should the probe use?' }),
          ORCHESTRATOR,
        ],
      })
      await shownAfterRead($, seen)
      const ui = await mountTab($, 'terminal', 'dock', 41)
      expect((await screen(ui, 41)).slice(1, 6)).toEqual([
        '◆ decide  handily-ab12                 1h',
        '  Which region should the probe use?',
        '  [ answer ]',
        '  a press fills "handily-ab12: " and you',
        '  type the rest',
      ])
      await ui.press({ key: 'machine:ask:handily-ab12:answer' })
      await seen.clock.settle()
      expect(seen.fills).toEqual(['handily-ab12: '])
      expect(seen.submitted).toEqual([])
      await ui.unmount()
    },
  )

  test('a refused fill names the reason and the text to type', IN_ANSWER_WINDOW, async ($, on) => {
    const seen = world(on, { files: [RELEASE_ASK, ORCHESTRATOR] })
    seen.isFillRefused = true
    await shownAfterRead($, seen)
    const ui = await mountTab($, 'terminal', 'dock', 41)
    await ui.press({ key: 'machine:ask:handily-s3yqhr:0' })
    await seen.clock.settle()
    await ui.unmount()
    expect((await screenAt($, 'terminal', 'dock', 41)).slice(3, 7)).toEqual([
      '  [ go ]  [ not now ]',
      '  ■ not filled: the prompt box did not',
      '  take it.',
      '  Type it: handily-s3yqhr: go',
    ])
    expect(seen.submitted).toEqual([])
  })

  test('a fill that no app answered says the text may still be in the prompt box', () => {
    expect(refusalText('unanswered')).toBe(
      'no app answered; the text may still be in the prompt box',
    )
  })

  test('an option label with a control or format character drops the options, and the ask still shows', () => {
    const dropped: string[] = []
    const read = readAsk(
      'handily-ab12.json',
      JSON.stringify({ v: 1, record: 'handily-ab12', options: 'go\u{202e}|no' }),
      (key) => {
        dropped.push(key)
      },
    )
    expect(read.kind === 'read' ? read.value.options : null).toEqual([])
    expect(dropped).toEqual(['options'])
  })
})

const BAD_FILE_CRITERION =
  'When a session file or an ask file is not JSON, is over 16 KiB, or has an id that differs from its file name, the tab names the file as not read and still shows every other file.'

describe(BAD_FILE_CRITERION, () => {
  for (const surface of SURFACES) {
    test(
      `a file that is not JSON, over 16 KiB or named apart from its id is named as not read and every other file shows, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            DEV,
            rawFile('sessions/a1b2c3d4.json', '{"v": 1,'),
            rawFile('sessions/e5f6a7b8.json', '{}', 17 * 1024),
            rawFile(
              'sessions/9c0d1e2f.json',
              JSON.stringify({ v: 1, id: 'other', updated_at: iso(NOW) }),
            ),
            rawFile('asks/handily-zz99.json', JSON.stringify({ v: 1, record: 'handily-zz98' })),
          ],
        })
        await shownAfterRead($, seen)
        expect(await screenAt($, surface, 'dock', 41)).toEqual(
          withNoUsage(
            [
              'Sessions  1 · 12s',
              '▶ dev  this  working                   1m',
              '  development · claude',
              '  ▸ builds the work overview',
              '  next: rehearsal 7c after 16:20',
              RULE_41,
              '■ 4 files not read; the debug log has',
              '  each reason',
              '  9c0d1e2f.json: id is not the file name',
              '  a1b2c3d4.json: not JSON',
              '  e5f6a7b8.json: over 16 KiB',
              '  handily-zz99.json: record is not the f…',
            ],
            41,
          ),
        )
        expect(beforeUsage(await screenAt($, surface, 'inline', 76), 76).at(-1)).toBe(
          '■ 4 files not read: 9c0d1e2f.json id is not the file name · a1b2c3d4.json n…',
        )
        expect(seen.reads).not.toContain(`${STORE}/sessions/e5f6a7b8.json`)
        expect(seen.logs).toContain(
          'handily-board: the store file sessions/a1b2c3d4.json was not read: not JSON',
        )
      },
    )
  }
})

describe(BAD_FILE_CRITERION, () => {
  for (const surface of SURFACES) {
    test(
      `a reason that quotes a value from the file draws its bidi character escaped, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [rawFile('sessions/bidi.json', JSON.stringify({ v: '\u{202e}abc', id: 'bidi' }))],
        })
        await shownAfterRead($, seen)
        expect(beforeUsage(await screenAt($, surface, 'dock', 41), 41).at(-1)).toBe(
          '  bidi.json: v is "\\u202eabc"; this boar…',
        )
        expect(beforeUsage(await screenAt($, surface, 'inline', 76), 76).at(-1)).toBe(
          '■ 1 file not read: bidi.json v is "\\u202eabc"; this board reads v 1',
        )
      },
    )
  }
})

const WIDTH_CRITERION =
  'When the tab is drawn at 120, 80 and 40 columns, no state word, mark, name or age is cut, and a fold never hides an ask, a needs you session or a dead session.'

const LONG_NAME = 'a-session-name-of-forty-characters-long1'

function wideStore(): [string, FakeFile][] {
  return [
    askFile('handily-s3yqhr', 6 * MINUTE, {
      question: 'Release handily-board 0.24.0?',
      options: 'go|not now',
    }),
    sessionFile('long-a', 2 * MINUTE, {
      name: LONG_NAME,
      project: 'p'.repeat(64),
      state: 'needs-you',
      waiting_on: 'w'.repeat(200),
    }),
    sessionFile('long-b', 25 * MINUTE, {
      name: `${LONG_NAME.slice(0, 39)}2`,
      project: 'handily',
      pid: 501,
      pid_start: 900,
      now: 'n'.repeat(200),
      now_at: iso(NOW - 25 * MINUTE),
    }),
    sessionFile('long-c', 3 * HOUR, {
      name: `${LONG_NAME.slice(0, 39)}3`,
      project: 'app',
      state: 'working',
    }),
  ]
}

const WHOLE_HEADS: readonly (readonly [string, readonly string[]])[] = [
  ['card:ask:handily-s3yqhr', ['◆', 'decide', 'handily-s3yqhr', '6m']],
  ['card:session:long-a', ['◆', LONG_NAME, 'needs you', '2m']],
  ['card:session:long-b', ['■', `${LONG_NAME.slice(0, 39)}2`, 'dead', '25m']],
  ['card:session:long-c', ['?', `${LONG_NAME.slice(0, 39)}3`, 'stale', '3h']],
]

async function headWords(ui: { find: Mounted['find'] }, key: string): Promise<string[]> {
  const card = drawnOf(await ui.find({ key }))
  if (card === null) throw new Error(`no card ${key}`)
  const heads = card.children.filter(
    (child) => typeof child.props.key === 'string' && child.props.key.startsWith(`${key}:head`),
  )
  const pieces = heads.flatMap((head) =>
    head.children.length === 0 ? [head.text] : head.children.map((part) => part.text),
  )
  return pieces.map((piece) => piece.trim()).filter((piece) => piece !== '')
}

function foldStore(): [string, FakeFile][] {
  const many = (lead: string, count: number, agoMs: number, fields: Fields) =>
    Array.from({ length: count }, (_, index) =>
      sessionFile(`${lead}${String(index).padStart(2, '0')}`, agoMs, {
        name: `${lead}${String(index)}`,
        ...fields,
      }),
    )
  return [
    RELEASE_ASK,
    API_LOGIN,
    sessionFile('lane-c7', 9 * MINUTE, { name: 'lane-c7', state: 'needs-you' }),
    OLD_LANE,
    sessionFile('lane-a3', 2 * HOUR - MINUTE, { name: 'lane-a3', pid: 503, pid_start: 1 }),
    DEV,
    ...many('q', 9, 40 * MINUTE, { state: 'idle' }),
    ...many('w', 4, 4 * MINUTE, { state: 'working' }),
    ...many('s', 45, 3 * HOUR, {}),
  ]
}

describe(WIDTH_CRITERION, () => {
  for (const surface of SURFACES) {
    for (const placement of ['dock', 'inline'] as const) {
      for (const columns of [120, 80, 40]) {
        test(
          `${placement} at ${String(columns)} columns no mark, name, state word or age is cut, on ${surface}`,
          WITH_STORE,
          async ($, on) => {
            const seen = world(on, { files: wideStore() })
            await shownAfterRead($, seen)
            const ui = await mountTab($, surface, placement, columns)
            await screen(ui, columns)
            for (const [key, words] of WHOLE_HEADS) {
              const drawn = (await headWords(ui, key)).join('')
              for (const word of words) expect(drawn, `${key} ${word}`).toContain(word)
            }
            await ui.unmount()
          },
        )
      }
    }
  }

  test(
    'the fold never hides an ask, a needs you or a dead session, and a press opens and closes it',
    WITH_STORE,
    async ($, on) => {
      const quiet = Array.from({ length: 9 }, (_, index) =>
        sessionFile(`q${String(index)}`, 40 * MINUTE, { name: `q${String(index)}`, state: 'idle' }),
      )
      const working = Array.from({ length: 4 }, (_, index) =>
        sessionFile(`w${String(index)}`, 4 * MINUTE, {
          name: `w${String(index)}`,
          state: 'working',
        }),
      )
      const stale = Array.from({ length: 45 }, (_, index) =>
        sessionFile(`s${String(index).padStart(2, '0')}`, 3 * HOUR, { name: `s${String(index)}` }),
      )
      const seen = world(on, {
        files: [
          RELEASE_ASK,
          API_LOGIN,
          sessionFile('lane-c7', 9 * MINUTE, { name: 'lane-c7', state: 'needs-you' }),
          OLD_LANE,
          sessionFile('lane-a3', 2 * HOUR - MINUTE, { name: 'lane-a3', pid: 503, pid_start: 1 }),
          DEV,
          ...quiet,
          ...working,
          ...stale,
        ],
      })
      await shownAfterRead($, seen)
      const ui = await mountTab($, 'terminal', 'inline', 76)
      const folded = await screen(ui, 76)
      expectAskOnce(folded, 'handily-s3yqhr')
      expect(folded.map((line) => line.slice(0, 24))).toEqual([
        'For you  ◆ 1 open',
        '◆ decide  handily-s3yqhr',
        '  Release handily-board ',
        '  options: go | not now',
        '  answer in the Orchestr',
        'Usage  ○ no reading yet',
        'limits show after the fi',
        '─'.repeat(24),
        'Sessions  63 · 2 need yo',
        '◆ api-login  needs you  ',
        '◆ lane-c7    needs you  ',
        '■ old-lane   dead       ',
        '■ lane-a3    dead       ',
        '▶ dev        this · work',
        '    next: rehearsal 7c a',
        '▶ w0         working    ',
        '[ +57 more · 3 working ·',
      ])
      expect(drawnOf(await ui.find({ key: 'machine:more' }))?.text).toBe(
        '[ +57 more · 3 working · 9 quiet · 45 stale ]',
      )
      await ui.press({ key: 'machine:more' })
      await ui.unmount()
      const open = await screenAt($, 'terminal', 'inline', 76)
      expect(beforeUsage(open, 76).at(-1)).toBe('[ hide 57 ]')
      expect(open.filter((line) => /^[▶○?◆■] /.test(line))).toHaveLength(64)
    },
  )

  for (const surface of SURFACES) {
    test(
      `docked at 41 columns the fold keeps every ask, needs you and dead card, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, { files: foldStore() })
        await shownAfterRead($, seen)
        const ui = await mountTab($, surface, 'dock', 41)
        const lines = await screen(ui, 41)
        expectAskOnce(lines, 'handily-s3yqhr')
        expect(lines.filter((line) => /^[▶○?◆■] /.test(line))).toEqual([
          '◆ decide  handily-s3yqhr               6m',
          '◆ api-login  needs you                 2m',
          '◆ lane-c7  needs you                   9m',
          '■ old-lane  dead                      25m',
          '■ lane-a3  dead                        1h',
          '▶ dev  this  working                   1m',
          '▶ w0  working                          4m',
        ])
        expect(beforeUsage(lines, 41).at(-1)).toBe('[ +57 · 3 working · 9 quiet · 45 stale ]')
        await ui.unmount()
      },
    )
  }
})

const NERD_OF_PLAIN: readonly (readonly [string, string])[] = [
  ['▶', '\u{EB2C}'],
  ['✓', '\u{EAB2}'],
  ['○', '\u{EBB5}'],
  ['■', '\u{EA87}'],
  ['◆', '\u{EAA2}'],
]

const NERD_ROW: ConfigRow = {
  key: 'handily.glyphs',
  label: 'Glyphs',
  kind: 'choice',
  value: 'nerd',
  options: ['plain', 'nerd'],
  provider: { plugin: 'handily@niksavis', tier: 'user' },
  isLocked: false,
}

function nerdSwapped(line: string): string {
  return NERD_OF_PLAIN.reduce((text, [plain, nerd]) => text.replaceAll(plain, nerd), line)
}

describe('With glyphs nerd the this machine tab swaps each signal mark one for one on the terminal, keeps the stale mark, and draws plain on the desktop', () => {
  for (const surface of SURFACES) {
    test(`the rows of mock d41-full at 41 columns on ${surface}`, WITH_STORE, async ($, on) => {
      const seen = world(on)
      on('config.list', () => ({ value: [NERD_ROW] }))
      await shownAfterRead($, seen)
      const drawn = await screenAt($, surface, 'dock', 41)
      const mock = withNoUsage(MOCK_41, 41)
      expect(drawn).toEqual(surface === 'terminal' ? mock.map(nerdSwapped) : mock)
      expect(drawn.map(displayWidth)).toEqual(mock.map(displayWidth))
    })
  }
})

describe('the current item, step and last result of each session', () => {
  test(
    'a session with item and last draws the record id, the step and a passed result with its age',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [
          sessionFile('lane', MINUTE, {
            name: 'lane',
            state: 'working',
            item: 'handily-1smtn2',
            now: 'board design',
            now_at: iso(NOW - MINUTE),
            last: 'reply-view 0.33.0 released',
            last_at: iso(NOW - 10 * MINUTE),
            last_ok: true,
          }),
        ],
      })
      await shownAfterRead($, seen)
      const lines = await screenAt($, 'terminal', 'dock', 46)
      expect(lines).toContain('  handily-1smtn2')
      expect(lines).toContain('  ▸ board design')
      expect(lines).toContain('  ✓ reply-view 0.33.0 released · 10m ago')
    },
  )

  test('a failed last result draws the failure mark', WITH_STORE, async ($, on) => {
    const seen = world(on, {
      files: [
        sessionFile('lane', MINUTE, {
          name: 'lane',
          state: 'working',
          last: 'CI landing refused',
          last_ok: false,
        }),
      ],
    })
    await shownAfterRead($, seen)
    expect(await screenAt($, 'terminal', 'dock', 46)).toContain('  ■ CI landing refused')
  })

  test(
    'with no item field the item is the first record id in the step, and with no last there is no result line',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        files: [
          sessionFile('lane', MINUTE, {
            name: 'lane',
            state: 'working',
            now: 'handily-ib002t hotfix build',
            now_at: iso(NOW - MINUTE),
          }),
        ],
      })
      await shownAfterRead($, seen)
      const lines = await screenAt($, 'terminal', 'dock', 46)
      expect(lines).toContain('  handily-ib002t')
      expect(lines.some((line) => /^ {2}[✓■·] /.test(line))).toBe(false)
    },
  )

  test(
    'a session dead for 2 hours or more folds into one line and a newer dead session stays',
    WITH_STORE,
    async ($, on) => {
      const gone = (id: string, agoMs: number) =>
        sessionFile(id, agoMs, { name: id, state: 'working', pid: 501, pid_start: 900 })
      const seen = world(on, {
        files: [gone('recent', 25 * MINUTE), gone('older', 3 * HOUR), gone('oldest', 30 * HOUR)],
      })
      await shownAfterRead($, seen)
      const lines = await screenAt($, 'terminal', 'dock', 46)
      expect(lines.some((line) => line.includes('recent'))).toBe(true)
      expect(lines.some((line) => line.includes('older'))).toBe(false)
      expect(lines).toContain('+2 dead for 2 hours or more')
    },
  )
})

describe('When STEER-IT reports a session that waits for the person, the this machine tab shows it as needs you', () => {
  for (const surface of SURFACES) {
    test(`with no store option the tab shows the waiting session and a Codex session that may wait, on ${surface}`, async ($, on) => {
      const seen = world(on, {
        needs: needsOf([
          needing(2 * MINUTE),
          needing(5 * MINUTE, {
            state: 'unknown',
            tool: 'codex',
            id: '',
            name: '',
            folder: '',
            text: '',
          }),
          needing(MINUTE, { state: 'idle', id: 'idle-1', name: 'resting' }),
        ]),
        files: [...FULL_STORE, boardFile('resting-board', {})],
      })
      await showMachine($, seen)
      expect(await screenAt($, surface, 'dock', 41)).toEqual(
        withNoUsage(
          [
            'Fix  ◆ 1 blocked',
            '◆ lane-c  waits  2m',
            '  input needed',
            '  [ 6: copy steer-it attach lane-c ]',
            'Sessions  2 · 1 needs you · 0s',
            '◆ lane-c  needs you                    2m',
            '  handily · claude',
            '  waits on: input needed',
            RULE_41,
            '? codex  may wait                      5m',
            '  codex',
          ],
          41,
        ),
      )
      expect(seen.runs).toEqual([['steer-it', 'needs', '--json'], AGENTS_ARGV])
      expect(storeLists(seen)).toEqual([])
      expectBoardsOnly(seen)
    })
  }

  test('a session with no known start time shows a question mark as its age', async ($, on) => {
    const seen = world(on, { needs: needsOf([needing(0, { since: null })]) })
    await showMachine($, seen)
    expect(await screenAt($, 'terminal', 'dock', 41)).toContain(
      '◆ lane-c  needs you                     ?',
    )
  })
})

describe('When a session changes between two reads, the machine tab judges it by STEER-IT and claude agents of the same read', () => {
  const idle = { sessionId: 'wait-1', name: 'lane-c', status: 'idle' }
  const asking = { ...idle, status: 'waiting', waitingFor: 'input needed' }
  const isNeeds = (argv: readonly string[]) => argv[0] === NEEDS_ARGV[0]

  async function atNextNeedsRead($: Engine, seen: World, surface: RenderSurface): Promise<string> {
    const before = seen.runs.filter(isNeeds).length
    for (let step = 0; step < 40; step += 1) {
      await seen.clock.advance(SECOND / 2)
      await seen.clock.settle()
      const lines = await screenAt($, surface, 'dock', 41)
      if (seen.runs.filter(isNeeds).length > before) return lines.join('\n')
    }
    throw new Error('STEER-IT was not read again')
  }

  for (const surface of SURFACES) {
    test(`a session that opens a dialog shows needs you at the read of STEER-IT that lists it, on ${surface}`, async ($, on) => {
      const seen = world(on, { agents: agentsOf([idle]), files: [] })
      await liveScreen($, seen, surface)
      seen.agents = agentsOf([asking])
      seen.needs = needsOf([needing(0)])
      expect(await atNextNeedsRead($, seen, surface)).toContain('◆ lane-c  needs you')
    })

    test(`a session that goes idle with no waitingFor text leaves needs you at the same read, on ${surface}`, async ($, on) => {
      const seen = world(on, {
        agents: agentsOf([asking]),
        needs: needsOf([needing(0)]),
        files: [],
      })
      expect((await liveScreen($, seen, surface)).join('\n')).toContain('◆ lane-c  needs you')
      seen.agents = agentsOf([idle])
      const shown = await atNextNeedsRead($, seen, surface)
      expect(shown).toContain('lane-c')
      expect(shown).not.toContain('needs you')
    })
  }
})

describe('When claude agents gives no list, the machine tab keeps its last list and says how old it is', () => {
  const idle = { sessionId: 'wait-1', name: 'lane-c', status: 'idle' }
  const busy = { sessionId: 'busy-1', name: 'lane-d', status: 'busy' }
  const note = /^claude agents: last list \d+s ago\.$/u

  async function afterOneMoreRead($: Engine, seen: World, surface: RenderSurface) {
    await seen.clock.advance(16 * SECOND)
    await seen.clock.settle()
    return screenAt($, surface, 'dock', 41)
  }

  for (const surface of SURFACES) {
    test(`the rows stay, an idle session stays idle, and the note goes at the next good read, on ${surface}`, async ($, on) => {
      const agents = agentsOf([idle, busy])
      const seen = world(on, { agents, needs: needsOf([needing(MINUTE)]), files: [] })
      expect((await liveScreen($, seen, surface)).some((line) => note.test(line))).toBe(false)
      seen.agents = ''
      const old = await afterOneMoreRead($, seen, surface)
      expect(old.some((line) => line.startsWith('▶ lane-d  working'))).toBe(true)
      expect(old.some((line) => line.startsWith('○ lane-c  idle'))).toBe(true)
      expect(old.join('\n')).not.toContain('needs you')
      expect(old.filter((line) => note.test(line))).toHaveLength(1)
      seen.agents = agents
      const good = await afterOneMoreRead($, seen, surface)
      expect(good.some((line) => note.test(line))).toBe(false)
    })

    test(`an answered session that STEER-IT lists as working leaves needs you, on ${surface}`, async ($, on) => {
      const asking = { ...idle, status: 'waiting', waitingFor: 'input needed' }
      const agents = agentsOf([asking])
      const seen = world(on, { agents, needs: needsOf([needing(MINUTE)]), files: [] })
      const before = await liveScreen($, seen, surface)
      expect(before.some((line) => line.startsWith('◆ lane-c  needs you'))).toBe(true)
      seen.agents = ''
      seen.needs = needsOf([needing(0, { state: 'working' })])
      const lines = await afterOneMoreRead($, seen, surface)
      expect(lines.some((line) => line.startsWith('▶ lane-c  working'))).toBe(true)
      expect(lines.join('\n')).not.toContain('needs you')
      expect(lines.join('\n')).not.toContain('blocked')
    })

    test(`a waiting session with no start time shows needs you, on ${surface}`, async ($, on) => {
      const seen = world(on, { agents: agentsOf([idle]), files: [] })
      await liveScreen($, seen, surface)
      seen.agents = ''
      seen.needs = needsOf([needing(0, { since: null })])
      const lines = await afterOneMoreRead($, seen, surface)
      expect(lines.some((line) => line.startsWith('◆ lane-c  needs you'))).toBe(true)
    })

    test(`a dialog that STEER-IT dates after the last list shows needs you, on ${surface}`, async ($, on) => {
      const seen = world(on, { agents: agentsOf([idle]), files: [] })
      await liveScreen($, seen, surface)
      seen.agents = ''
      seen.needs = needsOf([needing(0, { since: seen.clock.now() / SECOND })])
      const lines = await afterOneMoreRead($, seen, surface)
      expect(lines.some((line) => line.startsWith('◆ lane-c  needs you'))).toBe(true)
    })
  }
})

describe('When a session is in the store and in the STEER-IT report, the tab shows it once', () => {
  test(
    'a waiting state of STEER-IT wins over working, and an idle one changes nothing',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, {
        needs: needsOf([
          needing(MINUTE, { id: 'lane-b', name: 'other name' }),
          needing(MINUTE, { id: 'docs-pass', state: 'idle' }),
        ]),
      })
      await showMachine($, seen)
      const drawn = await screenAt($, 'terminal', 'dock', 41)
      expectAskOnce(drawn, 'handily-s3yqhr')
      const lines = drawn.slice(drawn.findIndex((line) => line.startsWith('Sessions')))
      expect(lines[0]).toBe('Sessions  6 · 2 need you · 1 dead · 0s')
      expect(lines.filter((line) => line.includes('lane-b'))).toEqual([
        '◆ lane-b  needs you                    1m',
      ])
      expect(lines).toContain('  waits on: input needed')
      expect(lines).toContain('○ docs-pass  quiet                    40m')
      expect(lines.join('\n')).not.toContain('other name')
    },
  )
})

describe('When STEER-IT is missing or too old, the tab shows its store rows as before and names the problem in one line', () => {
  test('a missing STEER-IT adds one line under the store rows', WITH_STORE, async ($, on) => {
    const seen = world(on, {
      needs: { deny: 'ENOENT: Executable not found in $PATH: "steer-it"' },
    })
    await shownAfterRead($, seen)
    expect(await screenAt($, 'terminal', 'dock', 41)).toEqual(
      withNoUsage([...MOCK_41, 'No steer-it command. Install STEER-IT.'], 41),
    )
  })

  test(
    'a STEER-IT with no --json adds one line under the store rows',
    WITH_STORE,
    async ($, on) => {
      const seen = world(on, { needs: { stdout: '', exitCode: 2 } })
      await shownAfterRead($, seen)
      expect(await screenAt($, 'terminal', 'dock', 41)).toEqual(
        withNoUsage([...MOCK_41, 'STEER-IT is too old for this board.'], 41),
      )
    },
  )

  test('a tool that STEER-IT could not read is named in one line', WITH_STORE, async ($, on) => {
    const seen = world(on, { needs: needsOf([], ['codex: no session folder.']) })
    await shownAfterRead($, seen)
    expect(await screenAt($, 'terminal', 'dock', 41)).toEqual(
      withNoUsage([...MOCK_41, 'STEER-IT: codex: no session folder.'], 41),
    )
  })
})

describe('When the STEER-IT output has a wrong version, a wrong type or a control character, the board refuses or escapes it', () => {
  test('another version or no JSON is refused, and a session with a wrong type is skipped', () => {
    const lines: string[] = []
    const debug = (line: string) => {
      lines.push(line)
    }
    expect(parseNeeds('{"version":2,"sessions":[]}', debug)).toEqual({ kind: 'failed' })
    expect(parseNeeds('no json', debug)).toEqual({ kind: 'failed' })
    const mixed = JSON.stringify({
      version: 1,
      sessions: [needing(0), needing(0, { since: '3' }), needing(0, { tool: 'other' }), 7],
      problems: [],
    })
    const read = parseNeeds(mixed, debug)
    expect(read.kind === 'read' && read.sessions.map((one) => one.id)).toEqual(['wait-1'])
    expect(lines).toHaveLength(3)
  })

  test('a control character in a name is drawn as an escape', async ($, on) => {
    const seen = world(on, { needs: needsOf([needing(0, { name: 'a\u{1b}[2J' })]) })
    await showMachine($, seen)
    const drawn = (await screenAt($, 'terminal', 'dock', 41)).join('\n')
    expect(drawn).not.toContain('\u{1b}')
    expect(drawn).toContain('[2J')
  })
})

function boardFile(id: string, fields: Fields): [string, FakeFile] {
  const body = {
    format: 'handily.board',
    writer: 'handily-board',
    v: 1,
    session: id,
    name: id,
    updated_at: NOW,
    doing: null,
    for_person: [],
    ...fields,
  }
  return [`${BOARDS}/${id}.json`, { text: JSON.stringify(body), mtimeMs: NOW }]
}

function agentsOf(entries: readonly Fields[]): string {
  return JSON.stringify(
    entries.map((entry, index) => ({ pid: 9000 + index, kind: 'interactive', ...entry })),
  )
}

async function liveScreen($: Engine, seen: World, surface: RenderSurface): Promise<string[]> {
  await shownAfterRead($, seen)
  await screenAt($, surface, 'dock', 41)
  await seen.clock.advance(2 * SECOND)
  await seen.clock.settle()
  return screenAt($, surface, 'dock', 41)
}

describe('When the store, claude agents and the shared board files list one session, the Sessions block shows one row with the strongest state word', () => {
  for (const surface of SURFACES) {
    test(
      `an id in all three sources gives one row, waiting wins over working and quiet, and a new id adds a row, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            ...FULL_STORE,
            boardFile('docs-pass', { state: 'waiting', waits_on: 'gh run watch 18842' }),
          ],
          agents: agentsOf([
            { sessionId: 'docs-pass', name: 'docs-pass', status: 'busy' },
            { sessionId: 'f00dfeed-1234', name: 'f00dfeed-1234', status: 'idle' },
          ]),
        })
        const lines = await liveScreen($, seen, surface)
        expect(lines.slice(lines.findIndex((line) => line.startsWith('Sessions')) - 3)).toEqual(
          withNoUsage(
            [
              'Sessions  7 · 1 needs you · 1 dead · 14s',
              '◆ api-login  needs you                 2m',
              '  api · claude',
              '  waits on: owner go for the 0.24.0 rele…',
              '─────────────────────────────────────────',
              '■ old-lane  dead                      25m',
              '  handily · claude · process gone',
              '  ▸ runs npm run check · 25m old',
              '─────────────────────────────────────────',
              '◷ docs-pass  waiting                  14s',
              '  docs · claude',
              '  on: gh run watch 18842',
              '  ▸ reviewed the README · 40m old',
              '─────────────────────────────────────────',
              '▶ dev  this  working                   1m',
              '  development · claude',
              '  ▸ builds the work overview',
              '  next: rehearsal 7c after 16:20',
              '─────────────────────────────────────────',
              '▶ lane-b  working                      4m',
              '  handily · codex',
              '  ▸ writes the store reader',
              '─────────────────────────────────────────',
              '○ f00dfeed  idle                        ?',
              '  claude',
              '─────────────────────────────────────────',
              '? scout  stale                         3h',
              '  app · claude · last write 3h ago',
            ],
            41,
          ),
        )
      },
    )
  }

  for (const surface of SURFACES) {
    test(
      `waiting and idle rows fold into the button and needs you, dead and this session stay, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            ...foldStore(),
            boardFile('w01', { state: 'waiting', waits_on: 'gh run watch 18842' }),
            boardFile('w02', { state: 'waiting', waits_on: 'npm test' }),
          ],
          agents: agentsOf([
            { sessionId: 'idle-one', name: 'idle-one', status: 'idle' },
            { sessionId: 'idle-two', name: 'idle-two', status: 'idle' },
          ]),
        })
        const lines = await liveScreen($, seen, surface)
        expect(lines.filter((line) => /^[▶○?◆■◷] /.test(line))).toEqual([
          '◆ decide  handily-s3yqhr               6m',
          '◆ api-login  needs you                 2m',
          '◆ lane-c7  needs you                   9m',
          '■ old-lane  dead                      25m',
          '■ lane-a3  dead                        1h',
          '◷ w1  waiting                         14s',
          '▶ dev  this  working                   1m',
        ])
        const ui = await mountTab($, surface, 'inline', 120)
        expect(drawnOf(await ui.find({ key: 'machine:more' }))?.text).toBe(
          '[ +59 more · 1 waiting · 2 working · 9 quiet · 2 idle · 45 stale ]',
        )
        await ui.unmount()
      },
    )
  }
})

describe('When claude agents, read whole, does not list a working claude store session on two reads in a row, the Sessions block shows it as unsure', () => {
  for (const surface of SURFACES) {
    test(
      `a working claude session missing from two whole reads shows unsure with both words, and codex and this session stay working, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            ...FULL_STORE,
            sessionFile('api-9', 2 * MINUTE, { name: 'api-9', state: 'working', vendor: 'claude' }),
          ],
          agents: agentsOf([{ sessionId: 'f00dfeed-1234', name: 'f00dfeed-1234', status: 'idle' }]),
        })
        const once = await liveScreen($, seen, surface)
        expect(once.filter((line) => line.includes('api-9'))).toEqual([
          '▶ api-9  working                       2m',
        ])
        await seen.clock.advance(16 * SECOND)
        await seen.clock.settle()
        const twice = await liveScreen($, seen, surface)
        const at = twice.findIndex((line) => line.includes('api-9'))
        expect(twice.slice(at, at + 3)).toEqual([
          '? api-9  unsure                        2m',
          '  claude',
          '  store: working · not in claude agents',
        ])
        expect(twice.filter((line) => /^. (lane-b|dev) /.test(line))).toEqual([
          '▶ dev  this  working                   1m',
          '▶ lane-b  working                      4m',
        ])
      },
    )
  }
})

const NOW_S = NOW / SECOND
const HOUR_S = 3600

function snapshotFile(
  fiveHour: Record<string, unknown>,
  sevenDay: Record<string, unknown>,
): [string, { text: string; mtimeMs: number }] {
  const text = JSON.stringify({
    format: 'basicly.usage-snapshot',
    version: 1,
    writer: 'handily-board',
    written_at: NOW_S,
    windows: { five_hour: fiveHour, seven_day: sevenDay },
  })
  return [SNAPSHOT, { text, mtimeMs: NOW }]
}

const WEEK = {
  used_percentage: 31,
  resets_at: NOW_S + 3 * 24 * HOUR_S + 600,
  read_at: NOW_S - 60,
  readings: [[NOW_S - 60, 31]],
}

function usageLines(lines: readonly string[]): string[] {
  const at = lines.findIndex((line) => line.startsWith('Usage'))
  if (at < 0) return []
  const end = lines.findIndex((line, index) => index > at && line.startsWith('─'))
  return lines.slice(at, end < 0 ? undefined : end)
}

function withoutUsage(lines: readonly string[]): string[] {
  const at = lines.findIndex((line) => line.startsWith('Usage'))
  if (at < 0) throw new Error('the lines hold no Usage head')
  return [...lines.slice(0, at), ...lines.slice(at + usageLines(lines).length)]
}

describe('When the usage snapshot file holds readings of the last 30 minutes, the Usage block shows the 5h and 7d used percent, burn and projection with the reading age', () => {
  for (const surface of SURFACES) {
    test(
      `a fresh reading shows both windows with burn and the projection at reset, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            ...FULL_STORE,
            snapshotFile(
              {
                used_percentage: 62,
                resets_at: NOW_S + 2 * HOUR_S + 600,
                read_at: NOW_S - 60,
                readings: [
                  [NOW_S - 30 * 60, 56],
                  [NOW_S - 60, 62],
                ],
              },
              WEEK,
            ),
          ],
        })
        expect(usageLines(await liveScreen($, seen, surface))).toEqual([
          'Usage  ○ 5h slow · reading 1m old',
          '5h 62% · +12%/h · 11% unused at reset 2h',
          '7d 31% · +0.3%/h · ~54% at reset 3d',
        ])
      },
    )

    test(
      `a window that fills before its reset shows the time to full, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            ...FULL_STORE,
            snapshotFile(
              {
                used_percentage: 80,
                resets_at: NOW_S + 2 * HOUR_S + 600,
                read_at: NOW_S - 60,
                readings: [
                  [NOW_S - 30 * 60 - 60, 68],
                  [NOW_S - 60, 80],
                ],
              },
              WEEK,
            ),
          ],
        })
        expect(usageLines(await liveScreen($, seen, surface))).toEqual([
          'Usage  ◆ 5h too fast · full ~50m',
          '5h 80% · +24%/h · waits 1h',
          '7d 31% · +0.3%/h · ~54% at reset 3d',
        ])
      },
    )

    test(
      `a reading over 30 minutes old shows its age, no projection and the last numbers, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const old = NOW_S - 31 * 60
        const seen = world(on, {
          files: [
            ...FULL_STORE,
            snapshotFile(
              {
                used_percentage: 62,
                resets_at: NOW_S + 2 * HOUR_S,
                read_at: old,
                readings: [[old, 62]],
              },
              { ...WEEK, read_at: old, readings: [[old, 31]] },
            ),
          ],
        })
        expect(usageLines(await liveScreen($, seen, surface))).toEqual([
          'Usage  ○ reading 31m old · no verdict',
          `5h 62% · 7d 31% at ${localClock((NOW_S - 31 * 60) * SECOND)}`,
        ])
      },
    )

    test(`no snapshot file says no reading yet, on ${surface}`, WITH_STORE, async ($, on) => {
      const seen = world(on)
      expect(usageLines(await liveScreen($, seen, surface))).toEqual([
        'Usage  ○ no reading yet',
        'limits show after the first reply',
      ])
    })

    test(
      `the snapshot file is read at most once in 15 seconds while the tab draws, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on)
        const snapshotReads = () => seen.reads.filter((path) => path === SNAPSHOT).length
        await screenAt($, surface, 'dock', 41)
        await seen.clock.settle()
        expect(snapshotReads()).toBe(1)
        await seen.clock.advance(10 * SECOND)
        await seen.clock.settle()
        await screenAt($, surface, 'dock', 41)
        await seen.clock.settle()
        expect(snapshotReads()).toBe(1)
        await seen.clock.advance(6 * SECOND)
        await seen.clock.settle()
        await screenAt($, surface, 'dock', 41)
        await seen.clock.settle()
        expect(snapshotReads()).toBe(2)
      },
    )
  }
})

function localClock(ms: number): string {
  const date = new Date(ms)
  const two = (value: number) => String(value).padStart(2, '0')
  return `${two(date.getHours())}:${two(date.getMinutes())}`
}

const ON_TRACK = {
  used_percentage: 70,
  resets_at: NOW_S + 2 * HOUR_S + 600,
  read_at: NOW_S - 60,
  readings: [
    [NOW_S - 30 * 60, 64],
    [NOW_S - 60, 70],
  ],
}

describe('When the newest reading of the usage snapshot file is under 30 minutes old, the Usage head shows the verdict of the 5-hour window', () => {
  for (const surface of SURFACES) {
    test(
      `a projection of 90 to 100 percent reads on track, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, { files: [...FULL_STORE, snapshotFile(ON_TRACK, WEEK)] })
        expect(usageLines(await liveScreen($, seen, surface))).toEqual([
          'Usage  ✓ 5h on track · reading 1m old',
          '5h 70% · +12%/h · ~97% at reset 2h',
          '7d 31% · +0.3%/h · ~54% at reset 3d',
        ])
      },
    )

    test(
      `a window with no rate yet reads no pace yet and shows no burn, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            ...FULL_STORE,
            snapshotFile(
              {
                used_percentage: 5,
                resets_at: NOW_S + 5 * HOUR_S - 10 * 60,
                read_at: NOW_S - 60,
                readings: [
                  [NOW_S - 9 * 60, 3],
                  [NOW_S - 60, 5],
                ],
              },
              WEEK,
            ),
          ],
        })
        expect(usageLines(await liveScreen($, seen, surface))).toEqual([
          'Usage  ○ 5h no pace yet · reading 1m old',
          '5h 5% · reset in 4h',
          '7d 31% · +0.3%/h · ~54% at reset 3d',
        ])
      },
    )

    test(
      `a 7d window that fills before its reset joins the head, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const week = {
          used_percentage: 80,
          resets_at: NOW_S + 3 * 24 * HOUR_S + 600,
          read_at: NOW_S - 60,
          readings: [[NOW_S - 60, 80]],
        }
        const seen = world(on, { files: [...FULL_STORE, snapshotFile(ON_TRACK, week)] })
        expect(usageLines(await liveScreen($, seen, surface))).toEqual([
          'Usage  ◆ 5h on track · 7d too fast · 1m',
          '5h 70% · +12%/h · ~97% at reset 2h',
          '7d 80% · +0.8%/h · full ~23h',
        ])
      },
    )
  }
})

describe('When the this machine tab does not fit its pane, the Usage rows of the 5h and 7d windows fold into one expander', () => {
  for (const surface of SURFACES) {
    test(
      `a short pane folds the two rows into one button that opens and hides them, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, { files: [...FULL_STORE, snapshotFile(ON_TRACK, WEEK)] })
        await liveScreen($, seen, surface)
        const roomy = await screenAt($, surface, 'dock', 41)
        const short = roomy.length - 1
        const lines = await screenAt($, surface, 'dock', 41, short)
        expect(lines).toHaveLength(short)
        expect(withoutUsage(lines)).toEqual(withoutUsage(roomy))
        expect(usageLines(lines)).toEqual([
          'Usage  ✓ 5h on track · reading 1m old',
          '[ 5h 70% · 7d 31% ]',
        ])
        const ui = await mountTab($, surface, 'dock', 41, short)
        await ui.press({ key: 'usage:more' })
        await ui.unmount()
        await seen.clock.settle()
        const open = await screenAt($, surface, 'dock', 41, short)
        expect(usageLines(open)).toEqual([
          'Usage  ✓ 5h on track · reading 1m old',
          '5h 70% · +12%/h · ~97% at reset 2h',
          '7d 31% · +0.3%/h · ~54% at reset 3d',
          '[ hide ]',
        ])
        const again = await mountTab($, surface, 'dock', 41, short)
        await again.press({ key: 'usage:more' })
        await again.unmount()
        await seen.clock.settle()
        const shut = await screenAt($, surface, 'dock', 41, short)
        expect(usageLines(shut)).toEqual([
          'Usage  ✓ 5h on track · reading 1m old',
          '[ 5h 70% · 7d 31% ]',
        ])
      },
    )

    test(
      `a pane with room keeps both rows and draws no fold button, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, { files: [...FULL_STORE, snapshotFile(ON_TRACK, WEEK)] })
        await liveScreen($, seen, surface)
        const ui = await mountTab($, surface, 'dock', 41)
        const lines = await screen(ui, 41)
        expect(await ui.find({ key: 'usage:more' })).toBeUndefined()
        await ui.unmount()
        expect(usageLines(lines)).toEqual([
          'Usage  ✓ 5h on track · reading 1m old',
          '5h 70% · +12%/h · ~97% at reset 2h',
          '7d 31% · +0.3%/h · ~54% at reset 3d',
        ])
      },
    )

    test(
      `a tab that is still too tall after the fold says how many rows do not fit, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, { files: [...FULL_STORE, snapshotFile(ON_TRACK, WEEK)] })
        await liveScreen($, seen, surface)
        const roomy = await screenAt($, surface, 'dock', 41)
        const folded = await screenAt($, surface, 'dock', 41, roomy.length - 1)
        const tiny = await screenAt($, surface, 'dock', 41, 5)
        expect(tiny[0]).toBe(`${String(folded.length + 1 - 5)} rows do not fit`)
        expect(tiny.slice(1)).toEqual(folded)
      },
    )

    test(
      `an inline tab draws the Usage block in one row, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, { files: [...FULL_STORE, snapshotFile(ON_TRACK, WEEK)] })
        await liveScreen($, seen, surface)
        const lines = await screenAt($, surface, 'inline', 100)
        expect(lines.filter((line) => line.startsWith('Usage'))).toEqual([
          'Usage  ✓ 5h on track · 5h 70% +12%/h ~97% · 7d 31% +0.3%/h ~54% · 1m',
        ])
        expect(lines.filter((line) => line.startsWith('5h '))).toEqual([])
      },
    )
  }
})

function liveFailures(name: string): [string, FakeFile] {
  const passedAgain = Array.from({ length: 9 }, (_, index) => ({
    kind: 'tests',
    at: NOW - (index + 2) * MINUTE,
    passed_at: NOW - (index + 1) * MINUTE,
  }))
  return boardFile(`${name}-id`, {
    name,
    state: 'idle',
    failures: [{ kind: 'tests', at: NOW - 20 * MINUTE, passed_at: null }, ...passedAgain],
  })
}

function needsYouCard(name: string): [string, FakeFile] {
  return sessionFile(name, 5 * MINUTE, {
    name,
    state: 'needs-you',
    waits_on: 'owner go for the push',
  })
}

describe('When the this machine tab is drawn at 120 columns and 46 body rows with 30 failures over 3 boards, 10 sessions that need you, the 7 store files and a usage snapshot, the tab does not fit and the Usage head and its rows are in rows 1 to 46', () => {
  for (const surface of SURFACES) {
    test(
      `the Usage block comes before the Sessions head, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, {
          files: [
            ...FULL_STORE,
            ...['lane-f1', 'lane-f2', 'lane-f3'].map(liveFailures),
            ...['nu-a', 'nu-b', 'nu-c', 'nu-d', 'nu-e', 'nu-f', 'nu-g', 'nu-h', 'nu-i', 'nu-j'].map(
              needsYouCard,
            ),
            snapshotFile(ON_TRACK, WEEK),
          ],
        })
        await liveScreen($, seen, surface)
        const lines = await screenAt($, surface, 'dock', 120, 46)
        expect(lines[0]).toMatch(/^\d+ rows do not fit$/)
        expect(lines[1]).toBe('Fix  ■ 3 failed · ✓ 27 passed again')
        const usage = lines.findIndex((line) => line.startsWith('Usage'))
        const sessions = lines.findIndex((line) => line.startsWith('Sessions'))
        expect(usage).toBeGreaterThan(0)
        expect(lines.slice(usage, usage + 3)).toEqual([
          'Usage  ✓ 5h on track · reading 1m old',
          '[ 5h 70% · 7d 31% ]',
          '─'.repeat(120),
        ])
        expect(usage + 1).toBeLessThan(46)
        expect(sessions).toBe(usage + 3)
        const ui = await mountTab($, surface, 'dock', 120, 46)
        await ui.press({ key: 'usage:more' })
        await ui.unmount()
        await seen.clock.settle()
        const open = await screenAt($, surface, 'dock', 120, 46)
        const opened = open.findIndex((line) => line.startsWith('Usage'))
        expect(open[0]).toMatch(/^\d+ rows do not fit$/)
        expect(open.slice(opened, opened + 3)).toEqual([
          'Usage  ✓ 5h on track · reading 1m old',
          '5h 70% · +12%/h · ~97% at reset 2h',
          '7d 31% · +0.3%/h · ~54% at reset 3d',
        ])
        expect(opened + 2).toBeLessThan(46)
      },
    )
  }
})

const ROOM_FIVE = {
  ...ON_TRACK,
  readings: [
    [NOW_S - 40 * 60, 62],
    [NOW_S - 60, 70],
  ],
}

const ROOM_WEEK = {
  ...WEEK,
  readings: [
    [NOW_S - 40 * 60, 30],
    [NOW_S - 60, 31],
  ],
}

describe('When the 5h and 7d windows both rose over 30 minutes or more, the Usage rows show the 7d room and the 7d share of one 5h window', () => {
  for (const surface of SURFACES) {
    test(
      `a 7d rise of 1 over a 5h rise of 8 shows a room of 5 windows at about 13 percent each, on ${surface}`,
      WITH_STORE,
      async ($, on) => {
        const seen = world(on, { files: [...FULL_STORE, snapshotFile(ROOM_FIVE, ROOM_WEEK)] })
        expect(usageLines(await liveScreen($, seen, surface))).toEqual([
          'Usage  ✓ 5h on track · reading 1m old',
          '5h 70% · +12%/h · ~97% at reset 2h',
          '7d 31% · +0.3%/h · ~54% at reset 3d',
          '7d room 5 × 5h · ~13% each',
        ])
      },
    )
  }
})
