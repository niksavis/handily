import type {
  ConfigRow,
  ConfigValue,
  FsEntry,
  On,
  PromptOrigin,
  RenderPropsOf,
  RenderSurface,
} from 'claude-code'
import {
  describe,
  expect,
  mock,
  test,
  type Engine,
  type MockClock,
  type Mounted,
} from 'claude-code/testing'
import { notFilledWhy } from './hooks/looking'
import { TOAST_COLUMNS, marked, toastText } from './hooks/toast'
import { beginShellRun, endShellRun, endTurn, newShell } from './hooks/shellmarks'
import { newTouches } from './hooks/touches'
import { displayWidth } from './hooks/width'

const ROOT = '/work/app'
const PLUGIN = 'handily-filetree'
const PANE = 'files'
const SURFACES: readonly RenderSurface[] = ['terminal', 'desktop']
const RULE_41 = '─'.repeat(41)
const COLUMN_RULE_41 = `${'─'.repeat(30)} [ i: +/- ]`
const COLUMN_BUTTON = '[ +/- ]'
const KEYED_COLUMN_BUTTON = '[ i: +/- ]'
const CONTROLS = '[ work only ] {agent: all} [ refresh ]'
const NOW_EMPTY = 'Now  nothing read or edited yet'

type FakeFolder = FsEntry[] | string

type FakeFile = {
  kind: 'file' | 'dir' | 'other'
  text: string
  mtimeMs: number
  size?: number
  denial?: string
  realPath?: string
}

type GitAnswer =
  | { kind: 'ok'; stdout: string; isCut?: boolean; tookMs?: number }
  | { kind: 'exit'; exitCode: number; stderr: string }
  | { kind: 'reject'; message: string; tookMs: number }

type GitRun = { argv: readonly string[]; cwd: string | undefined; timeoutMs: number | undefined }

type World = {
  folders: Map<string, FakeFolder>
  files: Map<string, FakeFile>
  listed: string[]
  stats: string[]
  runs: GitRun[]
  reads: string[]
  diffAnswer: GitAnswer
  numstats: GitRun[]
  numstatStarts: number[]
  numstatAnswer: GitAnswer
  ignoreds: GitRun[]
  ignoredStarts: number[]
  ignoredAnswer: GitAnswer
  runStarts: number[]
  inFlight: number
  mostInFlight: number
  cwd: string
  answer: GitAnswer
  clock: MockClock
  commands: string[]
  panes: Set<string>
  shown: string | undefined
  opens: { id: string; title: string | undefined; focus: boolean }[]
  closes: string[]
  logs: string[]
  config: ConfigRow[]
  glyphs: unknown[]
  toasts: string[]
}

type WorldOptions = { unplacedReason?: string; now?: number }

const NO_CHANGES: GitAnswer = { kind: 'ok', stdout: '# branch.oid 1a2b3c\0# branch.head main\0' }

function gitResult(stdout: string, exitCode: number, stderr: string, isCut: boolean) {
  return { exitCode, stdout, stderr, isStdoutTruncated: isCut, isStderrTruncated: false }
}

function fakeGit(on: On, seen: World): void {
  on('fs.stat', (_$, e) => {
    seen.stats.push(e.path)
    const found = seen.files.get(e.path)
    if (found === undefined) return { deny: `ENOENT: no such file or directory, stat '${e.path}'` }
    const size = found.size ?? found.text.length
    const real = e.resolve ? { realPath: found.realPath ?? e.path } : {}
    const isLink = found.realPath !== undefined
    return { value: { kind: found.kind, size, mtimeMs: found.mtimeMs, isLink, ...real } }
  })
  on('fs.read', (_$, e) => {
    seen.reads.push(e.path)
    const found = seen.files.get(e.path)
    if (found?.denial !== undefined) return { deny: found.denial }
    if (found?.kind !== 'file')
      return { deny: `ENOENT: no such file or directory, open '${e.path}'` }
    return { value: found.text }
  })
  on('process.run', async (_$, e) => {
    const isNumstat = e.argv[3] === '--numstat'
    const isIgnored = e.argv.includes('--ignored=matching')
    const run = { argv: e.argv, cwd: e.init?.cwd, timeoutMs: e.init?.timeoutMs }
    if (isNumstat) {
      seen.numstats.push(run)
      seen.numstatStarts.push(seen.clock.now())
    } else if (isIgnored) {
      seen.ignoreds.push(run)
      seen.ignoredStarts.push(seen.clock.now())
    } else {
      seen.runs.push(run)
      seen.runStarts.push(seen.clock.now())
    }
    const answer = isNumstat
      ? seen.numstatAnswer
      : isIgnored
        ? seen.ignoredAnswer
        : e.argv[4] === 'diff'
          ? seen.diffAnswer
          : seen.answer
    if (answer.kind === 'exit')
      return { value: gitResult('', answer.exitCode, answer.stderr, false) }
    seen.inFlight += 1
    seen.mostInFlight = Math.max(seen.mostInFlight, seen.inFlight)
    if (answer.tookMs !== undefined) await seen.clock.sleep(answer.tookMs)
    seen.inFlight -= 1
    if (answer.kind === 'reject') return { deny: answer.message }
    return { value: gitResult(answer.stdout, 0, '', answer.isCut === true) }
  })
}

function relativeOf(path: string): string {
  if (path === ROOT) return '.'
  return path.startsWith(`${ROOT}/`) ? path.slice(ROOT.length + 1) : path
}

function file(name: string): FsEntry {
  return { name, kind: 'file', size: 1, mtimeMs: 1, isLink: false }
}

function folder(name: string): FsEntry {
  return { name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false }
}

function link(name: string): FsEntry {
  return { name, kind: 'other', size: 0, mtimeMs: 0, isLink: true }
}

function numbered(count: number): FsEntry[] {
  return Array.from({ length: count }, (_, index) =>
    file(`a${String(index + 1).padStart(4, '0')}.ts`),
  )
}

const APP: [string, FsEntry[]][] = [
  [
    '.',
    [
      file('README.md'),
      folder('scripts'),
      file('.gitignore'),
      folder('node_modules'),
      folder('docs'),
      folder('.git'),
      folder('hooks'),
    ],
  ],
  ['docs', [file('mocks.md'), file('design.md'), file('install.md'), file('guide.md')]],
  ['hooks', [file('pane.tsx'), folder('dist'), file('register.tsx')]],
  ['scripts', [file('mods.mjs')]],
]

function world(on: On, entries: readonly [string, FakeFolder][], options: WorldOptions = {}) {
  const seen: World = {
    folders: new Map(entries),
    files: new Map(),
    listed: [],
    stats: [],
    runs: [],
    reads: [],
    diffAnswer: { kind: 'ok', stdout: '' },
    numstats: [],
    numstatStarts: [],
    numstatAnswer: { kind: 'ok', stdout: '' },
    ignoreds: [],
    ignoredStarts: [],
    ignoredAnswer: { kind: 'ok', stdout: '' },
    runStarts: [],
    inFlight: 0,
    mostInFlight: 0,
    cwd: ROOT,
    answer: NO_CHANGES,
    clock: mock.clock(on, { now: options.now ?? 1_000_000 }),
    commands: [],
    panes: new Set(),
    shown: undefined,
    opens: [],
    closes: [],
    logs: [],
    config: [],
    glyphs: [],
    toasts: [],
  }
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('session.cwd', () => ({ value: seen.cwd }))
  on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
  on('fs.list', (_$, e) => {
    const path = relativeOf(e.path)
    seen.listed.push(path)
    const found = seen.folders.get(path)
    if (found === undefined) return { deny: 'ENOENT: no such file or directory, scandir' }
    if (typeof found === 'string') return { deny: found }
    return { value: found }
  })
  on('command.register', (_$, e) => {
    seen.commands.push(e.name)
    return { value: { command: e.name } }
  })
  on('ui.open', (_$, e) => {
    seen.panes.add(e.id)
    seen.opens.push({ id: e.id, title: e.title, focus: e.focus === true })
    if (seen.shown === undefined || e.focus === true) seen.shown = e.id
    if (options.unplacedReason !== undefined) {
      return { value: { isPlaced: false as const, reason: options.unplacedReason } }
    }
    return { value: { isPlaced: true as const } }
  })
  on('ui.close', (_$, e) => {
    seen.panes.delete(e.id)
    seen.closes.push(e.id)
    if (seen.shown === e.id) seen.shown = [...seen.panes][0]
    return { value: undefined }
  })
  on('ui.panes', () => ({
    value: [...seen.panes].map((id) => ({
      id,
      title: id,
      isShown: id === seen.shown,
      isFocused: false,
      isPlaced: options.unplacedReason === undefined,
    })),
  }))
  on('ui.log', (_$, e) => {
    seen.logs.push(e.text)
    return { value: undefined }
  })
  on('ui.toast', (_$, e) => {
    seen.toasts.push(e.text)
    return { value: undefined }
  })
  on('config.list', () => ({ value: seen.config }))
  on('config.set', (_$, e) => {
    seen.config = seen.config.map((row) => (row.key === e.key ? { ...row, value: e.value } : row))
    return { value: e.value }
  })
  on('state.set', { plugin: PLUGIN, key: 'glyphs' }, (_$, e, next) => {
    seen.glyphs.push(e.value)
    return next(e)
  })
  fakeGit(on, seen)
  return seen
}

async function start($: Engine): Promise<void> {
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
}

async function tree($: Engine, args: string): Promise<string> {
  const result = await $.command.run({
    command: 'tree',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 120 },
  })
  return result.text ?? ''
}

type Placement = RenderPropsOf['Pane']['placement']

function paneProps(placement: Placement, bodyColumns: number): RenderPropsOf['Pane'] {
  return {
    title: 'files',
    isFocused: false,
    bodyColumns,
    placement,
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  }
}

type View = 'work' | 'all'

const VIEW_BUTTON_LABELS: Readonly<Record<View, string>> = { work: 'all files', all: 'work only' }

type Viewed = { find: Mounted['find']; press: Mounted['press'] }

async function isViewShown(ui: Viewed, view: View): Promise<boolean> {
  const label = (await ui.find({ key: 'view' }))?.props.label
  return typeof label === 'string' && VIEW_BUTTON_LABELS[view].startsWith(label.replace(/…$/, ''))
}

async function pickView(ui: Viewed, view: View): Promise<void> {
  if (!(await isViewShown(ui, view))) await ui.press({ key: 'view' })
  expect(await isViewShown(ui, view)).toBe(true)
}

async function mountFiles(
  $: Engine,
  surface: RenderSurface,
  placement: Placement = 'dock',
  columns = 41,
  view: View = 'all',
) {
  const ui = await $.ui.mount({
    plugin: PLUGIN,
    surface,
    component: 'Pane',
    requestId: PANE,
    props: paneProps(placement, columns),
  })
  if (placement === 'dock') await pickView(ui, view)
  return ui
}

type Drawn = { type: string; props: Record<string, unknown>; text: string; children: Drawn[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function selectText(props: Record<string, unknown>): string {
  const options = Array.isArray(props.options) ? (props.options as unknown[]) : []
  const picked = options.filter(isRecord).find((option) => option.value === props.value)
  const label = typeof picked?.label === 'string' ? picked.label : ''
  return `{${typeof props.label === 'string' ? props.label : ''}: ${label}}`
}

function drawnOf(value: unknown): Drawn | null {
  if (!isRecord(value) || typeof value.type !== 'string') return null
  const props = isRecord(value.props) ? value.props : {}
  const raw = Array.isArray(value.children) ? (value.children as unknown[]) : []
  const children = raw.map(drawnOf).filter((child) => child !== null)
  const own = raw.map((child) => (typeof child === 'string' ? child : '')).join('')
  const text =
    value.type === 'Select'
      ? selectText(props)
      : value.type === 'Code' || value.type === 'Markdown'
        ? `(${value.type})`
        : value.type === 'Button' && props.plain !== true && typeof props.label === 'string'
          ? `[ ${props.label} ]`
          : `${own}${children.map((child) => child.text).join('')}`
  return { type: value.type, props, text, children }
}

function linesOf(element: Drawn): string[] {
  if (element.type !== 'Box') return [element.text]
  const indent = typeof element.props.paddingLeft === 'number' ? element.props.paddingLeft : 0
  const lines =
    element.props.flexDirection === 'row' ? [element.text] : element.children.flatMap(linesOf)
  return lines.map((line) => `${' '.repeat(indent)}${line}`)
}

async function screen(ui: { find: Mounted['find'] }, columns = 41): Promise<string[]> {
  const root = drawnOf(await ui.find({ type: 'Box' }))
  if (root === null) throw new Error('the pane drew no Box')
  const lines = linesOf(root).map((line) => line.trimEnd())
  for (const line of lines) {
    expect(displayWidth(line) <= columns, `"${line}" is wider than ${String(columns)}`).toBe(true)
  }
  return lines
}

function isRuleLine(line: string, columns: number): boolean {
  if (line === '─'.repeat(columns)) return true
  return /^─+ \[ [^\]]+ \]$/.test(line) && displayWidth(line) === columns
}

function ruleAt(lines: readonly string[], columns: number): number {
  return lines.findIndex((line) => isRuleLine(line, columns))
}

function ruleOn(surface: RenderSurface): string {
  return surface === 'terminal' ? COLUMN_RULE_41 : RULE_41
}

function controlsOn(surface: RenderSurface, controls = CONTROLS): string[] {
  return surface === 'terminal' ? [controls] : [controls, COLUMN_BUTTON]
}

async function treeLines(ui: { find: Mounted['find'] }, columns = 41): Promise<string[]> {
  const lines = await screen(ui, columns)
  return lines.slice(ruleAt(lines, columns) + 1)
}

describe('/tree', () => {
  test('registers /tree at session start', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    expect(seen.commands).toEqual(['tree'])
  })

  test('writes the ready value that /handily reads when the session starts', async ($, on) => {
    world(on, APP)
    const ready: unknown[] = []
    on('state.set', { plugin: PLUGIN, key: 'ready' }, (_$, e, next) => {
      ready.push(e.value)
      return next(e)
    })
    await start($)
    expect(ready).toEqual([{ root: expect.stringMatching(/[\\/]handily-filetree$/) }])
  })

  test('/tree opens the files tab with the focus, and /tree on the shown tab closes it', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    expect(await tree($, '')).toBe('Tree opened: files.')
    expect(seen.opens).toEqual([{ id: PANE, title: 'files', focus: true }])
    expect(await tree($, '')).toBe('Tree closed.')
    expect(seen.panes.size).toBe(0)
    expect(await tree($, '  ')).toBe('Tree opened: files.')
    expect(seen.opens).toHaveLength(2)
  })

  test('/tree close closes the tab, and says so when it is not open', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    expect(await tree($, 'close')).toBe('The tree is not open. Run /tree to open it.')
    expect(seen.closes).toEqual([])
    await tree($, '')
    expect(await tree($, 'close')).toBe('Tree closed.')
    expect(seen.closes).toEqual([PANE])
  })

  test('/tree shows the files tab when another tab is shown, and keeps it open', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    await tree($, '')
    seen.panes.add('tasks')
    seen.shown = 'tasks'
    expect(await tree($, '')).toBe('Tree opened: files.')
    expect(seen.opens.at(-1)).toEqual({ id: PANE, title: 'files', focus: true })
    expect(seen.shown).toBe(PANE)
    expect(seen.closes).toEqual([])
  })

  test('/tree with an unknown argument prints the usage and opens nothing', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    expect(await tree($, 'open now')).toBe(
      'Unknown argument "open now". Use /tree to open or close the files tab, or /tree close.',
    )
    expect(seen.opens).toEqual([])
  })

  test('/tree says why the tab is not drawn yet', async ($, on) => {
    world(on, APP, { unplacedReason: 'The terminal is too narrow.' })
    await start($)
    expect(await tree($, '')).toBe(
      'Tree opened, but this session does not show it yet: The terminal is too narrow.',
    )
  })
})

describe('the files tab, docked', () => {
  test('lists the working folder with folders first, pruned folders not listed and dotfiles dim', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    for (const surface of SURFACES) {
      const ui = await mountFiles($, surface)
      expect(await screen(ui)).toEqual([
        'Files  app · not a git repo',
        ...controlsOn(surface),
        'No git status here; git init adds it.',
        NOW_EMPTY,
        ruleOn(surface),
        '▸ .git/  not listed',
        '▸ node_modules/  not listed',
        '▸ docs/',
        '▸ hooks/',
        '▸ scripts/',
        '  .gitignore',
        '  README.md',
      ])
      expect((await ui.find({ type: 'Text', text: '  .gitignore' }))?.props.dimColor).toBe(true)
      expect((await ui.find({ type: 'Text', text: '  README.md' }))?.props.dimColor).toBe(false)
      expect((await ui.find({ type: 'Text', text: 'Files' }))?.props.bold).toBe(true)
      expect((await ui.findAll({ type: 'Button' })).map((button) => button.key)).toEqual([
        'view',
        'refresh',
        'column',
        'open:docs',
        'open:hooks',
        'open:scripts',
        'file:.gitignore',
        'file:README.md',
      ])
      await ui.unmount()
    }
    expect(new Set(seen.listed)).toEqual(new Set(['.']))
  })

  test('a press on a folder lists it, indented under it, and a second press closes it', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    for (const surface of SURFACES) {
      const ui = await mountFiles($, surface)
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      expect(await treeLines(ui)).toEqual([
        '▸ .git/  not listed',
        '▸ node_modules/  not listed',
        '▾ docs/',
        '    design.md',
        '    guide.md',
        '    install.md',
        '    mocks.md',
        '▾ hooks/',
        '  ▸ dist/  not listed',
        '    pane.tsx',
        '    register.tsx',
        '▸ scripts/',
        '  .gitignore',
        '  README.md',
      ])
      expect(seen.listed).not.toContain('scripts')
      expect(seen.listed).not.toContain('hooks/dist')
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      expect(await treeLines(ui)).not.toContain('    design.md')
      expect(await treeLines(ui)).toContain('▸ docs/')
      await ui.unmount()
    }
  })

  test('refresh lists the open folders again', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    const ui = await mountFiles($, 'terminal')
    seen.folders.set('.', [...(APP[0]?.[1] ?? []), file('NOTES.md')])
    expect(await treeLines(ui)).not.toContain('  NOTES.md')
    await ui.press({ key: 'refresh' })
    expect(await treeLines(ui)).toContain('  NOTES.md')
    expect((await ui.find({ key: 'refresh' }))?.props.hotkey).toBe('r')
    await ui.unmount()
  })

  test('a redraw lists no folder again, and opening a folder lists it again', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    const ui = await mountFiles($, 'terminal')
    await ui.press({ key: 'open:docs' })
    await ui.press({ key: 'open:hooks' })
    const before = seen.listed.length
    for (let offset = 1; offset <= 10; offset += 1) {
      await ui.redraw({ ...paneProps('dock', 41), scroll: { offset, bodyRows: 40 } })
    }
    expect(seen.listed.length).toBe(before)
    seen.folders.set('docs', [file('design.md'), file('new.md')])
    await ui.press({ key: 'open:docs' })
    expect(seen.listed.length).toBe(before)
    await ui.press({ key: 'open:docs' })
    expect(seen.listed.slice(before)).toEqual(['docs'])
    expect(await treeLines(ui)).toContain('    new.md')
    await ui.unmount()
  })

  test('a closed and opened tab lists the working folder again', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    await tree($, '')
    const first = await mountFiles($, 'terminal')
    await first.unmount()
    seen.folders.set('.', [...(APP[0]?.[1] ?? []), file('NOTES.md')])
    expect(await tree($, '')).toBe('Tree closed.')
    expect(await tree($, '')).toBe('Tree opened: files.')
    const ui = await mountFiles($, 'terminal')
    expect(await treeLines(ui)).toContain('  NOTES.md')
    await ui.unmount()
  })

  test('an empty folder says so', async ($, on) => {
    world(on, [['.', []]])
    await start($)
    for (const surface of SURFACES) {
      const ui = await mountFiles($, surface)
      expect(await treeLines(ui)).toEqual(['This folder is empty.'])
      await ui.unmount()
    }
  })

  test('a folder that cannot be listed says why, and the rest of the tree stays', async ($, on) => {
    const seen = world(on, [
      ['.', [folder('hooks'), file('README.md')]],
      ['hooks', 'EACCES: permission denied, scandir'],
    ])
    await start($)
    const ui = await mountFiles($, 'terminal')
    await ui.press({ key: 'open:hooks' })
    expect(await treeLines(ui)).toEqual([
      '▾ hooks/',
      '  Cannot list hooks/: permission denied.',
      '  README.md',
    ])
    const line = await ui.find({ type: 'Text', text: /Cannot list/ })
    expect(line?.props.color).toBe('error')
    expect(seen.logs.some((log) => log.includes('EACCES'))).toBe(true)
    await ui.unmount()
  })

  test('a nested folder that cannot be listed shows its name at its indent, cut to fit', async ($, on) => {
    world(on, [
      ['.', [folder('src')]],
      ['src', [folder('deeply-nested-folder-name')]],
      ['src/deeply-nested-folder-name', 'EACCES: permission denied, scandir'],
    ])
    await start($)
    const ui = await mountFiles($, 'terminal', 'dock', 24)
    await ui.press({ key: 'open:src' })
    await ui.press({ key: 'open:src/deeply-nested-folder-name' })
    expect(await treeLines(ui, 24)).toEqual([
      '▾ src/',
      '  ▾ deeply-nested-folde…',
      '    Cannot list deeply-…',
    ])
    await ui.unmount()
  })

  test('the working folder that cannot be listed says why', async ($, on) => {
    world(on, [['.', 'the disk went away']])
    await start($)
    const ui = await mountFiles($, 'desktop')
    expect(await treeLines(ui)).toEqual(['Cannot list app/: see the transcript log.'])
    await ui.unmount()
  })

  test('a link is drawn as an entry and never opened', async ($, on) => {
    world(on, [['.', [link('current'), folder('src')]]])
    await start($)
    const ui = await mountFiles($, 'terminal')
    expect(await treeLines(ui)).toEqual(['▸ src/', '  current'])
    expect(await ui.find({ key: 'open:current' })).toBeUndefined()
    await ui.unmount()
  })

  test('a name with a control or bidi character is drawn escaped', async ($, on) => {
    world(on, [['.', [file('evil\u202Egnp.exe'), file('tab\there')]]])
    await start($)
    const ui = await mountFiles($, 'terminal')
    expect(await treeLines(ui)).toEqual(['  evil\\u202egnp.exe', '  tab\\u0009here'])
    await ui.unmount()
  })

  test('a narrow dock cuts a long name with the cut mark', async ($, on) => {
    world(on, [['.', [folder('a-folder-with-a-very-long-name'), file('short.md')]]])
    await start($)
    const ui = await mountFiles($, 'terminal', 'dock', 24)
    expect(await treeLines(ui, 24)).toEqual(['▸ a-folder-with-a-very-…', '  short.md'])
    await ui.unmount()
  })
})

describe('the 200 entry cap', () => {
  for (const surface of SURFACES) {
    test(`a folder of more than 200 entries draws 200 and a more button that draws the rest up to the 1,000 row cap on the ${surface}`, async ($, on) => {
      world(on, [
        ['.', [folder('src'), file('README.md')]],
        ['src', [folder('gen')]],
        ['src/gen', numbered(1840)],
      ])
      await start($)
      const ui = await mountFiles($, surface)
      await ui.press({ key: 'open:src' })
      await ui.press({ key: 'open:src/gen' })
      const capped = await treeLines(ui)
      expect(capped.slice(0, 4)).toEqual(['▾ src/', '  ▾ gen/', '      a0001.ts', '      a0002.ts'])
      expect(capped.filter((line) => line.startsWith('      a'))).toHaveLength(200)
      expect(capped.slice(-2)).toEqual(['      [ +1,640 more in gen/ ]', '  README.md'])
      await ui.press({ key: 'more:src/gen' })
      const whole = await treeLines(ui)
      expect(whole.filter((line) => line.startsWith('      a'))).toHaveLength(998)
      expect(whole.slice(-3)).toEqual([
        '      a0998.ts',
        CUT_NOTE,
        'Close a folder, or [ work only ].',
      ])
      expect(await ui.find({ key: 'more:src/gen' })).toBeUndefined()
      await ui.unmount()
    })
  }

  test('the working folder of more than 200 entries names itself on the more button', async ($, on) => {
    world(on, [['.', numbered(201)]])
    await start($)
    const ui = await mountFiles($, 'terminal')
    const lines = await treeLines(ui)
    expect(lines).toHaveLength(201)
    expect(lines.at(-1)).toBe('  [ +1 more in app/ ]')
    await ui.unmount()
  })

  test('the cap cuts the sorted listing, so folders after 200 files still come first', async ($, on) => {
    world(on, [['.', [...numbered(205), folder('zeta'), folder('alpha'), folder('node_modules')]]])
    await start($)
    const ui = await mountFiles($, 'terminal')
    const lines = await treeLines(ui)
    expect(lines.slice(0, 4)).toEqual([
      '▸ node_modules/  not listed',
      '▸ alpha/',
      '▸ zeta/',
      '  a0001.ts',
    ])
    expect(lines.at(-1)).toBe('  [ +8 more in app/ ]')
    await ui.unmount()
  })

  test('the more button is cut to fit a narrow dock', async ($, on) => {
    world(on, [
      ['.', [folder('a-folder-with-a-very-long-name')]],
      ['a-folder-with-a-very-long-name', numbered(1201)],
    ])
    await start($)
    const ui = await mountFiles($, 'terminal', 'dock', 24)
    await ui.press({ key: 'open:a-folder-with-a-very-long-name' })
    expect((await treeLines(ui, 24)).at(-1)).toBe('    [ +1,001 more in … ]')
    await ui.unmount()
  })

  test('a folder of exactly 200 entries has no more button', async ($, on) => {
    world(on, [['.', numbered(200)]])
    await start($)
    const ui = await mountFiles($, 'terminal')
    expect(await treeLines(ui)).toHaveLength(200)
    expect(await ui.find({ type: 'Button', text: /more in/ })).toBeUndefined()
    await ui.unmount()
  })
})

function inlineRow(name: string, cell = ''): string {
  return cell === '' ? name : `${name.padEnd(58)}${cell}`
}

describe('the files tab, inline above the prompt', () => {
  test('draws the touched files as a flat list of at most 8 rows, the file in Now first, the last naming what is left', async ($, on) => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((name) => `${name}.md`)
    const seen = world(on, [['.', [...(APP[0]?.[1] ?? []), ...names.map(file)]]])
    fakeTools(on, seen, new Map())
    await start($)
    for (const name of names) {
      await read($, name)
      await seen.clock.advance(1000)
    }
    for (const surface of SURFACES) {
      const ui = await mountFiles($, surface, 'inline', 76)
      const lines = await screen(ui, 76)
      expect(lines).toEqual([
        'Files  app · not a git repo{agent: all}  [ i: +/- ] [ r: refresh ]',
        inlineRow('i.md', '◦ main          1s'),
        inlineRow('a.md', '◦ main          9s'),
        inlineRow('b.md', '◦ main          8s'),
        inlineRow('c.md', '◦ main          7s'),
        inlineRow('d.md', '◦ main          6s'),
        inlineRow('e.md', '◦ main          5s'),
        inlineRow('f.md', '◦ main          4s'),
        '+2 more: a dock (fullscreen, 110 columns) shows the tree',
      ])
      expect(lines.length - 1).toBe(8)
      expect((await ui.findAll({ type: 'Button' })).map((button) => button.key)).toEqual([
        'column',
        'refresh',
      ])
      await ui.unmount()
    }
  })

  test('draws every touched file with its path when there are 8 or fewer, and lists no folder for it', async ($, on) => {
    const seen = world(on, [
      ['.', [folder('src'), file('a.md')]],
      ['src', [file('b.md')]],
    ])
    fakeTools(on, seen, new Map())
    await start($)
    await read($, 'src/b.md')
    await seen.clock.advance(1000)
    await read($, 'a.md')
    const ui = await mountFiles($, 'terminal', 'inline', 76)
    expect((await screen(ui, 76)).slice(1)).toEqual([
      inlineRow('a.md', '◦ main          0s'),
      inlineRow('src/b.md', '◦ main          1s'),
    ])
    expect(seen.listed).not.toContain('src')
    await ui.unmount()
  })

  test('with no touched file outside a git repo, says that no file is changed or touched', async ($, on) => {
    world(on, APP)
    await start($)
    for (const surface of SURFACES) {
      const ui = await mountFiles($, surface, 'inline', 76)
      expect((await screen(ui, 76)).slice(1)).toEqual(['No changed or touched files.'])
      await ui.unmount()
    }
  })
})

const GIT_DIR = `${ROOT}/.git`
const HASH = 'a'.repeat(40)
const DOCKED_PANE = paneProps('dock', 41)

const GIT_APP: [string, FsEntry[]][] = [
  ...APP.filter(([path]) => path !== 'docs'),
  [
    'docs',
    [
      file('mocks.md'),
      file('design.md'),
      file('install.md'),
      file('guide.md'),
      file('filetree.md'),
    ],
  ],
]

function changed(xy: string, path: string): string {
  return `1 ${xy} N... 100644 100644 100644 ${HASH} ${HASH} ${path}\0`
}

function renamed(xy: string, path: string, from: string): string {
  return `2 ${xy} N... 100644 100644 100644 ${HASH} ${HASH} R100 ${path}\0${from}\0`
}

function conflicted(path: string): string {
  return `u UU N... 100644 100644 100644 100644 ${HASH} ${HASH} ${HASH} ${path}\0`
}

function untracked(path: string): string {
  return `? ${path}\0`
}

function statusOf(records: readonly string[], options: { ab?: string; oid?: string } = {}) {
  const ab =
    options.ab === undefined ? '' : `# branch.upstream origin/main\0# branch.ab ${options.ab}\0`
  return `# branch.oid ${options.oid ?? HASH}\0# branch.head main\0${ab}${records.join('')}`
}

const CLEAN = statusOf([])

const UPSTREAM_LINE = 'upstream origin/main'

const APP_RECORDS = [
  changed('.M', 'docs/design.md'),
  changed('.M', 'docs/mocks.md'),
  changed('.M', 'hooks/pane.tsx'),
  changed('.D', 'hooks/old-pane.tsx'),
  changed('M.', 'README.md'),
  untracked('docs/filetree.md'),
]

const APP_CHANGES = statusOf(APP_RECORDS, { ab: '+1 -0' })

const STATUS_ARGV = [
  'git',
  '--no-optional-locks',
  'status',
  '--porcelain=v2',
  '--branch',
  '-z',
  '--untracked-files=normal',
  '--',
  '.',
]

function gitFolder(seen: World, gitDir = GIT_DIR, head = 'ref: refs/heads/main\n'): void {
  if (gitDir === GIT_DIR) seen.files.set(GIT_DIR, { kind: 'dir', text: '', mtimeMs: 1 })
  seen.files.set(`${gitDir}/HEAD`, { kind: 'file', text: head, mtimeMs: 1 })
  seen.files.set(`${gitDir}/index`, { kind: 'file', text: 'DIRC', mtimeMs: 1 })
}

function gitWorld(on: On, entries: readonly [string, FakeFolder][], answer: GitAnswer): World {
  const seen = world(on, entries)
  gitFolder(seen)
  seen.answer = answer
  return seen
}

function touch(seen: World, path: string, text?: string): void {
  const found = seen.files.get(path)
  if (found === undefined) throw new Error(`no fake file ${path}`)
  seen.files.set(path, { ...found, text: text ?? found.text, mtimeMs: found.mtimeMs + 1 })
}

async function openTab($: Engine): Promise<void> {
  await start($)
  expect(await tree($, '')).toBe('Tree opened: files.')
}

async function mountSettled(
  $: Engine,
  seen: World,
  surface: RenderSurface,
  placement: Placement = 'dock',
  columns = 41,
) {
  const ui = await mountFiles($, surface, placement, columns)
  await seen.clock.settle()
  return ui
}

async function openFiles(
  $: Engine,
  seen: World,
  surface: RenderSurface = 'terminal',
  placement: 'dock' | 'inline' = 'dock',
  columns = 41,
) {
  await openTab($)
  return mountSettled($, seen, surface, placement, columns)
}

async function headerOf(ui: { find: Mounted['find'] }, columns = 41): Promise<string[]> {
  const lines = await screen(ui, columns)
  return lines.slice(0, ruleAt(lines, columns))
}

function underTool(on: On): void {
  on('tool.call', () => ({ result: '' }))
  on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }))
}

const WIDGET_CRITERION =
  'When a pane of handily-board, handily-filetree or handily-tests renders in the widget placement, it draws no button, as the types say a click may not reach a widget'

