import type { ConfigRow, On, RenderPropsOf, SessionMessage, UiCopyResult } from 'claude-code'
import { mock, test, type Engine } from 'claude-code/testing'
import { displayWidth } from '../hooks/width'
import { drawFlowchart } from '../hooks/flowchart'
import { flowchartOf, linesOf } from './generated-diagrams'
import {
  CAPABILITY_NOW,
  capabilityWorld,
  type CapabilityOptions,
  type CapabilityWorld,
} from './capability-world'

export const SURFACES = ['terminal', 'desktop'] as const

export const ENGINE_ROW = { type: 'engine', ref: 0 } as const

export const COLUMNS = 80

export const COLOR_MARKS: Readonly<Record<string, string>> = {
  error: '#',
  success: '+',
  warning: '!',
  suggestion: '^',
  claude: '@',
  subtle: '%',
  planMode: '=',
  permission: '&',
  merged: '§',
  inactive: '°',
}

export const NEW_COLOR_MARKS = /[@%=&§°]/g

export const ENGINE_MARGIN_AND_ROW = ['', '(engine)']

export const BOX_COLUMNS = 40

export const GRAPHEMES = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

export type Surface = (typeof SURFACES)[number]

export type Toast = { lines: string[]; timeoutMs: number | undefined }

export type World = {
  copies: string[]
  toasts: Toast[]
  logs: string[]
  transcript: string[]
  copyResult: UiCopyResult
  copyError: Error | null
  commandDescriptions: string[]
  debugLogs: string[]
  pluginConfigs: unknown
  config: ConfigRow[]
  glyphs: unknown[]
  messages: SessionMessage[]
  capability: CapabilityWorld
}

export function toastLines(text: string): string[] {
  const lines: string[] = []
  let line = ''
  for (const { segment } of GRAPHEMES.segment(text)) {
    if (displayWidth(line + segment) > BOX_COLUMNS) {
      lines.push(line.trimEnd())
      line = ''
    }
    line += segment
  }
  return [...lines, line.trimEnd()]
}

export function engineBeneath(
  on: On,
  capability: CapabilityOptions = { now: CAPABILITY_NOW },
): World {
  const world: World = {
    copies: [],
    toasts: [],
    logs: [],
    transcript: [],
    copyResult: { isCopied: true },
    copyError: null,
    commandDescriptions: [],
    debugLogs: [],
    pluginConfigs: undefined,
    config: [],
    glyphs: [],
    messages: [],
    capability: capabilityWorld(on, capability),
  }
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: world.messages }))
  on('config.list', () => ({ value: world.config }))
  on('config.set', (_$, e) => {
    world.config = world.config.map((row) => (row.key === e.key ? { ...row, value: e.value } : row))
    return { value: e.value }
  })
  on('state.set', { plugin: 'handily-reply-view', key: 'glyphs' }, (_$, e, next) => {
    world.glyphs.push(e.value)
    return next(e)
  })
  on('settings.read', () => ({
    value: world.pluginConfigs === undefined ? {} : { pluginConfigs: world.pluginConfigs },
  }))
  on('command.register', (_$, e) => {
    world.commandDescriptions.push(e.description)
    return { value: { command: e.name } }
  })
  on('ui.render', () => ENGINE_ROW)
  on('ui.copy', (_$, e) => {
    if (world.copyError !== null) throw world.copyError
    if (world.copyResult.isCopied) world.copies.push(e.text)
    return { value: world.copyResult }
  })
  on('ui.toast', (_$, e) => {
    world.toasts.push({ lines: toastLines(e.text), timeoutMs: e.timeoutMs })
    return { value: undefined }
  })
  on('ui.log', (_$, e) => {
    world.logs.push(e.text)
    if (e.to === 'transcript') world.transcript.push(e.text)
    if (e.to === 'debug') world.debugLogs.push(e.text)
    return { value: undefined }
  })
  return world
}

export type ViewBody = (world: World, $: Engine) => unknown

export function viewTest(name: string, body: ViewBody): void {
  test(name, async ($, on) => {
    const world = engineBeneath(on)
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    await body(world, $)
  })
}

export function reply(text: string, extra: Partial<RenderPropsOf['AssistantMessage']> = {}) {
  return { text, isFirstOfReply: true, ...extra }
}

export async function mountReply(
  $: Engine,
  props: RenderPropsOf['AssistantMessage'],
  surface: Surface = 'terminal',
  columns = COLUMNS,
  requestId = 'message-1',
) {
  return $.ui.mount({
    plugin: 'handily-reply-view',
    surface,
    component: 'AssistantMessage',
    props,
    requestId,
    viewport: { columns, rows: 40 },
  })
}

