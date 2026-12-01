import type { ConfigRow, ConfigValue, FsEntry, On, RenderPropsOf, RenderSurface } from 'claude-code'
import { expect, mock, type Engine, type MockClock, type Mounted } from 'claude-code/testing'
import { displayWidth } from '../hooks/width'

export const ROOT = '/work/app'

export const PLUGIN = 'handily-filetree'

export const PANE = 'files'

export const SURFACES: readonly RenderSurface[] = ['terminal', 'desktop']

export const RULE_41 = '─'.repeat(41)

export const COLUMN_RULE_41 = `${'─'.repeat(30)} [ i: +/- ]`

export const COLUMN_BUTTON = '[ +/- ]'

export const CONTROLS = '[ work only ] {agent: all} [ refresh ]'

export const NOW_EMPTY = 'Now  nothing read or edited yet'

export type FakeFolder = FsEntry[] | string

export type FakeFile = {
  kind: 'file' | 'dir' | 'other'
  text: string
  mtimeMs: number
  size?: number
  denial?: string
  realPath?: string
}

export type GitAnswer =
  | { kind: 'ok'; stdout: string; isCut?: boolean; tookMs?: number }
  | { kind: 'exit'; exitCode: number; stderr: string }
  | { kind: 'reject'; message: string; tookMs: number }

export type GitRun = {
  argv: readonly string[]
  cwd: string | undefined
  timeoutMs: number | undefined
}