describe(WIDGET_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`the files tab in the widget placement draws the Files head line alone and no button, while the docked form has buttons, on ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [file('README.md')]]], { kind: 'ok', stdout: CLEAN })
      const docked = await openFiles($, seen, surface)
      expect(await docked.find({ type: 'Button' })).toBeDefined()
      await docked.unmount()
      const widget = await mountSettled($, seen, surface, 'widget', 41)
      expect(await screen(widget, 41)).toEqual(['Files  app · main · clean'])
      expect(await widget.find({ type: 'Button' })).toBeUndefined()
      expect(await widget.find({ type: 'Select' })).toBeUndefined()
      await widget.unmount()
    })
  }
})

describe('git status: letters and counts', () => {
  for (const surface of SURFACES) {
    test(`one git status in porcelain v2 marks files with letters and folders with counts on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      expect(await headerOf(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface),
        NOW_EMPTY,
      ])
      expect(await treeLines(ui)).toEqual([
        '▸ .git/  not listed',
        '▸ node_modules/  not listed',
        '▾ docs/  M2 ?1',
        '  M design.md',
        '  ? filetree.md',
        '    guide.md',
        '    install.md',
        '  M mocks.md',
        '▾ hooks/  M1 D1',
        '  ▸ dist/  not listed',
        '  D old-pane.tsx',
        '  M pane.tsx',
        '    register.tsx',
        '▸ scripts/',
        '  .gitignore',
        'M README.md',
      ])
      expect((await ui.find({ type: 'Text', text: /^M$/ }))?.props.color).toBe('warning')
      expect((await ui.find({ type: 'Text', text: /^D$/ }))?.props.color).toBe('error')
      expect((await ui.find({ type: 'Text', text: /^\?$/ }))?.props.color).toBe('success')
      const colorOf = async (text: string) => (await ui.find({ type: 'Text', text }))?.props.color
      expect(await colorOf('design.md')).toBe('warning')
      expect(await colorOf('filetree.md')).toBe('success')
      expect(await colorOf('old-pane.tsx')).toBe('error')
      expect(await colorOf('README.md')).toBe('warning')
      expect(await colorOf('    guide.md')).toBeUndefined()
      expect(await colorOf('M2')).toBe('warning')
      expect(await colorOf('?1')).toBe('success')
      expect(await colorOf('D1')).toBe('error')
      expect(seen.runs).toEqual([{ argv: STATUS_ARGV, cwd: ROOT, timeoutMs: 10_000 }])
      await ui.unmount()
    })
  }

  test('a conflict shows U, and a rename shows R and the file it came from', async ($, on) => {
    const seen = gitWorld(
      on,
      [
        ['.', [folder('src')]],
        ['src', [file('merge.ts'), file('routes.ts'), file('moved.ts')]],
      ],
      {
        kind: 'ok',
        stdout: statusOf([
          conflicted('src/merge.ts'),
          renamed('R.', 'src/routes.ts', 'src/api.ts'),
          renamed('.R', 'src/moved.ts', 'lib/moved.ts'),
        ]),
      },
    )
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:src' })
    expect(await treeLines(ui)).toEqual([
      '▾ src/  U1 R2',
      '  U merge.ts',
      '  R moved.ts',
      '      renamed from lib/moved.ts · not st…',
      '  R routes.ts',
      '      renamed from api.ts · staged',
    ])
    expect((await ui.find({ type: 'Text', text: /^U$/ }))?.props.color).toBe('error')
    await ui.unmount()
  })

  test('an untracked folder shows ? and so does each entry in it, and a deleted folder shows its files', async ($, on) => {
    const seen = gitWorld(
      on,
      [
        ['.', [folder('scratch'), folder('src')]],
        ['scratch', [file('notes.md'), folder('deep')]],
        ['src', [file('main.ts')]],
      ],
      {
        kind: 'ok',
        stdout: statusOf([
          untracked('scratch/'),
          changed('D.', 'lib/a.ts'),
          changed('.D', 'lib/inner/b.ts'),
          changed('.M', 'src/main.ts'),
        ]),
      },
    )
    const ui = await openFiles($, seen)
    expect(await treeLines(ui)).toEqual(['▸ lib/  D2', '▸ scratch/  ?', '▸ src/  M1'])
    await ui.press({ key: 'open:scratch' })
    await ui.press({ key: 'open:lib' })
    expect(await treeLines(ui)).toEqual([
      '▾ lib/  D2',
      '  ▸ inner/  D1',
      '  D a.ts',
      '▾ scratch/  ?',
      '  ▸ deep/  ?',
      '  ? notes.md',
      '▸ src/  M1',
    ])
    await ui.unmount()
  })

  test('the header says clean, and no commits yet in a new repo', async ($, on) => {
    const seen = gitWorld(on, [['.', [file('README.md')]]], { kind: 'ok', stdout: CLEAN })
    const ui = await openFiles($, seen)
    expect(await headerOf(ui)).toEqual(['Files  app · main · clean', CONTROLS, NOW_EMPTY])
    seen.answer = { kind: 'ok', stdout: statusOf([], { oid: '(initial)' }) }
    await ui.press({ key: 'refresh' })
    await seen.clock.advance(2000)
    expect(await headerOf(ui)).toEqual(['Files  app · main · no commits yet', CONTROLS, NOW_EMPTY])
    expect(seen.runs).toHaveLength(2)
    await ui.unmount()
  })

  test('in a folder below the top of the repo, paths count from the top and the branch comes from HEAD', async ($, on) => {
    const seen = world(on, [['.', [file('a.ts'), file('b.ts')]]])
    seen.files.set('/work/.git', { kind: 'dir', text: '', mtimeMs: 1 })
    gitFolder(seen, '/work/.git', 'ref: refs/heads/lane-a1\n')
    seen.answer = {
      kind: 'ok',
      stdout: statusOf([changed('.M', 'app/a.ts'), changed('.M', 'a.ts')]),
    }
    const ui = await openFiles($, seen)
    expect(await headerOf(ui)).toEqual(['Files  app · lane-a1 · 2 changed', CONTROLS, NOW_EMPTY])
    expect(await treeLines(ui)).toEqual(['M a.ts', '  b.ts'])
    expect(seen.stats.slice(0, 2)).toEqual([GIT_DIR, '/work/.git'])
    await ui.unmount()
  })

  for (const [depth, gitDir, untrackedFolder] of [
    ['the working folder', '/work/.git', 'app/'],
    ['a folder above the working folder', '/.git', 'work/'],
  ] as const) {
    test(`when ${depth} is untracked, every entry shows ? and the header counts it`, async ($, on) => {
      const seen = world(on, [
        ['.', [folder('deep'), file('a.ts')]],
        ['deep', [file('g.ts')]],
      ])
      seen.files.set(gitDir, { kind: 'dir', text: '', mtimeMs: 1 })
      gitFolder(seen, gitDir)
      seen.answer = {
        kind: 'ok',
        stdout: statusOf([untracked(untrackedFolder)]),
      }
      const ui = await openFiles($, seen)
      await ui.press({ key: 'open:deep' })
      expect((await headerOf(ui))[0]).toBe('Files  app · main · 1 changed')
      expect(await treeLines(ui)).toEqual(['▾ deep/  ?', '  ? g.ts', '? a.ts'])
      await ui.unmount()
    })
  }

  test('a name with a space, a line break or a non-ASCII letter, and a staged rename to a name with a space, keep their letters', async ($, on) => {
    const seen = gitWorld(
      on,
      [['.', [file('a b.md'), file('line\nbreak.md'), file('naïve.md'), file('new name.md')]]],
      {
        kind: 'ok',
        stdout: statusOf([
          changed('.M', 'a b.md'),
          changed('A.', 'line\nbreak.md'),
          untracked('naïve.md'),
          renamed('R.', 'new name.md', 'old name.md'),
        ]),
      },
    )
    const ui = await openFiles($, seen)
    expect(await treeLines(ui)).toEqual([
      'M a b.md',
      'A line\\u000abreak.md',
      '? naïve.md',
      'R new name.md',
      '    renamed from old name.md · staged',
    ])
    expect((await headerOf(ui))[0]).toBe('Files  app · main · 4 changed')
    await ui.unmount()
  })

  for (const [kind, pointer] of [
    ['relative', 'gitdir: ../main/.git/worktrees/app'],
    ['absolute', 'gitdir: /work/main/.git/worktrees/app'],
  ] as const) {
    test(`a .git file with a ${kind} gitdir leads to the HEAD and index of the worktree`, async ($, on) => {
      const gitDir = '/work/main/.git/worktrees/app'
      const seen = world(on, [['.', [file('a.ts')]]])
      seen.files.set(GIT_DIR, { kind: 'file', text: `${pointer}\n`, mtimeMs: 1 })
      gitFolder(seen, gitDir, `${HASH}\n`)
      seen.answer = { kind: 'ok', stdout: CLEAN }
      const ui = await openFiles($, seen)
      expect(seen.logs).toEqual([])
      expect(await headerOf(ui)).toEqual(['Files  app · aaaaaaa · clean', CONTROLS, NOW_EMPTY])
      const before = seen.runs.length
      touch(seen, `${gitDir}/index`)
      await seen.clock.advance(2000)
      expect(seen.runs.length).toBe(before + 1)
      await ui.unmount()
    })
  }

  test('inline above the prompt, the header shows the git summary', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    const ui = await openFiles($, seen, 'desktop', 'inline', 76)
    expect((await screen(ui, 76))[0]).toBe(
      'Files  app · main ↑1 · 6 changed{agent: all}  [ i: +/- ] [ r: refresh ]',
    )
    await ui.unmount()
  })

  for (const surface of SURFACES) {
    test(`inline above the prompt, each changed file shows its mark before its name in its colour on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      const ui = await openFiles($, seen, surface, 'inline', 76)
      expect((await screen(ui, 76)).slice(1)).toEqual([
        'M docs/design.md',
        '? docs/filetree.md',
        'M docs/mocks.md',
        'D hooks/old-pane.tsx',
        'M hooks/pane.tsx',
        'M README.md',
      ])
      expect((await ui.find({ type: 'Text', text: 'README.md' }))?.props.color).toBe('warning')
      const colorOf = async (text: string) => (await ui.find({ type: 'Text', text }))?.props.color
      expect(await colorOf('docs/filetree.md')).toBe('success')
      expect(await colorOf('hooks/old-pane.tsx')).toBe('error')
      await ui.unmount()
    })
  }

  test('a folder count of 1000 or more prints without a comma', async ($, on) => {
    const many = Array.from({ length: 2140 }, (_, index) =>
      changed('.M', `src/f${String(index)}.ts`),
    )
    const seen = gitWorld(on, [['.', [folder('src')]]], { kind: 'ok', stdout: statusOf(many) })
    const ui = await openFiles($, seen)
    expect(await treeLines(ui)).toEqual(['▸ src/  M2140'])
    await ui.unmount()
  })

  test('a changed file deep in a narrow tab keeps its letter', async ($, on) => {
    const depths = ['a', 'a/b', 'a/b/c', 'a/b/c/d', 'a/b/c/d/e', 'a/b/c/d/e/f']
    const seen = gitWorld(
      on,
      [
        ['.', [folder('a')]],
        ...depths
          .slice(0, -1)
          .map((path, index): [string, FsEntry[]] => [
            path,
            [folder(depths[index + 1]?.split('/').at(-1) ?? '')],
          ]),
        ['a/b/c/d/e/f', [file('x.ts')]],
      ],
      { kind: 'ok', stdout: statusOf([changed('.M', 'a/b/c/d/e/f/x.ts')]) },
    )
    const ui = await openFiles($, seen, 'terminal', 'dock', 12)
    for (const path of depths) await ui.press({ key: `open:${path}` })
    expect((await treeLines(ui, 12)).at(-1)).toBe('        M x…')
    await ui.unmount()
  })

  test('inline in a git repo, names keep their column while the first status is read', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES, tookMs: 8000 })
    fakeTools(on, seen, new Map())
    await openTab($)
    await read($, 'docs/design.md')
    const ui = await mountFiles($, 'terminal', 'inline', 76)
    await seen.clock.advance(100)
    expect((await screen(ui, 76)).slice(1)).toEqual([
      inlineRow('  docs/design.md', '◦ main          0s'),
    ])
    await seen.clock.advance(8000)
    expect((await screen(ui, 76))[1]).toBe(inlineRow('M docs/design.md', '◦ main          8s'))
    await ui.unmount()
  })

  test('a cut row keeps the colour of the part that it cuts', async ($, on) => {
    const seen = gitWorld(on, [['.', [file('a-very-long-file-name-that-does-not-fit.md')]]], {
      kind: 'ok',
      stdout: statusOf([changed('.M', 'a-very-long-file-name-that-does-not-fit.md')]),
    })
    const ui = await openFiles($, seen, 'terminal', 'dock', 24)
    expect(await treeLines(ui, 24)).toEqual(['M a-very-long-file-name…'])
    expect((await ui.find({ type: 'Text', text: /^a-very.*…$/ }))?.props.color).toBe('warning')
    await ui.unmount()
  })
})

describe('git status: when it runs', () => {
  test('exactly one git status runs when the index stamp changes, and one when HEAD changes', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    const ui = await openFiles($, seen)
    expect(seen.runs).toHaveLength(1)
    await seen.clock.advance(10_000)
    expect(seen.runs).toHaveLength(1)
    seen.answer = { kind: 'ok', stdout: APP_CHANGES }
    touch(seen, `${GIT_DIR}/index`)
    await seen.clock.advance(2000)
    expect(seen.runs).toHaveLength(2)
    expect(await headerOf(ui)).toEqual([
      'Files  app · main ↑1 · 6 changed',
      UPSTREAM_LINE,
      CONTROLS,
      NOW_EMPTY,
    ])
    expect(await treeLines(ui)).toContain('M README.md')
    await seen.clock.advance(20_000)
    expect(seen.runs).toHaveLength(2)
    touch(seen, `${GIT_DIR}/HEAD`, 'ref: refs/heads/feature\n')
    await seen.clock.advance(2000)
    expect(seen.runs).toHaveLength(3)
    expect((await headerOf(ui))[0]).toBe('Files  app · feature ↑1 · 6 changed')
    await seen.clock.advance(20_000)
    expect(seen.runs).toHaveLength(3)
    await ui.unmount()
  })

  test('nothing changes for a minute: the poll reads the stamps and runs no process', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    const ui = await openFiles($, seen)
    expect(seen.runs).toHaveLength(1)
    const statsBefore = seen.stats.length
    for (let second = 0; second < 60; second += 1) await seen.clock.advance(1000)
    expect(seen.runs).toHaveLength(1)
    expect(seen.stats.length - statsBefore).toBe(60)
    await ui.unmount()
  })

  test('no git folder above: no git process runs and the header says not a git repo', async ($, on) => {
    const seen = world(on, GIT_APP)
    underTool(on)
    await openTab($)
    for (const surface of SURFACES) {
      const ui = await mountSettled($, seen, surface)
      expect(await headerOf(ui)).toEqual([
        'Files  app · not a git repo',
        ...controlsOn(surface),
        'No git status here; git init adds it.',
        NOW_EMPTY,
      ])
      expect((await ui.find({ type: 'Text', text: /No git status/ }))?.props.dimColor).toBe(true)
      expect(await ui.find({ type: 'Text', text: /^M$/ })).toBeUndefined()
      await ui.unmount()
    }
    expect(seen.stats.slice(0, 3)).toEqual([GIT_DIR, '/work/.git', '/.git'])
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/a.md`, content: 'a' })
    await seen.clock.advance(60_000)
    expect(seen.runs).toEqual([])
  })

  test('after Bash, Edit or Write ends, on prompt submit and on focus: one run each, at least 2 s apart', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    underTool(on)
    const ui = await openFiles($, seen)
    expect(seen.runs).toHaveLength(1)
    await $.tool.call({ tool: 'Read', file_path: `${ROOT}/README.md` })
    await seen.clock.advance(4000)
    expect(seen.runs).toHaveLength(1)
    await $.tool.call({
      tool: 'Edit',
      file_path: `${ROOT}/README.md`,
      old_string: 'a',
      new_string: 'b',
    })
    await $.tool.call({ tool: 'Bash', command: 'touch notes.md' })
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(2)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    await $.prompt.submit({ text: 'go on', wait: false, origin: { kind: 'composer' } })
    await seen.clock.advance(1999)
    expect(seen.runs).toHaveLength(2)
    await seen.clock.advance(1)
    expect(seen.runs).toHaveLength(3)
    await seen.clock.advance(10_000)
    await ui.redraw({ ...DOCKED_PANE, isFocused: true })
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(4)
    await ui.redraw({ ...DOCKED_PANE, isFocused: true })
    await seen.clock.advance(10_000)
    expect(seen.runs).toHaveLength(4)
    const gaps = seen.runStarts.slice(1).map((at, index) => at - (seen.runStarts[index] ?? 0))
    expect(gaps.every((gap) => gap >= 2000)).toBe(true)
    await ui.unmount()
  })

  test('a change while git status runs starts one more run after it, not two at once', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    underTool(on)
    const ui = await openFiles($, seen)
    seen.answer = { kind: 'ok', stdout: CLEAN, tookMs: 3000 }
    await seen.clock.advance(2000)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(2)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'c' })
    await $.tool.call({
      tool: 'Edit',
      file_path: `${ROOT}/a.md`,
      old_string: 'a',
      new_string: 'b',
    })
    await seen.clock.advance(2999)
    expect(seen.runs).toHaveLength(2)
    await seen.clock.advance(1)
    expect(seen.runs).toHaveLength(3)
    await seen.clock.advance(20_000)
    expect(seen.runs).toHaveLength(3)
    await ui.unmount()
  })

  test('the poll stops while another tab is shown, and the tab catches up when shown again', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    underTool(on)
    const ui = await openFiles($, seen)
    seen.panes.add('tasks')
    seen.shown = 'tasks'
    await seen.clock.advance(2000)
    const statsWhileHidden = seen.stats.length
    touch(seen, `${GIT_DIR}/index`)
    await $.tool.call({ tool: 'Bash', command: 'npm test' })
    await seen.clock.advance(30_000)
    expect(seen.stats.length).toBe(statsWhileHidden)
    expect(seen.runs).toHaveLength(1)
    seen.shown = PANE
    await ui.redraw()
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(2)
    await seen.clock.advance(4000)
    expect(seen.runs).toHaveLength(2)
    expect(seen.stats.length).toBeGreaterThan(statsWhileHidden)
    await ui.unmount()
  })

  test('a redraw runs no git status and lists no folder again', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:docs' })
    const listedBefore = seen.listed.length
    for (let offset = 1; offset <= 10; offset += 1) {
      await ui.redraw({ ...DOCKED_PANE, scroll: { offset, bodyRows: 40 } })
    }
    await seen.clock.settle()
    expect(seen.listed.length).toBe(listedBefore)
    expect(seen.runs).toHaveLength(1)
    expect(await treeLines(ui)).toContain('  M design.md')
    await ui.unmount()
  })

  test('closing the tab stops the poll', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    const ui = await openFiles($, seen)
    await ui.unmount()
    expect(await tree($, 'close')).toBe('Tree closed.')
    const statsAfterClose = seen.stats.length
    touch(seen, `${GIT_DIR}/index`)
    await seen.clock.advance(30_000)
    expect(seen.stats.length).toBe(statsAfterClose)
    expect(seen.runs).toHaveLength(1)
  })

  test('session end cancels the poll, the 2 s gap and the retry', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'exit', exitCode: 128, stderr: 'fatal' })
    underTool(on)
    const ui = await openFiles($, seen)
    expect((await headerOf(ui)).slice(-2)).toEqual(['retry in 10s  [ retry ]', NOW_EMPTY])
    seen.answer = { kind: 'ok', stdout: CLEAN }
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(1)
    await ui.unmount()
    await $.session.end({ reason: 'other', sessionId: 's1', resume: { id: 's1' } })
    await start($)
    const next = await mountSettled($, seen, 'terminal')
    expect(seen.runs).toHaveLength(2)
    const statsOfNewSession = seen.stats.length
    await seen.clock.advance(12_000)
    expect(seen.stats.length - statsOfNewSession).toBe(12)
    expect(seen.runs).toHaveLength(2)
    expect(await headerOf(next)).toEqual(['Files  app · main · clean', CONTROLS, NOW_EMPTY])
    await next.unmount()
  })

  test('session end during a slow run: the old run neither marks the new tab slow nor overwrites its status', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, {
      kind: 'ok',
      stdout: statusOf([changed('.M', 'README.md')]),
      tookMs: 8000,
    })
    const first = await openFiles($, seen)
    await first.unmount()
    await seen.clock.advance(1000)
    await $.session.end({ reason: 'other', sessionId: 's1', resume: { id: 's1' } })
    seen.answer = { kind: 'ok', stdout: CLEAN }
    await start($)
    const ui = await mountSettled($, seen, 'terminal')
    expect(await headerOf(ui)).toEqual(['Files  app · main · clean', CONTROLS, NOW_EMPTY])
    await seen.clock.advance(4000)
    expect(await headerOf(ui)).toEqual(['Files  app · main · clean', CONTROLS, NOW_EMPTY])
    await seen.clock.advance(3000)
    expect(seen.inFlight).toBe(0)
    await ui.redraw()
    expect(await headerOf(ui)).toEqual(['Files  app · main · clean', CONTROLS, NOW_EMPTY])
    expect(await treeLines(ui)).toContain('  README.md')
    expect(seen.runs).toHaveLength(2)
    await ui.unmount()
  })

  test('a change of working folder during a run: the next run waits for the run of the new folder', async ($, on) => {
    const seen = gitWorld(on, [...GIT_APP, ['sub', [file('s.ts')]]], {
      kind: 'ok',
      stdout: CLEAN,
      tookMs: 5000,
    })
    underTool(on)
    const ui = await openFiles($, seen)
    seen.cwd = `${ROOT}/sub`
    seen.answer = { kind: 'ok', stdout: statusOf([changed('.M', 'sub/s.ts')]), tookMs: 8000 }
    await ui.redraw()
    await seen.clock.settle()
    expect(seen.runs.map((run) => run.cwd)).toEqual([ROOT, `${ROOT}/sub`])
    await seen.clock.advance(5000)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/sub/t.ts`, content: 't' })
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(2)
    await seen.clock.advance(3000)
    expect(seen.runs).toHaveLength(3)
    expect(seen.mostInFlight).toBe(2)
    expect(await treeLines(ui)).toEqual(['M s.ts'])
    await seen.clock.advance(8000)
    await ui.unmount()
  })
})

describe('git status: errors', () => {
  test('git exits non-zero: the header and the error line say so, the tree stays, and a retry follows in 10 s', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, {
      kind: 'exit',
      exitCode: 128,
      stderr: 'fatal: detected dubious ownership',
    })
    await openTab($)
    for (const surface of SURFACES) {
      const ui = await mountSettled($, seen, surface)
      expect(await headerOf(ui)).toEqual([
        'Files  app · git status failed',
        ...controlsOn(surface),
        'git status failed: exit 128.',
        'Run git status in a shell to see why.',
        'retry in 10s  [ retry ]',
        NOW_EMPTY,
      ])
      expect((await ui.find({ type: 'Text', text: /exit 128/ }))?.props.color).toBe('error')
      expect(await treeLines(ui)).toContain('▸ docs/')
      await ui.unmount()
    }
    expect(seen.logs.some((log) => log.includes('dubious ownership'))).toBe(true)
    const ui = await mountFiles($, 'terminal')
    await seen.clock.advance(2000)
    expect((await headerOf(ui)).slice(-2)).toEqual(['retry in 8s  [ retry ]', NOW_EMPTY])
    seen.answer = { kind: 'ok', stdout: APP_CHANGES }
    await seen.clock.advance(8000)
    expect(seen.runs).toHaveLength(2)
    expect(await headerOf(ui)).toEqual([
      'Files  app · main ↑1 · 6 changed',
      UPSTREAM_LINE,
      CONTROLS,
      NOW_EMPTY,
    ])
    await ui.unmount()
  })

  test('a second failure waits for the retry button', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'exit', exitCode: 1, stderr: 'boom' })
    const ui = await openFiles($, seen)
    await seen.clock.advance(10_000)
    expect(seen.runs).toHaveLength(2)
    expect((await headerOf(ui)).slice(-2)).toEqual(['[ retry ]', NOW_EMPTY])
    await seen.clock.advance(30_000)
    expect(seen.runs).toHaveLength(2)
    seen.answer = { kind: 'ok', stdout: CLEAN }
    await ui.press({ key: 'retry' })
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(3)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
    await ui.unmount()
  })

  test('git does not answer in 10 s: it reads git status first, then shows the error line, and the tree stays', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, {
      kind: 'reject',
      message: 'the command was still running after 10000 ms',
      tookMs: 10_000,
    })
    const ui = await openFiles($, seen)
    expect(await headerOf(ui)).toEqual(['Files  app', CONTROLS, 'Reading git status…', NOW_EMPTY])
    await seen.clock.advance(6000)
    expect(await headerOf(ui)).toEqual(['Files  app', CONTROLS, 'Reading git status…', NOW_EMPTY])
    await seen.clock.advance(4000)
    expect((await headerOf(ui)).slice(0, 3)).toEqual([
      'Files  app · git status failed',
      CONTROLS,
      'git status failed: no answer in 10 s.',
    ])
    expect(await treeLines(ui)).toContain('▸ docs/')
    await ui.unmount()
  })

  test('git is not on PATH: the header says git not found, and no run follows a change', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'reject', message: 'spawn git ENOENT', tookMs: 0 })
    const ui = await openFiles($, seen)
    expect(await headerOf(ui)).toEqual([
      'Files  app · git not found',
      CONTROLS,
      'git is not on PATH, so git status',
      'is not shown.',
      NOW_EMPTY,
    ])
    expect(await ui.find({ key: 'retry' })).toBeUndefined()
    touch(seen, `${GIT_DIR}/index`)
    await seen.clock.advance(30_000)
    expect(seen.runs).toHaveLength(1)
    expect(await treeLines(ui)).toContain('  README.md')
    await ui.unmount()
  })

  test('git takes over 5 s: the header and a warning show the age of the last status', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, {
      kind: 'ok',
      stdout: statusOf([changed('.M', 'README.md')]),
    })
    const ui = await openFiles($, seen)
    await seen.clock.advance(120_000)
    seen.answer = { kind: 'ok', stdout: APP_CHANGES, tookMs: 6000 }
    touch(seen, `${GIT_DIR}/index`)
    await seen.clock.advance(2000)
    await seen.clock.advance(4999)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · 1 changed')
    await seen.clock.advance(1)
    expect(await headerOf(ui)).toEqual([
      'Files  app · main · 1 changed · 2m old',
      CONTROLS,
      'git status took over 5 s; showing',
      'the status of 2m ago.  [ retry ]',
      NOW_EMPTY,
    ])
    expect((await ui.find({ type: 'Text', text: /took over 5 s/ }))?.props.color).toBe('warning')
    expect(await treeLines(ui)).toContain('M README.md')
    await seen.clock.advance(1000)
    expect(await headerOf(ui)).toEqual([
      'Files  app · main ↑1 · 6 changed',
      UPSTREAM_LINE,
      CONTROLS,
      NOW_EMPTY,
    ])
    await ui.unmount()
  })

  test('after two runs over 5 s, git status skips untracked files and the tab says so', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES, tookMs: 5001 })
    const ui = await openFiles($, seen)
    await seen.clock.advance(5001)
    expect(await headerOf(ui)).toEqual([
      'Files  app · main ↑1 · 6 changed',
      UPSTREAM_LINE,
      CONTROLS,
      NOW_EMPTY,
    ])
    touch(seen, `${GIT_DIR}/index`)
    await seen.clock.advance(2000)
    await seen.clock.advance(5001)
    expect(seen.runs.map((run) => run.argv.at(-3))).toEqual([
      '--untracked-files=normal',
      '--untracked-files=normal',
    ])
    expect((await headerOf(ui)).slice(3)).toEqual([
      'git status took over 5 s twice, so',
      'untracked files are not shown.',
      NOW_EMPTY,
    ])
    seen.answer = { kind: 'ok', stdout: CLEAN }
    touch(seen, `${GIT_DIR}/index`)
    await seen.clock.advance(2000)
    expect(seen.runs.at(-1)?.argv.at(-3)).toBe('--untracked-files=no')
    expect(seen.runs).toHaveLength(3)
    await ui.unmount()
  })

  test('output over 4 MiB: the cut last record is dropped and the cut note shows', async ($, on) => {
    const whole = [changed('.M', 'docs/design.md'), changed('.M', 'docs/mocks.md')]
    const seen = gitWorld(on, GIT_APP, {
      kind: 'ok',
      stdout: `${statusOf(whole)}${changed('.M', 'docs/guide.md').slice(0, -4)}`,
      isCut: true,
    })
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:docs' })
    const lines = await treeLines(ui)
    expect(lines.slice(2, 8)).toEqual([
      '▾ docs/  M2',
      '  M design.md',
      '    filetree.md',
      '    guide.md',
      '    install.md',
      '  M mocks.md',
    ])
    expect(lines.slice(-2)).toEqual([
      'git status is over 4 MiB; the first',
      '2 entries are marked.',
    ])
    expect((await ui.find({ type: 'Text', text: /over 4 MiB/ }))?.props.color).toBe('warning')
    expect((await headerOf(ui))[0]).toBe('Files  app · main · 2 changed')
    seen.answer = {
      kind: 'ok',
      stdout: `${statusOf(whole)}${renamed('R.', 'docs/guide.md', 'docs/old-guide.md').slice(0, -6)}`,
      isCut: true,
    }
    touch(seen, `${GIT_DIR}/index`)
    await seen.clock.advance(2000)
    expect(await treeLines(ui)).toContain('    guide.md')
    expect((await treeLines(ui)).slice(-1)).toEqual(['2 entries are marked.'])
    seen.answer = { kind: 'ok', stdout: statusOf(whole) }
    touch(seen, `${GIT_DIR}/index`)
    await seen.clock.advance(2000)
    expect(await treeLines(ui)).not.toContain('2 entries are marked.')
    await ui.unmount()
  })
})

type ToolAnswer = 'ok' | 'deny' | 'error' | 'throw'

type FakeTool = { answer: ToolAnswer; tookMs?: number; result?: unknown }

const SCOUT = 'a1b2c3d4e5f6'
const HELPER = 'f00dfeed0123'

function boardAgent(id: string, names: { type: string; label?: string }) {
  return {
    id,
    startedAt: 1,
    isSpawnSeen: true,
    seenAt: 1,
    endedAt: null,
    tools: 0,
    running: [],
    last: null,
    description: null,
    type: names.type,
    name: null,
    parentId: null,
    listedStatus: 'running' as const,
    isListed: true,
    hasLoopEvents: true,
    ...(names.label === undefined ? {} : { label: names.label }),
  }
}

function boardKnowsScout(on: On): void {
  on('state.get', { plugin: 'handily-board', key: 'agents' }, () => ({
    value: { value: [boardAgent(SCOUT, { type: 'Explore', label: 'scout' })], version: 1 },
  }))
}

type ToolThisBuildLacks = (input: { tool: string } & Record<string, unknown>) => Promise<unknown>

async function grep($: Engine, input: Record<string, unknown>): Promise<void> {
  const call = $.tool.call as unknown as ToolThisBuildLacks
  await call({ tool: 'Grep', ...input })
}

function fakeTools(on: On, seen: World, tools: ReadonlyMap<string, FakeTool>): void {
  on('tool.call', async (_$, e) => {
    const tool = tools.get(e.tool) ?? { answer: 'ok' }
    if (tool.tookMs !== undefined) await seen.clock.sleep(tool.tookMs)
    switch (tool.answer) {
      case 'ok':
        return { result: tool.result ?? '' }
      case 'deny':
        return { deny: 'The person refused the call.' }
      case 'error':
        return { isError: true as const, result: 'boom', text: 'boom' }
      case 'throw':
        throw new Error('the tool broke')
    }
  })
}

async function edit($: Engine, path: string, agentId?: string): Promise<void> {
  await $.tool.call({
    tool: 'Edit',
    file_path: `${ROOT}/${path}`,
    old_string: 'a',
    new_string: 'b',
    ...(agentId === undefined ? {} : { agentId }),
  })
}

async function read($: Engine, path: string, agentId?: string): Promise<void> {
  await $.tool.call({
    tool: 'Read',
    file_path: `${ROOT}/${path}`,
    ...(agentId === undefined ? {} : { agentId }),
  })
}

async function mainEditsScoutReads($: Engine, seen: World): Promise<void> {
  await edit($, 'hooks/pane.tsx')
  await seen.clock.advance(2000)
  await read($, 'docs/design.md', SCOUT)
  await seen.clock.advance(2000)
}

describe('marks: which agent read or edited each file', () => {
  for (const surface of SURFACES) {
    test(`an edit by main and a read by a subagent mark both rows with label and age, and Now lists both agents on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await mainEditsScoutReads($, seen)
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      expect(await screen(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface),
        'Now  2 agents',
        '✎ main      hooks/pane.tsx             4s',
        '◦ scout     docs/design.md             2s',
        ruleOn(surface),
        '▸ .git/  not listed',
        '▸ node_modules/  not listed',
        '▾ docs/  M2 ?1',
        '  M design.md             ◦ scout      2s',
        '  ? filetree.md',
        '    guide.md',
        '    install.md',
        '  M mocks.md',
        '▾ hooks/  M1 D1',
        '  ▸ dist/  not listed',
        '  D old-pane.tsx',
        '  M pane.tsx              ✎ main       4s',
        '    register.tsx',
        '▸ scripts/',
        '  .gitignore',
        'M README.md',
      ])
      expect((await ui.find({ type: 'Text', text: 'Now' }))?.props.bold).toBe(true)
      expect((await ui.find({ type: 'Text', text: /^ {2}4s$/ }))?.props.dimColor).toBe(true)
      expect((await ui.find({ type: 'Text', text: /^pane\.tsx$/ }))?.props.color).toBe('warning')
      await ui.unmount()
    })
  }

  test('a file two agents touched shows the latest with +1, and an agent the board has not labelled shows the first 8 characters of its id', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    await read($, 'docs/mocks.md', SCOUT)
    await seen.clock.advance(60_000)
    await edit($, 'docs/mocks.md')
    await read($, 'hooks/register.tsx', HELPER)
    await seen.clock.advance(1000)
    await ui.press({ key: 'open:docs' })
    await ui.press({ key: 'open:hooks' })
    const lines = await screen(ui)
    expect(lines).toContain('  M mocks.md              ✎ main +1    1s')
    expect(lines).toContain('    register.tsx          ◦ f00dfeed   1s')
    expect(lines.slice(3, 7)).toEqual([
      'Now  3 agents',
      '✎ main      docs/mocks.md              1s',
      '◦ scout     docs/mocks.md              1m',
      '◦ f00dfeed  hooks/register.tsx         1s',
    ])
    await ui.unmount()
  })

  test('the ages follow the short form of the board: seconds, minutes, hours, days, rounded down', async ($, on) => {
    const seen = world(on, APP)
    fakeTools(on, seen, new Map())
    await openTab($)
    const ui = await mountSettled($, seen, 'terminal')
    await read($, 'README.md')
    const ages: string[] = []
    for (const wait of [59_999, 1, 3_480_000, 60_000, 79_200_000, 3_600_000]) {
      await seen.clock.advance(wait)
      await ui.redraw(DOCKED_PANE)
      ages.push(
        (await treeLines(ui)).find((line) => line.startsWith('  README.md'))?.slice(-3) ?? '',
      )
    }
    expect(ages).toEqual(['59s', ' 1m', '59m', ' 1h', '23h', ' 1d'])
    await ui.unmount()
  })
})