export async function commandText($: Engine, args = '', columns = COLUMNS): Promise<string> {
  const result = await $.command.run({
    command: 'replies',
    args,
    origin: { kind: 'sdk' },
    presentation: { isFullscreen: false, columns },
  })
  return result.text ?? ''
}

export type DrawnNode = { type?: unknown; props?: Record<string, unknown>; children?: unknown[] }

export function isDrawnNode(value: unknown): value is DrawnNode {
  return typeof value === 'object' && value !== null
}

export function marked(props: Record<string, unknown>, text: string): string {
  if (text.trim() === '') return text
  let shown = props.underline === true ? `_${text}_` : text
  if (props.bold === true) shown = `*${shown}*`
  if (props.dimColor === true) shown = `~${shown}~`
  const mark = typeof props.color === 'string' ? COLOR_MARKS[props.color] : undefined
  return mark === undefined ? shown : `${mark}${shown}${mark}`
}

export function inlineText(node: unknown): string {
  if (typeof node === 'string') return node
  if (!isDrawnNode(node)) return ''
  return marked(node.props ?? {}, (node.children ?? []).map(inlineText).join(''))
}

export function cellsIn(line: string): number {
  return Array.from(line).length
}

export function blockWidth(lines: readonly string[]): number {
  return Math.max(0, ...lines.map(cellsIn))
}

export function fixedWidth(node: unknown): number {
  return isDrawnNode(node) && typeof node.props?.width === 'number' ? node.props.width : 0
}

export function isGrower(node: unknown): boolean {
  return isDrawnNode(node) && Number(node.props?.flexGrow ?? 0) > 0
}

export function margins(node: unknown): [number, number] {
  if (!isDrawnNode(node)) return [0, 0]
  return [Number(node.props?.marginLeft ?? 0), Number(node.props?.marginRight ?? 0)]
}

export function rowLines(children: readonly unknown[], width: number, gap: number): string[] {
  const blocks = children.map((child) => (isGrower(child) ? null : sketchLines(child, width)))
  const widths = blocks.map((block, index) =>
    block === null ? 0 : Math.max(blockWidth(block), fixedWidth(children[index])),
  )
  const used =
    widths.reduce((sum, value, index) => sum + value + sum2(margins(children[index])), 0) +
    gap * Math.max(children.length - 1, 0)
  const filled = blocks.map((block, index) => {
    if (block !== null) return { lines: block, width: widths[index] ?? 0 }
    const child = children[index]
    const least = isDrawnNode(child) ? Number(child.props?.minWidth ?? 0) : 0
    const room = Math.max(least, width - used)
    const grown = sketchLines(child, room)
    return { lines: grown.length === 0 ? [''] : grown, width: room }
  })
  const height = Math.max(0, ...filled.map((block) => block.lines.length))
  return Array.from({ length: height }, (_, row) =>
    filled
      .map((block, index) => {
        const [left, right] = margins(children[index])
        const text = block.lines[row] ?? ''
        const padded = text + ' '.repeat(Math.max(block.width - cellsIn(text), 0))
        return ' '.repeat(left) + padded + ' '.repeat(right)
      })
      .join(' '.repeat(gap))
      .trimEnd(),
  )
}

export function sum2([left, right]: [number, number]): number {
  return left + right
}

export function isAbsolute(node: unknown): boolean {
  return isDrawnNode(node) && node.props?.position === 'absolute'
}

export function paintedUnder(lines: readonly string[], placed: readonly unknown[], width: number) {
  const painted = [...lines]
  for (const node of placed) {
    const top = isDrawnNode(node) ? Number(node.props?.top ?? 0) : 0
    sketchLines(node, width).forEach((line, row) => {
      if ((painted[top + row] ?? '') === '') painted[top + row] = line
    })
  }
  return painted
}

export function boxLines(
  props: Record<string, unknown>,
  children: readonly unknown[],
  width: number,
) {
  const indent = Number(props.paddingLeft ?? 0)
  const inner = (typeof props.width === 'number' ? props.width : width) - indent
  const gap = Number(props.gap ?? 0)
  const flowing = children.filter((child) => !isAbsolute(child))
  const flowed =
    props.flexDirection === 'column'
      ? flowing.flatMap((child, index) => [
          ...(index > 0 ? Array<string>(gap).fill('') : []),
          ...sketchLines(child, inner),
        ])
      : rowLines(flowing, inner, gap)
  const lines = paintedUnder(flowed, children.filter(isAbsolute), inner)
  const placed =
    props.justifyContent === 'flex-end'
      ? lines.map((line) => ' '.repeat(Math.max(inner - cellsIn(line), 0)) + line)
      : lines
  return [
    ...Array<string>(Number(props.marginTop ?? 0)).fill(''),
    ...placed.map((line) => (line === '' ? line : ' '.repeat(indent) + line)),
  ]
}