export type World = {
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

export type WorldOptions = { unplacedReason?: string; now?: number }

export const NO_CHANGES: GitAnswer = {
  kind: 'ok',
  stdout: '# branch.oid 1a2b3c\0# branch.head main\0',
}

export function gitResult(stdout: string, exitCode: number, stderr: string, isCut: boolean) {
  return { exitCode, stdout, stderr, isStdoutTruncated: isCut, isStderrTruncated: false }
}

export function fakeGit(on: On, seen: World): void {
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

export function relativeOf(path: string): string {
  if (path === ROOT) return '.'
  return path.startsWith(`${ROOT}/`) ? path.slice(ROOT.length + 1) : path
}

export function file(name: string): FsEntry {
  return { name, kind: 'file', size: 1, mtimeMs: 1, isLink: false }
}

export function folder(name: string): FsEntry {
  return { name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false }
}

export function link(name: string): FsEntry {
  return { name, kind: 'other', size: 0, mtimeMs: 0, isLink: true }
}

export function numbered(count: number): FsEntry[] {
  return Array.from({ length: count }, (_, index) =>
    file(`a${String(index + 1).padStart(4, '0')}.ts`),
  )
}

export const APP: [string, FsEntry[]][] = [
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

export function world(
  on: On,
  entries: readonly [string, FakeFolder][],
  options: WorldOptions = {},
) {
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

export async function start($: Engine): Promise<void> {
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
}

export async function tree($: Engine, args: string): Promise<string> {
  const result = await $.command.run({
    command: 'tree',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 120 },
  })
  return result.text ?? ''
}

export type Placement = RenderPropsOf['Pane']['placement']

export function paneProps(placement: Placement, bodyColumns: number): RenderPropsOf['Pane'] {
  return {
    title: 'files',
    isFocused: false,
    bodyColumns,
    placement,
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  }
}

export type View = 'work' | 'all'

export const VIEW_BUTTON_LABELS: Readonly<Record<View, string>> = {
  work: 'all files',
  all: 'work only',
}

export type Viewed = { find: Mounted['find']; press: Mounted['press'] }

export async function isViewShown(ui: Viewed, view: View): Promise<boolean> {
  const label = (await ui.find({ key: 'view' }))?.props.label
  return typeof label === 'string' && VIEW_BUTTON_LABELS[view].startsWith(label.replace(/…$/, ''))
}

export async function pickView(ui: Viewed, view: View): Promise<void> {
  if (!(await isViewShown(ui, view))) await ui.press({ key: 'view' })
  expect(await isViewShown(ui, view)).toBe(true)
}

export async function mountFiles(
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

export type Drawn = {
  type: string
  props: Record<string, unknown>
  text: string
  children: Drawn[]
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function selectText(props: Record<string, unknown>): string {
  const options = Array.isArray(props.options) ? (props.options as unknown[]) : []
  const picked = options.filter(isRecord).find((option) => option.value === props.value)
  const label = typeof picked?.label === 'string' ? picked.label : ''
  return `{${typeof props.label === 'string' ? props.label : ''}: ${label}}`
}

export function drawnOf(value: unknown): Drawn | null {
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

export function linesOf(element: Drawn): string[] {
  if (element.type !== 'Box') return [element.text]
  const indent = typeof element.props.paddingLeft === 'number' ? element.props.paddingLeft : 0
  const lines =
    element.props.flexDirection === 'row' ? [element.text] : element.children.flatMap(linesOf)
  return lines.map((line) => `${' '.repeat(indent)}${line}`)
}

export async function screen(ui: { find: Mounted['find'] }, columns = 41): Promise<string[]> {
  const root = drawnOf(await ui.find({ type: 'Box' }))
  if (root === null) throw new Error('the pane drew no Box')
  const lines = linesOf(root).map((line) => line.trimEnd())
  for (const line of lines) {
    expect(displayWidth(line) <= columns, `"${line}" is wider than ${String(columns)}`).toBe(true)
  }
  return lines
}

export function isRuleLine(line: string, columns: number): boolean {
  if (line === '─'.repeat(columns)) return true
  return /^─+ \[ [^\]]+ \]$/.test(line) && displayWidth(line) === columns
}

export function ruleAt(lines: readonly string[], columns: number): number {
  return lines.findIndex((line) => isRuleLine(line, columns))
}

export function ruleOn(surface: RenderSurface): string {
  return surface === 'terminal' ? COLUMN_RULE_41 : RULE_41
}

export function controlsOn(surface: RenderSurface, controls = CONTROLS): string[] {
  return surface === 'terminal' ? [controls] : [controls, COLUMN_BUTTON]
}

export async function treeLines(ui: { find: Mounted['find'] }, columns = 41): Promise<string[]> {
  const lines = await screen(ui, columns)
  return lines.slice(ruleAt(lines, columns) + 1)
}

export function inlineRow(name: string, cell = ''): string {
  return cell === '' ? name : `${name.padEnd(58)}${cell}`
}

export const GIT_DIR = `${ROOT}/.git`

export const HASH = 'a'.repeat(40)

export const DOCKED_PANE = paneProps('dock', 41)

export const GIT_APP: [string, FsEntry[]][] = [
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

export function changed(xy: string, path: string): string {
  return `1 ${xy} N... 100644 100644 100644 ${HASH} ${HASH} ${path}\0`
}

export function untracked(path: string): string {
  return `? ${path}\0`
}

export function statusOf(records: readonly string[], options: { ab?: string; oid?: string } = {}) {
  const ab =
    options.ab === undefined ? '' : `# branch.upstream origin/main\0# branch.ab ${options.ab}\0`
  return `# branch.oid ${options.oid ?? HASH}\0# branch.head main\0${ab}${records.join('')}`
}

export const CLEAN = statusOf([])

export const UPSTREAM_LINE = 'upstream origin/main'

export const APP_RECORDS = [
  changed('.M', 'docs/design.md'),
  changed('.M', 'docs/mocks.md'),
  changed('.M', 'hooks/pane.tsx'),
  changed('.D', 'hooks/old-pane.tsx'),
  changed('M.', 'README.md'),
  untracked('docs/filetree.md'),
]

export const APP_CHANGES = statusOf(APP_RECORDS, { ab: '+1 -0' })

export function gitFolder(seen: World, gitDir = GIT_DIR, head = 'ref: refs/heads/main\n'): void {
  if (gitDir === GIT_DIR) seen.files.set(GIT_DIR, { kind: 'dir', text: '', mtimeMs: 1 })
  seen.files.set(`${gitDir}/HEAD`, { kind: 'file', text: head, mtimeMs: 1 })
  seen.files.set(`${gitDir}/index`, { kind: 'file', text: 'DIRC', mtimeMs: 1 })
}

export function gitWorld(
  on: On,
  entries: readonly [string, FakeFolder][],
  answer: GitAnswer,
): World {
  const seen = world(on, entries)
  gitFolder(seen)
  seen.answer = answer
  return seen
}

export function touch(seen: World, path: string, text?: string): void {
  const found = seen.files.get(path)
  if (found === undefined) throw new Error(`no fake file ${path}`)
  seen.files.set(path, { ...found, text: text ?? found.text, mtimeMs: found.mtimeMs + 1 })
}

export async function openTab($: Engine): Promise<void> {
  await start($)
  expect(await tree($, '')).toBe('Tree opened: files.')
}

export async function mountSettled(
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

export async function openFiles(
  $: Engine,
  seen: World,
  surface: RenderSurface = 'terminal',
  placement: 'dock' | 'inline' = 'dock',
  columns = 41,
) {
  await openTab($)
  return mountSettled($, seen, surface, placement, columns)
}

export async function headerOf(ui: { find: Mounted['find'] }, columns = 41): Promise<string[]> {
  const lines = await screen(ui, columns)
  return lines.slice(0, ruleAt(lines, columns))
}

export function underTool(on: On): void {
  on('tool.call', () => ({ result: '' }))
  on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }))
}

export type ToolAnswer = 'ok' | 'deny' | 'error' | 'throw'

export type FakeTool = { answer: ToolAnswer; tookMs?: number; result?: unknown }

export const SCOUT = 'a1b2c3d4e5f6'

export const HELPER = 'f00dfeed0123'

export function boardAgent(id: string, names: { type: string; label?: string }) {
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

export function boardKnowsScout(on: On): void {
  on('state.get', { plugin: 'handily-board', key: 'agents' }, () => ({
    value: { value: [boardAgent(SCOUT, { type: 'Explore', label: 'scout' })], version: 1 },
  }))
}

export function fakeTools(on: On, seen: World, tools: ReadonlyMap<string, FakeTool>): void {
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

export async function edit($: Engine, path: string, agentId?: string): Promise<void> {
  await $.tool.call({
    tool: 'Edit',
    file_path: `${ROOT}/${path}`,
    old_string: 'a',
    new_string: 'b',
    ...(agentId === undefined ? {} : { agentId }),
  })
}

export async function read($: Engine, path: string, agentId?: string): Promise<void> {
  await $.tool.call({
    tool: 'Read',
    file_path: `${ROOT}/${path}`,
    ...(agentId === undefined ? {} : { agentId }),
  })
}

export async function mainEditsScoutReads($: Engine, seen: World): Promise<void> {
  await edit($, 'hooks/pane.tsx')
  await seen.clock.advance(2000)
  await read($, 'docs/design.md', SCOUT)
  await seen.clock.advance(2000)
}

export type ShellRun = { tookMs: number; writesAt: number; write: (seen: World) => void }

export function shellTools(on: On, seen: World, runs: ReadonlyMap<string, ShellRun>): void {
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

export function bash($: Engine, command: string, agentId?: string): Promise<unknown> {
  return $.tool.call({ tool: 'Bash', command, ...(agentId === undefined ? {} : { agentId }) })
}

export function trackedFile(seen: World, path: string): void {
  seen.files.set(`${ROOT}/${path}`, { kind: 'file', text: 'x', mtimeMs: 1 })
}

export function written(seen: World, path: string): void {
  const at = `${ROOT}/${path}`
  const found = seen.files.get(at)
  if (found === undefined) throw new Error(`no fake file ${at}`)
  seen.files.set(at, { ...found, mtimeMs: seen.clock.now() })
}

export function modified(seen: World, paths: readonly string[]): void {
  seen.answer = { kind: 'ok', stdout: statusOf(paths.map((path) => changed('.M', path))) }
}

export const MIB = 1024 * 1024

export const NUL = String.fromCharCode(0)

export function textFile(
  seen: World,
  path: string,
  text: string,
  extra: Partial<FakeFile> = {},
): void {
  seen.files.set(`${ROOT}/${path}`, { kind: 'file', text, mtimeMs: 1, ...extra })
}

export function lineText(count: number, width = 0): string {
  return Array.from({ length: count }, (_, index) =>
    `line ${String(index + 1)}`.padEnd(width, 'x'),
  ).join('\n')
}

export async function openRow(
  ui: { press: Mounted['press'] },
  folders: readonly string[],
  path: string,
): Promise<void> {
  for (const one of folders) await ui.press({ key: `open:${one}` })
  await ui.press({ key: `file:${path}` })
}

export const WORK_APP: [string, FsEntry[]][] = [
  ...GIT_APP.map(([path, entries]): [string, FsEntry[]] =>
    path === '.' ? [path, [...entries, folder('scratch')]] : [path, entries],
  ),
  ['scratch', [file('notes.md')]],
]

export const WORK_CHANGES = statusOf([...APP_RECORDS, untracked('scratch/')], { ab: '+1 -0' })

export const WORK_CONTROLS = '[ all files ] {agent: all} [ refresh ]'

export const WORK_NOTE = 'work view: touched and changed files'

export async function mountWork($: Engine, seen: World, surface: RenderSurface, columns = 41) {
  await openTab($)
  const ui = await mountFiles($, surface, 'dock', columns, 'work')
  await seen.clock.settle()
  return ui
}

export async function mountDefault($: Engine, surface: RenderSurface) {
  return $.ui.mount({
    plugin: PLUGIN,
    surface,
    component: 'Pane',
    requestId: PANE,
    props: DOCKED_PANE,
  })
}

export async function workTouches($: Engine, seen: World): Promise<void> {
  await read($, 'hooks/register.tsx', SCOUT)
  await seen.clock.advance(36_000)
  await mainEditsScoutReads($, seen)
}

export const CUT_NOTE = '1,000 rows drawn, the most a pane takes.'

export type BoardClock = {
  startedAt: number
  startCalls: number
  endedAt: number | null
  endCalls: number | null
  runAt?: number
}

export type BoardTasks = {
  start: (id: number) => void
  end: (id: number) => void
  remove: (id: number) => void
}

export const BOARD_TITLES = ['Read the design', 'Write the tab mocks', 'Review the mocks']

export function boardTasks(on: On, seen: World): BoardTasks {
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

export async function taskWork($: Engine, seen: World, board: BoardTasks): Promise<void> {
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

export async function taskTab($: Engine, seen: World, surface: RenderSurface, id: number) {
  expect(await tree($, `task ${String(id)}`)).toBe(`Tree opened: files of task ${String(id)}.`)
  const ui = await mountDefault($, surface)
  await seen.clock.settle()
  await ui.redraw(DOCKED_PANE)
  return ui
}

export function taskScene(on: On, surface: RenderSurface) {
  const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
  fakeTools(on, seen, new Map())
  boardKnowsScout(on)
  const board = boardTasks(on, seen)
  return { seen, board, surface }
}

export type EditResults = Map<string, unknown>

export function patchResult(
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

export const PANE_HUNK = { oldStart: 40, oldLines: 2, newStart: 40, newLines: 3 }

export const PANE_LINES = [
  " const DONE_GROUP = 'group:done'",
  "-const ITEMS = 'group:items'",
  "+const ITEMS_GROUP = 'group:items'",
  "+const FILES_GROUP = 'group:files'",
]

export const MOCKS_HUNK = { oldStart: 1261, oldLines: 0, newStart: 1262, newLines: 3 }

export const MOCKS_LINES = [
  '+#### 10.11 Step through the edits of the last turn',
  '+',
  '+The files tab walks each edit of the last turn.',
]

export const NEW_FILE = '# Files\n\nThe tree marks which agent read or\n'

export function createResult(content: string) {
  return { type: 'create', filePath: '', content, structuredPatch: [], originalFile: null }
}

export function editTools(on: On, results: EditResults): void {
  on('tool.call', (_$, e) => {
    const args: Readonly<Record<string, unknown>> = e
    const path = args.file_path ?? args.notebook_path
    return { result: typeof path === 'string' ? (results.get(path) ?? '') : '' }
  })
  on('turn.complete', () => ({ text: '' }))
}

export async function endTurnOf($: Engine, agentId?: string): Promise<void> {
  await $.turn.complete({
    turnId: agentId === undefined ? 'main-turn' : `turn-${agentId}`,
    reason: 'answer',
    answer: 'done',
    durationMs: 1,
    isAborted: false,
    ...(agentId === undefined ? {} : { agentId }),
  })
}

export async function write(
  $: Engine,
  path: string,
  content: string,
  agentId?: string,
): Promise<void> {
  await $.tool.call({
    tool: 'Write',
    file_path: `${ROOT}/${path}`,
    content,
    ...(agentId === undefined ? {} : { agentId }),
  })
}

export function editScene(on: On) {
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

export async function threeEdits($: Engine, seen: World): Promise<void> {
  await edit($, 'hooks/pane.tsx')
  await seen.clock.advance(60_000)
  await edit($, 'docs/mocks.md')
  await seen.clock.advance(120_000)
  await write($, 'docs/filetree.md', NEW_FILE, SCOUT)
  await seen.clock.advance(60_000)
  await endTurnOf($)
}

export async function workFiles($: Engine, seen: World, surface: RenderSurface, columns = 41) {
  await openTab($)
  const ui = await mountFiles($, surface, 'dock', columns, 'work')
  await seen.clock.settle()
  return ui
}

export async function pressHotkey(ui: Viewed & { findAll: Mounted['findAll'] }, hotkey: string) {
  const armed = (await ui.findAll({ type: 'Button' })).filter((one) => one.props.hotkey === hotkey)
  const later = armed.at(-1)
  if (later?.key === undefined) throw new Error(`no Button holds the hotkey ${hotkey}`)
  await ui.press({ key: later.key })
}

export function numstatLine(added: string, removed: string, path: string): string {
  return `${added}\t${removed}\t${path}\0`
}

export const SLOW_DIFF: GitAnswer = {
  kind: 'reject',
  message: 'the command was still running after 10000 ms',
  tookMs: 10_000,
}

export type Found = { find: Mounted['find'] }

export async function propsOf(ui: Found, text: string | RegExp): Promise<Record<string, unknown>> {
  const found = await ui.find({ type: 'Text', text })
  if (found === undefined) throw new Error(`no Text ${String(text)}`)
  return found.props
}

export function inlineCounted(name: string, count: string): string {
  return `${name.padEnd(50)} ${count.padStart(6)}`
}

export async function changeIndex(seen: World): Promise<void> {
  touch(seen, `${GIT_DIR}/index`)
  await seen.clock.advance(2000)
}

export const GLYPHS_KEY = 'handily.glyphs'

export function glyphsRow(value: ConfigValue): ConfigRow {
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

export async function copyDesignPath(
  $: Engine,
  seen: World,
  surface: RenderSurface,
): Promise<void> {
  textFile(seen, 'docs/design.md', 'text\n')
  const ui = await openFiles($, seen, surface)
  await openRow(ui, ['docs'], 'docs/design.md')
  await ui.press({ key: 'copy-path' })
  await ui.unmount()
}

export const MARKDOWN_ICON = '\u{E609}'

export const TYPESCRIPT_ICON = '\u{E628}'

export const DEFAULT_ICON = '\u{EA7B}'

export function nerdOn(surface: RenderSurface): boolean {
  return surface === 'terminal'
}