describe('marks: narrow docks and inline', () => {
  async function touched($: Engine, seen: World): Promise<void> {
    await read($, 'docs/mocks.md', SCOUT)
    await mainEditsScoutReads($, seen)
    await edit($, 'docs/mocks.md')
    await seen.clock.advance(1000)
  }

  for (const surface of SURFACES) {
    test(`at body 30 the age drops and the agent cuts to 5 on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface, 'dock', 30)
      await touched($, seen)
      await ui.press({ key: 'open:docs' })
      const lines = await screen(ui, 30)
      expect(lines.slice(2, 7)).toEqual([
        '[ work only ] [ refresh ]',
        '{agent: all}',
        'Now  2 agents',
        '✎ main  docs/mocks.md',
        '◦ scout docs/design.md',
      ])
      expect(lines).toContain('▾ docs/  M2 ?1')
      expect(lines).toContain('  M design.md          ◦ scout')
      expect(lines).toContain('  M mocks.md           ✎ main+')
      expect(lines).toContain('▸ hooks/  M1 D1        ✎ main')
      await ui.unmount()
    })

    test(`at body 24 the agent drops from the rows, and the mark and the git letter stay on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface, 'dock', 24)
      await touched($, seen)
      await ui.press({ key: 'open:docs' })
      const lines = await screen(ui, 24)
      expect(lines.slice(2, 7)).toEqual([
        '[ work only ]',
        '[ refresh ] {agent: all}',
        'Now  2 agents',
        '✎ main  docs/mocks.md',
        '◦ scout docs/design.md',
      ])
      expect(lines).toContain('  M design.md          ◦')
      expect(lines).toContain('  M mocks.md           ✎')
      await ui.redraw({ ...paneProps('dock', 24), view: { agentId: SCOUT } })
      expect((await screen(ui, 24)).slice(2, 8)).toEqual([
        '[ v: work only ]',
        '[ r: refresh ]',
        '{agent: scout}',
        'scout is in view, so',
        'only scout shows',
        'Now  scout',
      ])
      await ui.unmount()
    })

    test(`inline above the prompt, the flat rows carry the marks and the header the agent filter on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface, 'inline', 76)
      await touched($, seen)
      await ui.redraw(paneProps('inline', 76))
      const lines = await screen(ui, 76)
      expect(lines[0]).toBe(
        'Files  app · main ↑1 · 6 changed{agent: all}  [ i: +/- ] [ r: refresh ]',
      )
      expect(lines.slice(1)).toEqual([
        inlineRow('M docs/mocks.md', '✎ main +1       1s'),
        inlineRow('M docs/design.md', '◦ scout         3s'),
        '? docs/filetree.md',
        'D hooks/old-pane.tsx',
        inlineRow('M hooks/pane.tsx', '✎ main          5s'),
        'M README.md',
      ])
      expect(lines.some((line) => line.startsWith('Now'))).toBe(false)
      await ui.unmount()
    })
  }
})

describe('marks: a call that is denied or fails', () => {
  for (const surface of SURFACES) {
    for (const answer of ['deny', 'error', 'throw'] as const) {
      test(`a ${answer} removes the mark of the call, and an earlier read of the file shows again on the ${surface}`, async ($, on) => {
        const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
        fakeTools(on, seen, new Map([['Edit', { answer, tookMs: 1000 }]]))
        const ui = await openFiles($, seen, surface)
        await ui.press({ key: 'open:hooks' })
        await read($, 'hooks/pane.tsx')
        await seen.clock.advance(5000)
        const call = edit($, 'hooks/register.tsx', SCOUT).catch(() => undefined)
        const again = edit($, 'hooks/pane.tsx').catch(() => undefined)
        await seen.clock.advance(500)
        expect(await treeLines(ui)).toContain('    register.tsx          ✎ a1b2c3d4  now')
        expect(await treeLines(ui)).toContain('  M pane.tsx              ✎ main      now')
        expect(await headerOf(ui)).toContain('Now  2 agents')
        await seen.clock.advance(500)
        await Promise.all([call, again])
        await ui.redraw(DOCKED_PANE)
        expect(await treeLines(ui)).toContain('    register.tsx')
        expect(await treeLines(ui)).toContain('  M pane.tsx              ◦ main       6s')
        expect((await headerOf(ui)).slice(2 + controlsOn(surface).length)).toEqual([
          'Now  1 agent',
          '◦ main      hooks/pane.tsx             6s',
        ])
        await ui.unmount()
      })
    }
  }

  test('a denied call that was the only touch leaves Now empty', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    fakeTools(on, seen, new Map([['Read', { answer: 'deny' }]]))
    const ui = await openFiles($, seen)
    await read($, 'README.md', SCOUT)
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    expect(await treeLines(ui)).toContain('  README.md')
    await ui.unmount()
  })
})

describe('marks: the agent filter', () => {
  for (const surface of SURFACES) {
    test(`when the person opens the scout transcript, only scout shows, and the main view shows all again on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await read($, 'hooks/register.tsx', SCOUT)
      await mainEditsScoutReads($, seen)
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      await ui.redraw({ ...DOCKED_PANE, view: { agentId: SCOUT } })
      expect(await headerOf(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface, '[ work only ] {agent: scout} [ refresh ]'),
        'scout is in view, so only scout shows',
        'Now  scout',
        '◦ scout     docs/design.md             2s',
      ])
      const tree = await treeLines(ui)
      expect(tree).toContain('▾ docs/  M2 ?1')
      expect(tree).toContain('▾ hooks/  M1 D1')
      expect(tree).toContain('  M pane.tsx')
      expect(tree).toContain('    register.tsx          ◦ scout      4s')
      expect(tree.filter((line) => line.includes('main'))).toEqual([])
      await ui.redraw(DOCKED_PANE)
      const controls = controlsOn(surface)
      expect((await headerOf(ui)).slice(2, 3 + controls.length)).toEqual([
        ...controls,
        'Now  2 agents',
      ])
      expect(await treeLines(ui)).toContain('  M pane.tsx              ✎ main       4s')
      await ui.unmount()
    })
  }

  test('the person picks an agent in the filter, and the view of a transcript wins over the pick', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    await openTab($)
    const ui = await $.ui.mount({
      plugin: PLUGIN,
      surface: 'terminal',
      component: 'Pane',
      requestId: PANE,
      props: DOCKED_PANE,
    })
    await seen.clock.settle()
    await mainEditsScoutReads($, seen)
    const filter = await ui.find({ key: 'agent' })
    expect(filter?.props.options).toEqual([
      { value: 'all', label: 'all' },
      { value: 'main', label: 'main' },
      { value: `agent:${SCOUT}`, label: 'scout' },
    ])
    await ui.select({ key: 'agent', value: 'main' })
    expect((await headerOf(ui)).slice(2)).toEqual([
      '[ all files ] {agent: main} [ refresh ]',
      'Now  main',
      '✎ main      hooks/pane.tsx             4s',
    ])
    await ui.redraw({ ...DOCKED_PANE, view: { agentId: SCOUT } })
    expect((await headerOf(ui))[2]).toBe('[ all files ] {agent: scout} [ refresh ]')
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[2]).toBe('[ all files ] {agent: main} [ refresh ]')
    await ui.select({ key: 'agent', value: 'all' })
    expect((await headerOf(ui))[3]).toBe('Now  2 agents')
    await ui.unmount()
  })
})

describe('marks: a Grep', () => {
  const GEN = numbered(40).map((entry) => `src/gen/${entry.name}`)
  const BIG: [string, FsEntry[]][] = [
    ['.', [folder('src'), file('README.md')]],
    ['src', [folder('gen')]],
    ['src/gen', numbered(40)],
  ]
  const forms = [
    { surface: 'terminal' as const, form: 'relative', names: GEN },
    { surface: 'desktop' as const, form: 'absolute', names: GEN.map((name) => `${ROOT}/${name}`) },
  ]

  for (const { surface, form, names } of forms) {
    test(`a Grep that returns 40 files with ${form} paths reveals 12, and Now counts the other 28 on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, BIG, { kind: 'ok', stdout: CLEAN })
      const result = { mode: 'files_with_matches', numFiles: names.length, filenames: names }
      fakeTools(on, seen, new Map([['Grep', { answer: 'ok', result }]]))
      const ui = await openFiles($, seen, surface)
      await grep($, { pattern: 'export', output_mode: 'files_with_matches' })
      await seen.clock.advance(9000)
      await ui.press({ key: 'open:src' })
      await ui.press({ key: 'open:src/gen' })
      expect((await headerOf(ui)).slice(1 + controlsOn(surface).length)).toEqual([
        'Now  1 agent',
        '◦ main      src/gen/a0001.ts           9s',
        '  and 28 more files from one Grep',
      ])
      const tree = await treeLines(ui)
      const marked = tree.filter((line) => line.includes('◦ main'))
      expect(marked).toEqual([
        ...numbered(12).map((entry) => `      ${entry.name}${' '.repeat(12)}◦ main       9s`),
      ])
      expect(tree).toContain('      a0013.ts')
      await ui.unmount()
    })
  }

  test('a Grep that fails or finds nothing marks no file', async ($, on) => {
    const seen = gitWorld(on, BIG, { kind: 'ok', stdout: CLEAN })
    fakeTools(on, seen, new Map([['Grep', { answer: 'ok', result: { filenames: [] } }]]))
    const ui = await openFiles($, seen)
    await grep($, { pattern: 'nothing' })
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    await ui.unmount()
  })
})

type ShellRun = { tookMs: number; writesAt: number; write: (seen: World) => void }

function shellTools(on: On, seen: World, runs: ReadonlyMap<string, ShellRun>): void {
  on('tool.call', async (_$, e) => {
    const input: Readonly<Record<string, unknown>> = e
    const run = typeof input.command === 'string' ? runs.get(input.command) : undefined
    if (run !== undefined) {
      await seen.clock.sleep(run.writesAt)
      run.write(seen)
      await seen.clock.sleep(run.tookMs - run.writesAt)
    }
    return { result: '' }
  })
}

const READ_ONLY: ShellRun = { tookMs: 0, writesAt: 0, write: () => undefined }

function bash($: Engine, command: string, agentId?: string): Promise<unknown> {
  return $.tool.call({ tool: 'Bash', command, ...(agentId === undefined ? {} : { agentId }) })
}

function trackedFile(seen: World, path: string): void {
  seen.files.set(`${ROOT}/${path}`, { kind: 'file', text: 'x', mtimeMs: 1 })
}

function written(seen: World, path: string): void {
  const at = `${ROOT}/${path}`
  const found = seen.files.get(at)
  if (found === undefined) throw new Error(`no fake file ${at}`)
  seen.files.set(at, { ...found, mtimeMs: seen.clock.now() })
}

function modified(seen: World, paths: readonly string[]): void {
  seen.answer = { kind: 'ok', stdout: statusOf(paths.map((path) => changed('.M', path))) }
}

function editWrites(on: On, seen: World, path: string): void {
  on('tool.call', { tool: 'Edit' }, (_$, e, next) => {
    written(seen, path)
    modified(seen, [path])
    return next(e)
  })
}

describe('marks: a Bash call', () => {
  for (const surface of SURFACES) {
    test(`a Bash call by a subagent that changes two tracked files marks both rows with that agent after one status run on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'docs/design.md')]),
      })
      trackedFile(seen, 'docs/design.md')
      trackedFile(seen, 'hooks/pane.tsx')
      trackedFile(seen, 'docs/mocks.md')
      const build: ShellRun = {
        tookMs: 0,
        writesAt: 0,
        write: (world) => {
          written(world, 'docs/design.md')
          written(world, 'hooks/pane.tsx')
          modified(world, ['docs/design.md', 'hooks/pane.tsx'])
        },
      }
      shellTools(on, seen, new Map([['npm run build', build]]))
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      const call = bash($, 'npm run build', SCOUT)
      await seen.clock.advance(2000)
      await call
      expect(seen.runs).toHaveLength(2)
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      expect((await headerOf(ui)).slice(1 + controlsOn(surface).length)).toEqual([
        'Now  1 agent',
        '✎ scout     docs/design.md             2s',
        '  and 1 more file from one Bash',
      ])
      const tree = await treeLines(ui)
      expect(tree.filter((line) => line.includes('✎'))).toEqual([
        '  M design.md             ✎ scout      2s',
        '  M pane.tsx              ✎ scout      2s',
      ])
      expect(tree).toContain('    mocks.md')
      await seen.clock.advance(60_000)
      expect(seen.runs).toHaveLength(2)
      await ui.unmount()
    })

    test(`two Bash calls that write and overlap mark the changed rows 2 agents, and the open row names both, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
      trackedFile(seen, 'docs/mocks.md')
      trackedFile(seen, 'hooks/pane.tsx')
      const generate: ShellRun = {
        tookMs: 3000,
        writesAt: 1000,
        write: (world) => {
          written(world, 'hooks/pane.tsx')
          modified(world, ['hooks/pane.tsx'])
        },
      }
      const format: ShellRun = {
        tookMs: 3000,
        writesAt: 2000,
        write: (world) => {
          written(world, 'docs/mocks.md')
          modified(world, ['docs/mocks.md', 'hooks/pane.tsx'])
        },
      }
      shellTools(
        on,
        seen,
        new Map([
          ['npm run gen', generate],
          ['npm run format', format],
        ]),
      )
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      const main = bash($, 'npm run gen')
      await seen.clock.advance(500)
      const scout = bash($, 'npm run format', SCOUT)
      await seen.clock.advance(3500)
      await Promise.all([main, scout])
      await seen.clock.advance(2000)
      expect(seen.runs).toHaveLength(3)
      await openRow(ui, ['docs', 'hooks'], 'docs/mocks.md')
      expect((await headerOf(ui)).slice(1 + controlsOn(surface).length)).toEqual([NOW_EMPTY])
      const tree = await treeLines(ui)
      const row = tree.indexOf('  M mocks.md              ✎ 2 agents   2s')
      expect(tree.slice(row, row + 3)).toEqual([
        '  M mocks.md              ✎ 2 agents   2s',
        '      changed while Bash of main and',
        '      scout ran 2s ago',
      ])
      expect(tree).toContain('  M pane.tsx              ✎ 2 agents   2s')
      expect(tree.some((line) => / ✎ (main|scout) /.test(line))).toBe(false)
      await ui.unmount()
    })
  }

  test('a file that the person changed before a read-only Bash call gets no mark', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    shellTools(on, seen, new Map([['git diff', READ_ONLY]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    await seen.clock.advance(10_000)
    written(seen, 'README.md')
    modified(seen, ['README.md'])
    await seen.clock.advance(10_000)
    expect(seen.runs).toHaveLength(1)
    const call = bash($, 'git diff', SCOUT)
    await seen.clock.advance(2000)
    await call
    expect(seen.runs).toHaveLength(3)
    expect(await treeLines(ui)).toContain('M README.md')
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    await ui.unmount()
  })

  test('a file that a background writer changed after the Bash call ended gets no mark', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    shellTools(on, seen, new Map([['npm test', READ_ONLY]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const call = bash($, 'npm test', SCOUT)
    await seen.clock.advance(1000)
    await call
    written(seen, 'README.md')
    modified(seen, ['README.md'])
    await seen.clock.advance(1000)
    expect(seen.runs).toHaveLength(2)
    expect(await treeLines(ui)).toContain('M README.md')
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    await ui.unmount()
  })

  test('a call that ended before the change is not counted, even when it overlaps the call that made it', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'hooks/pane.tsx')
    const lint: ShellRun = { tookMs: 1000, writesAt: 0, write: () => undefined }
    const generate: ShellRun = {
      tookMs: 2500,
      writesAt: 2000,
      write: (world) => {
        written(world, 'hooks/pane.tsx')
        modified(world, ['hooks/pane.tsx'])
      },
    }
    shellTools(
      on,
      seen,
      new Map([
        ['npm run lint', lint],
        ['npm run gen', generate],
      ]),
    )
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const main = bash($, 'npm run lint')
    await seen.clock.advance(500)
    const scout = bash($, 'npm run gen', SCOUT)
    await seen.clock.advance(4500)
    await Promise.all([main, scout])
    expect(seen.runs).toHaveLength(3)
    await ui.press({ key: 'open:hooks' })
    expect(await treeLines(ui)).toContain('  M pane.tsx              ✎ scout      2s')
    await ui.unmount()
  })

  test('an Edit by a subagent during a read-only Bash call of main marks 2 agents, never main alone', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    editWrites(on, seen, 'README.md')
    shellTools(on, seen, new Map([['npm run lint', { ...READ_ONLY, tookMs: 3000 }]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const main = bash($, 'npm run lint')
    await seen.clock.advance(1000)
    await edit($, 'README.md', SCOUT)
    await seen.clock.advance(4000)
    await main
    await ui.redraw(DOCKED_PANE)
    const tree = await treeLines(ui)
    expect(tree).toContain('M README.md               ✎ 2 agents   2s')
    expect(tree.some((line) => line.includes('✎ main'))).toBe(false)
    await ui.unmount()
  })

  test('an Edit and then a Bash call that writes nothing leave the Edit mark alone', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    editWrites(on, seen, 'README.md')
    shellTools(on, seen, new Map())
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    await edit($, 'README.md')
    await bash($, 'npm test', SCOUT)
    await seen.clock.advance(2000)
    expect(seen.runs).toHaveLength(3)
    expect(await treeLines(ui)).toContain('M README.md               ✎ main       2s')
    expect((await headerOf(ui)).slice(2)).toEqual([
      'Now  1 agent',
      '✎ main      README.md                  2s',
    ])
    await ui.unmount()
  })

  test('a Bash call that the person denies marks no file', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    on('tool.call', { tool: 'Bash' }, () => {
      written(seen, 'README.md')
      modified(seen, ['README.md'])
      return { deny: 'The person refused the call.' }
    })
    const ui = await openFiles($, seen)
    await bash($, 'npm run build', SCOUT).catch(() => undefined)
    await seen.clock.advance(2000)
    expect(seen.runs).toHaveLength(2)
    expect(await treeLines(ui)).toContain('M README.md')
    await ui.unmount()
  })

  test('a Bash call that starts during a git status run waits for it and starts no run beside it', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    const build: ShellRun = {
      tookMs: 0,
      writesAt: 0,
      write: (world) => {
        written(world, 'README.md')
        modified(world, ['README.md'])
      },
    }
    shellTools(on, seen, new Map([['npm run build', build]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    seen.answer = { kind: 'ok', stdout: CLEAN, tookMs: 500 }
    await seen.clock.advance(2000)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    const call = bash($, 'npm run build', SCOUT)
    await seen.clock.advance(400)
    expect(seen.runs).toHaveLength(2)
    await seen.clock.advance(4000)
    await call
    expect(seen.runs).toHaveLength(3)
    expect(seen.mostInFlight).toBe(1)
    await ui.redraw(DOCKED_PANE)
    expect(await treeLines(ui)).toContain('M README.md               ✎ scout      3s')
    await ui.unmount()
  })

  test('a Bash call that waits over 1 s for a slow git status runs on with no baseline and marks no file', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    const build: ShellRun = {
      tookMs: 1000,
      writesAt: 500,
      write: (world) => {
        written(world, 'README.md')
        modified(world, ['README.md'])
      },
    }
    shellTools(on, seen, new Map([['npm run build', build]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    seen.answer = { kind: 'ok', stdout: CLEAN, tookMs: 3000 }
    await seen.clock.advance(2000)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    const call = bash($, 'npm run build', SCOUT)
    await seen.clock.advance(20_000)
    await call
    expect(seen.mostInFlight).toBe(1)
    expect(await treeLines(ui)).toContain('M README.md')
    expect((await screen(ui)).some((line) => line.includes('scout'))).toBe(false)
    await ui.unmount()
  })

  test('a change while a call with no baseline ran gets no mark, even for the call that has one', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    const build: ShellRun = {
      tookMs: 1000,
      writesAt: 500,
      write: (world) => {
        written(world, 'README.md')
        modified(world, ['README.md'])
      },
    }
    shellTools(
      on,
      seen,
      new Map([
        ['npm run serve', { ...READ_ONLY, tookMs: 6000 }],
        ['npm run build', build],
      ]),
    )
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const main = bash($, 'npm run serve')
    seen.answer = { kind: 'ok', stdout: CLEAN, tookMs: 3000 }
    await seen.clock.advance(2000)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    const scout = bash($, 'npm run build', SCOUT)
    await seen.clock.advance(10_000)
    await Promise.all([main, scout])
    expect(seen.runs).toHaveLength(4)
    const tree = await treeLines(ui)
    expect(tree).toContain('M README.md')
    expect(tree.some((line) => line.includes('✎'))).toBe(false)
    await ui.unmount()
  })

  test('a Bash call that never ends stops counting at the end of the turn', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    shellTools(on, seen, new Map([['npm run serve', { ...READ_ONLY, tookMs: 60_000 }]]))
    on('turn.complete', () => ({ text: '' }))
    on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const call = bash($, 'npm run serve', SCOUT)
    await seen.clock.advance(1000)
    await $.turn.complete({
      turnId: 'main-turn',
      reason: 'answer',
      answer: 'done',
      durationMs: 1,
      isAborted: false,
    })
    await seen.clock.advance(1000)
    written(seen, 'README.md')
    modified(seen, ['README.md'])
    await $.prompt.submit({ text: 'go on', wait: false, origin: { kind: 'composer' } })
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(2)
    expect(await treeLines(ui)).toContain('M README.md')
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    await seen.clock.advance(60_000)
    await call
    await ui.unmount()
  })

  for (const surface of SURFACES) {
    test(`outside a git repo a Bash call lists the open folders again and marks the new and changed files, with no process, on the ${surface}`, async ($, on) => {
      const seen = world(on, APP)
      const write: ShellRun = {
        tookMs: 1000,
        writesAt: 500,
        write: (world) => {
          world.folders.set('docs', [
            file('mocks.md'),
            file('design.md'),
            file('install.md'),
            { ...file('guide.md'), size: 9, mtimeMs: world.clock.now() },
            { ...file('plan.md'), mtimeMs: world.clock.now() },
          ])
          world.folders.set('hooks', [file('pane.tsx'), folder('dist'), file('new.tsx')])
        },
      }
      shellTools(on, seen, new Map([['make notes', write]]))
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:docs' })
      const listedBefore = seen.listed.length
      const call = bash($, 'make notes', SCOUT)
      await seen.clock.advance(6000)
      await call
      await ui.redraw(DOCKED_PANE)
      expect(seen.listed.slice(listedBefore)).toEqual(['.', 'docs', '.', 'docs'])
      expect(seen.runs).toEqual([])
      expect(await screen(ui)).toEqual([
        'Files  app · not a git repo',
        ...controlsOn(surface),
        'No git status here; git init adds it.',
        'Now  1 agent',
        '✎ scout     docs/guide.md              5s',
        '  and 1 more file from one Bash',
        ruleOn(surface),
        '▸ .git/  not listed',
        '▸ node_modules/  not listed',
        '▾ docs/',
        '    design.md',
        '    guide.md              ✎ scout      5s',
        '    install.md',
        '    mocks.md',
        '    plan.md               ✎ scout      5s',
        '▸ hooks/',
        '▸ scripts/',
        '  .gitignore',
        '  README.md',
      ])
      await ui.unmount()
    })
  }

  test('outside a git repo a file that the person added before a read-only Bash call gets no mark', async ($, on) => {
    const seen = world(on, APP)
    shellTools(on, seen, new Map([['ls', READ_ONLY]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:docs' })
    await seen.clock.advance(10_000)
    seen.folders.set('docs', [
      file('mocks.md'),
      file('design.md'),
      file('install.md'),
      file('guide.md'),
      { ...file('person.md'), mtimeMs: seen.clock.now() },
    ])
    await seen.clock.advance(60_000)
    const call = bash($, 'ls', SCOUT)
    await seen.clock.advance(1000)
    await call
    await ui.redraw(DOCKED_PANE)
    const lines = await screen(ui)
    expect(lines).toContain('    person.md')
    expect(lines.some((line) => line.includes('✎'))).toBe(false)
    expect(seen.runs).toEqual([])
    await ui.unmount()
  })

  test('outside a git repo a Bash call lists again only the open folders, not a closed one', async ($, on) => {
    const seen = world(on, APP)
    shellTools(on, seen, new Map([['ls', READ_ONLY]]))
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:docs' })
    await ui.press({ key: 'open:docs' })
    const listedBefore = seen.listed.length
    const call = bash($, 'ls')
    await seen.clock.advance(1000)
    await call
    expect(seen.listed.slice(listedBefore)).toEqual(['.', '.'])
    await ui.unmount()
  })

  test('the call records stay bounded while no baseline is taken, and a call that never ends goes at the turn end', () => {
    const shell = newShell(newTouches())
    beginShellRun(shell, { id: 'stuck', agent: SCOUT, baseline: undefined, startedAt: 0 })
    for (let index = 1; index <= 200; index += 1) {
      const id = `call-${String(index)}`
      beginShellRun(shell, { id, agent: '', baseline: undefined, startedAt: index * 10 })
      endShellRun(shell, { id, hasRun: true, endedAt: index * 10 + 5 })
    }
    expect(shell.runs.size).toBe(1)
    endTurn(shell, { agent: SCOUT, at: 5000 })
    expect(shell.runs.size).toBe(0)
  })
})

const MIB = 1024 * 1024
const DIFF_ARGV = [
  'git',
  '-c',
  'core.quotePath=false',
  '--literal-pathspecs',
  'diff',
  'HEAD',
  '--no-color',
  '--no-ext-diff',
  '--no-renames',
  '--src-prefix=a/',
  '--dst-prefix=b/',
  '--no-relative',
  '--',
]
const DIFF_COMMAND = DIFF_ARGV.join(' ')
const BACKSLASH = String.fromCharCode(0x5c)
const ESCAPE = String.fromCharCode(0x1b)
const RIGHT_TO_LEFT = String.fromCharCode(0x202e)
const NUL = String.fromCharCode(0)
const HUNK_A = [
  '@@ -1,3 +1,4 @@',
  ' const a = 1',
  '-const b = 2',
  '+const b = 3',
  '+const c = 4',
  ' const d = 5',
].join('\n')
const HUNK_B = ['@@ -40,2 +41,2 @@', '-old', '+new', ' same'].join('\n')

function textFile(seen: World, path: string, text: string, extra: Partial<FakeFile> = {}): void {
  seen.files.set(`${ROOT}/${path}`, { kind: 'file', text, mtimeMs: 1, ...extra })
}

function lineText(count: number, width = 0): string {
  return Array.from({ length: count }, (_, index) =>
    `line ${String(index + 1)}`.padEnd(width, 'x'),
  ).join('\n')
}

function fileDiff(path: string, hunks: readonly string[]): string {
  return [
    `diff --git a/${path} b/${path}`,
    'index 1111111..2222222 100644',
    `--- a/${path}`,
    `+++ b/${path}`,
    ...hunks,
    '',
  ].join('\n')
}

function addingHunk(start: number, lines: number): string {
  const context = Array.from({ length: lines - 1 }, (_, index) => ` c${String(index)}`)
  const header = `@@ -${String(start)},${String(lines - 1)} +${String(start)},${String(lines)} @@`
  return [header, ...context, '+added'].join('\n')
}

function diffRuns(seen: World): GitRun[] {
  return seen.runs.filter((run) => run.argv[4] === 'diff')
}

async function codeOf(ui: { find: Mounted['find'] }): Promise<Record<string, unknown> | undefined> {
  return (await ui.find({ type: 'Code' }))?.props
}

async function openRow(
  ui: { press: Mounted['press'] },
  folders: readonly string[],
  path: string,
): Promise<void> {
  for (const one of folders) await ui.press({ key: `open:${one}` })
  await ui.press({ key: `file:${path}` })
}

async function folderDiff(
  ui: { press: Mounted['press'] },
  folders: readonly string[],
  path: string,
): Promise<void> {
  await openRow(ui, folders, path)
  await ui.press({ key: 'diff-folder' })
}

describe('preview and diff: the open row', () => {
  for (const surface of SURFACES) {
    test(`a press on a file row opens it with its agents, its git state and four buttons, one row at a time, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await read($, 'docs/mocks.md', SCOUT)
      await seen.clock.advance(120_000)
      await edit($, 'docs/mocks.md')
      await seen.clock.advance(60_000)
      await openRow(ui, ['docs'], 'docs/mocks.md')
      const lines = await treeLines(ui)
      const row = lines.indexOf('  M mocks.md              ✎ main +1    1m')
      expect(lines.slice(row, row + 7)).toEqual([
        '  M mocks.md              ✎ main +1    1m',
        '      edited by main 1m ago',
        '      read by scout 3m ago',
        '      modified, not staged',
        '      [ preview ] [ diff ] [ copy path ]',
        '      [ @ to prompt ] [ diff docs/ ]',
        '▸ hooks/  M1 D1',
      ])
      expect((await ui.findAll({ type: 'Button' })).map((button) => button.key)).toEqual(
        expect.arrayContaining(['preview', 'diff', 'copy-path', 'to-prompt', 'diff-folder']),
      )
      expect((await ui.find({ key: 'preview' }))?.props.hotkey).toBeUndefined()
      await ui.press({ key: 'file:docs/design.md' })
      const other = await treeLines(ui)
      expect(other).not.toContain('      edited by main 1m ago')
      expect(other.slice(other.indexOf('  M design.md') + 1).slice(0, 2)).toEqual([
        '      modified, not staged',
        '      [ preview ] [ diff ] [ copy path ]',
      ])
      await ui.press({ key: 'file:docs/design.md' })
      expect(await treeLines(ui)).not.toContain('      modified, not staged')
      expect(await ui.find({ key: 'preview' })).toBeUndefined()
      await ui.unmount()
    })
  }

  test('outside a git repo the open row has no diff button', async ($, on) => {
    const seen = world(on, APP)
    const ui = await openFiles($, seen)
    await openRow(ui, [], 'README.md')
    expect((await treeLines(ui)).slice(-2)).toEqual([
      '    [ preview ] [ copy path ]',
      '    [ @ to prompt ]',
    ])
    expect(await ui.find({ key: 'diff' })).toBeUndefined()
    await ui.unmount()
  })
})