export function clippedLines(node: unknown, width: number): string[] {
  if (!isDrawnNode(node) || node.type !== 'Text') return sketchLines(node, width)
  const text = (node.children ?? []).map(inlineText).join('')
  return [marked(node.props ?? {}, Array.from(text).slice(0, width).join(''))]
}

export function hiddenOverflowLines(
  props: Record<string, unknown>,
  children: unknown[],
  width: number,
) {
  const lines = children.flatMap((child) => clippedLines(child, width))
  return typeof props.height === 'number' ? lines.slice(0, props.height) : lines
}

export function sketchLines(node: unknown, width: number): string[] {
  if (typeof node === 'string') return [node]
  if (!isDrawnNode(node)) return []
  const props = node.props ?? {}
  if (node.type === 'Box' && props.overflow === 'hidden') {
    return hiddenOverflowLines(props, node.children ?? [], width)
  }
  switch (node.type) {
    case 'Text':
      return [inlineText(node)]
    case 'Button':
      return [`[ ${String(props.label)} ]`]
    case 'Markdown':
      return String(props.text).split('\n')
    case 'Code':
      return String(props.source).split('\n')
    case 'Box':
      return boxLines(props, node.children ?? [], width)
    case 'engine':
      return ENGINE_MARGIN_AND_ROW
    default:
      return []
  }
}

export async function sketchOf(ui: { drawn: () => Promise<unknown> }, columns = COLUMNS) {
  return sketchLines(await ui.drawn(), columns).map((line) => line.trimEnd())
}

export const LONG_REPLY = Array.from(
  { length: 54 },
  (_, index) => `Line ${String(index + 1)}`,
).join('\n')

export const TABLE = [
  'The state of the mods:',
  '',
  '| Mod | State | Next |',
  '| --- | --- | --- |',
  '| task-pane | released | follows the work |',
  '| **simple-view** | `released` | click to expand |',
].join('\n')

export const RULE_CHARACTERS = ['═', '│', '╪', '┼', '┄'] as const

export const TECHIE = '\u{1F469}\u200d\u{1F4BB}'

export const AUSTRIA = '\u{1F1E6}\u{1F1F9}'

export const KEYCAP_ONE = '1\ufe0f\u20e3'

export const WARNING = '\u26a0\ufe0f'

export const SMALL_TABLE = ['| A | B |', '| - | - |', '| 1 | 2 |'].join('\n')

export function screenColumns(surface: Surface, width: number): number {
  return surface === 'terminal' ? width + 2 : width
}

export function plainWidth(line: string): number {
  return displayWidth(line.replace(/[~*]/g, '').replace(NEW_COLOR_MARKS, ''))
}

export function buttonLines(lines: readonly string[]): string[] {
  return lines.filter((line) => line.includes('[ '))
}

export const FENCE = [
  'Here is the plan:',
  '',
  '```plan',
  '1. Write the mocks',
  '2. Ask the person',
  '```',
].join('\n')

export const PROMPT = 'make the human prompts in the terminal distinguishable from your answers'

export function prompt(text: string, extra: Partial<RenderPropsOf['UserMessage']> = {}) {
  return { text, origin: { kind: 'composer' as const }, isExpanded: false, ...extra }
}

export const USAGE =
  '/replies turns the reply view off or on for this session. /replies hints turns the diagram hints off or on. /replies copy diagram, chart, table, code or reply copies that block of the last reply. /replies more opens the last long reply, and /replies less folds the last opened reply. /replies prompts opens or closes the prompts tab, /replies next and /replies prev move to the next or the previous prompt, and /replies prompt and a number moves to that prompt. /replies message opens the last message from another session in the message tab, and /replies message and a number an earlier one. Set the defaults with the plugin\'s "mode" and "diagramHints" settings.'

export const MOCK_9_6_SOURCE = linesOf(
  'flowchart LR',
  '  A([Prompt]) --> B[Reply]',
  '  B --> C{Table?}',
  '  C -->|yes| D[Columns]',
  '  C -->|no| E[Engine]',
)

export function drawnLines(source: string, width: number): string[] {
  const result = drawFlowchart(flowchartOf(source), width)
  if (result.kind !== 'drawing') throw new Error(`not drawn: ${result.reason}`)
  return result.lines
}

export const MOCK_9_7_SOURCE = linesOf(
  'sequenceDiagram',
  '  You->>Claude: prompt',
  '  Claude->>reply-view: reply text',
  '  reply-view-->>You: drawn reply',
  '  reply-view->>reply-view: cache by width',
  '  Note over reply-view: layout once per width',
)