describe('preview and diff: preview', () => {
  for (const surface of SURFACES) {
    test(`preview of a long file shows a Code element with a gutter, at most 2000 lines and a note, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      textFile(seen, 'hooks/pane.tsx', `${lineText(3000)}\n`)
      const ui = await openFiles($, seen, surface)
      await openRow(ui, ['hooks'], 'hooks/pane.tsx')
      await ui.press({ key: 'preview' })
      expect(await screen(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        '[ back ] [ diff ] [ copy path ]',
        'hooks/pane.tsx  M · 3,000 lines',
        'first 2,000 lines shown of 3,000',
        RULE_41,
        '(Code)',
      ])
      expect(await codeOf(ui)).toMatchObject({
        source: lineText(2000),
        path: 'hooks/pane.tsx',
        startLine: 1,
      })
      expect((await codeOf(ui))?.format).toBeUndefined()
      expect((await ui.find({ type: 'Text', text: /^first 2,000/ }))?.props.dimColor).toBe(true)
      expect((await ui.find({ type: 'Text', text: 'M' }))?.props.color).toBe('warning')
      await ui.press({ key: 'back' })
      expect(await treeLines(ui)).toContain('  M pane.tsx')
      expect(await ui.find({ type: 'Code' })).toBeUndefined()
      await ui.unmount()
    })
  }

  test('preview of a file of 2000 lines or fewer has no cut note', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    textFile(seen, 'hooks/pane.tsx', lineText(2000))
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/pane.tsx')
    await ui.press({ key: 'preview' })
    expect((await screen(ui)).slice(2, 4)).toEqual(['hooks/pane.tsx  M · 2,000 lines', RULE_41])
    expect((await codeOf(ui))?.source).toBe(lineText(2000))
    await ui.unmount()
  })

  test('preview stops below 100000 characters in the whole drawing, on a line boundary, and says how many lines it shows', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    textFile(seen, 'hooks/pane.tsx', lineText(1500, 99))
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/pane.tsx')
    await ui.press({ key: 'preview' })
    const source = String((await codeOf(ui))?.source)
    const shown = source.split('\n').length
    expect(shown).toBeGreaterThan(900)
    expect(shown).toBeLessThan(1000)
    expect(source).toBe(lineText(shown, 99))
    expect((await screen(ui))[3]).toBe(
      `first ${shown.toLocaleString('en-US')} lines shown of 1,500`,
    )
    await ui.drawn()
    expect(seen.logs.filter((line) => line.includes('characters of text'))).toEqual([])
    await ui.unmount()
  })

  test('preview of a file with one very long line shows the start of it and says the line is cut', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    textFile(seen, 'hooks/pane.tsx', 'x'.repeat(150_000))
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/pane.tsx')
    await ui.press({ key: 'preview' })
    expect((await screen(ui)).slice(2, 5)).toEqual([
      'hooks/pane.tsx  M · 1 line',
      'the first line is too long; it is cut',
      RULE_41,
    ])
    const source = String((await codeOf(ui))?.source)
    expect(source.length).toBeGreaterThan(90_000)
    expect(source.length).toBeLessThan(100_000)
    await ui.drawn()
    await ui.unmount()
  })

  test('preview of a Markdown file uses the Markdown element and shows the latest agent', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    fakeTools(on, seen, new Map())
    textFile(seen, 'docs/mocks.md', '# Mocks\n\nThe tree.\n')
    const ui = await openFiles($, seen, 'desktop')
    await read($, 'docs/mocks.md')
    await seen.clock.advance(4000)
    await openRow(ui, ['docs'], 'docs/mocks.md')
    await ui.press({ key: 'preview' })
    expect((await screen(ui)).slice(2)).toEqual([
      'docs/mocks.md  M · 3 lines',
      'read by main 4s ago',
      RULE_41,
      '(Markdown)',
    ])
    expect((await ui.find({ type: 'Markdown' }))?.props.text).toBe('# Mocks\n\nThe tree.')
    await ui.unmount()
  })

  test('preview escapes control and bidi characters and drops the carriage return of a line end', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    textFile(seen, 'hooks/pane.tsx', `a${ESCAPE}b\r\nc${RIGHT_TO_LEFT}d\r\n`)
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/pane.tsx')
    await ui.press({ key: 'preview' })
    expect((await codeOf(ui))?.source).toBe(`a${BACKSLASH}u001bb\nc${BACKSLASH}u202ed`)
    await ui.drawn()
    await ui.unmount()
  })

  for (const surface of SURFACES) {
    test(`a binary, an over 4 MiB, an unreadable and a deleted file each show their one-line note on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [file('dump.sql'), file('key.pem'), file('logo.png')]]], {
        kind: 'ok',
        stdout: statusOf([changed('.D', 'old.tsx')]),
      })
      textFile(seen, 'logo.png', `PNG${NUL}x`, { size: 48 * 1024 })
      textFile(seen, 'dump.sql', 'select 1;', { size: 210 * MIB })
      textFile(seen, 'key.pem', 'secret', { denial: "EACCES: permission denied, open 'key.pem'" })
      const ui = await openFiles($, seen, surface)
      const notes: string[][] = []
      for (const name of ['logo.png', 'dump.sql', 'key.pem', 'old.tsx']) {
        await ui.press({ key: `file:${name}` })
        await ui.press({ key: 'preview' })
        const lines = await screen(ui)
        notes.push(lines.slice(2, lines.indexOf(RULE_41)))
        expect(await ui.find({ type: 'Code' })).toBeUndefined()
        await ui.press({ key: 'back' })
      }
      expect(notes).toEqual([
        ['logo.png  · 48K', 'binary file, no preview'],
        ['dump.sql  · 210M', 'over 4 MiB, no preview'],
        ['key.pem', 'Cannot read it: permission denied.'],
        ['old.tsx  D', 'deleted; [ diff ] shows what it held'],
      ])
      expect(seen.reads).not.toContain(`${ROOT}/dump.sql`)
      expect(seen.reads).not.toContain(`${ROOT}/old.tsx`)
      await ui.unmount()
    })
  }

  test('the unreadable note draws in the error colour and the binary note draws dim', async ($, on) => {
    const seen = gitWorld(on, [['.', [file('key.pem'), file('logo.png')]]], {
      kind: 'ok',
      stdout: CLEAN,
    })
    textFile(seen, 'key.pem', 'secret', { denial: "EACCES: permission denied, open 'key.pem'" })
    textFile(seen, 'logo.png', `PNG${NUL}`)
    const ui = await openFiles($, seen)
    await openRow(ui, [], 'key.pem')
    await ui.press({ key: 'preview' })
    expect((await ui.find({ type: 'Text', text: /^Cannot read it/ }))?.props.color).toBe('error')
    await ui.press({ key: 'back' })
    await ui.press({ key: 'file:logo.png' })
    await ui.press({ key: 'preview' })
    expect((await ui.find({ type: 'Text', text: /^binary file/ }))?.props.dimColor).toBe(true)
    await ui.unmount()
  })
})

describe('preview and diff: diff', () => {
  for (const surface of SURFACES) {
    test(`diff of a changed file runs one git diff and shows its hunks in a Code element in diff format on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      seen.diffAnswer = { kind: 'ok', stdout: fileDiff('hooks/pane.tsx', [HUNK_A, HUNK_B]) }
      const ui = await openFiles($, seen, surface)
      await openRow(ui, ['hooks'], 'hooks/pane.tsx')
      await ui.press({ key: 'diff' })
      expect(diffRuns(seen)).toEqual([
        { argv: [...DIFF_ARGV, 'hooks/pane.tsx'], cwd: ROOT, timeoutMs: 10_000 },
      ])
      expect(await screen(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        '[ back ] [ preview ] [ copy path ]',
        'hooks/pane.tsx  M · +3 -2 vs HEAD',
        RULE_41,
        '(Code)',
      ])
      expect(await codeOf(ui)).toMatchObject({
        source: `${HUNK_A}\n${HUNK_B}`,
        path: 'hooks/pane.tsx',
        format: 'diff',
      })
      await ui.press({ key: 'preview' })
      expect((await screen(ui))[1]).toBe('[ back ] [ diff ] [ copy path ]')
      expect(diffRuns(seen)).toHaveLength(1)
      await ui.unmount()
    })
  }

  test('a diff over 2000 lines is cut at a hunk boundary and says how many hunks it shows', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    const hunks = [addingHunk(1, 1000), addingHunk(2000, 900), addingHunk(5000, 500)]
    seen.diffAnswer = { kind: 'ok', stdout: fileDiff('hooks/pane.tsx', hunks) }
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/pane.tsx')
    await ui.press({ key: 'diff' })
    expect((await screen(ui)).slice(2, 4)).toEqual([
      'hooks/pane.tsx  M · +3 -0 vs HEAD',
      'first 2 of 3 hunks shown',
    ])
    expect((await codeOf(ui))?.source).toBe(hunks.slice(0, 2).join('\n'))
    await ui.unmount()
  })

  test('a git diff cut at 4 MiB drops the hunk that the limit cut and says so', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    const whole = fileDiff('hooks/pane.tsx', [HUNK_A, HUNK_B])
    seen.diffAnswer = { kind: 'ok', stdout: whole.slice(0, whole.indexOf('+new')), isCut: true }
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/pane.tsx')
    await ui.press({ key: 'diff' })
    expect((await screen(ui)).slice(2, 5)).toEqual([
      'hooks/pane.tsx  M · +2 -1 vs HEAD',
      'git diff is over 4 MiB; the rest is not',
      'shown.',
    ])
    expect((await codeOf(ui))?.source).toBe(HUNK_A)
    await ui.unmount()
  })

  for (const surface of SURFACES) {
    test(`diff of an untracked file builds one added hunk from the file text and runs no process on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      textFile(seen, 'docs/filetree.md', 'one\ntwo\nthree\n')
      const ui = await openFiles($, seen, surface)
      const before = seen.runs.length
      await openRow(ui, ['docs'], 'docs/filetree.md')
      await ui.press({ key: 'diff' })
      expect(seen.runs).toHaveLength(before)
      expect((await screen(ui)).slice(1)).toEqual([
        '[ back ] [ preview ] [ copy path ]',
        'docs/filetree.md  ? · new, 3 lines',
        RULE_41,
        '(Code)',
      ])
      expect(await codeOf(ui)).toMatchObject({
        source: '@@ -0,0 +1,3 @@\n+one\n+two\n+three',
        format: 'diff',
      })
      await ui.unmount()
    })
  }

  test('in a repo with no commit, the diff shows the file whole from its text and runs no process', async ($, on) => {
    const seen = gitWorld(on, [['.', [file('README.md')]]], {
      kind: 'ok',
      stdout: statusOf([changed('A.', 'README.md')], { oid: '(initial)' }),
    })
    textFile(seen, 'README.md', 'hello\n')
    const ui = await openFiles($, seen)
    const before = seen.runs.length
    await openRow(ui, [], 'README.md')
    await ui.press({ key: 'diff' })
    expect(seen.runs).toHaveLength(before)
    expect((await screen(ui)).slice(2, 5)).toEqual([
      'README.md  A · new, 1 line',
      'every file is new; diff shows it whole',
      RULE_41,
    ])
    expect((await codeOf(ui))?.source).toBe('@@ -0,0 +1,1 @@\n+hello')
    await ui.unmount()
  })

  test('a long untracked file is cut to a hunk whose header counts the lines it shows', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    textFile(seen, 'docs/filetree.md', lineText(2500))
    const ui = await openFiles($, seen)
    await openRow(ui, ['docs'], 'docs/filetree.md')
    await ui.press({ key: 'diff' })
    expect((await screen(ui)).slice(2, 4)).toEqual([
      'docs/filetree.md  ? · new, 2,500 lines',
      'first 1,999 lines shown of 2,500',
    ])
    const source = String((await codeOf(ui))?.source)
    expect(source.split('\n')).toHaveLength(2000)
    expect(source.startsWith('@@ -0,0 +1,1999 @@\n+line 1\n')).toBe(true)
    await ui.unmount()
  })

  test('a deleted file shows what it held through the diff', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    const removed = ['@@ -1,2 +0,0 @@', '-export const old = 1', '-export const gone = 2'].join(
      '\n',
    )
    seen.diffAnswer = { kind: 'ok', stdout: fileDiff('hooks/old-pane.tsx', [removed]) }
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/old-pane.tsx')
    await ui.press({ key: 'diff' })
    expect((await screen(ui))[2]).toBe('hooks/old-pane.tsx  D · +0 -2 vs HEAD')
    expect((await codeOf(ui))?.source).toBe(removed)
    await ui.unmount()
  })

  test('a binary change, no change, a failed git diff and a repo whose HEAD is missing each say so', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    textFile(seen, 'hooks/pane.tsx', 'const a = 1\n')
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/pane.tsx')
    const binary = [
      'diff --git a/hooks/pane.tsx b/hooks/pane.tsx',
      'Binary files a/hooks/pane.tsx and b/hooks/pane.tsx differ',
      '',
    ].join('\n')
    const answers: GitAnswer[] = [
      { kind: 'ok', stdout: binary },
      { kind: 'ok', stdout: '' },
      { kind: 'exit', exitCode: 129, stderr: 'usage: git diff' },
      { kind: 'exit', exitCode: 128, stderr: "fatal: bad revision 'HEAD'" },
    ]
    const shown: string[][] = []
    for (const answer of answers) {
      seen.diffAnswer = answer
      await ui.press({ key: 'diff' })
      const lines = await screen(ui)
      shown.push(lines.slice(2, lines.indexOf(RULE_41)))
      await ui.press({ key: 'back' })
    }
    expect(shown).toEqual([
      ['hooks/pane.tsx  M', 'binary file changed'],
      ['hooks/pane.tsx  M', 'no change against HEAD'],
      ['hooks/pane.tsx', 'git diff failed: exit 129.', 'Run git diff in a shell to see why.'],
      ['hooks/pane.tsx  M · new, 1 line', 'every file is new; diff shows it whole'],
    ])
    expect(diffRuns(seen)).toHaveLength(4)
    await ui.unmount()
  })
})

describe('preview and diff: a folder', () => {
  for (const surface of SURFACES) {
    test(`the folder diff button of an opened file row shows one Code per changed file of its folder, from one git diff, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      const design = ['@@ -1 +1 @@', '-a', '+b'].join('\n')
      const mocks = ['@@ -0,0 +1 @@', '+c'].join('\n')
      seen.diffAnswer = {
        kind: 'ok',
        stdout: `${fileDiff('docs/design.md', [design])}${fileDiff('docs/mocks.md', [mocks])}`,
      }
      textFile(seen, 'docs/filetree.md', 'new\n')
      const ui = await openFiles($, seen, surface)
      await folderDiff(ui, ['docs'], 'docs/design.md')
      expect(diffRuns(seen)).toEqual([
        {
          argv: [...DIFF_ARGV, 'docs/design.md', 'docs/mocks.md'],
          cwd: ROOT,
          timeoutMs: 10_000,
        },
      ])
      expect((await screen(ui)).slice(1)).toEqual([
        '[ back ] [ copy path ]',
        'docs/  3 changed files vs HEAD',
        RULE_41,
        'docs/design.md  M +1 -1',
        '(Code)',
        'docs/filetree.md  ? new, 1 line',
        '(Code)',
        'docs/mocks.md  M +1 -0',
        '(Code)',
      ])
      const codes = await ui.findAll({ type: 'Code' })
      expect(codes.map((code) => code.props.source)).toEqual([
        design,
        '@@ -0,0 +1,1 @@\n+new',
        mocks,
      ])
      expect(codes.every((code) => code.props.format === 'diff')).toBe(true)
      expect((await ui.find({ type: 'Text', text: 'docs/design.md' }))?.props.bold).toBe(true)
      await ui.unmount()
    })
  }

  test('a folder of 60 changed files shows the first 50 and copies the git diff command', async ($, on) => {
    const names = numbered(60).map((entry) => `src/gen/${entry.name}`)
    const seen = gitWorld(
      on,
      [
        ['.', [folder('src')]],
        ['src', [folder('gen')]],
        ['src/gen', numbered(60)],
      ],
      { kind: 'ok', stdout: statusOf(names.map((name) => changed('.M', name))) },
    )
    const context = Array.from({ length: 60 }, (_, index) => ` ${String(index).padEnd(79, 'y')}`)
    const hunk = ['@@ -1,60 +1,60 @@', ...context].join('\n')
    seen.diffAnswer = {
      kind: 'ok',
      stdout: names
        .slice(0, 50)
        .map((name) => fileDiff(name, [hunk]))
        .join(''),
    }
    const copies: { text: string; surface: string | undefined }[] = []
    on('ui.copy', (_$, e) => {
      copies.push({ text: e.text, surface: e.surface })
      return { value: { isCopied: true as const } }
    })
    const ui = await openFiles($, seen)
    await folderDiff(ui, ['src', 'src/gen'], 'src/gen/a0001.ts')
    const codes = await ui.findAll({ type: 'Code' })
    expect(codes.length).toBeGreaterThan(10)
    expect(codes.length).toBeLessThan(50)
    expect(codes.slice(0, -1).every((code) => code.props.source === hunk)).toBe(true)
    const last = String(codes.at(-1)?.props.source)
    const [lastHeader, ...lastBody] = last.split('\n')
    const shownCount = String(lastBody.length)
    expect(lastHeader).toBe(`@@ -1,${shownCount} +1,${shownCount} @@`)
    expect(lastBody).toEqual(context.slice(0, lastBody.length))
    const lines = await screen(ui)
    expect(lines.filter((line) => /^hunk cut: \d+ of 60 lines shown$/.test(line))).toHaveLength(1)
    expect(lines.filter((line) => line === 'not shown; the pane is full')).toHaveLength(
      50 - codes.length,
    )
    await ui.drawn()
    expect(diffRuns(seen).map((run) => run.argv.slice(DIFF_ARGV.length))).toEqual([
      names.slice(0, 50),
    ])
    expect((await screen(ui)).slice(2, 5)).toEqual([
      'src/gen/  60 changed files vs HEAD',
      'first 50 of 60 changed files shown',
      '[ copy the git diff command ]',
    ])
    await ui.press({ key: 'copy-command' })
    expect(copies).toEqual([{ text: `${DIFF_COMMAND} src/gen`, surface: 'terminal' }])
    await ui.unmount()
  })
})

describe('preview and diff: copy path and @ to prompt', () => {
  for (const surface of SURFACES) {
    test(`copy path copies the path on the surface that pressed it, and @ to prompt fills it without sending, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      const copies: { text: string; surface: string | undefined }[] = []
      const fills: { text: string; mode: string | undefined }[] = []
      const submitted: string[] = []
      on('ui.copy', (_$, e) => {
        copies.push({ text: e.text, surface: e.surface })
        return { value: { isCopied: true as const } }
      })
      on('prompt.fill', (_$, e) => {
        fills.push({ text: e.text, mode: e.mode })
        return { isFilled: true }
      })
      on('prompt.submit', (_$, e) => {
        submitted.push(e.text)
        return { text: e.text }
      })
      textFile(seen, 'docs/design.md', 'text\n')
      const ui = await openFiles($, seen, surface)
      await openRow(ui, ['docs'], 'docs/design.md')
      await ui.press({ key: 'copy-path' })
      await ui.press({ key: 'to-prompt' })
      await ui.press({ key: 'preview' })
      await ui.press({ key: 'copy-path' })
      expect(copies).toEqual([
        { text: 'docs/design.md', surface },
        { text: 'docs/design.md', surface },
      ])
      expect(fills).toEqual([{ text: '@docs/design.md', mode: 'insert' }])
      expect(submitted).toEqual([])
      await ui.unmount()
    })
  }

  test('@ to prompt quotes a path with a space', async ($, on) => {
    const seen = gitWorld(on, [['.', [file('a b.md')]]], { kind: 'ok', stdout: CLEAN })
    const fills: string[] = []
    on('prompt.fill', (_$, e) => {
      fills.push(e.text)
      return { isFilled: true }
    })
    const ui = await openFiles($, seen)
    await openRow(ui, [], 'a b.md')
    await ui.press({ key: 'to-prompt' })
    expect(fills).toEqual(['@"a b.md"'])
    await ui.unmount()
  })

  test('a copy path that no app answered says the text may still have been copied', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    on('ui.copy', () => ({ value: { isCopied: false as const, reason: 'unanswered' as const } }))
    await copyDesignPath($, seen, 'terminal')
    expect(seen.toasts).toEqual([
      '■ Not copied'.padEnd(TOAST_COLUMNS) +
        'no app answered the copy'.padEnd(TOAST_COLUMNS) +
        'the text may still have been copied',
    ])
  })

  test('an @ to prompt that no app answered says the text may still be in the prompt box', () => {
    expect(notFilledWhy('unanswered')).toEqual([
      'no app answered',
      'the text may still be in the prompt box',
    ])
    expect(notFilledWhy(undefined)).toEqual(['a hook kept it out'])
    expect(
      toastText([marked('blocked', 'Not in the prompt'), ...notFilledWhy('unanswered')], 'plain'),
    ).toBe(
      '■ Not in the prompt'.padEnd(TOAST_COLUMNS) +
        'no app answered'.padEnd(TOAST_COLUMNS) +
        'the text may still be in the prompt box',
    )
  })
})

const ONE_LINE_HUNK = ['@@ -1 +1 @@', '-x', '+X'].join('\n')

function quotedDiff(quoted: string): string {
  return [
    `diff --git "a/${quoted}" "b/${quoted}"`,
    'index 587be6b..62d8fe9 100644',
    `--- "a/${quoted}"`,
    `+++ "b/${quoted}"`,
    ONE_LINE_HUNK,
    '',
  ].join('\n')
}

describe('preview and diff: names, renames and cuts as git prints them', () => {
  test('a diff finds the files whose names git quotes, escapes or ends with a tab', async ($, on) => {
    const names = ['café.txt', 'nl\nname.txt', 'q"uote.txt', 'sp ace.txt']
    const seen = gitWorld(
      on,
      [
        ['.', [folder('n')]],
        ['n', names.map(file)],
      ],
      {
        kind: 'ok',
        stdout: statusOf(names.map((name) => changed('.M', `n/${name}`))),
      },
    )
    const space = [
      'diff --git a/n/sp ace.txt b/n/sp ace.txt',
      'index 587be6b..62d8fe9 100644',
      '--- a/n/sp ace.txt\t',
      '+++ b/n/sp ace.txt\t',
      ONE_LINE_HUNK,
      '',
    ].join('\n')
    seen.diffAnswer = {
      kind: 'ok',
      stdout: [
        quotedDiff(`n/caf${BACKSLASH}303${BACKSLASH}251.txt`),
        quotedDiff(`n/nl${BACKSLASH}nname.txt`),
        quotedDiff(`n/q${BACKSLASH}"uote.txt`),
        space,
      ].join(''),
    }
    const ui = await openFiles($, seen)
    await folderDiff(ui, ['n'], `n/${names[0] ?? ''}`)
    expect(diffRuns(seen).map((run) => run.argv)).toEqual([
      [...DIFF_ARGV, ...names.map((name) => `n/${name}`)],
    ])
    const lines = await screen(ui)
    expect(lines).not.toContain('no change against HEAD')
    expect(lines.filter((line) => line.endsWith('M +1 -1'))).toHaveLength(4)
    const codes = await ui.findAll({ type: 'Code' })
    expect(codes.map((code) => code.props.source)).toEqual(names.map(() => ONE_LINE_HUNK))
    await ui.unmount()
  })

  test('a name that starts with a colon or holds a glob goes to git as a literal path', async ($, on) => {
    const seen = gitWorld(on, [['.', [file(':k.txt')]]], {
      kind: 'ok',
      stdout: statusOf([changed('.M', ':k.txt')]),
    })
    seen.diffAnswer = { kind: 'ok', stdout: fileDiff(':k.txt', [ONE_LINE_HUNK]) }
    const ui = await openFiles($, seen)
    await openRow(ui, [], ':k.txt')
    await ui.press({ key: 'diff' })
    expect(diffRuns(seen).map((run) => run.argv)).toEqual([[...DIFF_ARGV, ':k.txt']])
    expect(DIFF_ARGV.indexOf('--literal-pathspecs')).toBeLessThan(DIFF_ARGV.indexOf('diff'))
    expect((await codeOf(ui))?.source).toBe(ONE_LINE_HUNK)
    await ui.unmount()
  })

  test('a file moved by hand shows the deleted file and the new file, each with its lines', async ($, on) => {
    const seen = gitWorld(
      on,
      [
        ['.', [folder('r')]],
        ['r', [file('new.txt')]],
      ],
      {
        kind: 'ok',
        stdout: statusOf([changed('A.', 'r/new.txt'), changed('.D', 'r/old.txt')]),
      },
    )
    const added = ['@@ -0,0 +1,3 @@', '+moved', '+lines', '+here'].join('\n')
    const removed = ['@@ -1,3 +0,0 @@', '-moved', '-lines', '-here'].join('\n')
    seen.diffAnswer = {
      kind: 'ok',
      stdout: [
        'diff --git a/r/new.txt b/r/new.txt',
        'new file mode 100644',
        'index 0000000..147176a',
        '--- /dev/null',
        '+++ b/r/new.txt',
        added,
        'diff --git a/r/old.txt b/r/old.txt',
        'deleted file mode 100644',
        'index 147176a..0000000',
        '--- a/r/old.txt',
        '+++ /dev/null',
        removed,
        '',
      ].join('\n'),
    }
    const ui = await openFiles($, seen)
    await folderDiff(ui, ['r'], 'r/new.txt')
    expect(diffRuns(seen)[0]?.argv).toContain('--no-renames')
    expect((await ui.findAll({ type: 'Code' })).map((code) => code.props.source)).toEqual([
      added,
      removed,
    ])
    expect((await screen(ui)).slice(4)).toEqual([
      'r/new.txt  A +3 -0',
      '(Code)',
      'r/old.txt  D +0 -3',
      '(Code)',
    ])
    await ui.unmount()
  })

  test('the copied git diff command quotes each argument for a shell', async ($, on) => {
    const folderName = "it's src"
    const names = numbered(51).map((entry) => `${folderName}/${entry.name}`)
    const seen = gitWorld(
      on,
      [
        ['.', [folder(folderName)]],
        [folderName, numbered(51)],
      ],
      {
        kind: 'ok',
        stdout: statusOf(names.map((name) => changed('.M', name))),
      },
    )
    const copies: string[] = []
    on('ui.copy', (_$, e) => {
      copies.push(e.text)
      return { value: { isCopied: true as const } }
    })
    const ui = await openFiles($, seen)
    await folderDiff(ui, [folderName], `${folderName}/a0001.ts`)
    await ui.press({ key: 'copy-command' })
    expect(copies).toEqual([`${DIFF_COMMAND} 'it'${BACKSLASH}''s src'`])
    await ui.unmount()
  })

  test('after the 4 MiB cut, the files that git did not reach say so, not no change', async ($, on) => {
    const names = ['c/a.ts', 'c/b.ts', 'c/d.ts']
    const seen = gitWorld(
      on,
      [
        ['.', [folder('c')]],
        ['c', [file('a.ts'), file('b.ts'), file('d.ts')]],
      ],
      { kind: 'ok', stdout: statusOf(names.map((name) => changed('.M', name))) },
    )
    const whole = `${fileDiff('c/a.ts', [ONE_LINE_HUNK])}${fileDiff('c/b.ts', [HUNK_A])}`
    seen.diffAnswer = { kind: 'ok', stdout: whole.slice(0, whole.indexOf('+const c')), isCut: true }
    const ui = await openFiles($, seen)
    await folderDiff(ui, ['c'], 'c/a.ts')
    const lines = await screen(ui)
    expect(lines.slice(lines.indexOf(RULE_41) + 1)).toEqual([
      'c/a.ts  M +1 -1',
      '(Code)',
      'c/b.ts  M',
      'not shown; git diff was cut at 4 MiB',
      'c/d.ts  M',
      'not shown; git diff was cut at 4 MiB',
    ])
    await ui.unmount()
  })

  test('one hunk larger than the pane shows its first lines under a recounted header and says the hunk is cut', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    const removed = Array.from({ length: 1500 }, (_, index) => `-old ${String(index)}`)
    const added = Array.from({ length: 1500 }, (_, index) => `+new ${String(index)}`)
    const big = ['@@ -1,1500 +1,1500 @@ export function pane', ...removed, ...added].join('\n')
    seen.diffAnswer = { kind: 'ok', stdout: fileDiff('hooks/pane.tsx', [big, HUNK_B]) }
    const ui = await openFiles($, seen)
    await openRow(ui, ['hooks'], 'hooks/pane.tsx')
    await ui.press({ key: 'diff' })
    expect((await screen(ui)).slice(2, 5)).toEqual([
      'hooks/pane.tsx  M · +1,501 -1,501 vs HEAD',
      'hunk cut: 1,999 of 3,000 lines shown',
      'first 1 of 2 hunks shown',
    ])
    const source = String((await codeOf(ui))?.source)
    expect(source).toBe(
      ['@@ -1,1500 +1,499 @@ export function pane', ...removed, ...added.slice(0, 499)].join('\n'),
    )
    await ui.unmount()
  })

  test('an untracked folder and a folder inside it draw their counts with no folder diff button, and a file in it diffs from its text', async ($, on) => {
    const seen = gitWorld(
      on,
      [
        ['.', [folder('scratch')]],
        ['scratch', [file('notes.md'), folder('deep')]],
        ['scratch/deep', [file('g.ts')]],
      ],
      { kind: 'ok', stdout: statusOf([untracked('scratch/')]) },
    )
    textFile(seen, 'scratch/deep/g.ts', 'g\n')
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:scratch' })
    await ui.press({ key: 'open:scratch/deep' })
    expect((await treeLines(ui)).slice(0, 2)).toEqual(['▾ scratch/  ?', '  ▾ deep/  ?'])
    const before = seen.runs.length
    await ui.press({ key: 'file:scratch/deep/g.ts' })
    expect(await ui.find({ key: 'diff-folder' })).toBeUndefined()
    await ui.press({ key: 'diff' })
    expect(seen.runs).toHaveLength(before)
    expect((await codeOf(ui))?.source).toBe('@@ -0,0 +1,1 @@\n+g')
    await ui.unmount()
  })

  test('when the session folder is inside an untracked folder, no folder has a diff button and a file diffs from its text', async ($, on) => {
    const seen = world(on, [
      ['.', [folder('deep'), file('a.ts')]],
      ['deep', [file('g.ts')]],
    ])
    seen.files.set('/work/.git', { kind: 'dir', text: '', mtimeMs: 1 })
    gitFolder(seen, '/work/.git')
    seen.answer = { kind: 'ok', stdout: statusOf([untracked('app/')]) }
    textFile(seen, 'a.ts', 'a\n')
    const ui = await openFiles($, seen)
    expect(await treeLines(ui)).toEqual(['▸ deep/  ?', '? a.ts'])
    const before = seen.runs.length
    await openRow(ui, [], 'a.ts')
    expect(await ui.find({ key: 'diff-folder' })).toBeUndefined()
    await ui.press({ key: 'diff' })
    expect(seen.runs).toHaveLength(before)
    expect((await codeOf(ui))?.source).toBe('@@ -0,0 +1,1 @@\n+a')
    await ui.unmount()
  })
})

const WORK_APP: [string, FsEntry[]][] = [
  ...GIT_APP.map(([path, entries]): [string, FsEntry[]] =>
    path === '.' ? [path, [...entries, folder('scratch')]] : [path, entries],
  ),
  ['scratch', [file('notes.md')]],
]

const WORK_CHANGES = statusOf([...APP_RECORDS, untracked('scratch/')], { ab: '+1 -0' })

const WORK_CONTROLS = '[ all files ] {agent: all} [ refresh ]'

const WORK_NOTE = 'work view: touched and changed files'

async function mountWork($: Engine, seen: World, surface: RenderSurface, columns = 41) {
  await openTab($)
  const ui = await mountFiles($, surface, 'dock', columns, 'work')
  await seen.clock.settle()
  return ui
}

async function mountDefault($: Engine, surface: RenderSurface) {
  return $.ui.mount({
    plugin: PLUGIN,
    surface,
    component: 'Pane',
    requestId: PANE,
    props: DOCKED_PANE,
  })
}

async function workTouches($: Engine, seen: World): Promise<void> {
  await read($, 'hooks/register.tsx', SCOUT)
  await seen.clock.advance(36_000)
  await mainEditsScoutReads($, seen)
}

const WORK_TREE = [
  '▾ docs/  M2 ?1',
  '  M design.md             ◦ scout      2s',
  '  ? filetree.md',
  '  M mocks.md',
  '▾ hooks/  M1 D1',
  '  D old-pane.tsx',
  '  M pane.tsx              ✎ main       4s',
  '    register.tsx          ◦ scout     40s',
  '▸ scratch/  ?',
  'M README.md',
  WORK_NOTE,
]

const ALL_TREE = [
  '▸ .git/  not listed',
  '▸ node_modules/  not listed',
  '▸ docs/  M2 ?1            ◦ scout      2s',
  '▸ hooks/  M1 D1           ✎ main       4s',
  '▸ scratch/  ?',
  '▸ scripts/',
  '  .gitignore',
  'M README.md',
]

describe('the work view', () => {
  for (const surface of SURFACES) {
    test(`the docked tab opens on the work view: only touched or changed files under their folders, with the all files button, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      await openTab($)
      const ui = await mountDefault($, surface)
      await seen.clock.settle()
      await workTouches($, seen)
      await ui.redraw(DOCKED_PANE)
      expect(await screen(ui)).toEqual([
        'Files  app · main ↑1 · 7 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface, WORK_CONTROLS),
        'Now  2 agents',
        '✎ main      hooks/pane.tsx             4s',
        '◦ scout     docs/design.md             2s',
        ruleOn(surface),
        ...WORK_TREE,
      ])
      expect((await ui.find({ type: 'Text', text: WORK_NOTE }))?.props.dimColor).toBe(true)
      expect((await ui.find({ key: 'view' }))?.props.hotkey).toBe('v')
      expect(new Set(seen.listed)).toEqual(new Set(['.']))
      await ui.unmount()
    })

    test(`all files shows the whole tree, and the button returns to the work view, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      await workTouches($, seen)
      await ui.press({ key: 'view' })
      expect((await headerOf(ui))[2]).toBe(CONTROLS)
      expect(await treeLines(ui)).toEqual(ALL_TREE)
      await ui.unmount()
      const again = await mountDefault($, surface)
      expect(await treeLines(again)).toEqual(ALL_TREE)
      await again.press({ key: 'view' })
      expect((await headerOf(again))[2]).toBe(WORK_CONTROLS)
      expect(await treeLines(again)).toEqual(WORK_TREE)
      await again.unmount()
    })

    test(`with nothing touched or changed, the work view says so and points to all files, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
      const ui = await mountWork($, seen, surface)
      expect(await screen(ui)).toEqual([
        'Files  app · main · clean',
        ...controlsOn(surface, WORK_CONTROLS),
        NOW_EMPTY,
        ruleOn(surface),
        'No changed or touched files.',
        '[ all files ] shows the whole tree.',
      ])
      await ui.press({ key: 'all-files' })
      expect((await headerOf(ui))[1]).toBe(CONTROLS)
      expect(await treeLines(ui)).toContain('▸ docs/')
      await ui.unmount()
    })

    test(`an empty repo with no commit says the folder is empty in the work view, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', []]], {
        kind: 'ok',
        stdout: '# branch.oid (initial)\0# branch.head main\0',
      })
      const ui = await mountWork($, seen, surface)
      expect(await screen(ui)).toEqual([
        'Files  app · main · no commits yet',
        ...controlsOn(surface, WORK_CONTROLS),
        NOW_EMPTY,
        ruleOn(surface),
        'This folder is empty.',
      ])
      await ui.unmount()
    })

    test(`a narrow dock moves the filter below the buttons at body 30, and beside refresh at body 24, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
      const narrow = await mountWork($, seen, surface, 30)
      expect((await screen(narrow, 30)).slice(1, 3)).toEqual([
        '[ all files ] [ refresh ]',
        '{agent: all}',
      ])
      await narrow.unmount()
      const ui = await mountFiles($, surface, 'dock', 24, 'work')
      expect((await screen(ui, 24)).slice(1)).toEqual([
        '[ all files ]',
        '[ refresh ] {agent: all}',
        'Now  nothing read or ed…',
        '─'.repeat(24),
        'No changed or touched',
        'files.',
        '[ all files ]',
        'shows the whole tree.',
      ])
      await ui.unmount()
    })
  }

  test('inline at 80 columns, the work view is a flat list of at most 8 rows, the files in Now first, and the more line', async ($, on) => {
    const stdout = statusOf([...APP_RECORDS, untracked('scratch/'), untracked('notes.txt')])
    const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    await openTab($)
    await edit($, 'scratch/notes.md', HELPER)
    await seen.clock.advance(120_000)
    await edit($, 'hooks/old-pane.tsx', HELPER)
    await read($, 'docs/mocks.md', SCOUT)
    await seen.clock.advance(120_000)
    await edit($, 'docs/mocks.md')
    await seen.clock.advance(20_000)
    await read($, 'hooks/register.tsx', SCOUT)
    await seen.clock.advance(10_000)
    await edit($, 'docs/filetree.md')
    await seen.clock.advance(26_000)
    await edit($, 'hooks/pane.tsx')
    await seen.clock.advance(2000)
    await read($, 'docs/design.md', SCOUT)
    await seen.clock.advance(2000)
    for (const surface of SURFACES) {
      const ui = await mountSettled($, seen, surface, 'inline', 76)
      const lines = await screen(ui, 76)
      expect(lines).toEqual([
        'Files  app · main · 8 changed{agent: all}  [ i: +/- ] [ r: refresh ]',
        inlineRow('M hooks/pane.tsx', '✎ main          4s'),
        inlineRow('D hooks/old-pane.tsx', '✎ f00dfeed      3m'),
        inlineRow('M docs/design.md', '◦ scout         2s'),
        inlineRow('? docs/filetree.md', '✎ main         30s'),
        inlineRow('M docs/mocks.md', '✎ main +1       1m'),
        inlineRow('  hooks/register.tsx', '◦ scout        40s'),
        inlineRow('  scratch/  ?', '✎ f00dfeed      5m'),
        '+2 more: a dock (fullscreen, 110 columns) shows the tree',
      ])
      expect(lines.length - 1).toBe(8)
      expect(await ui.find({ key: 'view' })).toBeUndefined()
      await ui.unmount()
    }
  })

  test('a press on a folder in the work view closes and opens it, and an untracked folder opens to its listing', async ($, on) => {
    const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    const ui = await mountWork($, seen, 'terminal')
    await workTouches($, seen)
    await ui.press({ key: 'open:docs' })
    await ui.press({ key: 'open:scratch' })
    expect(await treeLines(ui)).toEqual([
      '▸ docs/  M2 ?1            ◦ scout      2s',
      ...WORK_TREE.slice(4, 8),
      '▾ scratch/  ?',
      '  ? notes.md',
      'M README.md',
      WORK_NOTE,
    ])
    await ui.press({ key: 'view' })
    expect(await treeLines(ui)).toContain('▸ docs/  M2 ?1            ◦ scout      2s')
    expect(await treeLines(ui)).toContain('▾ scratch/  ?')
    await ui.press({ key: 'view' })
    await ui.press({ key: 'open:docs' })
    expect((await treeLines(ui)).slice(0, 4)).toEqual(WORK_TREE.slice(0, 4))
    await ui.unmount()
  })

  test('with an agent picked, the work view shows only the files that agent touched', async ($, on) => {
    const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    await openTab($)
    const ui = await $.ui.mount({
      plugin: PLUGIN,
      surface: 'terminal',
      component: 'Pane',
      requestId: PANE,
      props: DOCKED_PANE,
    })
    await seen.clock.settle()
    await workTouches($, seen)
    await ui.select({ key: 'agent', value: 'main' })
    expect(await treeLines(ui)).toEqual([
      '▾ hooks/  M1 D1',
      '  M pane.tsx              ✎ main       4s',
      WORK_NOTE,
    ])
    await ui.unmount()
  })

  test('a touched file inside a folder that the tree does not list shows in the work view', async ($, on) => {
    const seen = gitWorld(on, APP, { kind: 'ok', stdout: CLEAN })
    fakeTools(on, seen, new Map())
    const ui = await mountWork($, seen, 'terminal')
    await read($, 'node_modules/lib/index.d.ts')
    await ui.redraw(DOCKED_PANE)
    expect(await treeLines(ui)).toEqual([
      '▾ node_modules/lib/',
      '    index.d.ts            ◦ main       0s',
      WORK_NOTE,
    ])
    expect(seen.listed).not.toContain('node_modules')
    await ui.unmount()
  })
})

describe('the work view: review repairs', () => {
  for (const surface of SURFACES) {
    test(`outside a git repo a folder that a Bash call wrote into shows as a folder that opens, on the ${surface}`, async ($, on) => {
      const seen = world(on, APP)
      const write: ShellRun = {
        tookMs: 1000,
        writesAt: 500,
        write: (world) => {
          const at = world.clock.now()
          world.folders.set(
            '.',
            (APP[0]?.[1] ?? []).map((entry) =>
              entry.name === 'hooks' ? { ...entry, mtimeMs: at } : entry,
            ),
          )
          world.folders.set('hooks', [file('pane.tsx'), folder('dist'), file('new.tsx')])
          world.files.set(`${ROOT}/hooks`, { kind: 'dir', text: '', mtimeMs: at })
        },
      }
      shellTools(on, seen, new Map([['make hooks', write]]))
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      const call = bash($, 'make hooks', SCOUT)
      await seen.clock.advance(6000)
      await call
      await ui.redraw(DOCKED_PANE)
      expect(await treeLines(ui)).toEqual(['▸ hooks/                  ✎ scout      5s', WORK_NOTE])
      await ui.press({ key: 'open:hooks' })
      expect(await treeLines(ui)).toEqual([
        '▾ hooks/',
        '  ▸ dist/  not listed',
        '    new.tsx',
        '    pane.tsx',
        WORK_NOTE,
      ])
      await ui.unmount()
    })

    test(`a touched path with a dot segment shows at its real place, and a path that leaves the working folder does not show, on the ${surface}`, async ($, on) => {
      const seen = world(on, APP)
      fakeTools(on, seen, new Map())
      const ui = await mountWork($, seen, surface)
      await read($, '../other/secret.ts')
      await read($, 'hooks/../README.md')
      await read($, './docs/./design.md')
      await ui.redraw(DOCKED_PANE)
      expect(await treeLines(ui)).toEqual([
        '▾ docs/',
        '    design.md             ◦ main       0s',
        '  README.md               ◦ main       0s',
        WORK_NOTE,
      ])
      await ui.unmount()
    })

    test(`the more button of the work view does not lift the 200 entry cap of all files, on the ${surface}`, async ($, on) => {
      const gen = numbered(201)
      const seen = gitWorld(
        on,
        [
          ['.', [folder('src')]],
          ['src', [folder('gen')]],
          ['src/gen', gen],
        ],
        {
          kind: 'ok',
          stdout: statusOf(gen.map((entry) => changed('.M', `src/gen/${entry.name}`))),
        },
      )
      const ui = await mountWork($, seen, surface)
      await ui.press({ key: 'more-work' })
      await ui.press({ key: 'more:src/gen' })
      expect(await ui.find({ key: 'more:src/gen' })).toBeUndefined()
      expect(await treeLines(ui)).toContain('  M a0201.ts')
      await ui.press({ key: 'view' })
      await ui.press({ key: 'open:src' })
      await ui.press({ key: 'open:src/gen' })
      expect(await ui.find({ key: 'more:src/gen' })).toBeDefined()
      expect(await treeLines(ui)).not.toContain('    M a0201.ts')
      await ui.unmount()
    })
  }
})

const CHAIN_APP: [string, FsEntry[]][] = [['.', [folder('docs'), folder('src'), folder('test')]]]

const CHAIN_CHANGES = statusOf([
  changed('.M', 'src/api/routes/users.ts'),
  changed('.M', 'src/api/auth/session.ts'),
  untracked('test/api/users.test.ts'),
  untracked('docs/notes/draft/plan.md'),
])

const CHAIN_TREE = [
  '▾ docs/notes/draft/  ?1',
  '  ? plan.md',
  '▾ src/api/  M2',
  '  ▾ auth/  M1',
  '    M session.ts',
  '  ▾ routes/  M1',
  '    M users.ts',
  '▾ test/api/  ?1',
  '  ? users.test.ts',
  WORK_NOTE,
]

const MANY_CHANGED = Array.from({ length: 10 }, (_, at) =>
  Array.from({ length: 5 }, (_, index) => `src/m${String(at)}/f${String(index)}.ts`),
).flat()

const ROOT_FILES = numbered(1001)

const CUT_NOTE = '1,000 rows drawn, the most a pane takes.'

describe('the work view of a large repo', () => {
  for (const surface of SURFACES) {
    test(`a folder chain with one child folder at each level joins into one row that closes and opens, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, CHAIN_APP, { kind: 'ok', stdout: CHAIN_CHANGES })
      const ui = await mountWork($, seen, surface)
      expect(await treeLines(ui)).toEqual(CHAIN_TREE)
      await ui.press({ key: 'open:src/api' })
      expect(await treeLines(ui)).toEqual([
        ...CHAIN_TREE.slice(0, 2),
        '▸ src/api/  M2',
        ...CHAIN_TREE.slice(7),
      ])
      await ui.press({ key: 'open:src/api' })
      expect(await treeLines(ui)).toEqual(CHAIN_TREE)
      expect(new Set(seen.listed)).toEqual(new Set(['.']))
      await ui.unmount()
    })

    test(`over 40 rows the work view shows 40 and a more row that counts the hidden changed files and their folders, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('src')]]], {
        kind: 'ok',
        stdout: statusOf(MANY_CHANGED.map((path) => changed('.M', path))),
      })
      const ui = await mountWork($, seen, surface)
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(42)
      expect(lines.slice(0, 3)).toEqual(['▾ src/  M50', '  ▾ m0/  M5', '    M f0.ts'])
      expect(lines.slice(36)).toEqual([
        '    M f4.ts',
        '  ▾ m6/  M5',
        '    M f0.ts',
        '    M f1.ts',
        '[ +18 changed in 4 folders ]',
        WORK_NOTE,
      ])
      await ui.press({ key: 'more-work' })
      const all = await treeLines(ui)
      expect(all).toHaveLength(62)
      expect(all.slice(-2)).toEqual(['    M f4.ts', WORK_NOTE])
      expect(await ui.find({ key: 'more-work' })).toBeUndefined()
      await ui.unmount()
    })

    test(`a work view of exactly 40 rows has no more row, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('src')]]], {
        kind: 'ok',
        stdout: statusOf(
          Array.from({ length: 39 }, (_, at) => changed('.M', `src/f${String(at + 10)}.ts`)),
        ),
      })
      const ui = await mountWork($, seen, surface)
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(41)
      expect(lines.slice(-2)).toEqual(['  M f48.ts', WORK_NOTE])
      expect(await ui.find({ key: 'more-work' })).toBeUndefined()
      await ui.unmount()
    })

    test(`the all files view stops at 1,000 rows with the row cap note and its work only button, on the ${surface}`, async ($, on) => {
      const seen = world(on, [['.', ROOT_FILES]])
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'more:.' })
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(1002)
      expect(lines.slice(-3)).toEqual(['  a1000.ts', CUT_NOTE, 'Close a folder, or [ work only ].'])
      await ui.press({ key: 'cut-view' })
      expect(await isViewShown(ui, 'work')).toBe(true)
      await ui.unmount()
    })

    test(`the more row of the work view counts the files behind the 200 entry cap, and the work view also stops at 1,000 rows, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', ROOT_FILES]], {
        kind: 'ok',
        stdout: statusOf(ROOT_FILES.map((entry) => changed('.M', entry.name))),
      })
      const ui = await mountWork($, seen, surface)
      expect((await treeLines(ui)).slice(-3)).toEqual([
        'M a0040.ts',
        '[ +961 changed in 1 folder ]',
        WORK_NOTE,
      ])
      await ui.press({ key: 'more-work' })
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(1003)
      expect(lines.slice(-4)).toEqual(['M a1000.ts', CUT_NOTE, 'Close a folder.', WORK_NOTE])
      expect(await ui.find({ key: 'cut-view' })).toBeUndefined()
      await ui.unmount()
    })

    test(`with the scout transcript in view or scout picked, the folder rows of the work view keep their counts, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      await read($, 'docs/mocks.md', SCOUT)
      await seen.clock.advance(140_000)
      await read($, 'hooks/register.tsx', SCOUT)
      await seen.clock.advance(36_000)
      await mainEditsScoutReads($, seen)
      const scoutTree = [
        '▾ docs/  M2 ?1',
        '  M design.md             ◦ scout      2s',
        '  M mocks.md              ◦ scout      3m',
        '▾ hooks/  M1 D1',
        '    register.tsx          ◦ scout     40s',
        WORK_NOTE,
      ]
      await ui.redraw({ ...DOCKED_PANE, view: { agentId: SCOUT } })
      const scoutControls = controlsOn(surface, '[ all files ] {agent: scout} [ refresh ]')
      expect((await headerOf(ui)).slice(2, 3 + scoutControls.length)).toEqual([
        ...scoutControls,
        'scout is in view, so only scout shows',
      ])
      expect(await treeLines(ui)).toEqual(scoutTree)
      await ui.redraw(DOCKED_PANE)
      await $.ui.select({ plugin: PLUGIN, key: 'agent', value: `agent:${SCOUT}` })
      expect((await headerOf(ui))[2]).toBe('[ all files ] {agent: scout} [ refresh ]')
      expect(await treeLines(ui)).toEqual(scoutTree)
      await ui.unmount()
    })
  }
})

function padded(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, at) => `${prefix}${String(at).padStart(3, '0')}.ts`)
}

describe('the work view of a large repo: review repairs', () => {
  for (const surface of SURFACES) {
    test(`the more row counts only the hidden files that git shows as changed, and their folders, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('src'), folder('zdocs')]]], {
        kind: 'ok',
        stdout: statusOf(padded('src/f', 45).map((path) => changed('.M', path))),
      })
      fakeTools(on, seen, new Map())
      const ui = await mountWork($, seen, surface)
      for (const path of padded('zdocs/r', 20)) await read($, path)
      await ui.redraw(DOCKED_PANE)
      expect((await treeLines(ui)).slice(-3)).toEqual([
        '  M f038.ts',
        '[ +6 changed in 1 folder ]',
        WORK_NOTE,
      ])
      await ui.unmount()
    })

    test(`with no changed file behind the cap, the more row counts the hidden rows, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('zdocs')]]], { kind: 'ok', stdout: CLEAN })
      fakeTools(on, seen, new Map())
      const ui = await mountWork($, seen, surface)
      for (const path of padded('zdocs/r', 60)) await read($, path)
      await ui.redraw(DOCKED_PANE)
      expect((await treeLines(ui)).slice(-2)).toEqual(['[ +21 more ]', WORK_NOTE])
      await ui.press({ key: 'more-work' })
      expect(await treeLines(ui)).toHaveLength(62)
      await ui.unmount()
    })

    test(`the more row counts the changed files and folders behind a hidden 200 entry more row, on the ${surface}`, async ($, on) => {
      const subfolders = padded('big/d', 250).map((path) => path.slice(0, -3))
      const seen = gitWorld(on, [['.', [folder('big')]]], {
        kind: 'ok',
        stdout: statusOf(
          subfolders.flatMap((path) => [
            changed('.M', `${path}/a.ts`),
            changed('.M', `${path}/b.ts`),
          ]),
        ),
      })
      const ui = await mountWork($, seen, surface)
      expect((await treeLines(ui)).slice(-2)).toEqual([
        '[ +474 changed in 237 folders ]',
        WORK_NOTE,
      ])
      await ui.unmount()
    })

    test(`a joined chain row shows the counts of the top folder of the chain while an agent is picked, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('docs')]]], {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'docs/x.md'), changed('.M', 'docs/notes/draft/plan.md')]),
      })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      await edit($, 'docs/x.md')
      await read($, 'docs/notes/draft/plan.md', SCOUT)
      await ui.redraw(DOCKED_PANE)
      await $.ui.select({ plugin: PLUGIN, key: 'agent', value: `agent:${SCOUT}` })
      expect((await headerOf(ui))[1]).toBe('[ all files ] {agent: scout} [ refresh ]')
      expect(await treeLines(ui)).toEqual([
        '▾ docs/notes/draft/  M2',
        '  M plan.md               ◦ scout      0s',
        WORK_NOTE,
      ])
      await ui.press({ key: 'file:docs/notes/draft/plan.md' })
      expect((await ui.find({ key: 'diff-folder' }))?.props.label).toBe('diff docs/notes/draft/')
      await ui.unmount()
    })

    test(`a chain does not join through a folder that the person closed, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('docs')]]], {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'docs/a.md'), changed('.M', 'docs/notes/draft/plan.md')]),
      })
      const ui = await mountWork($, seen, surface)
      expect(await treeLines(ui)).toEqual([
        '▾ docs/  M2',
        '  ▾ notes/draft/  M1',
        '    M plan.md',
        '  M a.md',
        WORK_NOTE,
      ])
      await ui.press({ key: 'open:docs' })
      seen.answer = { kind: 'ok', stdout: statusOf([changed('.M', 'docs/notes/draft/plan.md')]) }
      touch(seen, `${GIT_DIR}/index`)
      await seen.clock.advance(2000)
      expect(await treeLines(ui)).toEqual(['▸ docs/  M1', WORK_NOTE])
      await ui.press({ key: 'open:docs' })
      expect(await treeLines(ui)).toEqual(['▾ docs/notes/draft/  M1', '  M plan.md', WORK_NOTE])
      await ui.unmount()
    })
  }
})

const TASK_TOUCH_CRITERION =
  'When a file is touched while task 2 is in progress, the touch records task 2.'
const TASK_FILES_CRITERION =
  'When the person presses the files button on task 2 in the board, the files tab shows only the files of task 2 with the counts line.'

type BoardClock = {
  startedAt: number
  startCalls: number
  endedAt: number | null
  endCalls: number | null
  runAt?: number
}

type BoardTasks = {
  start: (id: number) => void
  end: (id: number) => void
  remove: (id: number) => void
}

const BOARD_TITLES = ['Read the design', 'Write the tab mocks', 'Review the mocks']

function boardTasks(on: On, seen: World): BoardTasks {
  const clocks: Record<string, BoardClock> = {}
  on('state.get', { plugin: 'handily-board', key: 'activity' }, () => ({
    value: {
      value: {
        calls: 0,
        firstAt: null,
        last: null,
        perTool: [],
        sincePlan: 0,
        noteAt: null,
        clocks: { ...clocks },
      },
      version: 1,
    },
  }))
  on('state.get', { plugin: 'handily-board', key: 'list' }, () => ({
    value: {
      value: {
        tasks: BOARD_TITLES.map((title, index) => ({
          id: index + 1,
          title,
          status: 'pending' as const,
          by: 'model' as const,
          item: null,
        })),
        nextId: BOARD_TITLES.length + 1,
      },
      version: 1,
    },
  }))
  return {
    start: (id) => {
      const key = String(id)
      const now = seen.clock.now()
      const known = clocks[key]
      clocks[key] =
        known === undefined
          ? { startedAt: now, startCalls: 0, endedAt: null, endCalls: null, runAt: now }
          : { ...known, endedAt: null, endCalls: null, runAt: now }
    },
    end: (id) => {
      const key = String(id)
      const known = clocks[key]
      if (known === undefined) throw new Error(`task ${key} never started`)
      clocks[key] = { ...known, endedAt: seen.clock.now(), endCalls: 0 }
    },
    remove: (id) => {
      Reflect.deleteProperty(clocks, String(id))
    },
  }
}

async function taskWork($: Engine, seen: World, board: BoardTasks): Promise<void> {
  board.start(1)
  await read($, 'docs/design.md')
  await seen.clock.advance(60_000)
  board.end(1)
  board.start(2)
  await edit($, 'docs/mocks.md')
  await seen.clock.advance(60_000)
  await read($, 'hooks/pane.tsx', SCOUT)
  board.end(2)
  await seen.clock.advance(60_000)
  await read($, 'README.md')
  board.start(2)
  await seen.clock.advance(60_000)
  await read($, 'docs/install.md')
  board.end(2)
  board.start(3)
  await seen.clock.advance(60_000)
  await edit($, 'hooks/register.tsx')
}

async function taskTab($: Engine, seen: World, surface: RenderSurface, id: number) {
  expect(await tree($, `task ${String(id)}`)).toBe(`Tree opened: files of task ${String(id)}.`)
  const ui = await mountDefault($, surface)
  await seen.clock.settle()
  await ui.redraw(DOCKED_PANE)
  return ui
}

function taskScene(on: On, surface: RenderSurface) {
  const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
  fakeTools(on, seen, new Map())
  boardKnowsScout(on)
  const board = boardTasks(on, seen)
  return { seen, board, surface }
}

const TASK_CONTROLS = '{agent: all} [ r: refresh ]'

function taskControlsOn(surface: RenderSurface): string {
  return surface === 'terminal' ? TASK_CONTROLS : `${TASK_CONTROLS} ${KEYED_COLUMN_BUTTON}`
}

function task2Screen(surface: RenderSurface): string[] {
  return [
    'Files  app · main ↑1 · 7 changed',
    UPSTREAM_LINE,
    'Task 2  Write the tab mocks  [ c: clear ]',
    taskControlsOn(surface),
    '✎ 1 edited · ◦ 2 read while task 2 ran',
    ruleOn(surface),
    '▾ docs/  M2 ?1',
    '    install.md            ◦ main       1m',
    '  M mocks.md              ✎ main       4m',
    '▾ hooks/  M1 D1',
    '  M pane.tsx              ◦ scout      3m',
  ]
}

describe(TASK_TOUCH_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`a touch in either run of task 2 stays with task 2, and a touch while it waits does not, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      await taskWork($, seen, board)
      const ui = await taskTab($, seen, surface, 2)
      const lines = await treeLines(ui)
      expect(lines.join('\n')).toContain('mocks.md')
      expect(lines.join('\n')).toContain('pane.tsx')
      expect(lines.join('\n')).toContain('install.md')
      expect(lines.join('\n')).not.toContain('README.md')
      expect(lines.join('\n')).not.toContain('design.md')
      expect(lines.join('\n')).not.toContain('register.tsx')
      await ui.unmount()
    })

    test(`each task keeps its own touches, and a touch with no task in progress records none, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      await taskWork($, seen, board)
      const first = await taskTab($, seen, surface, 1)
      expect((await headerOf(first)).at(-1)).toBe('◦ 1 read while task 1 ran')
      expect(await treeLines(first)).toEqual([
        '▾ docs/  M2 ?1',
        '  M design.md             ◦ main       5m',
      ])
      await first.unmount()
      const third = await taskTab($, seen, surface, 3)
      expect((await headerOf(third)).at(-1)).toBe('✎ 1 edited while task 3 ran')
      expect((await treeLines(third)).join('\n')).not.toContain('README.md')
      await third.unmount()
    })
  }
})