export const MOCK_9_7_DRAWING = [
  '╭─────╮        ╭────────╮        ╭────────────╮',
  '│ You │        │ Claude │        │ reply-view │',
  '╰──┬──╯        ╰────┬───╯        ╰──────┬─────╯',
  '   │    prompt      │                   │',
  '   │───────────────▶│                   │',
  '   │                │    reply text     │',
  '   │                │──────────────────▶│',
  '   │  drawn reply   │                   │',
  '   │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│',
  '   │                │                   │──┐ cache by width',
  '   │                │                   │◀─┘',
  '   │                │       ┌───────────┴───────────┐',
  '   │                │       │ layout once per width │',
  '   │                │       └───────────┬───────────┘',
  '╭──┴──╮        ╭────┴───╮        ╭──────┴─────╮',
  '│ You │        │ Claude │        │ reply-view │',
  '╰─────╯        ╰────────╯        ╰────────────╯',
]

export const MOCK_9_7_ALT_SOURCE = linesOf(
  'sequenceDiagram',
  '  autonumber',
  '  App->>Cache: get key',
  '  alt hit',
  '    Cache-->>App: value',
  '  else miss',
  '    Cache-->>App: none',
  '  end',
)

export function mermaidReply(lead: string, ...sources: string[]): string {
  return [lead, ...sources.flatMap((source) => ['', '```mermaid', source, '```'])].join('\n')
}

export function replyWidth(surface: Surface, columns: number): number {
  return surface === 'terminal' ? columns - 2 : columns
}

export function onSurface(surface: Surface, lines: readonly string[]): string[] {
  if (surface === 'desktop') return [...lines]
  return lines.map((line, index) => {
    if (line === '') return ''
    return `${index === 0 ? '●' : ' '} ${line}`
  })
}

export const MOCK_9_8_SOURCE = linesOf('flowchart TD', '  A[Start] --> B[Parse]', '  B => C[Draw]')

export const SEQUENCE_SOURCE = linesOf(
  'sequenceDiagram',
  '  You->>Claude: prompt',
  '  Claude-->>You: reply',
)

export const WIDE_SOURCE = linesOf(
  'flowchart TD',
  '  A[Start] --> B[Alpha box] & C[Bravo box] & D[Charlie box] & E[Delta box]',
)

export const TINY_SOURCE = linesOf('flowchart TD', '  A --> B')

export const PROMPTS_PANE = 'prompts'

export const COMPACT_SUMMARY = { role: 'user' as const, text: 'The summary.', toolUses: [] }

export const RAIL_START = new Date(2026, 9, 29, 10, 2).getTime()

export type RailWorld = World & {
  refusedTools: Set<string>
  opens: { id: string; focus: boolean }[]
  closes: string[]
  panes: Set<string>
  shown: string | undefined
}

export function railBeneath(on: On): RailWorld {
  const world: RailWorld = {
    ...engineBeneath(on, {}),
    refusedTools: new Set(),
    opens: [],
    closes: [],
    panes: new Set(),
    shown: undefined,
  }
  on('ui.open', (_$, e) => {
    world.panes.add(e.id)
    world.opens.push({ id: e.id, focus: e.focus === true })
    world.shown = e.id
    return { value: { isPlaced: true as const } }
  })
  on('ui.close', (_$, e) => {
    world.panes.delete(e.id)
    world.closes.push(e.id)
    if (world.shown === e.id) world.shown = undefined
    return { value: undefined }
  })
  on('ui.panes', () => ({
    value: [...world.panes].map((id) => ({
      id,
      title: id,
      isShown: id === world.shown,
      isFocused: false,
      isPlaced: true,
    })),
  }))
  on('session.compact', () => ({ messages: [COMPACT_SUMMARY] }))
  on('tool.call', (_$, e) =>
    world.refusedTools.has(e.tool) ? { deny: 'The user refused this call.' } : { result: '' },
  )
  on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))
  on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
  return world
}

export type RailBody = (
  world: RailWorld,
  $: Engine,
  clock: { set: (ms: number) => Promise<void> },
) => unknown

export function railTest(name: string, surface: Surface, body: RailBody): void {
  test(`${name} on ${surface}`, async ($, on) => {
    const world = railBeneath(on)
    const clock = mock.clock(on, { now: RAIL_START })
    await $.session.start({ cwd: '/work/app', surface, isInteractive: true })
    await body(world, $, clock)
  })
}

export async function railCommand($: Engine, args: string, isFullscreen = true): Promise<string> {
  const result = await $.command.run({
    command: 'replies',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen, columns: 120 },
  })
  return result.text ?? ''
}

export function paneProps(
  placement: RenderPropsOf['Pane']['placement'],
  bodyColumns: number,
): RenderPropsOf['Pane'] {
  return {
    title: PROMPTS_PANE,
    isFocused: false,
    bodyColumns,
    placement,
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  }
}