describe(TASK_FILES_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`/tree task 2, which the files button runs, shows only the files of task 2 under the counts line, as mock 10.9b, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      await taskWork($, seen, board)
      const ui = await taskTab($, seen, surface, 2)
      expect(await screen(ui)).toEqual(task2Screen(surface))
      expect(seen.opens.at(-1)).toEqual({ id: PANE, title: 'files', focus: true })
      expect((await ui.find({ key: 'clear-task' }))?.props.hotkey).toBe('c')
      await ui.unmount()
    })

    test(`clear returns to the work view of every touched and changed file, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      await taskWork($, seen, board)
      const ui = await taskTab($, seen, surface, 2)
      await ui.press({ key: 'clear-task' })
      const lines = await headerOf(ui)
      expect(lines[2]).toBe(WORK_CONTROLS)
      expect(lines.join('\n')).not.toContain('Task 2')
      expect((await treeLines(ui)).join('\n')).toContain('README.md')
      await ui.unmount()
    })

    test(`a task with no touched file says so, and a task that is not on the list shows its number alone, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      board.start(3)
      const ui = await taskTab($, seen, surface, 3)
      expect((await headerOf(ui)).slice(2)).toEqual([
        'Task 3  Review the mocks  [ c: clear ]',
        taskControlsOn(surface),
        'No file touched while task 3 ran.',
      ])
      expect((await ui.find({ type: 'Text', text: /^No file touched/ }))?.props.dimColor).toBe(true)
      expect(await treeLines(ui)).toEqual([])
      await ui.unmount()
      const unknown = await taskTab($, seen, surface, 9)
      expect((await headerOf(unknown))[2]).toBe('Task 9  [ c: clear ]')
      await unknown.unmount()
    })
  }

  test('/tree task with no number or a bad one names the form and opens nothing', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    expect(await tree($, 'task')).toBe(
      '"task" names no task. Use /tree task and the task number, for example /tree task 2.',
    )
    expect(await tree($, 'task 0')).toBe(
      '"task 0" names no task. Use /tree task and the task number, for example /tree task 2.',
    )
    expect(await tree($, 'task two')).toContain('names no task')
    expect(seen.opens).toEqual([])
  })

  test('the inline tab ignores the task and keeps its flat work list', async ($, on) => {
    const { seen, board } = taskScene(on, 'terminal')
    await start($)
    await taskWork($, seen, board)
    await tree($, 'task 2')
    const ui = await mountSettled($, seen, 'terminal', 'inline', 76)
    expect((await screen(ui, 76)).join('\n')).not.toContain('Task 2')
    expect((await screen(ui, 76)).join('\n')).toContain('docs/design.md')
    expect((await screen(ui, 76)).join('\n')).toContain('hooks/old-pane.tsx')
    await ui.unmount()
  })

  test('a new session clears the task', async ($, on) => {
    const { seen, board } = taskScene(on, 'terminal')
    await start($)
    await taskWork($, seen, board)
    await tree($, 'task 2')
    await $.session.end({ reason: 'clear', sessionId: 's1', resume: { id: 's1' } })
    await start($)
    const ui = await mountDefault($, 'terminal')
    await seen.clock.settle()
    expect((await headerOf(ui)).join('\n')).not.toContain('Task 2')
    await ui.unmount()
  })
})

describe('the files of one task in a large repo', () => {
  for (const surface of SURFACES) {
    test(`the task view joins a folder chain and leaves out the folders that the task did not touch, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, CHAIN_APP, { kind: 'ok', stdout: CHAIN_CHANGES })
      fakeTools(on, seen, new Map())
      const board = boardTasks(on, seen)
      await start($)
      board.start(2)
      await read($, 'src/api/routes/users.ts')
      await read($, 'src/api/auth/session.ts')
      const ui = await taskTab($, seen, surface, 2)
      expect((await headerOf(ui)).at(-1)).toBe('◦ 2 read while task 2 ran')
      const lines = await treeLines(ui)
      expect(lines.map((line) => line.slice(0, 22).trimEnd())).toEqual([
        '▾ src/api/  M2',
        '  ▾ auth/  M1',
        '    M session.ts',
        '  ▾ routes/  M1',
        '    M users.ts',
      ])
      await ui.press({ key: 'open:src/api' })
      expect((await treeLines(ui)).map((line) => line.slice(0, 22).trimEnd())).toEqual([
        '▸ src/api/  M2',
      ])
      await ui.unmount()
    })

    test(`over 40 rows the task view shows 40 and a more row, and the more row shows the rest, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('src')]]], {
        kind: 'ok',
        stdout: statusOf(MANY_CHANGED.map((path) => changed('.M', path))),
      })
      fakeTools(on, seen, new Map())
      const board = boardTasks(on, seen)
      await start($)
      board.start(2)
      for (const path of MANY_CHANGED) await read($, path)
      const ui = await taskTab($, seen, surface, 2)
      expect((await headerOf(ui)).at(-1)).toBe('◦ 50 read while task 2 ran')
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(41)
      expect(lines.at(-1)).toBe('[ +21 more ]')
      await ui.press({ key: 'more-work' })
      expect(await treeLines(ui)).toHaveLength(61)
      await ui.unmount()
    })
  }
})

test('a task view over 1,000 rows keeps the row cap note of the work view when the person picked all files', async ($, on) => {
  const seen = gitWorld(on, [['.', ROOT_FILES]], { kind: 'ok', stdout: CLEAN })
  fakeTools(on, seen, new Map())
  const board = boardTasks(on, seen)
  await openTab($)
  const all = await mountFiles($, 'terminal', 'dock', 41, 'all')
  await all.unmount()
  board.start(2)
  for (const entry of ROOT_FILES) await read($, entry.name)
  const ui = await taskTab($, seen, 'terminal', 2)
  await ui.press({ key: 'more-work' })
  const lines = await treeLines(ui)
  expect(lines).toHaveLength(1002)
  expect(lines.slice(-2)).toEqual([CUT_NOTE, 'Close a folder.'])
  expect(await ui.find({ key: 'cut-view' })).toBeUndefined()
  await ui.unmount()
})

type HeldRead = { arrived: Promise<void>; release: () => void }

function holdReads(on: On): HeldRead {
  let arrive: () => void = () => undefined
  let release: () => void = () => undefined
  const arrived = new Promise<void>((resolve) => {
    arrive = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  on('tool.call', async () => {
    arrive()
    await gate
    return { result: '' }
  })
  return { arrived, release }
}

describe('the files of one task: review repairs', () => {
  for (const surface of SURFACES) {
    test(`a new task with the number of a removed task shows only its own files, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      board.start(1)
      await edit($, 'docs/mocks.md')
      board.end(1)
      board.remove(1)
      await seen.clock.advance(60_000)
      board.start(1)
      await read($, 'docs/design.md')
      const ui = await taskTab($, seen, surface, 1)
      expect((await headerOf(ui)).at(-1)).toBe('◦ 1 read while task 1 ran')
      const lines = (await treeLines(ui)).join('\n')
      expect(lines).toContain('design.md')
      expect(lines).not.toContain('mocks.md')
      await ui.unmount()
    })

    test(`a call that starts while task 2 runs keeps task 2 when the task is done and reopened before the call ends, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
      const held = holdReads(on)
      const board = boardTasks(on, seen)
      await start($)
      board.start(2)
      const call = read($, 'docs/install.md')
      await held.arrived
      await seen.clock.advance(1000)
      board.end(2)
      await seen.clock.advance(1000)
      board.start(2)
      held.release()
      await call
      const ui = await taskTab($, seen, surface, 2)
      expect((await headerOf(ui)).at(-1)).toBe('◦ 1 read while task 2 ran')
      expect((await treeLines(ui)).join('\n')).toContain('install.md')
      await ui.unmount()
    })
  }
})

type EditResults = Map<string, unknown>

function patchResult(
  hunk: { oldStart: number; oldLines: number; newStart: number; newLines: number },
  lines: readonly string[],
  flags: { userModified?: boolean; staged?: boolean } = {},
) {
  return {
    filePath: '',
    oldString: 'a',
    newString: 'b',
    originalFile: null,
    structuredPatch: lines.length === 0 ? [] : [{ ...hunk, lines }],
    userModified: flags.userModified === true,
    replaceAll: false,
    ...(flags.staged === undefined ? {} : { staged: flags.staged }),
  }
}

const PANE_HUNK = { oldStart: 40, oldLines: 2, newStart: 40, newLines: 3 }

const PANE_LINES = [
  " const DONE_GROUP = 'group:done'",
  "-const ITEMS = 'group:items'",
  "+const ITEMS_GROUP = 'group:items'",
  "+const FILES_GROUP = 'group:files'",
]

const MOCKS_HUNK = { oldStart: 1261, oldLines: 0, newStart: 1262, newLines: 3 }

const MOCKS_LINES = [
  '+#### 10.11 Step through the edits of the last turn',
  '+',
  '+The files tab walks each edit of the last turn.',
]

const NEW_FILE = '# Files\n\nThe tree marks which agent read or\n'

function createResult(content: string) {
  return { type: 'create', filePath: '', content, structuredPatch: [], originalFile: null }
}

function editTools(on: On, results: EditResults): void {
  on('tool.call', (_$, e) => {
    const args: Readonly<Record<string, unknown>> = e
    const path = args.file_path ?? args.notebook_path
    return { result: typeof path === 'string' ? (results.get(path) ?? '') : '' }
  })
  on('turn.complete', () => ({ text: '' }))
}

async function endTurnOf($: Engine, agentId?: string): Promise<void> {
  await $.turn.complete({
    turnId: agentId === undefined ? 'main-turn' : `turn-${agentId}`,
    reason: 'answer',
    answer: 'done',
    durationMs: 1,
    isAborted: false,
    ...(agentId === undefined ? {} : { agentId }),
  })
}

async function write($: Engine, path: string, content: string, agentId?: string): Promise<void> {
  await $.tool.call({
    tool: 'Write',
    file_path: `${ROOT}/${path}`,
    content,
    ...(agentId === undefined ? {} : { agentId }),
  })
}

function editScene(on: On) {
  const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
  const results: EditResults = new Map<string, unknown>([
    [`${ROOT}/hooks/pane.tsx`, patchResult(PANE_HUNK, PANE_LINES)],
    [`${ROOT}/docs/mocks.md`, patchResult(MOCKS_HUNK, MOCKS_LINES)],
    [`${ROOT}/docs/filetree.md`, createResult(NEW_FILE)],
  ])
  editTools(on, results)
  boardKnowsScout(on)
  return { seen, results }
}

async function threeEdits($: Engine, seen: World): Promise<void> {
  await edit($, 'hooks/pane.tsx')
  await seen.clock.advance(60_000)
  await edit($, 'docs/mocks.md')
  await seen.clock.advance(120_000)
  await write($, 'docs/filetree.md', NEW_FILE, SCOUT)
  await seen.clock.advance(60_000)
  await endTurnOf($)
}

async function workFiles($: Engine, seen: World, surface: RenderSurface, columns = 41) {
  await openTab($)
  const ui = await mountFiles($, surface, 'dock', columns, 'work')
  await seen.clock.settle()
  return ui
}

async function stepHead(ui: { find: Mounted['find'] }, columns = 41): Promise<string[]> {
  const lines = await screen(ui, columns)
  const rule = lines.indexOf('─'.repeat(columns))
  return lines.slice(2, rule < 0 ? undefined : rule)
}

async function pressHotkey(ui: Viewed & { findAll: Mounted['findAll'] }, hotkey: string) {
  const armed = (await ui.findAll({ type: 'Button' })).filter((one) => one.props.hotkey === hotkey)
  const later = armed.at(-1)
  if (later?.key === undefined) throw new Error(`no Button holds the hotkey ${hotkey}`)
  await ui.press({ key: later.key })
}

const STEP_BUTTONS_41 = '[ back ] [ prev ] [ next ] [ copy path ]'
const THIS_EDIT_ONLY = 'this edit only, not the file vs HEAD'
const BASH_NOTE = 'edits by Bash commands are not listed'

describe('the edits of the last turn: the button and the steps', () => {
  for (const surface of SURFACES) {
    test(`the last turn edited 3 files: the button reads last turn: 3 edits, and n and p walk the edits in turn order from edit 1 of 3, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      expect((await headerOf(ui)).slice(0, 4 + controlsOn(surface).length)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface, WORK_CONTROLS),
        '[ l: last turn: 3 edits ]',
        'Now  2 agents',
      ])
      expect((await ui.find({ key: 'last-turn' }))?.props.hotkey).toBe('l')
      await pressHotkey(ui, 'l')
      expect(await screen(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        STEP_BUTTONS_41,
        'edit 1 of 3 · first · last turn · 4m',
        'hooks/pane.tsx  ✎ main · Edit · +2 -1',
        RULE_41,
        '(Code)',
        RULE_41,
        THIS_EDIT_ONLY,
      ])
      expect((await ui.find({ key: 'next-edit' }))?.props.autoFocus).toBe(true)
      await pressHotkey(ui, 'p')
      expect((await stepHead(ui))[0]).toBe('edit 1 of 3 · first · last turn · 4m')
      await pressHotkey(ui, 'n')
      expect((await stepHead(ui)).slice(0, 2)).toEqual([
        'edit 2 of 3 · last turn · 3m',
        'docs/mocks.md  ✎ main · Edit · +3 -0',
      ])
      await pressHotkey(ui, 'n')
      expect((await stepHead(ui)).slice(0, 2)).toEqual([
        'edit 3 of 3 · last · last turn · 1m',
        'docs/filetree.md  ✎ scout · Write · new',
      ])
      await pressHotkey(ui, 'n')
      expect((await stepHead(ui))[0]).toBe('edit 3 of 3 · last · last turn · 1m')
      await pressHotkey(ui, 'p')
      expect((await stepHead(ui))[0]).toBe('edit 2 of 3 · last turn · 3m')
      await pressHotkey(ui, 'b')
      expect((await headerOf(ui))[2 + controlsOn(surface).length]).toBe('[ l: last turn: 3 edits ]')
      await ui.unmount()
    })

    test(`an edit shows the patch from its Edit or Write result and runs no git diff, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      seen.diffAnswer = { kind: 'ok', stdout: 'diff --git a/hooks/pane.tsx b/hooks/pane.tsx\n' }
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      await ui.press({ key: 'last-turn' })
      expect((await ui.find({ type: 'Code' }))?.props).toMatchObject({
        source: ['@@ -40,2 +40,3 @@', ...PANE_LINES].join('\n'),
        path: 'hooks/pane.tsx',
        format: 'diff',
      })
      await ui.press({ key: 'next-edit' })
      await ui.press({ key: 'next-edit' })
      expect((await ui.find({ type: 'Code' }))?.props.source).toBe(
        ['@@ -0,0 +1,3 @@', '+# Files', '+', '+The tree marks which agent read or'].join('\n'),
      )
      expect(seen.runs.filter((run) => run.argv.includes('diff'))).toEqual([])
      await ui.unmount()
    })

    test(`a turn that ended with no Edit or Write call shows last turn: no edits, and a press says that Bash edits are not listed, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      expect(await ui.find({ key: 'last-turn' })).toBeUndefined()
      await read($, 'docs/design.md')
      await endTurnOf($)
      const controls = controlsOn(surface, WORK_CONTROLS)
      expect((await headerOf(ui)).slice(2, 3 + controls.length)).toEqual([
        ...controls,
        '[ l: last turn: no edits ]',
      ])
      await ui.press({ key: 'last-turn' })
      expect((await headerOf(ui)).slice(2 + controls.length, 4 + controls.length)).toEqual([
        '[ l: last turn: no edits ]',
        BASH_NOTE,
      ])
      expect((await ui.find({ type: 'Text', text: BASH_NOTE }))?.props.dimColor).toBe(true)
      await ui.unmount()
    })

    test(`an edit by a subagent counts for the main turn in which it settled and shows the board label, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      await write($, 'docs/filetree.md', NEW_FILE, SCOUT)
      await endTurnOf($, SCOUT)
      expect((await headerOf(ui))[2 + controlsOn(surface).length]).toBe('[ l: last turn: 1 edit ]')
      await ui.press({ key: 'last-turn' })
      expect((await stepHead(ui))[1]).toBe('hooks/pane.tsx  ✎ main · Edit · +2 -1')
      await endTurnOf($)
      await ui.press({ key: 'newest-turn' })
      expect((await stepHead(ui)).slice(0, 2)).toEqual([
        'edit 1 of 1 · last turn · 0s',
        'docs/filetree.md  ✎ scout · Write · new',
      ])
      await ui.unmount()
    })

    test(`an edit that the engine held for review says held and shows no patch, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      results.set(`${ROOT}/hooks/pane.tsx`, patchResult(PANE_HUNK, PANE_LINES, { staged: true }))
      const ui = await workFiles($, seen, surface)
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await screen(ui)).slice(2)).toEqual([
        'edit 1 of 1 · last turn · 0s',
        'hooks/pane.tsx  ✎ main · Edit · held',
        'held for your review; the file is',
        'unchanged until you accept it',
      ])
      expect(await ui.find({ type: 'Code' })).toBeUndefined()
      await ui.unmount()
    })

    test(`in the step view no preview button is drawn, so the hotkey p presses the previous edit button, and each label shows its key at body 60 and drops it at body 24, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      await ui.press({ key: 'last-turn' })
      await ui.press({ key: 'next-edit' })
      const buttons = await ui.findAll({ type: 'Button' })
      expect(buttons.map((button) => [button.key, button.props.hotkey])).toEqual([
        ['back', 'b'],
        ['prev-edit', 'p'],
        ['next-edit', 'n'],
        ['copy-path', 'y'],
      ])
      await pressHotkey(ui, 'p')
      expect((await stepHead(ui))[0]).toBe('edit 1 of 3 · first · last turn · 4m')
      const labels = async () =>
        (await ui.findAll({ type: 'Button' })).map((button) => button.props.label)
      await ui.redraw(paneProps('dock', 60))
      expect(await labels()).toEqual(['b: back', 'p: prev', 'n: next', 'y: copy path'])
      expect(await screen(ui, 60)).toContain('[ b: back ] [ p: prev ] [ n: next ] [ y: copy path ]')
      await ui.redraw(paneProps('dock', 24))
      expect(await labels()).toEqual(['back', 'prev', 'next', 'copy path'])
      expect((await screen(ui, 24)).slice(1, 3)).toEqual([
        '[ back ] [ prev ]',
        '[ next ] [ copy path ]',
      ])
      await ui.unmount()
    })

    test(`copy path in the step view copies the path as it is, while the title escapes a control character, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const copies: { text: string; surface: string | undefined }[] = []
      on('ui.copy', (_$, e) => {
        copies.push({ text: e.text, surface: e.surface })
        return { value: { isCopied: true as const } }
      })
      const ui = await workFiles($, seen, surface)
      await edit($, 'bell\u0007.ts')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await stepHead(ui))[1]).toBe('bell\\u0007.ts  ✎ main · Edit · no patch')
      await pressHotkey(ui, 'y')
      expect(copies).toEqual([{ text: 'bell\u0007.ts', surface }])
      await ui.unmount()
    })
  }
})

describe('the edits of the last turn: /tree edits', () => {
  for (const surface of SURFACES) {
    test(`/tree edits opens edit 1, /tree edits 2 opens edit 2, and /tree edits 9 with 3 edits names the range, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      await start($)
      expect(await tree($, 'edits')).toBe('No turn has ended yet, so no edit is listed.')
      expect(seen.opens).toEqual([])
      await threeEdits($, seen)
      expect(await tree($, 'edits')).toBe('Tree opened: edit 1 of 3 of the last turn.')
      expect(seen.opens.at(-1)).toEqual({ id: PANE, title: 'files', focus: true })
      const ui = await $.ui.mount({
        plugin: PLUGIN,
        surface,
        component: 'Pane',
        requestId: PANE,
        props: DOCKED_PANE,
      })
      expect((await stepHead(ui))[0]).toBe('edit 1 of 3 · first · last turn · 4m')
      expect(await tree($, 'edits 2')).toBe('Tree opened: edit 2 of 3 of the last turn.')
      expect((await stepHead(ui))[0]).toBe('edit 2 of 3 · last turn · 3m')
      expect(await tree($, 'edits 9')).toBe('No edit 9. The last turn has edits 1-3.')
      expect((await stepHead(ui))[0]).toBe('edit 2 of 3 · last turn · 3m')
      expect(await tree($, 'edits two')).toBe(
        '"edits two" names no edit. Use /tree edits and the edit number, for example /tree edits 2.',
      )
      await ui.unmount()
    })
  }

  test('/tree edits after a turn with no edits says so and opens nothing', async ($, on) => {
    const { seen } = editScene(on)
    await start($)
    await endTurnOf($)
    expect(await tree($, 'edits')).toBe(
      'The last turn made no edits. Edits by Bash commands are not listed.',
    )
    expect(seen.opens).toEqual([])
  })
})

describe('the edits of the last turn: one edit', () => {
  for (const surface of SURFACES) {
    test(`a changed edit, an edit with no patch, a notebook edit and a file edited again each say so, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      const oneLine = { oldStart: 1, oldLines: 1, newStart: 1, newLines: 1 }
      results.set(`${ROOT}/hooks/a.ts`, patchResult(oneLine, ['-a', '+b'], { userModified: true }))
      results.set(`${ROOT}/hooks/c.ts`, patchResult(oneLine, []))
      const ui = await workFiles($, seen, surface)
      await edit($, 'hooks/a.ts')
      await edit($, 'hooks/c.ts')
      await $.tool.call({
        tool: 'NotebookEdit',
        notebook_path: `${ROOT}/app.ipynb`,
        new_source: 'x',
      })
      await edit($, 'hooks/a.ts')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await stepHead(ui)).slice(1)).toEqual([
        'hooks/a.ts  ✎ main · Edit · +1 -1',
        'you changed this edit before it ran',
        'a later edit changed this file again',
      ])
      await ui.press({ key: 'next-edit' })
      expect((await screen(ui)).slice(3)).toEqual([
        'hooks/c.ts  ✎ main · Edit · no patch',
        'no patch in the result',
      ])
      await ui.press({ key: 'next-edit' })
      expect((await screen(ui)).slice(3)).toEqual([
        'app.ipynb  ✎ main · NotebookEdit',
        'a notebook cell changed; diff in the tree',
        'shows the file against HEAD',
      ])
      await ui.press({ key: 'next-edit' })
      expect((await stepHead(ui)).slice(0, 3)).toEqual([
        'edit 4 of 4 · last · last turn · 0s',
        'hooks/a.ts  ✎ main · Edit · +1 -1',
        'you changed this edit before it ran',
      ])
      await ui.unmount()
    })

    test(`more than 50 edits keep the first 50, and a patch over 400 lines keeps 400 with a note, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      const big = Array.from({ length: 420 }, (_, index) => `line ${String(index + 1)}`)
      results.set(`${ROOT}/docs/big.md`, createResult(big.join('\n')))
      const ui = await workFiles($, seen, surface)
      await write($, 'docs/big.md', big.join('\n'))
      for (let index = 1; index < 52; index += 1) await edit($, `hooks/a${String(index)}.ts`)
      await endTurnOf($)
      expect((await headerOf(ui))[2 + controlsOn(surface).length]).toBe(
        '[ l: last turn: 52 edits ]',
      )
      await ui.press({ key: 'last-turn' })
      expect((await screen(ui)).slice(2)).toEqual([
        'edit 1 of 50 · first 50 kept · 0s',
        'docs/big.md  ✎ main · Write · new',
        RULE_41,
        '(Code)',
        '+20 lines not kept; 400 per edit',
        RULE_41,
        THIS_EDIT_ONLY,
      ])
      const source = String((await ui.find({ type: 'Code' }))?.props.source).split('\n')
      expect(source).toHaveLength(401)
      expect(source[0]).toBe('@@ -0,0 +1,400 @@')
      expect(source.at(-1)).toBe('+line 400')
      await ui.unmount()
    })
  }
})

describe('the edits of the last turn: widths', () => {
  for (const surface of SURFACES) {
    test(`the step view fits body 30 docked, with the buttons wrapped and the short header, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface, 30)
      await threeEdits($, seen)
      expect((await headerOf(ui, 30)).includes('[ l: last turn: 3 edits ]')).toBe(true)
      await ui.press({ key: 'last-turn' })
      expect(await screen(ui, 30)).toEqual([
        'Files  app · main ↑1 · 6 chan…',
        '[ b: back ] [ p: prev ]',
        '[ n: next ] [ y: copy path ]',
        'edit 1 of 3 · first · 4m',
        'hooks/pane.tsx  ✎ main +2 -1',
        '─'.repeat(30),
        '(Code)',
        '─'.repeat(30),
        'this edit only, not the file',
        'vs HEAD',
      ])
      await ui.unmount()
    })

    test(`the step view inline above the prompt fits body 76 in at most 8 rows, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      const longer = [...MOCKS_LINES, '+', '+Keys n and p walk them.', '+The header counts them.']
      results.set(`${ROOT}/docs/mocks.md`, patchResult({ ...MOCKS_HUNK, newLines: 6 }, longer))
      await start($)
      await threeEdits($, seen)
      expect(await tree($, 'edits 2')).toBe('Tree opened: edit 2 of 3 of the last turn.')
      const ui = await mountFiles($, surface, 'inline', 76)
      expect(await screen(ui, 76)).toEqual([
        'Files  app · main ↑1 · 6 changed[ back ] [ prev ] [ next ] [ copy path ]',
        'edit 2 of 3 · last turn · 3m · docs/mocks.md  ✎ main · Edit · +6 -0',
        '(Code)',
        '+2 more: a dock (fullscreen, 110 columns) shows the whole patch',
      ])
      expect(String((await ui.find({ type: 'Code' }))?.props.source).split('\n')).toEqual([
        '@@ -1261,0 +1262,4 @@',
        ...MOCKS_LINES,
        '+',
      ])
      await ui.unmount()
    })
  }
})

function updateResult(content: string, originalFile: string | null) {
  return { type: 'update', filePath: '', content, structuredPatch: [], originalFile }
}

describe('the edits of the last turn: review repairs', () => {
  for (const surface of SURFACES) {
    test(`a Write with an empty patch says what the result says: no change, or an old file too large to diff, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      results.set(`${ROOT}/docs/same.md`, updateResult('same\n', 'same\n'))
      results.set(`${ROOT}/docs/huge.md`, updateResult('new\n', null))
      const ui = await workFiles($, seen, surface)
      await write($, 'docs/same.md', 'same\n')
      await write($, 'docs/huge.md', 'new\n')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await screen(ui)).slice(3)).toEqual([
        'docs/same.md  ✎ main · Write · no change',
        'no change to the file',
      ])
      await ui.press({ key: 'next-edit' })
      expect((await screen(ui)).slice(3)).toEqual([
        'docs/huge.md  ✎ main · Write · no patch',
        'the old file was too large to diff',
      ])
      await ui.unmount()
    })

    test(`a patch cut by the character budget names that reason, not the 400 line cap, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      const long = `+${'x'.repeat(100_001)}`
      const hunk = { oldStart: 1, oldLines: 0, newStart: 1, newLines: 2 }
      results.set(`${ROOT}/hooks/wide.ts`, patchResult(hunk, ['+short', long]))
      const ui = await workFiles($, seen, surface)
      await edit($, 'hooks/wide.ts')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await screen(ui)).slice(4)).toEqual([
        RULE_41,
        '(Code)',
        '+1 line not kept; over 100,000 characters',
        RULE_41,
        THIS_EDIT_ONLY,
      ])
      expect((await ui.find({ type: 'Code' }))?.props.source).toBe('@@ -1,0 +1,1 @@\n+short')
      await ui.unmount()
    })

    test(`/tree edits past the kept edits names the whole count and the kept range, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      await start($)
      for (let index = 1; index <= 60; index += 1) await edit($, `hooks/a${String(index)}.ts`)
      await endTurnOf($)
      expect(await tree($, 'edits 55')).toBe(
        'No edit 55. The last turn has 60 edits; edits 1-50 are kept.',
      )
      expect(seen.opens).toEqual([])
    })

    test(`an open step view keeps the turn it shows when a newer turn ends, says so, and newest shows the newer turn, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      await ui.press({ key: 'last-turn' })
      await ui.press({ key: 'next-edit' })
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      expect((await stepHead(ui)).slice(0, 3)).toEqual([
        'edit 2 of 3 · earlier turn · 3m',
        'a newer turn ended · [ newest ]',
        'docs/mocks.md  ✎ main · Edit · +3 -0',
      ])
      expect((await ui.find({ type: 'Text', text: 'a newer turn ended · ' }))?.props.dimColor).toBe(
        true,
      )
      await ui.press({ key: 'newest-turn' })
      expect((await stepHead(ui)).slice(0, 2)).toEqual([
        'edit 1 of 1 · last turn · 0s',
        'hooks/pane.tsx  ✎ main · Edit · +2 -1',
      ])
      await ui.unmount()
    })

    test(`at body 30 the sign of a newer turn puts newest on its own row, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface, 30)
      await threeEdits($, seen)
      await ui.press({ key: 'last-turn' })
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      expect((await stepHead(ui, 30)).slice(0, 4)).toEqual([
        '[ n: next ] [ y: copy path ]',
        'edit 1 of 3 · first · 4m',
        'a newer turn ended',
        '[ newest ]',
      ])
      await ui.unmount()
    })

    test(`the inline step view also says that a newer turn ended, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      await start($)
      await threeEdits($, seen)
      await tree($, 'edits 2')
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      const ui = await mountFiles($, surface, 'inline', 76)
      expect((await screen(ui, 76)).slice(1, 3)).toEqual([
        'edit 2 of 3 · earlier turn · 3m · docs/mocks.md  ✎ main · Edit · +3 -0',
        'a newer turn ended · [ newest ]',
      ])
      await ui.unmount()
    })
  }
})

const NUMSTAT_ARGV = [
  'git',
  '--no-optional-locks',
  'diff',
  '--numstat',
  '-z',
  '--no-relative',
  'HEAD',
  '--',
  '.',
]

function numstatLine(added: string, removed: string, path: string): string {
  return `${added}\t${removed}\t${path}\0`
}

const APP_LINES = [
  numstatLine('4', '1', 'docs/design.md'),
  numstatLine('12', '3', 'docs/mocks.md'),
  numstatLine('30', '2', 'hooks/pane.tsx'),
  numstatLine('0', '87', 'hooks/old-pane.tsx'),
  numstatLine('2', '0', 'README.md'),
].join('')

const COUNTED_WORK_TREE = [
  '▾ docs/  M2 ?1     +16 -4',
  '  M design.md       +4 -1 ◦ scout      5s',
  '  ? filetree.md',
  '  M mocks.md       +12 -3',
  '▾ hooks/  M1 D1   +30 -89',
  '  D old-pane.tsx   +0 -87',
  '  M pane.tsx       +30 -2 ✎ main       7s',
  '    register.tsx          ◦ scout     43s',
  '▸ scratch/  ?',
  'M README.md         +2 -0',
  WORK_NOTE,
]

const SLOW_DIFF: GitAnswer = {
  kind: 'reject',
  message: 'the command was still running after 10000 ms',
  tookMs: 10_000,
}

type Found = { find: Mounted['find'] }

async function propsOf(ui: Found, text: string | RegExp): Promise<Record<string, unknown>> {
  const found = await ui.find({ type: 'Text', text })
  if (found === undefined) throw new Error(`no Text ${String(text)}`)
  return found.props
}

function inlineCounted(name: string, count: string): string {
  return `${name.padEnd(50)} ${count.padStart(6)}`
}

async function changeIndex(seen: World): Promise<void> {
  touch(seen, `${GIT_DIR}/index`)
  await seen.clock.advance(2000)
}

describe('git colours and line counts', () => {
  for (const surface of SURFACES) {
    test(`a folder name draws in the key of its strongest state: error for U or D, else warning for M or R, else success for A or untracked, on the ${surface}`, async ($, on) => {
      const names = ['added', 'conflict', 'deleted', 'edited', 'moved', 'plain', 'scratch']
      const seen = gitWorld(on, [['.', names.map(folder)]], {
        kind: 'ok',
        stdout: statusOf([
          conflicted('conflict/a.ts'),
          changed('.M', 'conflict/b.ts'),
          changed('.D', 'deleted/a.ts'),
          changed('A.', 'deleted/b.ts'),
          changed('.M', 'edited/a.ts'),
          changed('A.', 'edited/b.ts'),
          renamed('R.', 'moved/b.ts', 'moved/a.ts'),
          changed('A.', 'added/a.ts'),
          untracked('scratch/'),
        ]),
      })
      const ui = await openFiles($, seen, surface)
      expect(await treeLines(ui)).toEqual([
        '▸ added/  A1',
        '▸ conflict/  U1 M1',
        '▸ deleted/  A1 D1',
        '▸ edited/  M1 A1',
        '▸ moved/  R1',
        '▸ plain/',
        '▸ scratch/  ?',
      ])
      expect((await propsOf(ui, 'conflict/')).color).toBe('error')
      expect((await propsOf(ui, 'deleted/')).color).toBe('error')
      expect((await propsOf(ui, 'edited/')).color).toBe('warning')
      expect((await propsOf(ui, 'moved/')).color).toBe('warning')
      expect((await propsOf(ui, 'added/')).color).toBe('success')
      expect((await propsOf(ui, 'scratch/')).color).toBe('success')
      expect((await propsOf(ui, '▸ ')).color).toBeUndefined()
      expect((await propsOf(ui, '▸ ')).dimColor).toBe(true)
      expect((await propsOf(ui, 'plain/')).color).toBe('planMode')
      await ui.unmount()
      seen.answer = {
        kind: 'ok',
        stdout: statusOf([changed('A.', 'added/a.ts'), untracked('scratch/')]),
      }
      await changeIndex(seen)
      const inline = await mountSettled($, seen, surface, 'inline', 76)
      expect((await screen(inline, 76)).slice(1)).toEqual(['A added/a.ts', '  scratch/  ?'])
      expect((await propsOf(inline, 'scratch/')).color).toBe('success')
      await inline.unmount()
    })

    test(`one git diff --numstat runs after each git status, and each changed file and folder shows +N in success and -N in error, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES, tookMs: 3000 })
      seen.numstatAnswer = { kind: 'ok', stdout: APP_LINES }
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      await seen.clock.advance(3000)
      expect(seen.numstats).toEqual([{ argv: NUMSTAT_ARGV, cwd: ROOT, timeoutMs: 10_000 }])
      await workTouches($, seen)
      await seen.clock.advance(3000)
      await ui.redraw(DOCKED_PANE)
      expect(seen.numstats.length).toBe(seen.runs.length)
      expect(seen.numstatStarts).toEqual(seen.runStarts.map((at) => at + 3000))
      expect(await headerOf(ui)).toEqual([
        'Files  app · main ↑1 · 7 changed +48 -93',
        UPSTREAM_LINE,
        ...controlsOn(surface, WORK_CONTROLS),
        'Now  2 agents',
        '✎ main      hooks/pane.tsx             7s',
        '◦ scout     docs/design.md             5s',
      ])
      expect(await treeLines(ui)).toEqual(COUNTED_WORK_TREE)
      expect((await propsOf(ui, '+48')).color).toBe('success')
      expect((await propsOf(ui, '-93')).color).toBe('error')
      expect((await propsOf(ui, '+16')).color).toBe('success')
      expect((await propsOf(ui, '-4')).color).toBe('error')
      expect((await propsOf(ui, '+0')).color).toBeUndefined()
      expect((await propsOf(ui, '+0')).dimColor).toBe(true)
      expect((await propsOf(ui, '-87')).color).toBe('error')
      await ui.unmount()
    })

    test(`a binary file shows bin, an untracked file shows no count, 1,000 or more shows in k, and the totals move to the second line when line 1 is full, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(
        on,
        [['.', ['big.ts', 'logo.png', 'moved.ts', 'new.ts', 'notes.md'].map(file)]],
        {
          kind: 'ok',
          stdout: statusOf(
            [
              changed('.M', 'big.ts'),
              changed('.M', 'logo.png'),
              renamed('R.', 'moved.ts', 'old.ts'),
              changed('A.', 'new.ts'),
              untracked('notes.md'),
            ],
            { ab: '+1 -2' },
          ),
        },
      )
      seen.numstatAnswer = {
        kind: 'ok',
        stdout: [
          numstatLine('1234', '310', 'big.ts'),
          numstatLine('-', '-', 'logo.png'),
          `3\t1\t\0old.ts\0moved.ts\0`,
          numstatLine('46000', '0', 'new.ts'),
        ].join(''),
      }
      const ui = await openFiles($, seen, surface)
      expect(await headerOf(ui)).toEqual([
        'Files  app · main ↑1 ↓2 · 5 changed',
        '+47k -311 · upstream origin/main',
        ...controlsOn(surface),
        NOW_EMPTY,
      ])
      expect(await treeLines(ui)).toEqual([
        'M big.ts       +1.2k -310',
        'M logo.png            bin',
        'R moved.ts          +3 -1',
        '    renamed from old.ts · staged',
        'A new.ts          +46k -0',
        '? notes.md',
      ])
      expect((await propsOf(ui, 'bin')).dimColor).toBe(true)
      expect((await propsOf(ui, '+47k')).color).toBe('success')
      expect((await propsOf(ui, '-311')).color).toBe('error')
      await ui.press({ key: 'file:big.ts' })
      expect(await treeLines(ui)).toContain('    modified, not staged · +1.2k -310')
      await ui.unmount()
    })

    test(`when git diff --numstat fails, the tree stays, no line count shows, and a dim note at the foot names the exit and offers retry, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      seen.numstatAnswer = { kind: 'exit', exitCode: 128, stderr: 'fatal: bad object HEAD' }
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:docs' })
      expect(await headerOf(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface),
        NOW_EMPTY,
      ])
      const lines = await screen(ui)
      expect(lines.slice(-4)).toEqual([
        '  .gitignore',
        'M README.md',
        'line counts not shown: git',
        'diff exited 128.  [ retry ]',
      ])
      expect(lines.join('\n')).not.toMatch(/[+-]\d/)
      expect((await propsOf(ui, 'line counts not shown: git')).dimColor).toBe(true)
      expect(seen.logs.some((log) => log.includes('bad object HEAD'))).toBe(true)
      seen.numstatAnswer = { kind: 'ok', stdout: APP_LINES }
      await ui.press({ key: 'retry' })
      await seen.clock.advance(2000)
      expect(seen.numstats).toHaveLength(2)
      expect((await headerOf(ui))[0]).toBe('Files  app · main ↑1 · 6 changed +48 -93')
      expect((await screen(ui)).at(-1)).toBe('M README.md         +2 -0')
      seen.numstatAnswer = { kind: 'exit', exitCode: 1, stderr: 'boom' }
      await changeIndex(seen)
      expect(seen.numstats).toHaveLength(3)
      expect((await headerOf(ui))[0]).toBe('Files  app · main ↑1 · 6 changed')
      expect((await screen(ui)).join('\n')).not.toMatch(/[+-]\d/)
      await ui.unmount()
    })

    test(`when git diff --numstat gives no answer in 10 s the note names the timeout, and after two slow runs the call is skipped and the note says so, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      seen.numstatAnswer = SLOW_DIFF
      const ui = await openFiles($, seen, surface)
      await seen.clock.advance(10_000)
      expect((await screen(ui)).slice(-2)).toEqual([
        'line counts not shown: git',
        'diff gave no answer in 10 s.  [ retry ]',
      ])
      expect(await treeLines(ui)).toContain('▸ docs/  M2 ?1')
      await changeIndex(seen)
      await seen.clock.advance(10_000)
      expect(seen.numstats).toHaveLength(2)
      expect((await screen(ui)).at(-1)).toBe('line counts off: git is slow here.')
      expect((await propsOf(ui, 'line counts off: git is slow here.')).dimColor).toBe(true)
      expect(await ui.find({ type: 'Text', text: /line counts not shown/ })).toBeUndefined()
      await changeIndex(seen)
      expect(seen.runs).toHaveLength(3)
      expect(seen.numstats).toHaveLength(2)
      expect((await screen(ui)).at(-1)).toBe('line counts off: git is slow here.')
      await ui.unmount()
    })

    test(`the ahead count draws in success and the behind count in warning, and the upstream name from branch.upstream shows dim, on the ${surface}`, async ($, on) => {
      const branch = `# branch.oid ${HASH}\0# branch.head main\0`
      const seen = gitWorld(on, GIT_APP, {
        kind: 'ok',
        stdout: `${branch}# branch.upstream fork/lane-b\0# branch.ab +3 -2\0${changed('.M', 'README.md')}`,
      })
      const ui = await openFiles($, seen, surface)
      expect((await headerOf(ui)).slice(0, 2)).toEqual([
        'Files  app · main ↑3 ↓2 · 1 changed',
        'upstream fork/lane-b',
      ])
      expect((await propsOf(ui, ' ↑3')).color).toBe('success')
      expect((await propsOf(ui, ' ↓2')).color).toBe('warning')
      expect((await propsOf(ui, 'upstream fork/lane-b')).dimColor).toBe(true)
      seen.answer = { kind: 'ok', stdout: `${branch}${changed('.M', 'README.md')}` }
      await changeIndex(seen)
      expect(await headerOf(ui)).toEqual([
        'Files  app · main · 1 changed',
        ...controlsOn(surface),
        NOW_EMPTY,
      ])
      expect(await ui.find({ type: 'Text', text: /^upstream/ })).toBeUndefined()
      await ui.unmount()
    })

    test(`at body 30 the line counts and the totals drop and the colours stay, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      seen.numstatAnswer = { kind: 'ok', stdout: APP_LINES }
      const ui = await openFiles($, seen, surface, 'dock', 30)
      await ui.press({ key: 'open:docs' })
      const lines = await screen(ui, 30)
      expect(lines.slice(0, 2)).toEqual(['Files  app · main ↑1 · 6 chan…', UPSTREAM_LINE])
      expect(lines.join('\n')).not.toMatch(/[+-]\d/)
      expect(lines).toContain('▾ docs/  M2 ?1')
      expect((await propsOf(ui, 'docs/')).color).toBe('warning')
      expect((await propsOf(ui, ' ↑1')).color).toBe('success')
      expect(seen.numstats).toHaveLength(1)
      await ui.unmount()
    })

    test(`inline above the prompt at body 76, the rows and the header show the line counts, and the upstream name drops, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      seen.numstatAnswer = { kind: 'ok', stdout: APP_LINES }
      const ui = await openFiles($, seen, surface, 'inline', 76)
      expect(await screen(ui, 76)).toEqual([
        'Files  app · main ↑1 · 6 changed +48 -93{agent: all}  [ +/- ] [ refresh ]',
        inlineCounted('M docs/design.md', '+4 -1'),
        '? docs/filetree.md',
        inlineCounted('M docs/mocks.md', '+12 -3'),
        inlineCounted('D hooks/old-pane.tsx', '+0 -87'),
        inlineCounted('M hooks/pane.tsx', '+30 -2'),
        inlineCounted('M README.md', '+2 -0'),
      ])
      expect(await ui.find({ type: 'Text', text: /upstream/ })).toBeUndefined()
      expect((await propsOf(ui, '+30')).color).toBe('success')
      expect((await propsOf(ui, '-2')).color).toBe('error')
      await ui.unmount()
    })
  }

  test('a clean status or one with only untracked files runs no git diff --numstat, and each change runs one, at least 2 s apart', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    seen.numstatAnswer = { kind: 'ok', stdout: APP_LINES }
    const ui = await openFiles($, seen)
    expect(seen.numstats).toEqual([])
    seen.answer = { kind: 'ok', stdout: APP_CHANGES }
    await changeIndex(seen)
    expect(seen.runs).toHaveLength(2)
    expect(seen.numstats).toHaveLength(1)
    expect((await headerOf(ui))[0]).toBe('Files  app · main ↑1 · 6 changed +48 -93')
    await seen.clock.advance(20_000)
    expect(seen.numstats).toHaveLength(1)
    await ui.press({ key: 'refresh' })
    await ui.press({ key: 'refresh' })
    await seen.clock.advance(4000)
    expect(seen.numstats.length).toBe(seen.runs.length - 1)
    const gaps = seen.numstatStarts
      .slice(1)
      .map((at, index) => at - (seen.numstatStarts[index] ?? 0))
    expect(gaps.every((gap) => gap >= 2000)).toBe(true)
    const before = seen.numstats.length
    seen.answer = { kind: 'ok', stdout: statusOf([untracked('docs/filetree.md')]) }
    await changeIndex(seen)
    expect(seen.numstats).toHaveLength(before)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · 1 changed')
    await ui.unmount()
  })

  test('two slow runs that answer still turn the line counts off, the run that turns them off draws no count, and the counts of the slow run do not stay after the next change', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    seen.numstatAnswer = { kind: 'ok', stdout: APP_LINES, tookMs: 6000 }
    const ui = await openFiles($, seen)
    await seen.clock.advance(6000)
    expect((await headerOf(ui))[0]).toBe('Files  app · main ↑1 · 6 changed +48 -93')
    expect((await screen(ui)).at(-1)).toBe('M README.md         +2 -0')
    await changeIndex(seen)
    await seen.clock.advance(6000)
    expect(seen.numstats).toHaveLength(2)
    expect((await screen(ui)).at(-1)).toBe('line counts off: git is slow here.')
    expect((await headerOf(ui))[0]).toBe('Files  app · main ↑1 · 6 changed')
    expect((await screen(ui)).join('\n')).not.toMatch(/[+-]\d/)
    await changeIndex(seen)
    expect(seen.numstats).toHaveLength(2)
    expect((await headerOf(ui))[0]).toBe('Files  app · main ↑1 · 6 changed')
    expect((await screen(ui)).join('\n')).not.toMatch(/[+-]\d/)
    await ui.unmount()
  })
})

describe('git colours and line counts: review repairs', () => {
  for (const surface of SURFACES) {
    test(`inline, a nested folder row shows the count of its own path, not of its top folder, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'docs/design.md'), untracked('docs/drafts/')]),
      })
      seen.numstatAnswer = { kind: 'ok', stdout: numstatLine('4', '1', 'docs/design.md') }
      const ui = await openFiles($, seen, surface, 'inline', 76)
      expect((await screen(ui, 76)).slice(1)).toEqual([
        '  docs/drafts/  ?',
        inlineCounted('M docs/design.md', '+4 -1'),
      ])
      await ui.unmount()
    })

    test(`a folder whose changed files are all binary shows bin, and a folder with text and binary changes keeps its counts, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(
        on,
        [
          ['.', [folder('assets'), folder('docs')]],
          ['assets', [file('logo.png'), file('icon.png')]],
          ['docs', [file('guide.md'), file('shot.png')]],
        ],
        {
          kind: 'ok',
          stdout: statusOf([
            changed('.M', 'assets/icon.png'),
            changed('.M', 'assets/logo.png'),
            changed('.M', 'docs/guide.md'),
            changed('.M', 'docs/shot.png'),
          ]),
        },
      )
      seen.numstatAnswer = {
        kind: 'ok',
        stdout: [
          numstatLine('-', '-', 'assets/icon.png'),
          numstatLine('-', '-', 'assets/logo.png'),
          numstatLine('5', '2', 'docs/guide.md'),
          numstatLine('-', '-', 'docs/shot.png'),
        ].join(''),
      }
      const ui = await openFiles($, seen, surface)
      expect(await treeLines(ui)).toEqual([
        '▸ assets/  M2         bin',
        '▸ docs/  M2         +5 -2',
      ])
      expect((await propsOf(ui, 'bin')).dimColor).toBe(true)
      expect((await headerOf(ui))[0]).toBe('Files  app · main · 4 changed +5 -2')
      await ui.unmount()
    })

    test(`a slow git diff --numstat does not hold up the git status baseline of a Bash call, so its write marks show, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'docs/design.md')]),
        tookMs: 300,
      })
      seen.numstatAnswer = {
        kind: 'ok',
        stdout: numstatLine('1', '1', 'docs/design.md'),
        tookMs: 900,
      }
      trackedFile(seen, 'docs/design.md')
      trackedFile(seen, 'hooks/pane.tsx')
      const build: ShellRun = {
        tookMs: 0,
        writesAt: 0,
        write: (world) => {
          written(world, 'hooks/pane.tsx')
          modified(world, ['docs/design.md', 'hooks/pane.tsx'])
        },
      }
      shellTools(on, seen, new Map([['npm run build', build]]))
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await seen.clock.advance(5000)
      const call = bash($, 'npm run build', SCOUT)
      await seen.clock.advance(5000)
      await call
      await seen.clock.advance(5000)
      await ui.press({ key: 'open:hooks' })
      expect((await headerOf(ui)).slice(1 + controlsOn(surface).length)).toEqual([
        'Now  1 agent',
        '✎ scout     hooks/pane.tsx             9s',
      ])
      expect((await treeLines(ui)).filter((line) => line.includes('✎'))).toEqual([
        '  M pane.tsx              ✎ scout      9s',
      ])
      await ui.unmount()
    })
  }
})

const GLYPHS_KEY = 'handily.glyphs'

function glyphsRow(value: ConfigValue): ConfigRow {
  return {
    key: GLYPHS_KEY,
    label: 'Glyphs',
    kind: 'choice',
    value,
    options: ['plain', 'nerd'],
    provider: { plugin: 'handily@niksavis', tier: 'user' },
    isLocked: false,
  }
}

async function setRow($: Engine, key: string, value: ConfigValue, plugin: string): Promise<void> {
  await $.config.set({
    key,
    value,
    previous: 'plain',
    provider: { plugin, tier: 'user' },
    origin: { kind: 'composer' },
  })
}

async function copyDesignPath($: Engine, seen: World, surface: RenderSurface): Promise<void> {
  textFile(seen, 'docs/design.md', 'text\n')
  const ui = await openFiles($, seen, surface)
  await openRow(ui, ['docs'], 'docs/design.md')
  await ui.press({ key: 'copy-path' })
  await ui.unmount()
}

describe('the glyph setting', () => {
  for (const surface of SURFACES) {
    test(`keeps glyphs nerd from the handily row at session start and draws the copy toast with the nerd done icon on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      seen.config = [glyphsRow('nerd')]
      on('ui.copy', () => ({ value: { isCopied: true as const } }))
      await copyDesignPath($, seen, surface)
      expect(seen.glyphs).toEqual(['nerd'])
      expect(seen.toasts).toHaveLength(1)
      expect(seen.toasts[0]?.startsWith('\u{EAB2} Copied ')).toBe(true)
    })

    test(`keeps glyphs plain with no glyphs row and draws the plain copy toast on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      on('ui.copy', () => ({ value: { isCopied: true as const } }))
      await copyDesignPath($, seen, surface)
      expect(seen.glyphs).toEqual(['plain'])
      expect(seen.toasts).toHaveLength(1)
      expect(seen.toasts[0]?.startsWith('\u2713 Copied ')).toBe(true)
    })
  }

  test('reads the setting again after a config set of the glyphs row, and not after another row', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    seen.config = [glyphsRow('plain')]
    await start($)
    seen.config = [glyphsRow('nerd')]
    await setRow($, 'theme', 'light', 'engine')
    await setRow($, 'handily-filetree.glyphs', 'nerd', 'handily-filetree@niksavis')
    expect(seen.glyphs).toEqual(['plain'])
    await setRow($, GLYPHS_KEY, 'nerd', 'handily@niksavis')
    expect(seen.glyphs).toEqual(['plain', 'nerd'])
  })

  test('draws the blocked mark of a refused copy from the setting', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    seen.config = [glyphsRow('nerd')]
    on('ui.copy', () => ({ value: { isCopied: false as const, reason: 'refused' as const } }))
    await copyDesignPath($, seen, 'terminal')
    expect(seen.toasts).toHaveLength(1)
    expect(seen.toasts[0]?.startsWith('\u{EA87} Not copied ')).toBe(true)
  })
})

const NERD_TO_PLAIN: readonly (readonly [string, string])[] = [
  ['\u{EA73}', '✎'],
  ['\u{EA70}', '◦'],
  ['\u{F07B}', '▸'],
  ['\u{F07C}', '▾'],
  ['\u{F418}', '·'],
]

function hasNerdMark(line: string): boolean {
  return NERD_TO_PLAIN.some(([nerd]) => line.includes(nerd))
}

const MARKDOWN_ICON = '\u{E609}'
const TYPESCRIPT_ICON = '\u{E628}'
const DEFAULT_ICON = '\u{EA7B}'

function plainMarksScreen(surface: RenderSurface): string[] {
  return [
    'Files  app · main ↑1 · 6 changed',
    UPSTREAM_LINE,
    ...controlsOn(surface),
    'Now  2 agents',
    '✎ main      hooks/pane.tsx             4s',
    '◦ scout     docs/design.md             2s',
    ruleOn(surface),
    '▸ .git/  not listed',
    '▸ node_modules/  not listed',
    '▾ docs/  M2 ?1',
    '  M design.md             ◦ scout      2s',
    '  ? filetree.md',
    '    guide.md',
    '    install.md',
    '  M mocks.md',
    '▾ hooks/  M1 D1',
    '  ▸ dist/  not listed',
    '  D old-pane.tsx',
    '  M pane.tsx              ✎ main       4s',
    '    register.tsx',
    '▸ scripts/',
    '  .gitignore',
    'M README.md',
  ]
}

const NERD_MARKS_SCREEN = [
  'Files  app \u{F418} main ↑1 · 6 changed',
  UPSTREAM_LINE,
  CONTROLS,
  'Now  2 agents',
  '\u{EA73} main      hooks/pane.tsx             4s',
  '\u{EA70} scout     docs/design.md             2s',
  COLUMN_RULE_41,
  '▸ \u{F07B}  .git/  not listed',
  '▸ \u{F07B}  node_modules/  not listed',
  '▾ \u{F07C}  docs/  M2 ?1',
  `  M ${MARKDOWN_ICON}  design.md          \u{EA70} scout      2s`,
  `  ? ${MARKDOWN_ICON}  filetree.md`,
  `    ${MARKDOWN_ICON}  guide.md`,
  `    ${MARKDOWN_ICON}  install.md`,
  `  M ${MARKDOWN_ICON}  mocks.md`,
  '▾ \u{F07C}  hooks/  M1 D1',
  '  ▸ \u{F07B}  dist/  not listed',
  `  D ${TYPESCRIPT_ICON}  old-pane.tsx`,
  `  M ${TYPESCRIPT_ICON}  pane.tsx           \u{EA73} main       4s`,
  `    ${TYPESCRIPT_ICON}  register.tsx`,
  '▸ \u{F07B}  scripts/',
  `  ${DEFAULT_ICON}  .gitignore`,
  `M ${MARKDOWN_ICON}  README.md`,
]

function nerdOn(surface: RenderSurface): boolean {
  return surface === 'terminal'
}

function marksScreenOn(surface: RenderSurface): readonly string[] {
  return nerdOn(surface) ? NERD_MARKS_SCREEN : plainMarksScreen(surface)
}

async function glyphsTo($: Engine, value: 'plain' | 'nerd'): Promise<void> {
  await setRow($, GLYPHS_KEY, value, 'handily@niksavis')
}

async function marksScene($: Engine, on: On, surface: RenderSurface, glyphs: 'plain' | 'nerd') {
  const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
  seen.config = [glyphsRow(glyphs)]
  fakeTools(on, seen, new Map())
  boardKnowsScout(on)
  const ui = await openFiles($, seen, surface)
  await mainEditsScoutReads($, seen)
  await ui.press({ key: 'open:docs' })
  await ui.press({ key: 'open:hooks' })
  return { seen, ui }
}

async function countedWork($: Engine, on: On, surface: RenderSurface, columns: number) {
  const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
  seen.numstatAnswer = { kind: 'ok', stdout: APP_LINES }
  seen.config = [glyphsRow('plain')]
  fakeTools(on, seen, new Map())
  boardKnowsScout(on)
  const ui = await mountWork($, seen, surface, columns)
  await workTouches($, seen)
  await ui.redraw(paneProps('dock', columns))
  return ui
}

describe('the glyph sets: the files tab', () => {
  for (const surface of SURFACES) {
    test(`with glyphs nerd the ${surface} draws ${nerdOn(surface) ? 'the edited, read, closed folder, open folder, branch and type icons' : 'the plain marks'}`, async ($, on) => {
      const { seen, ui } = await marksScene($, on, surface, 'nerd')
      expect(seen.glyphs).toEqual(['nerd'])
      expect(await screen(ui)).toEqual(marksScreenOn(surface))
      await ui.unmount()
    })

    test(`with glyphs plain the ${surface} draws the plain marks`, async ($, on) => {
      const { seen, ui } = await marksScene($, on, surface, 'plain')
      expect(seen.glyphs).toEqual(['plain'])
      expect(await screen(ui)).toEqual(plainMarksScreen(surface))
      await ui.unmount()
    })

    test(`a change of glyphs in /config draws the open tab again on the ${surface}`, async ($, on) => {
      const { ui } = await marksScene($, on, surface, 'plain')
      await glyphsTo($, 'nerd')
      expect(await screen(ui)).toEqual(marksScreenOn(surface))
      await glyphsTo($, 'plain')
      expect(await screen(ui)).toEqual(plainMarksScreen(surface))
      await ui.unmount()
    })

    test(`the task counts line draws the edited and read marks from the setting on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      seen.config = [glyphsRow('nerd')]
      await start($)
      await taskWork($, seen, board)
      const ui = await taskTab($, seen, surface, 2)
      expect((await headerOf(ui)).at(-1)).toBe(
        nerdOn(surface)
          ? '\u{EA73} 1 edited · \u{EA70} 2 read while task 2 ran'
          : '✎ 1 edited · ◦ 2 read while task 2 ran',
      )
      await ui.unmount()
    })

    test(`the step title of an edit draws the edited mark and the header the branch mark from the setting on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      seen.config = [glyphsRow('nerd')]
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      await pressHotkey(ui, 'l')
      const lines = await screen(ui)
      expect(lines[0]).toBe(
        nerdOn(surface)
          ? 'Files  app \u{F418} main ↑1 · 6 changed'
          : 'Files  app · main ↑1 · 6 changed',
      )
      expect(lines[3]).toBe(
        nerdOn(surface)
          ? 'hooks/pane.tsx  \u{EA73} main · Edit · +2 -1'
          : 'hooks/pane.tsx  ✎ main · Edit · +2 -1',
      )
      await ui.unmount()
    })

    test(`a two line header keeps the branch mark on line 1 and moves the line counts beside the upstream on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [file('a.ts')]]], {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'a.ts')], { ab: '+1 -2' }),
      })
      seen.numstatAnswer = { kind: 'ok', stdout: numstatLine('1234', '310', 'a.ts') }
      seen.config = [glyphsRow('nerd')]
      const ui = await openFiles($, seen, surface)
      expect((await headerOf(ui)).slice(0, 2)).toEqual([
        nerdOn(surface)
          ? 'Files  app \u{F418} main ↑1 ↓2 · 1 changed'
          : 'Files  app · main ↑1 ↓2 · 1 changed',
        '+1.2k -310 · upstream origin/main',
      ])
      await ui.unmount()
    })

    for (const columns of [41, 30, 24]) {
      const typed = columns >= 41
      test(`at body ${String(columns)} every line fits in both sets, the folder icon follows the chevron, ${typed ? 'a type icon follows the git letter' : 'no type icon draws'}, and the git letters, arrows and line counts stay, on the ${surface}`, async ($, on) => {
        const ui = await countedWork($, on, surface, columns)
        const plain = await screen(ui, columns)
        await glyphsTo($, 'nerd')
        const nerd = await screen(ui, columns)
        expect(nerd).toHaveLength(plain.length)
        expect(nerd.filter(hasNerdMark).length > 0).toBe(nerdOn(surface))
        expect(plain.filter(hasNerdMark)).toEqual([])
        if (!nerdOn(surface)) expect(nerd).toEqual(plain)
        const hasTypeIcon = nerd.some((line) => line.includes(MARKDOWN_ICON))
        expect(hasTypeIcon).toBe(nerdOn(surface) && typed)
        expect(nerd.join('\n')).toContain(
          hasTypeIcon ? `M ${MARKDOWN_ICON}  design.md` : 'M design.md',
        )
        expect(nerd.some((line) => line.startsWith('▾ '))).toBe(true)
        expect(nerd[0]).toContain('↑1')
        await ui.unmount()
      })
    }
  }

  test('at body 41 the counted work view puts the branch icon in the header and keeps the totals, the arrow and the upstream', async ($, on) => {
    const ui = await countedWork($, on, 'terminal', 41)
    await glyphsTo($, 'nerd')
    expect((await headerOf(ui)).slice(0, 2)).toEqual([
      'Files  app \u{F418} main ↑1 · 7 changed +48 -93',
      UPSTREAM_LINE,
    ])
    expect(await treeLines(ui)).toContain(
      `  M ${MARKDOWN_ICON}  design.md    +4 -1 \u{EA70} scout      2s`,
    )
    await ui.unmount()
  })
})

const PARITY_NOW = new Date(2026, 9, 30, 15, 0).getTime()
const JSON_ICON = '\u{E60B}'
const FOLDER_ICON = '\u{F07B}'
const OPEN_FOLDER_ICON = '\u{F07C}'
const PRIVATE_USE = /[\u{E000}-\u{F8FF}]/u

function localTime(month: number, day: number, hour = 9, minute = 0, year = 2026): number {
  return new Date(year, month - 1, day, hour, minute).getTime()
}

const PARITY_APP: [string, FsEntry[]][] = [
  [
    '.',
    [
      file('README.md'),
      file('LICENSE'),
      file('package.json'),
      file('.gitignore'),
      file('debug.log'),
      folder('docs'),
      folder('hooks'),
      folder('scripts'),
      folder('build'),
    ],
  ],
  ['docs', ['design.md', 'mocks.md', 'guide.md', 'diagram.png', 'huge.md', 'locked.md'].map(file)],
  ['hooks', [file('pane.tsx'), file('register.tsx')]],
  ['scripts', [file('mods.mjs')]],
  ['build', [file('out.js')]],
]

const PARITY_CHANGES = statusOf(
  [
    changed('.M', 'docs/design.md'),
    changed('.M', 'docs/mocks.md'),
    changed('.M', 'hooks/pane.tsx'),
    changed('M.', 'README.md'),
  ],
  { ab: '+1 -0' },
)

const PARITY_LINES = [
  numstatLine('4', '1', 'docs/design.md'),
  numstatLine('12', '3', 'docs/mocks.md'),
  numstatLine('30', '0', 'hooks/pane.tsx'),
  numstatLine('0', '2', 'README.md'),
].join('')

const PARITY_IGNORED = '! build/\0! debug.log\0'

function parityFiles(seen: World): void {
  textFile(seen, 'README.md', 'readme\n', { mtimeMs: localTime(10, 30, 14, 1) })
  textFile(seen, 'LICENSE', 'MIT\n', { mtimeMs: localTime(1, 5, 9, 0, 2025) })
  textFile(seen, 'package.json', '{}\n', { mtimeMs: localTime(10, 20) })
  textFile(seen, '.gitignore', 'build/\n', { mtimeMs: localTime(10, 2) })
  textFile(seen, 'debug.log', 'log\n', { mtimeMs: localTime(10, 30, 14, 7) })
  textFile(seen, 'docs/design.md', lineText(1525), {
    mtimeMs: localTime(10, 27),
    size: 84 * 1024 + 10,
  })
  textFile(seen, 'docs/mocks.md', lineText(88), { mtimeMs: localTime(10, 30, 13, 58), size: 3200 })
  textFile(seen, 'docs/guide.md', lineText(5), {
    mtimeMs: localTime(9, 12, 9, 0, 2025),
    size: 412 * 1024,
  })
  textFile(seen, 'docs/diagram.png', `PNG${NUL}data`, {
    mtimeMs: localTime(10, 29),
    size: 1.25 * MIB,
  })
  textFile(seen, 'docs/huge.md', 'x\n', { mtimeMs: localTime(10, 28), size: 5 * MIB })
  textFile(seen, 'docs/locked.md', 'secret\n', {
    mtimeMs: localTime(10, 26),
    denial: 'EACCES: permission denied, open',
  })
  textFile(seen, 'hooks/pane.tsx', 'a\nb\n', { mtimeMs: localTime(10, 30, 14, 30) })
  textFile(seen, 'hooks/register.tsx', 'a\n', { mtimeMs: localTime(10, 25) })
  textFile(seen, 'scripts/mods.mjs', 'a\n', { mtimeMs: localTime(10, 1) })
  textFile(seen, 'build/out.js', 'a\n', { mtimeMs: localTime(10, 1) })
}

function parityWorld(on: On, glyphs: 'plain' | 'nerd' = 'plain'): World {
  const seen = world(on, PARITY_APP, { now: PARITY_NOW })
  gitFolder(seen)
  parityFiles(seen)
  seen.answer = { kind: 'ok', stdout: PARITY_CHANGES }
  seen.numstatAnswer = { kind: 'ok', stdout: PARITY_LINES }
  seen.ignoredAnswer = { kind: 'ok', stdout: PARITY_IGNORED }
  seen.config = [glyphsRow(glyphs)]
  return seen
}

async function textsOf(ui: { findAll: Mounted['findAll'] }, text: string | RegExp) {
  return (await ui.findAll({ type: 'Text', text })).map((found) => found.props)
}

async function buttonText(ui: Found, key: string): Promise<string> {
  const drawn = drawnOf(await ui.find({ key }))
  if (drawn === null) throw new Error(`no Button ${key}`)
  return drawn.text
}

async function columnTo(ui: Viewed & { findAll: Mounted['findAll'] }, label: string) {
  for (let press = 0; press < 4; press += 1) {
    if (isColumnLabel((await ui.find({ key: 'column' }))?.props.label, label)) return
    await pressHotkey(ui, 'i')
  }
  expect(isColumnLabel((await ui.find({ key: 'column' }))?.props.label, label)).toBe(true)
}

function isColumnLabel(shown: unknown, label: string): boolean {
  return shown === label || shown === `i: ${label}`
}

function atEdge(name: string, value: string, columns = 41): string {
  return `${name}${' '.repeat(columns - displayWidth(name) - displayWidth(value))}${value}`
}

async function settledFacts(seen: World): Promise<void> {
  await seen.clock.settle()
  await seen.clock.settle()
}

describe('parity: folder colours', () => {
  for (const surface of SURFACES) {
    test(`a folder with no git change below it draws its name, and its icon in the nerd set, in planMode, and a changed folder keeps its git key, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on, 'nerd')
      const ui = await openFiles($, seen, surface)
      const icon = nerdOn(surface) ? `${FOLDER_ICON}  ` : ''
      expect((await propsOf(ui, `${icon}scripts/`)).color).toBe('planMode')
      expect((await propsOf(ui, `${icon}docs/`)).color).toBe('warning')
      expect((await propsOf(ui, `${icon}hooks/`)).color).toBe('warning')
      for (const chevron of await textsOf(ui, '▸ ')) expect(chevron.dimColor).toBe(true)
      await ui.redraw(paneProps('dock', 30))
      expect(await treeLines(ui, 30)).toContain(`▸ ${icon}scripts/`)
      expect((await propsOf(ui, `${icon}scripts/`)).color).toBe('planMode')
      await ui.unmount()
    })
  }
})

describe('parity: chevrons and type icons', () => {
  for (const surface of SURFACES) {
    test(`with glyphs nerd the ${surface} draws ${nerdOn(surface) ? 'the chevron, then the folder icon, and a type icon after the git letter in its family key, with the default icon for an unknown type' : 'the chevron and no folder or type icon'}`, async ($, on) => {
      const seen = parityWorld(on, 'nerd')
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:hooks' })
      const lines = await treeLines(ui)
      if (!nerdOn(surface)) {
        expect(lines.filter((line) => PRIVATE_USE.test(line))).toEqual([])
        expect(lines).toContain('▾ hooks/  M1       +30 -0')
        expect(lines).toContain('  LICENSE')
        await ui.unmount()
        return
      }
      expect(lines).toEqual([
        `▸ ${FOLDER_ICON}  build/  igno…`,
        `▸ ${FOLDER_ICON}  docs/  M2     +16 -4`,
        `▾ ${OPEN_FOLDER_ICON}  hooks/  M1    +30 -0`,
        `  M ${TYPESCRIPT_ICON}  pane.tsx    +30 -0`,
        `    ${TYPESCRIPT_ICON}  register.t…`,
        `▸ ${FOLDER_ICON}  scripts/`,
        `  ${DEFAULT_ICON}  .gitignore`,
        `  ${DEFAULT_ICON}  debug.log`,
        `  ${DEFAULT_ICON}  LICENSE`,
        `  ${JSON_ICON}  package.json`,
        `M ${MARKDOWN_ICON}  README.md      +0 -2`,
      ])
      expect((await propsOf(ui, `${TYPESCRIPT_ICON}  `)).color).toBe('suggestion')
      expect((await propsOf(ui, `${MARKDOWN_ICON}  `)).color).toBe('merged')
      expect((await propsOf(ui, `${JSON_ICON}  `)).color).toBe('inactive')
      const defaults = await textsOf(ui, `${DEFAULT_ICON}  `)
      expect(defaults.map((props) => [props.color, props.dimColor])).toEqual([
        [undefined, true],
        [undefined, true],
        ['inactive', undefined],
      ])
      expect((await propsOf(ui, 'README.md')).color).toBe('warning')
      await ui.redraw(paneProps('dock', 30))
      const narrow = await treeLines(ui, 30)
      expect(narrow).toContain(`▾ ${OPEN_FOLDER_ICON}  hooks/  M1`)
      expect(narrow).toContain('  M pane.tsx')
      expect(narrow.join('\n')).not.toContain(TYPESCRIPT_ICON)
      await ui.unmount()
      const inline = await mountSettled($, seen, surface, 'inline', 76)
      expect(await screen(inline, 76)).toContain(
        inlineCounted(`M ${MARKDOWN_ICON}  docs/design.md`, '+4 -1'),
      )
      await inline.unmount()
    })

    test(`with glyphs plain the ${surface} draws the chevrons and no folder or type icon`, async ($, on) => {
      const seen = parityWorld(on)
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:hooks' })
      const lines = await treeLines(ui)
      expect(lines.filter((line) => PRIVATE_USE.test(line))).toEqual([])
      expect(lines.slice(0, 4)).toEqual([
        '▸ build/  ignored',
        '▸ docs/  M2        +16 -4',
        '▾ hooks/  M1       +30 -0',
        '  M pane.tsx       +30 -0',
      ])
      await ui.unmount()
    })
  }
})

describe('parity: open folders and zero counts', () => {
  for (const surface of SURFACES) {
    test(`an open folder draws no agent mark and no age, and a file and a closed folder keep both, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await mainEditsScoutReads($, seen)
      await ui.redraw(DOCKED_PANE)
      expect(await treeLines(ui)).toContain('▸ docs/  M2 ?1            ◦ scout      2s')
      await ui.press({ key: 'open:docs' })
      const open = await treeLines(ui)
      expect(open).toContain('▾ docs/  M2 ?1')
      expect(open).toContain('  M design.md             ◦ scout      2s')
      await ui.redraw(paneProps('dock', 30))
      const narrow = await treeLines(ui, 30)
      expect(narrow).toContain('▾ docs/  M2 ?1')
      expect(narrow.filter((line) => line.startsWith('▸ hooks/'))[0]).toContain('✎ main')
      await ui.unmount()
    })

    test(`a zero line count draws +0 or -0 dim and keeps its sign, beside counts in their keys, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on)
      const ui = await openFiles($, seen, surface)
      expect(await treeLines(ui)).toContain('M README.md         +0 -2')
      const zeros = (await ui.findAll({ type: 'Text', text: /^[+-]0$/ })).map((found) => [
        drawnOf(found)?.text,
        found.props.dimColor,
        found.props.color,
      ])
      expect(zeros).toEqual([
        ['-0', true, undefined],
        ['+0', true, undefined],
      ])
      expect((await propsOf(ui, '+30')).color).toBe('success')
      expect((await propsOf(ui, '-2')).color).toBe('error')
      await ui.unmount()
      const inline = await mountSettled($, seen, surface, 'inline', 76)
      expect(await screen(inline, 76)).toContain(inlineCounted('M README.md', '+0 -2'))
      expect((await propsOf(inline, '+0')).dimColor).toBe(true)
      await inline.unmount()
    })
  }
})

describe('parity: ignored and dot files', () => {
  for (const surface of SURFACES) {
    test(`a path that git status --ignored=matching reports, or a name that starts with a dot, draws dim, and an ignored folder reads ignored, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on, 'nerd')
      seen.numstatAnswer = { kind: 'ok', stdout: '' }
      const ui = await openFiles($, seen, surface)
      expect(seen.ignoreds).toEqual([
        {
          argv: [
            'git',
            '--no-optional-locks',
            'status',
            '--porcelain=v2',
            '-z',
            '--ignored=matching',
            '--untracked-files=normal',
            '--',
            '.',
          ],
          cwd: ROOT,
          timeoutMs: 10_000,
        },
      ])
      const icon = nerdOn(surface) ? `${FOLDER_ICON}  ` : ''
      expect(await treeLines(ui)).toContain(`▸ ${icon}build/  ignored`)
      expect((await propsOf(ui, `${icon}build/`)).dimColor).toBe(true)
      expect((await propsOf(ui, `${icon}build/`)).color).toBeUndefined()
      expect((await propsOf(ui, '  ignored')).dimColor).toBe(true)
      const name = (text: string) => (nerdOn(surface) ? text : `  ${text}`)
      expect((await propsOf(ui, name('debug.log'))).dimColor).toBe(true)
      expect((await propsOf(ui, name('.gitignore'))).dimColor).toBe(true)
      expect((await propsOf(ui, name('LICENSE'))).dimColor).toBe(false)
      if (nerdOn(surface)) {
        const icons = await textsOf(ui, `${DEFAULT_ICON}  `)
        expect(icons.map((props) => props.dimColor)).toEqual([true, true, undefined])
      }
      await ui.press({ key: 'open:build' })
      expect((await propsOf(ui, name('out.js'))).dimColor).toBe(true)
      await ui.unmount()
    })

    test(`when git status --ignored fails nothing dims, the tree stays, and the debug log names the failure, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on)
      seen.ignoredAnswer = { kind: 'exit', exitCode: 128, stderr: 'fatal: bad ignore file' }
      const ui = await openFiles($, seen, surface)
      expect(await treeLines(ui)).toContain('▸ build/')
      expect((await propsOf(ui, 'build/')).color).toBe('planMode')
      expect((await propsOf(ui, '  debug.log')).dimColor).toBe(false)
      expect((await propsOf(ui, '  .gitignore')).dimColor).toBe(true)
      expect(seen.logs.some((log) => log.includes('git status --ignored exited 128'))).toBe(true)
      expect(await ui.find({ type: 'Text', text: /ignored/ })).toBeUndefined()
      await ui.unmount()
    })
  }

  test('git status --ignored runs after each git status at least 2 s apart, and after two slow runs it stops and nothing dims', async ($, on) => {
    const seen = parityWorld(on)
    seen.ignoredAnswer = { kind: 'ok', stdout: PARITY_IGNORED, tookMs: 6000 }
    const ui = await openFiles($, seen)
    await seen.clock.advance(6000)
    expect(seen.ignoreds).toHaveLength(1)
    expect((await propsOf(ui, '  debug.log')).dimColor).toBe(true)
    await changeIndex(seen)
    await seen.clock.advance(6000)
    expect(seen.ignoreds).toHaveLength(2)
    const gaps = seen.ignoredStarts
      .slice(1)
      .map((at, index) => at - (seen.ignoredStarts[index] ?? 0))
    expect(gaps.every((gap) => gap >= 2000)).toBe(true)
    expect((await propsOf(ui, '  debug.log')).dimColor).toBe(false)
    expect(seen.logs.some((log) => log.includes('ignored files are not dimmed'))).toBe(true)
    await changeIndex(seen)
    await seen.clock.advance(6000)
    expect(seen.runs).toHaveLength(3)
    expect(seen.ignoreds).toHaveLength(2)
    expect(await treeLines(ui)).toContain('▸ build/')
    await ui.unmount()
  })

  test('a git status --ignored that gives no answer in 10 s dims nothing and says so in the debug log', async ($, on) => {
    const seen = parityWorld(on)
    seen.ignoredAnswer = SLOW_DIFF
    const ui = await openFiles($, seen)
    await seen.clock.advance(10_000)
    expect((await propsOf(ui, '  debug.log')).dimColor).toBe(false)
    expect(seen.logs.some((log) => log.includes('git status --ignored did not run'))).toBe(true)
    await ui.unmount()
  })
})

describe('parity: the focused row band', () => {
  for (const surface of SURFACES) {
    for (const columns of [41, 30]) {
      test(`each row Button draws to the body width, so the focus inversion covers the whole row, at body ${String(columns)} on the ${surface}`, async ($, on) => {
        const seen = parityWorld(on, 'nerd')
        const ui = await openFiles($, seen, surface, 'dock', columns)
        await ui.press({ key: 'open:hooks' })
        for (const key of ['file:LICENSE', 'file:hooks/pane.tsx', 'open:scripts', 'open:build']) {
          expect(displayWidth(await buttonText(ui, key)), key).toBe(columns)
        }
        expect(displayWidth(await buttonText(ui, 'open:hooks'))).toBe(columns)
        expect(await ui.find({ key: 'diff:hooks' })).toBeUndefined()
        await ui.unmount()
      })
    }
  }
})

describe('parity: the right column', () => {
  for (const surface of SURFACES) {
    test(`the column button and i cycle +/-, date, size and lines, the choice lasts for the session, and dates read HH:MM today, MM-DD this year and the year before that, on the ${surface}`, async ($, on) => {
      const shown = (label: string) => (surface === 'terminal' ? `i: ${label}` : label)
      const seen = parityWorld(on)
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:docs' })
      const button = await ui.find({ key: 'column' })
      expect([button?.props.label, button?.props.hotkey]).toEqual([shown('+/-'), 'i'])
      expect(await screen(ui)).toContain(surface === 'terminal' ? COLUMN_RULE_41 : COLUMN_BUTTON)
      await ui.press({ key: 'column' })
      await settledFacts(seen)
      expect((await ui.find({ key: 'column' }))?.props.label).toBe(shown('date'))
      expect(await treeLines(ui)).toEqual([
        '▸ build/  ignored',
        '▾ docs/  M2',
        atEdge('  M design.md', '10-27'),
        atEdge('    diagram.png', '10-29'),
        atEdge('    guide.md', '2025'),
        atEdge('    huge.md', '10-28'),
        atEdge('    locked.md', '10-26'),
        atEdge('  M mocks.md', '13:58'),
        '▸ hooks/  M1',
        '▸ scripts/',
        atEdge('  .gitignore', '10-02'),
        atEdge('  debug.log', '14:07'),
        atEdge('  LICENSE', '2025'),
        atEdge('  package.json', '10-20'),
        atEdge('M README.md', '14:01'),
      ])
      expect((await propsOf(ui, '13:58')).dimColor).toBe(true)
      await pressHotkey(ui, 'i')
      await settledFacts(seen)
      expect((await ui.find({ key: 'column' }))?.props.label).toBe(shown('size'))
      const sizes = await treeLines(ui)
      expect(sizes.slice(2, 8)).toEqual([
        atEdge('  M design.md', '84K'),
        atEdge('    diagram.png', '1.2M'),
        atEdge('    guide.md', '412K'),
        atEdge('    huge.md', '5.0M'),
        atEdge('    locked.md', '7B'),
        atEdge('  M mocks.md', '3.1K'),
      ])
      await ui.unmount()
      const again = await mountSettled($, seen, surface)
      expect((await again.find({ key: 'column' }))?.props.label).toBe(shown('size'))
      await pressHotkey(again, 'i')
      expect((await again.find({ key: 'column' }))?.props.label).toBe(shown('lines'))
      await pressHotkey(again, 'i')
      expect((await again.find({ key: 'column' }))?.props.label).toBe(shown('+/-'))
      await again.unmount()
    })

    test(`below body 41 the column and its button hide, and inline at body 76 the button sits on the header row, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on)
      const ui = await openFiles($, seen, surface)
      await columnTo(ui, 'date')
      await ui.redraw(paneProps('dock', 30))
      await settledFacts(seen)
      expect(await ui.find({ key: 'column' })).toBeUndefined()
      const narrow = await screen(ui, 30)
      expect(narrow.join('\n')).not.toMatch(/\d\d:\d\d|\d\d-\d\d|\+\/-/)
      expect(narrow).toContain('─'.repeat(30))
      await ui.unmount()
      const inline = await mountSettled($, seen, surface, 'inline', 76)
      await settledFacts(seen)
      const lines = await screen(inline, 76)
      expect(lines[0]).toBe(
        'Files  app · main ↑1 · 4 changed +46 -6{agent: all}  [ date ] [ refresh ]',
      )
      expect(lines).toContain(atEdge('M README.md', '14:01', 76))
      expect((await inline.find({ key: 'column' }))?.props.hotkey).toBe('i')
      await inline.unmount()
    })

    test(`the lines column shows bin, over 4M and ? dim for a binary, a large and an unreadable file, and the opened row says why, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on)
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:docs' })
      await columnTo(ui, 'lines')
      await settledFacts(seen)
      expect((await treeLines(ui)).slice(2, 8)).toEqual([
        atEdge('  M design.md', '1,525'),
        atEdge('    diagram.png', 'bin'),
        atEdge('    guide.md', '5'),
        atEdge('    huge.md', 'over 4M'),
        atEdge('    locked.md', '?'),
        atEdge('  M mocks.md', '88'),
      ])
      for (const text of ['bin', 'over 4M', '?', '1,525']) {
        expect((await propsOf(ui, text)).dimColor).toBe(true)
      }
      const why = async (path: string) => {
        await ui.press({ key: `file:${path}` })
        return (await treeLines(ui)).find((line) => line.includes('lines not counted'))
      }
      expect(await why('docs/diagram.png')).toBe('      lines not counted: a binary file')
      expect(await why('docs/huge.md')).toBe('      lines not counted: over 4 MiB')
      expect(await why('docs/locked.md')).toBe('      lines not counted: permission')
      expect(seen.reads).not.toContain(`${ROOT}/docs/huge.md`)
      await ui.unmount()
    })
  }

  test('the column reads no file while it shows +/-, and reads each drawn file once while it shows lines', async ($, on) => {
    const seen = parityWorld(on)
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:docs' })
    await settledFacts(seen)
    await ui.redraw(DOCKED_PANE)
    await settledFacts(seen)
    expect(seen.reads.filter((path) => path.startsWith(`${ROOT}/docs/`))).toEqual([])
    await columnTo(ui, 'lines')
    await settledFacts(seen)
    await ui.redraw(DOCKED_PANE)
    await settledFacts(seen)
    const reads = seen.reads.filter((path) => path === `${ROOT}/docs/design.md`)
    expect(reads).toHaveLength(1)
    await ui.unmount()
  })
})

describe('parity: the now row', () => {
  for (const surface of SURFACES) {
    test(`while a tool call of any agent runs on a file its row draws on the subtle background with the age now in bold, until the call ends, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map([['Edit', { answer: 'ok', tookMs: 3000 }]]))
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:hooks' })
      const call = edit($, 'hooks/pane.tsx', SCOUT)
      await seen.clock.advance(1000)
      expect(await treeLines(ui)).toContain('  M pane.tsx              ✎ scout     now')
      const row = await ui.find({ key: 'file:hooks/pane.tsx' })
      const parts = drawnOf(row)?.children ?? []
      expect(parts.length > 0).toBe(true)
      expect(parts.every((part) => part.props.backgroundColor === 'subtle')).toBe(true)
      expect(displayWidth(parts.map((part) => part.text).join(''))).toBe(41)
      expect((await propsOf(ui, ' now')).bold).toBe(true)
      expect((await headerOf(ui)).at(-1)).toBe('✎ scout     hooks/pane.tsx            now')
      await ui.unmount()
      const inline = await mountSettled($, seen, surface, 'inline', 76)
      const flat = await inline.find({ key: 'flat:hooks/pane.tsx' })
      expect(drawnOf(flat)?.children.every((part) => part.props.backgroundColor === 'subtle')).toBe(
        true,
      )
      expect(displayWidth(drawnOf(flat)?.text ?? '')).toBe(76)
      await inline.unmount()
      await seen.clock.advance(2000)
      await call
      const docked = await mountSettled($, seen, surface)
      expect(await treeLines(docked)).toContain('  M pane.tsx              ✎ scout      3s')
      const after = drawnOf(await docked.find({ key: 'file:hooks/pane.tsx' }))?.children ?? []
      expect(after.some((part) => part.props.backgroundColor !== undefined)).toBe(false)
      await docked.unmount()
    })
  }
})

describe('parity: the age column at the right edge', () => {
  for (const surface of SURFACES) {
    for (const glyphs of ['plain', 'nerd'] as const) {
      test(`the ages 4m, 18s and now end in the last body column in the ${glyphs} set on the ${surface}`, async ($, on) => {
        const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
        seen.config = [glyphsRow(glyphs)]
        fakeTools(on, seen, new Map([['Edit', { answer: 'ok', tookMs: 5000 }]]))
        boardKnowsScout(on)
        const ui = await openFiles($, seen, surface)
        await ui.press({ key: 'open:docs' })
        await ui.press({ key: 'open:hooks' })
        await read($, 'docs/design.md', SCOUT)
        await seen.clock.advance(222_000)
        await read($, 'docs/mocks.md')
        await seen.clock.advance(18_000)
        const call = edit($, 'hooks/pane.tsx')
        await seen.clock.advance(1000)
        const ends = new Map<string, string>()
        for (const line of await treeLines(ui)) {
          const age = ['4m', '18s', 'now'].find((one) => line.endsWith(` ${one}`))
          if (age !== undefined) ends.set(age, line)
        }
        expect([...ends.keys()].sort()).toEqual(['18s', '4m', 'now'])
        for (const line of ends.values()) expect(displayWidth(line)).toBe(41)
        await seen.clock.advance(4000)
        await call
        await ui.unmount()
      })
    }
  }
})

const ABORTED = 'HooksError: handily-filetree: $.process.run(git) aborted'

describe('repair: background git runs after a reopen', () => {
  for (const surface of SURFACES) {
    test(`when the engine aborts the line count and ignored runs after /tree close and /tree, no failure shows and the keeper runs them again within 30 s, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on)
      const ui = await openFiles($, seen, surface)
      expect((await headerOf(ui))[0]).toBe('Files  app · main ↑1 · 4 changed +46 -6')
      await ui.unmount()
      expect(await tree($, 'close')).toBe('Tree closed.')
      seen.numstatAnswer = { kind: 'reject', message: ABORTED, tookMs: 0 }
      seen.ignoredAnswer = { kind: 'reject', message: ABORTED, tookMs: 0 }
      touch(seen, `${GIT_DIR}/index`)
      expect(await tree($, '')).toBe('Tree opened: files.')
      const again = await mountSettled($, seen, surface)
      await seen.clock.advance(2000)
      await again.redraw(DOCKED_PANE)
      expect(seen.numstats).toHaveLength(2)
      expect((await screen(again)).join('\n')).not.toContain('did not start')
      seen.numstatAnswer = { kind: 'ok', stdout: PARITY_LINES }
      seen.ignoredAnswer = { kind: 'ok', stdout: PARITY_IGNORED }
      await seen.clock.advance(30_000)
      await again.redraw(DOCKED_PANE)
      expect((await headerOf(again))[0]).toBe('Files  app · main ↑1 · 4 changed +46 -6')
      expect((await screen(again)).join('\n')).not.toContain('not shown')
      expect((await propsOf(again, '  debug.log')).dimColor).toBe(true)
      expect(seen.logs.some((log) => log.includes('git diff --numstat was aborted'))).toBe(true)
      await again.unmount()
    })

    test(`when the engine aborts a git status of the poll, the header shows no failure and the keeper runs it again within 30 s, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on)
      const ui = await openFiles($, seen, surface)
      seen.answer = { kind: 'reject', message: ABORTED, tookMs: 0 }
      touch(seen, `${GIT_DIR}/index`)
      await seen.clock.advance(2000)
      expect(seen.runs).toHaveLength(2)
      await ui.redraw(DOCKED_PANE)
      expect((await headerOf(ui))[0]).not.toContain('failed')
      seen.answer = { kind: 'ok', stdout: PARITY_CHANGES }
      await seen.clock.advance(30_000)
      await ui.redraw(DOCKED_PANE)
      expect(seen.runs.length).toBeGreaterThanOrEqual(3)
      expect((await headerOf(ui))[0]).toBe('Files  app · main ↑1 · 4 changed +46 -6')
      await ui.unmount()
    })
  }
})

describe('repair: the now age belongs to its own agent', () => {
  for (const surface of SURFACES) {
    test(`while scout edits a file that main read after the edit began, the row keeps the subtle background but the age of main is not now, and the Now line of main is not now, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map([['Edit', { answer: 'ok', tookMs: 5000 }]]))
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:hooks' })
      const call = edit($, 'hooks/pane.tsx', SCOUT)
      await seen.clock.advance(1000)
      await read($, 'hooks/pane.tsx')
      await seen.clock.advance(1000)
      await ui.redraw(DOCKED_PANE)
      expect(await treeLines(ui)).toContain('  M pane.tsx              ◦ main +1    1s')
      const row = drawnOf(await ui.find({ key: 'file:hooks/pane.tsx' }))?.children ?? []
      expect(row.every((part) => part.props.backgroundColor === 'subtle')).toBe(true)
      expect((await headerOf(ui)).slice(-2)).toEqual([
        '◦ main      hooks/pane.tsx             1s',
        '✎ scout     hooks/pane.tsx            now',
      ])
      await $.ui.select({ plugin: PLUGIN, key: 'agent', value: `agent:${SCOUT}` })
      expect(await treeLines(ui)).toContain('  M pane.tsx              ✎ scout     now')
      await seen.clock.advance(3000)
      await call
      await ui.unmount()
    })
  }
})

describe('repair: slow side runs whose result is stale', () => {
  for (const side of ['lines', 'ignored'] as const) {
    test(`two slow ${side} runs turn that run off even when the index changed during each run`, async ($, on) => {
      const seen = parityWorld(on)
      const slow: GitAnswer = { kind: 'ok', stdout: '', tookMs: 6000 }
      if (side === 'lines') seen.numstatAnswer = slow
      else seen.ignoredAnswer = slow
      const ui = await openFiles($, seen)
      const runsOf = () => (side === 'lines' ? seen.numstats : seen.ignoreds).length
      for (let change = 0; change < 4; change += 1) {
        await seen.clock.advance(3000)
        touch(seen, `${GIT_DIR}/index`)
      }
      await seen.clock.advance(12_000)
      const off = side === 'lines' ? 'line counts are off' : 'ignored files are not dimmed'
      expect(seen.logs.some((log) => log.includes(off))).toBe(true)
      const before = runsOf()
      expect(before).toBe(2)
      touch(seen, `${GIT_DIR}/index`)
      await seen.clock.advance(12_000)
      expect(runsOf()).toBe(before)
      if (side === 'lines') {
        await ui.redraw(DOCKED_PANE)
        expect((await screen(ui)).at(-1)).toBe('line counts off: git is slow here.')
      }
      await ui.unmount()
    })
  }
})

describe('repair: the ignored parse and the file kinds', () => {
  for (const surface of SURFACES) {
    test(`the original path after a rename record is not read as ignored, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on)
      seen.ignoredAnswer = {
        kind: 'ok',
        stdout: `2 R. N... 100644 100644 100644 ${HASH} ${HASH} R100 LICENSE\0! debug.log\0`,
      }
      const ui = await openFiles($, seen, surface)
      expect((await propsOf(ui, '  debug.log')).dimColor).toBe(false)
      expect((await propsOf(ui, 'build/')).color).toBe('planMode')
      await ui.unmount()
    })

    test(`a link to a folder and a FIFO show ? dim in the lines column, are never read, and the opened row says why, on the ${surface}`, async ($, on) => {
      const seen = parityWorld(on)
      const docs = PARITY_APP.find(([path]) => path === 'docs')?.[1] ?? []
      seen.folders.set('docs', [...docs, link('site'), link('pipe')])
      seen.files.set(`${ROOT}/docs/site`, { kind: 'dir', text: '', mtimeMs: 1 })
      seen.files.set(`${ROOT}/docs/pipe`, { kind: 'other', text: '', mtimeMs: 1 })
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:docs' })
      await columnTo(ui, 'lines')
      await settledFacts(seen)
      const lines = await treeLines(ui)
      expect(lines).toContain(atEdge('    pipe', '?'))
      expect(lines).toContain(atEdge('    site', '?'))
      expect(seen.reads.filter((path) => /docs\/(site|pipe)$/.test(path))).toEqual([])
      const why = async (path: string) => {
        await ui.press({ key: `file:${path}` })
        const opened = await treeLines(ui)
        const at = opened.findIndex((line) => line.startsWith('      lines not shown'))
        return opened.slice(at, at + 2)
      }
      expect(await why('docs/site')).toEqual([
        '      lines not shown: it leads to a',
        '      folder',
      ])
      expect(await why('docs/pipe')).toEqual([
        '      lines not shown: it is not a',
        '      regular file',
      ])
      await ui.unmount()
    })
  }
})

const REVEAL_CRITERION =
  'When the person submits a prompt that names a file of the session folder as @docs/design.md, the files tab opens the folders of that file and selects it.'
const REVEALED_DESIGN = [
  '▾ docs/',
  '    design.md',
  '      [ preview ] [ copy path ]',
  '      [ @ to prompt ]',
]
const ALL_APP_TREE = [
  '▸ .git/  not listed',
  '▸ node_modules/  not listed',
  '▸ docs/',
  '▸ hooks/',
  '▸ scripts/',
  '  .gitignore',
  '  README.md',
]
const REVEALED_ALL_TREE = [
  '▸ .git/  not listed',
  '▸ node_modules/  not listed',
  ...REVEALED_DESIGN,
  '    guide.md',
  '    install.md',
  '    mocks.md',
  '▸ hooks/',
  '▸ scripts/',
  '  .gitignore',
  '  README.md',
]

function revealWorld(on: On): World {
  const seen = world(on, APP)
  underTool(on)
  seen.files.set(ROOT, { kind: 'dir', text: '', mtimeMs: 1 })
  for (const path of ['README.md', 'docs/design.md', 'docs/guide.md', 'docs/install.md'])
    textFile(seen, path, 'text')
  return seen
}

async function submitPrompt(
  $: Engine,
  text: string,
  origin: PromptOrigin = { kind: 'composer' },
): Promise<void> {
  await $.prompt.submit({ text, wait: false, origin })
}

async function focusedRows(ui: { findAll: Mounted['findAll'] }): Promise<string[]> {
  const buttons = await ui.findAll({ type: 'Button' })
  return buttons.flatMap((button) => (button.props.autoFocus === true ? [button.key ?? ''] : []))
}

describe(REVEAL_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`a prompt that names @docs/design.md opens docs and selects the file in the whole tree, on the ${surface}`, async ($, on) => {
      const seen = revealWorld(on)
      const ui = await openFiles($, seen, surface)
      expect(await treeLines(ui)).toEqual(ALL_APP_TREE)
      await submitPrompt($, 'Read @docs/design.md and sum it up')
      expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
      expect(await focusedRows(ui)).toEqual(['file:docs/design.md'])
      await ui.unmount()
    })

    test(`a prompt that names @docs/design.md shows and selects the file in the work view, on the ${surface}`, async ($, on) => {
      const seen = revealWorld(on)
      const ui = await mountWork($, seen, surface)
      expect((await treeLines(ui)).join('\n')).not.toContain('design.md')
      await submitPrompt($, 'Read @docs/design.md and sum it up')
      expect(await treeLines(ui)).toEqual([...REVEALED_DESIGN, WORK_NOTE])
      expect(await focusedRows(ui)).toEqual(['file:docs/design.md'])
      await ui.unmount()
    })
  }

  test('a second prompt with the same @path keeps the folders open and the file selected', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    await submitPrompt($, 'Read @docs/design.md')
    await submitPrompt($, 'Read @docs/design.md again')
    expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
    await ui.unmount()
  })

  test('an absolute path inside the session folder reveals the file', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    await submitPrompt($, `Read @${ROOT}/docs/design.md`)
    expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
    await ui.unmount()
  })

  test('of several @paths the last one that is a file of the folder is revealed', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    await submitPrompt($, 'Compare @README.md with @docs/design.md and @docs/missing.md')
    expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
    await ui.unmount()
  })

  test('a quoted @path with a space and an @path with a line range reveal the file', async ($, on) => {
    const seen = revealWorld(on)
    seen.folders.set('docs', [file('design.md'), file('my notes.md')])
    textFile(seen, 'docs/my notes.md', 'text')
    const ui = await openFiles($, seen)
    await submitPrompt($, 'Read @"docs/my notes.md" first')
    const quoted = await treeLines(ui)
    expect(
      quoted.slice(quoted.indexOf('    my notes.md'), quoted.indexOf('    my notes.md') + 2),
    ).toEqual(['    my notes.md', '      [ preview ] [ copy path ]'])
    await submitPrompt($, 'Read @docs/design.md#L10-20')
    const ranged = await treeLines(ui)
    expect(
      ranged.slice(ranged.indexOf('    design.md'), ranged.indexOf('    design.md') + 2),
    ).toEqual(['    design.md', '      [ preview ] [ copy path ]'])
    await ui.unmount()
  })
})

describe('the @path reveal: punctuation, views and filters', () => {
  const ended: readonly string[] = [
    'Read @docs/design.md.',
    'Can you read @docs/design.md?',
    'Read @docs/design.md, then stop',
    'Read @docs/design.md#L10-20.',
  ]
  for (const text of ended) {
    test(`a mark after the @path does not stop the reveal: ${text}`, async ($, on) => {
      const seen = revealWorld(on)
      const ui = await openFiles($, seen)
      await submitPrompt($, text)
      expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
      await ui.unmount()
    })
  }

  test('the list inline above the prompt does not show the named file', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen, 'terminal', 'inline')
    await submitPrompt($, 'Read @docs/design.md')
    expect((await screen(ui)).join('\n')).not.toContain('design.md')
    await ui.unmount()
  })

  test('after the tab closes, the work view no longer shows the named file', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await mountWork($, seen, 'terminal')
    await submitPrompt($, 'Read @docs/design.md')
    expect(await treeLines(ui)).toEqual([...REVEALED_DESIGN, WORK_NOTE])
    await ui.unmount()
    expect(await tree($, 'close')).toBe('Tree closed.')
    const again = await mountWork($, seen, 'terminal')
    expect((await treeLines(again)).join('\n')).not.toContain('design.md')
    await again.unmount()
  })

  test('with an agent filter, the work view does not show the named file', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await mountWork($, seen, 'terminal')
    await read($, 'README.md')
    await submitPrompt($, 'Read @docs/design.md')
    expect((await treeLines(ui)).join('\n')).toContain('design.md')
    await ui.select({ key: 'agent', value: 'main' })
    const filtered = (await treeLines(ui)).join('\n')
    expect(filtered).toContain('README.md')
    expect(filtered).not.toContain('design.md')
    await ui.unmount()
  })
})

describe('the @path reveal: refusals', () => {
  const refused: readonly [string, string][] = [
    ['a path that leaves the folder with ..', 'Read @../other/notes.md'],
    ['an absolute path outside the folder', 'Read @/etc/hosts'],
    ['a link inside the folder that leads outside it', 'Read @docs/leak.md'],
    ['a name that is not there', 'Read @docs/missing.md'],
    ['a folder', 'Read @docs'],
    ['an @ inside a word', 'Write to me@docs/design.md'],
  ]
  for (const [name, text] of refused) {
    test(`${name} changes nothing, and a file of the folder still reveals after it`, async ($, on) => {
      const seen = revealWorld(on)
      seen.files.set('/work/other/notes.md', { kind: 'file', text: 'x', mtimeMs: 1 })
      seen.files.set('/etc/hosts', { kind: 'file', text: 'x', mtimeMs: 1 })
      textFile(seen, 'docs/leak.md', 'x', { realPath: '/home/someone/leak.md' })
      seen.folders.set('docs', [...(APP[1]?.[1] ?? []), file('leak.md')])
      const ui = await openFiles($, seen)
      await submitPrompt($, text)
      expect(await treeLines(ui)).toEqual(ALL_APP_TREE)
      expect(await focusedRows(ui)).toEqual([])
      await submitPrompt($, 'Read @docs/design.md')
      expect((await treeLines(ui)).slice(2, 6)).toEqual(REVEALED_DESIGN)
      await ui.unmount()
    })
  }

  const notThePerson: readonly [string, PromptOrigin][] = [
    ['another session', { kind: 'peer' }],
    ['a background task', { kind: 'task-notification' }],
  ]
  for (const [name, origin] of notThePerson) {
    test(`a prompt from ${name} reveals nothing`, async ($, on) => {
      const seen = revealWorld(on)
      const ui = await openFiles($, seen)
      await submitPrompt($, 'Read @docs/design.md', origin)
      expect(await treeLines(ui)).toEqual(ALL_APP_TREE)
      await ui.unmount()
    })
  }

  test('a slash command line reveals nothing', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    await $.prompt.submit({
      text: '/review @docs/design.md',
      wait: false,
      origin: { kind: 'composer' },
      command: { name: 'review', args: '@docs/design.md' },
    })
    expect(await treeLines(ui)).toEqual(ALL_APP_TREE)
    await ui.unmount()
  })

  test('a prompt with no @path reads no file state', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    const before = seen.stats.length
    await submitPrompt($, 'go on and mail me@example.com')
    expect(seen.stats.slice(before)).toEqual([])
    await ui.unmount()
  })
})

const LIB = '/work/lib'
const TOOLS = '/work/tools'
const FOLLOW_CRITERION =
  'When an agent works in another repository than the session root, the files tab shows that repository and names it in the header'

function secondRepo(seen: World, top: string, branch: string, entries: [string, FsEntry[]][]) {
  seen.files.set(`${top}/.git`, { kind: 'dir', text: '', mtimeMs: 1 })
  gitFolder(seen, `${top}/.git`, `ref: refs/heads/${branch}\n`)
  for (const [path, listing] of entries)
    seen.folders.set(path === '.' ? top : `${top}/${path}`, listing)
}

function followWorld(on: On): World {
  const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
  secondRepo(seen, LIB, 'dev', [
    ['.', [folder('src'), file('package.json')]],
    ['src', [file('util.ts'), file('index.ts')]],
  ])
  secondRepo(seen, TOOLS, 'main', [['.', [file('run.sh')]]])
  return seen
}

async function editAt($: Engine, path: string, agentId?: string): Promise<void> {
  await $.tool.call({
    tool: 'Edit',
    file_path: path,
    old_string: 'a',
    new_string: 'b',
    ...(agentId === undefined ? {} : { agentId }),
  })
}

async function followed($: Engine, seen: World, path: string, agentId?: string) {
  await editAt($, path, agentId)
  await seen.clock.advance(2000)
  await seen.clock.settle()
}

describe(FOLLOW_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`an edit in a second repository moves the files tab to the tree of that repository with its name in the header, on the ${surface}`, async ($, on) => {
      const seen = followWorld(on)
      fakeTools(on, seen, new Map())
      const ui = await mountWork($, seen, surface)
      expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
      seen.answer = { kind: 'ok', stdout: statusOf([changed('.M', 'src/util.ts')]) }
      await followed($, seen, `${LIB}/src/util.ts`)
      await ui.redraw(DOCKED_PANE)
      expect(await screen(ui)).toEqual([
        'Files  lib · dev · 1 changed',
        ...controlsOn(surface, WORK_CONTROLS),
        'Now  1 agent',
        '✎ main      src/util.ts                2s',
        ruleOn(surface),
        '▾ src/  M1',
        '  M util.ts               ✎ main       2s',
        WORK_NOTE,
      ])
      expect(seen.runs.map((run) => run.cwd)).toEqual([ROOT, LIB])
      await ui.unmount()
      const widget = await mountSettled($, seen, surface, 'widget', 41)
      expect(await screen(widget, 41)).toEqual(['Files  lib · dev · 1 changed'])
      await widget.unmount()
    })
  }

  test('the newest edit of any agent picks the repository, and an edit in the session folder brings the tree back', async ($, on) => {
    const seen = followWorld(on)
    fakeTools(on, seen, new Map())
    const ui = await mountWork($, seen, 'terminal')
    await followed($, seen, `${LIB}/src/util.ts`)
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  lib · dev · clean')
    await followed($, seen, `${TOOLS}/run.sh`, SCOUT)
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  tools · main · clean')
    expect(await treeLines(ui)).toEqual([
      `  run.sh                  ✎ ${SCOUT.slice(0, 8)}   2s`,
      WORK_NOTE,
    ])
    await followed($, seen, `${ROOT}/hooks/pane.tsx`)
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
    const folders = seen.runs.map((run) => run.cwd)
    const moves = folders.filter((cwd, at) => at === 0 || folders[at - 1] !== cwd)
    expect(moves).toEqual([ROOT, LIB, TOOLS, ROOT])
    await ui.unmount()
  })

  test('a read, a denied edit, an edit outside any repository and an unreadable git file leave the tree on the session folder', async ($, on) => {
    const seen = followWorld(on)
    fakeTools(on, seen, new Map([['Edit', { answer: 'deny' }]]))
    seen.files.set('/work/broken/.git', {
      kind: 'file',
      text: '',
      mtimeMs: 1,
      denial: "EACCES: permission denied, open '/work/broken/.git'",
    })
    const ui = await mountWork($, seen, 'terminal')
    await $.tool.call({ tool: 'Read', file_path: `${LIB}/src/index.ts` })
    await followed($, seen, `${LIB}/src/util.ts`)
    await $.tool.call({ tool: 'Write', file_path: '/scratch/notes.md', content: 'n' })
    await $.tool.call({ tool: 'Write', file_path: '/work/broken/a.ts', content: 'a' })
    expect(seen.logs.some((line) => line.includes('cannot find the repository'))).toBe(true)
    await seen.clock.advance(2000)
    await seen.clock.settle()
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
    expect(seen.runs.every((run) => run.cwd === ROOT)).toBe(true)
    await ui.unmount()
  })

  test('a prompt that names a file of the session folder brings the tree back and reveals the file', async ($, on) => {
    const seen = followWorld(on)
    underTool(on)
    seen.files.set(ROOT, { kind: 'dir', text: '', mtimeMs: 1 })
    textFile(seen, 'docs/design.md', 'text')
    const ui = await mountWork($, seen, 'terminal')
    await followed($, seen, `${LIB}/src/util.ts`)
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  lib · dev · clean')
    await submitPrompt($, 'Read @docs/design.md and sum it up')
    await seen.clock.settle()
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
    expect(await treeLines(ui)).toContain('    design.md')
    await ui.unmount()
  })
})
