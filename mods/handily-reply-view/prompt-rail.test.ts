import type { PromptOrigin, RenderPropsOf } from 'claude-code'
import { describe, expect, mock, test, type Engine } from 'claude-code/testing'
import type { ToastParts } from './hooks/toast'
import { displayWidth } from './hooks/width'
import { jumpTo, railCommandOf, runRailCommand, type RailPort } from './hooks/jump'
import {
  KEPT_ENTRIES,
  addPrompt,
  clearRail,
  endTurn,
  newRail,
  noteCompaction,
  noteTool,
  promptNumberOf,
  type Rail,
} from './hooks/rail'
import { drawRail, railSeatOf, type RailElements, type RailSeat } from './hooks/rail-pane'
import { expectEngineRow } from './fixtures/engine-row'
import {
  SURFACES,
  ENGINE_ROW,
  COLUMNS,
  type Surface,
  engineBeneath,
  type ViewBody,
  reply,
  mountReply,
  commandText,
  marked,
  cellsIn,
  sketchOf,
  LONG_REPLY,
  TABLE,
  RULE_CHARACTERS,
  SMALL_TABLE,
  FENCE,
  PROMPT,
  prompt,
  USAGE,
  mermaidReply,
  MOCK_9_8_SOURCE,
  SEQUENCE_SOURCE,
  WIDE_SOURCE,
  TINY_SOURCE,
  PROMPTS_PANE,
  COMPACT_SUMMARY,
  RAIL_START,
  railBeneath,
  railTest,
  railCommand,
  paneProps,
} from './fixtures/reply-view-world'

const TYPED_AT = new Date(2026, 9, 9, 21, 37).getTime()

async function mountPrompt(
  $: Engine,
  props: RenderPropsOf['UserMessage'],
  surface: Surface = 'terminal',
  columns = COLUMNS,
  requestId = 'prompt-1',
) {
  return $.ui.mount({
    plugin: 'handily-reply-view',
    surface,
    component: 'UserMessage',
    props,
    requestId,
    viewport: { columns, rows: 40 },
  })
}

async function appendPrompt($: Engine, text: string, origin: PromptOrigin, uuid = 'prompt-1') {
  await $.session.append({
    message: { type: 'user', role: 'user', content: [{ type: 'text', text }] },
    door: 'prompt',
    origin,
    uuid,
  })
}

async function queuePrompt($: Engine, text: string, origin: PromptOrigin, uuid = 'prompt-1') {
  await $.session.append({
    message: {
      type: 'attachment',
      name: 'queued_command',
      role: 'user',
      content: [{ type: 'text', text }],
    },
    door: 'delivery',
    origin,
    uuid,
  })
}

function accent(text: string): string {
  return `^${text}^`
}

function promptRule(label: string, columns = COLUMNS): string {
  const head = accent(`── ${label} `)
  return head + accent('─'.repeat(columns - cellsIn(head)))
}

function framed(label: string, columns = COLUMNS): string[] {
  return ['', promptRule(label, columns), '(engine)']
}

function promptTest(name: string, body: ViewBody): void {
  test(name, async ($, on) => {
    const world = engineBeneath(on, {})
    mock.clock(on, { now: TYPED_AT })
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    await body(world, $)
  })
}

const OTHER_ROWS: readonly [string, Partial<RenderPropsOf['UserMessage']>][] = [
  [
    'a task notification',
    { origin: { kind: 'task-notification' }, task: { id: 'agent-1', status: 'completed' } },
  ],
  ['a message from another agent', { origin: { kind: 'unclassified' }, from: { name: 'Explore' } }],
  ['a message from a teammate', { origin: { kind: 'unclassified' }, from: { name: 'Ana' } }],
  [
    'a message from a channel',
    { origin: { kind: 'channel', server: 'slack' }, from: { name: 'Bo' } },
  ],
  ['a prompt that a plugin sent', { origin: { kind: 'plugin', name: 'handily-task-pane' } }],
]

const KEYBOARD_REPLY = [
  'Two flows, a table and two commands:',
  '',
  '```mermaid',
  TINY_SOURCE,
  '```',
  '',
  '```sh',
  'npm ci',
  '```',
  '',
  '```mermaid',
  SEQUENCE_SOURCE,
  '```',
  '',
  SMALL_TABLE,
  '',
  '```ts',
  'const a = 1',
  'const b = 2',
  '```',
  '',
  'The end.',
].join('\n')

const PROSE_REPLY = 'The tests pass.\n\nThe gates pass too.'

const NO_REPLY = 'No reply to copy yet. /replies copy reads the last reply of this session.'

async function replyEnds($: Engine, answer: string, agentId?: string): Promise<void> {
  await $.turn.complete({
    answer,
    durationMs: 1000,
    isAborted: false,
    turnId: 'turn-1',
    reason: 'answer',
    ...(agentId === undefined ? {} : { agentId }),
  })
}

function copyTest(
  name: string,
  surface: Surface,
  body: ViewBody,
  options: Record<string, string> = {},
): void {
  test(name, { options }, async ($, on) => {
    const world = engineBeneath(on)
    on('turn.complete', (_$, e) => ({ text: e.answer }))
    on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
    on('session.surfaces', () => ({ value: [surface] }))
    await $.session.start({ cwd: '/work/app', surface, isInteractive: true })
    await body(world, $)
  })
}

const BUTTON_COPIES = [
  ['diagram', mermaidReply('Tiny:', TINY_SOURCE), 'block-1-copy'],
  ['table', TABLE, 'block-1-copy'],
  ['code', FENCE, 'block-1-copy'],
  ['reply', LONG_REPLY, 'copy-reply'],
] as const

const MINUTE = 60_000

const NO_PROMPT_YET =
  'No prompt yet in this session. The prompts tab opens after your first prompt.'

async function typedPrompt(
  $: Engine,
  text: string,
  uuid: string,
  origin: PromptOrigin = { kind: 'composer' },
) {
  await $.session.append({
    message: { type: 'user', role: 'user', content: [{ type: 'text', text }] },
    door: 'prompt',
    origin,
    uuid,
  })
}

async function typedPrompts(
  $: Engine,
  clock: { set: (ms: number) => Promise<void> },
  count: number,
) {
  for (let number = 1; number <= count; number += 1) {
    await clock.set(RAIL_START + (number - 1) * 4 * MINUTE)
    await typedPrompt($, `Prompt number ${String(number)}`, `prompt-${String(number)}`)
  }
}

type RailNode = { type?: unknown; props?: Record<string, unknown>; children?: unknown[] }

function railNode(value: unknown): RailNode | null {
  return typeof value === 'object' && value !== null ? value : null
}

function railChildren(node: RailNode): unknown[] {
  if (node.children !== undefined && node.children.length > 0) return node.children
  const own = node.props?.children
  if (own === undefined) return []
  return Array.isArray(own) ? own : [own]
}

function railText(value: unknown, isStyled: boolean): string {
  if (typeof value === 'string') return value
  const node = railNode(value)
  if (node === null) return ''
  const props = node.props ?? {}
  const children = railChildren(node)
  if (node.type === 'Button' && children.length === 0) return `[ ${String(props.label)} ]`
  const text = children.map((child) => railText(child, isStyled)).join('')
  return isStyled && node.type === 'Text' ? marked(props, text) : text
}

function railLines(value: unknown, isStyled = false): string[] {
  const node = railNode(value)
  if (node === null || node.type !== 'Box') return [railText(value, isStyled)]
  const props = node.props ?? {}
  const children = railChildren(node)
  if (props.flexDirection !== 'column') {
    const gap = ' '.repeat(Number(props.gap ?? 0))
    return [children.map((child) => railLines(child, isStyled)[0] ?? '').join(gap)]
  }
  const indent = ' '.repeat(Number(props.paddingLeft ?? 0))
  return children.flatMap((child) =>
    railLines(child, isStyled).map((line) => (line === '' ? line : indent + line)),
  )
}

async function mountRail(
  $: Engine,
  surface: Surface,
  placement: RenderPropsOf['Pane']['placement'],
  columns: number,
) {
  return $.ui.mount({
    plugin: 'handily-reply-view',
    surface,
    component: 'Pane',
    requestId: PROMPTS_PANE,
    props: paneProps(placement, columns),
    viewport: { columns: 120, rows: 40, isFullscreen: true },
  })
}

const TOOL_CALLS = {
  Read: { tool: 'Read', file_path: '/work/app/a.md' },
  Edit: { tool: 'Edit', file_path: '/work/app/a.md', old_string: 'a', new_string: 'b' },
  Bash: { tool: 'Bash', command: 'true' },
} as const

type RailTool = keyof typeof TOOL_CALLS

type RailScene = {
  text: string
  minute: number
  tools: Partial<Record<RailTool, number>>
  ranMinutes: number
}

const MOCK_A_SCENES: readonly RailScene[] = [
  { text: 'Read the design and the mocks first', minute: 0, tools: { Read: 4 }, ranMinutes: 5 },
  { text: 'Draw the band at 30 columns', minute: 7, tools: { Edit: 7 }, ranMinutes: 5 },
  { text: 'Why does Tab never reach a row?', minute: 13, tools: { Read: 2 }, ranMinutes: 5 },
  { text: 'Fix it', minute: 19, tools: { Edit: 6, Bash: 5 }, ranMinutes: 5 },
  { text: 'Run the checks', minute: 28, tools: { Bash: 3 }, ranMinutes: 5 },
  { text: 'Commit it', minute: 39, tools: { Bash: 2 }, ranMinutes: 1 },
  { text: 'Fix the width test', minute: 42, tools: { Edit: 9 }, ranMinutes: 2 },
  { text: 'Again, the 30 column frame', minute: 45, tools: { Edit: 5 }, ranMinutes: 2 },
  {
    text: 'Draw the mocks for the first batch and check every width with a script.',
    minute: 49,
    tools: { Read: 5, Edit: 4, Bash: 3 },
    ranMinutes: 6,
  },
  { text: 'Run the checks', minute: 56, tools: { Bash: 3 }, ranMinutes: 2 },
  { text: 'Commit it', minute: 61, tools: { Bash: 2 }, ranMinutes: 2 },
  { text: 'Why did the hook refuse the commit?', minute: 64, tools: {}, ranMinutes: 1 },
]

const MOCK_A_COMPACTED_MINUTE = 38

async function playScenes(
  $: Engine,
  clock: { set: (ms: number) => Promise<void> },
  scenes: readonly RailScene[],
) {
  for (const [index, scene] of scenes.entries()) {
    if (
      scene.minute > MOCK_A_COMPACTED_MINUTE &&
      (scenes[index - 1]?.minute ?? 0) < MOCK_A_COMPACTED_MINUTE
    ) {
      await clock.set(RAIL_START + MOCK_A_COMPACTED_MINUTE * MINUTE)
      await $.session.compact({ trigger: 'manual', messages: [COMPACT_SUMMARY] })
    }
    await clock.set(RAIL_START + scene.minute * MINUTE)
    await typedPrompt($, scene.text, `prompt-${String(index + 1)}`)
    for (const [tool, count] of Object.entries(scene.tools) as [RailTool, number][]) {
      for (let call = 0; call < count; call += 1) await $.tool.call(TOOL_CALLS[tool])
    }
    await clock.set(RAIL_START + (scene.minute + scene.ranMinutes) * MINUTE)
    await replyEnds($, 'Done.')
  }
}

const MOCK_A_ROWS_1_TO_8 = [
  '  1 10:02 Read the design and t…  4 tools',
  '  2 10:09 Draw the band at 30 c…  7 tools',
  '  3 10:15 Why does Tab never re…  2 tools',
  '  4 10:21 Fix it                 11 tools',
  '  5 10:30 Run the checks          3 tools',
  '── compacted at 10:40 ──',
  '  6 10:41 Commit it               2 tools',
  '  7 10:44 Fix the width test      9 tools',
  '  8 10:47 Again, the 30 column …  5 tools',
]

const MOCK_A_SELECTED_9 = [
  '▸ 9 10:51 Draw the mocks for th… 12 tools',
  '    Draw the mocks for the first batch',
  '    and check every width with a script.',
  '    ran 6m · Read 5 · Edit 4 · Bash 3',
  '    [ y: copy prompt ]',
]

const MOCK_A_ROWS_10_TO_12 = [
  ' 10 10:58 Run the checks          3 tools',
  ' 11 11:03 Commit it               2 tools',
  ' 12 11:06 Why did the hook refu…  0 tools',
]

function fakeElement(type: string) {
  return (props: Record<string, unknown>) => {
    const { children, ...rest } = props
    const list: unknown[] =
      children === undefined ? [] : Array.isArray(children) ? children : [children]
    return { type, props: rest, children: list }
  }
}

const FAKE_RAIL_ELEMENTS = {
  Box: fakeElement('Box'),
  Text: fakeElement('Text'),
  Button: fakeElement('Button'),
} as unknown as RailElements

function scenesRail(scenes: readonly RailScene[]): Rail {
  const rail = newRail()
  for (const [index, scene] of scenes.entries()) {
    const before = scenes[index - 1]?.minute ?? 0
    if (scene.minute > MOCK_A_COMPACTED_MINUTE && before < MOCK_A_COMPACTED_MINUTE) {
      noteCompaction(rail, RAIL_START + MOCK_A_COMPACTED_MINUTE * MINUTE)
    }
    addPrompt(rail, `prompt-${String(index + 1)}`, scene.text, RAIL_START + scene.minute * MINUTE)
    for (const [tool, count] of Object.entries(scene.tools)) {
      for (let call = 0; call < count; call += 1) noteTool(rail, tool)
    }
    endTurn(rail, RAIL_START + (scene.minute + scene.ranMinutes) * MINUTE)
  }
  return rail
}

type FakePort = RailPort & {
  scrolled: string[]
  toasts: string[][]
  logs: string[]
  isTabShown: boolean
  answer: (requestId: string) => Promise<{ deny?: string }>
}

function toastPartText(part: ToastParts[number]): string {
  if (typeof part === 'string') return part
  if ('quoted' in part) return `"${part.quoted}"`
  return part.map((piece) => (typeof piece === 'string' ? piece : `(${piece.mark})`)).join('')
}

function fakePort(): FakePort {
  const port: FakePort = {
    scrolled: [],
    toasts: [],
    logs: [],
    isTabShown: false,
    answer: () => Promise.resolve({}),
    scroll: (requestId) => {
      port.scrolled.push(requestId)
      return port.answer(requestId)
    },
    pane: () =>
      Promise.resolve(
        port.isTabShown
          ? {
              id: PROMPTS_PANE,
              title: PROMPTS_PANE,
              isShown: true,
              isFocused: true,
              isPlaced: true,
            }
          : undefined,
      ),
    open: () => {
      port.isTabShown = true
      return Promise.resolve({ isPlaced: true as const })
    },
    close: () => {
      port.isTabShown = false
      return Promise.resolve()
    },
    showToast: (parts) => {
      port.toasts.push(parts.map(toastPartText))
    },
    log: (text) => {
      port.logs.push(text)
    },
    redraw: () => Promise.resolve(),
    hasEarlierPrompts: () => Promise.resolve(false),
  }
  return port
}

type RailHandle = {
  rail: Rail
  port: FakePort
  jumps: Promise<unknown>[]
  copies: string[]
  surface: Surface
}

function railHandle(scenes: readonly RailScene[], surface: Surface): RailHandle {
  return { rail: scenesRail(scenes), port: fakePort(), jumps: [], copies: [], surface }
}

function drawnRail(handle: RailHandle, columns = 41, placement: RailSeat = 'dock') {
  return drawRail(
    FAKE_RAIL_ELEMENTS,
    handle.rail,
    { bodyColumns: columns, placement, now: RAIL_START + 70 * MINUTE, doing: '▶', blocked: '■' },
    {
      jump: (number, requestId) => {
        handle.jumps.push(jumpTo(handle.rail, handle.port, number, true, requestId))
      },
      copy: (prompt) => {
        handle.copies.push(prompt.text)
      },
      showEarlier: () => {
        handle.rail.showsEarlier = true
      },
    },
  )
}

function foundButton(tree: unknown, key: string): RailNode | undefined {
  const node = railNode(tree)
  if (node === null) return undefined
  if (node.type === 'Button' && node.props?.key === key) return node
  for (const child of railChildren(node)) {
    const found = foundButton(child, key)
    if (found !== undefined) return found
  }
  return undefined
}

async function pressRail(handle: RailHandle, key: string): Promise<void> {
  const button = foundButton(drawnRail(handle), key)
  const onPress = button?.props?.onPress
  if (typeof onPress !== 'function') throw new Error(`no button ${key} in the prompts tab`)
  ;(onPress as (e: unknown) => void)({ surface: handle.surface })
  await Promise.all(handle.jumps)
}

async function railReply(handle: RailHandle, args: string, isFullscreen = true): Promise<string> {
  const command = railCommandOf(args.split(' '))
  if (command === undefined) throw new Error(`/replies ${args} is no rail command`)
  return runRailCommand(handle.rail, handle.port, command, isFullscreen)
}

const WIDE_SCENE: RailScene = {
  text: '表格对齐 handily-reply-view/hooks/rail-pane-and-its-very-long-file-name.ts ⚠️ keeps every column in line\nand a second line',
  minute: 66,
  tools: { Read: 120 },
  ranMinutes: 70,
}

const RAIL_WIDTHS = [
  { placement: 'dock', columns: 41 },
  { placement: 'dock', columns: 30 },
  { placement: 'inline', columns: 76 },
] as const

function tooWide(lines: readonly string[], columns: number): string[] {
  return lines.filter((line) => displayWidth(line) > columns)
}

const RESUME = { id: 'session-1' }

describe('typed prompts', () => {
  promptTest(
    'a typed prompt draws a blank line, an accent rule labelled you, the rail number and the time, then the engine prompt row',
    async (_world, $) => {
      await appendPrompt($, PROMPT, { kind: 'composer' })
      const ui = await mountPrompt($, prompt(PROMPT))
      expect(await sketchOf(ui)).toEqual(framed('you · 1 · 21:37'))
      await ui.unmount()
    },
  )

  for (const columns of [80, 120]) {
    promptTest(
      `the rule spans the width of the transcript at ${String(columns)} columns`,
      async (_world, $) => {
        await appendPrompt($, PROMPT, { kind: 'composer' })
        const ui = await mountPrompt($, prompt(PROMPT), 'terminal', columns)
        expect((await sketchOf(ui, columns))[1]).toBe(promptRule('you · 1 · 21:37', columns))
        await ui.unmount()
      },
    )
  }

  promptTest(
    'a prompt typed while claude works keeps its time when the session takes it from the queue',
    async (_world, $) => {
      await queuePrompt($, PROMPT, { kind: 'composer' })
      const ui = await mountPrompt($, prompt(PROMPT))
      expect(await sketchOf(ui)).toEqual(framed('you · 1 · 21:37'))
      await ui.unmount()
    },
  )

  promptTest(
    'a prompt whose time the mod does not know, such as after a resume, draws the label you alone',
    async (_world, $) => {
      const ui = await mountPrompt($, prompt(PROMPT))
      expect(await sketchOf(ui)).toEqual(framed('you'))
      await ui.unmount()
    },
  )

  promptTest('a prompt that another party appended keeps no time', async (_world, $) => {
    await appendPrompt($, PROMPT, { kind: 'peer' })
    const ui = await mountPrompt($, prompt(PROMPT))
    expect((await sketchOf(ui))[1]).toBe(promptRule('you'))
    await ui.unmount()
  })

  promptTest('a message that another session queued keeps no time', async (_world, $) => {
    await queuePrompt($, PROMPT, { kind: 'peer' })
    const ui = await mountPrompt($, prompt(PROMPT))
    expect((await sketchOf(ui))[1]).toBe(promptRule('you'))
    await ui.unmount()
  })

  promptTest(
    'a prompt longer than 60000 characters keeps the frame and the engine row',
    async (_world, $) => {
      const long = 'word '.repeat(13_000)
      const ui = await mountPrompt($, prompt(long))
      expect(await sketchOf(ui)).toEqual(framed('you'))
      await ui.unmount()
    },
  )

  for (const [row, extra] of OTHER_ROWS) {
    for (const surface of SURFACES) {
      promptTest(`${row} draws as the engine draws it on ${surface}`, async (_world, $) => {
        const ui = await mountPrompt($, prompt('The task is done.', extra), surface)
        expectEngineRow(await ui.drawn())
        await ui.unmount()
      })
    }
  }

  promptTest(
    'the ctrl+o view draws the prompt in full as the engine draws it, with no rule characters',
    async (_world, $) => {
      const ui = await mountPrompt($, prompt(PROMPT, { isExpanded: true }))
      const drawn = await ui.drawn()
      expectEngineRow(drawn)
      expect(RULE_CHARACTERS.some((rule) => JSON.stringify(drawn).includes(rule))).toBe(false)
      await ui.unmount()
    },
  )

  promptTest('a typed prompt draws as the engine draws it on desktop', async (_world, $) => {
    const ui = await mountPrompt($, prompt(PROMPT), 'desktop')
    expectEngineRow(await ui.drawn())
    await ui.unmount()
  })

  promptTest(
    'a typed prompt draws as the engine draws it while /replies is off',
    async (_world, $) => {
      const ui = await mountPrompt($, prompt(PROMPT))
      await commandText($)
      expectEngineRow(await ui.drawn())
      await commandText($)
      expect(await sketchOf(ui)).toEqual(framed('you'))
      await ui.unmount()
    },
  )
})

describe('prompt rail: commands', () => {
  for (const surface of SURFACES) {
    railTest(
      '/replies prompts with no prompt yet replies so and opens no tab',
      surface,
      async (world, $) => {
        expect(await railCommand($, 'prompts')).toBe(NO_PROMPT_YET)
        expect(world.opens).toEqual([])
      },
    )

    railTest(
      '/replies prompt 99 with 12 prompts names the prompts this session has',
      surface,
      async (world, $, clock) => {
        await typedPrompts($, clock, 12)
        expect(await railCommand($, 'prompt 99')).toBe(
          'No prompt 99. This session has prompts 1-12.',
        )
        expect(world.opens).toEqual([])
      },
    )
  }
})

describe('prompt rail: the prompts tab', () => {
  for (const surface of SURFACES) {
    railTest(
      'each row shows the number, the time, the first line and the tool count, and the selected newest row shows the whole prompt and the tools by name',
      surface,
      async (_world, $, clock) => {
        await playScenes($, clock, MOCK_A_SCENES.slice(0, 9))
        const ui = await mountRail($, surface, 'dock', 41)
        expect(railLines(await ui.drawn())).toEqual([
          'Prompts  9 · at 9 · since 10:02',
          '[ p: prev ] [ n: next ] [ l: last ]',
          '─'.repeat(41),
          ...MOCK_A_ROWS_1_TO_8,
          ...MOCK_A_SELECTED_9,
        ])
        await ui.unmount()
      },
    )
  }
})

describe('prompt rail: jumps', () => {
  for (const surface of SURFACES) {
    test(`/replies prev and next move the transcript and the tab marks the prompt with ▸, bold and at, on ${surface}`, async () => {
      const handle = railHandle(MOCK_A_SCENES, surface)
      expect(await railReply(handle, 'prev')).toBe('Prompt 11 of 12, 11:03, 2 tools: "Commit it"')
      await railReply(handle, 'prev')
      await railReply(handle, 'prev')
      expect(handle.port.scrolled).toEqual(['prompt-11', 'prompt-10', 'prompt-9'])
      expect(railLines(drawnRail(handle))).toEqual([
        'Prompts  12 · at 9 · since 10:02',
        '[ p: prev ] [ n: next ] [ l: last ]',
        '─'.repeat(41),
        ...MOCK_A_ROWS_1_TO_8,
        ...MOCK_A_SELECTED_9,
        ...MOCK_A_ROWS_10_TO_12,
      ])
      const styled = railLines(drawnRail(handle), true)
      expect(styled).toContain('*▸ 9* ~10:51~ *Draw the mocks for th…* 12 tools')
      expect(styled).toContain(' 10 ~10:58~ Run the checks          3 tools')
      expect(await railReply(handle, 'next')).toBe(
        'Prompt 10 of 12, 10:58, 3 tools: "Run the checks"',
      )
      expect(handle.port.scrolled.at(-1)).toBe('prompt-10')
      expect(railLines(drawnRail(handle))[0]).toBe('Prompts  12 · at 10 · since 10:02')
    })

    test(`a command jump shows a toast only while the tab is not shown, and an edge names itself, on ${surface}`, async () => {
      const handle = railHandle(MOCK_A_SCENES, surface)
      await railReply(handle, 'prompt 9')
      expect(handle.port.toasts).toEqual([
        [
          '(toDo) Prompt 9 of 12',
          '"Draw the mocks for the first batch and check every width with a script."',
          '10:51 · 12 tools',
        ],
      ])
      handle.port.isTabShown = true
      await railReply(handle, 'prompt 1')
      expect(await railReply(handle, 'prev')).toBe('Already at the first prompt: prompt 1 of 12.')
      expect(handle.port.toasts).toHaveLength(1)
      handle.port.isTabShown = false
      await railReply(handle, 'prompt 12')
      expect(await railReply(handle, 'next')).toBe('Already at the last prompt: prompt 12 of 12.')
      expect(handle.port.toasts.at(-1)).toEqual([
        '(toDo) Already at the last prompt',
        'prompt 12 of 12',
      ])
      expect(handle.port.scrolled).toEqual(['prompt-9', 'prompt-1', 'prompt-12'])
    })

    test(`a press on a prompt row or a jump button moves the transcript to that prompt on ${surface}`, async () => {
      const handle = railHandle(MOCK_A_SCENES, surface)
      await pressRail(handle, 'prompt-4')
      expect(handle.port.scrolled).toEqual(['prompt-4'])
      expect(railLines(drawnRail(handle))).toContain('▸ 4 10:21 Fix it                 11 tools')
      await pressRail(handle, 'next')
      await pressRail(handle, 'prev')
      await pressRail(handle, 'prev')
      await pressRail(handle, 'last')
      expect(handle.port.scrolled).toEqual([
        'prompt-4',
        'prompt-5',
        'prompt-4',
        'prompt-3',
        'prompt-12',
      ])
      expect(railLines(drawnRail(handle))[0]).toBe('Prompts  12 · at 12 · since 10:02')
      await pressRail(handle, 'next')
      await pressRail(handle, 'last')
      expect(handle.port.scrolled).toHaveLength(5)
      expect(handle.port.toasts).toEqual([])
    })

    test(`a refused jump shows could not jump to prompt with the number in the tab, and a command replies with the reason, on ${surface}`, async () => {
      const handle = railHandle(MOCK_A_SCENES, surface)
      handle.port.answer = () => Promise.resolve({ deny: 'nothing drawn under that requestId' })
      await pressRail(handle, 'prompt-3')
      const lines = railLines(drawnRail(handle))
      expect(lines[0]).toBe('Prompts  12 · at 12 · since 10:02')
      expect(lines.slice(-4)).toEqual([
        '─'.repeat(41),
        '■ could not jump to prompt 3',
        '  the transcript did not move:',
        '  its row is no longer drawn',
      ])
      expect(railLines(drawnRail(handle), true).slice(-3)).toEqual([
        '#■ could not jump to prompt 3#',
        '~  the transcript did not move:~',
        '~  its row is no longer drawn~',
      ])
      expect(handle.port.logs).toEqual([
        'reply-view: the jump to prompt 3 was refused: nothing drawn under that requestId',
      ])
      handle.port.answer = () => Promise.resolve({ deny: 'transcript not scrollable here' })
      expect(await railReply(handle, 'prompt 3', false)).toBe(
        'Could not jump to prompt 3: jumps work in fullscreen only.',
      )
      expect(handle.port.toasts).toEqual([
        [
          '(blocked) Could not jump to prompt 3',
          '"Why does Tab never reach a row?"',
          'jumps work in fullscreen only',
        ],
      ])
      handle.port.answer = () => Promise.reject(new Error('the engine failed'))
      expect(await railReply(handle, 'next')).toBe('Already at the last prompt: prompt 12 of 12.')
      expect(await railReply(handle, 'prev')).toBe(
        'Could not jump to prompt 11: Claude Code did not move the transcript.',
      )
      handle.port.answer = () => Promise.resolve({})
      await pressRail(handle, 'prompt-5')
      expect(railLines(drawnRail(handle)).join('\n')).not.toContain('could not jump')
    })
  }
})

describe('prompt rail: the prompts tab rows and widths', () => {
  for (const surface of SURFACES) {
    railTest(
      'a task notification, an empty continued turn and a meta row are no prompt rows, and a compaction draws a dim rule at its time',
      surface,
      async (_world, $, clock) => {
        await typedPrompt($, 'Read the design', 'prompt-1')
        await typedPrompt($, 'Agent a1 finished', 'note-1', { kind: 'task-notification' })
        await typedPrompt($, '', 'empty-1')
        await typedPrompt($, '   ', 'empty-2')
        await $.session.append({
          message: {
            type: 'user',
            role: 'user',
            isMeta: true,
            content: [{ type: 'text', text: 'A reminder' }],
          },
          door: 'prompt',
          origin: { kind: 'composer' },
          uuid: 'meta-1',
        })
        await clock.set(RAIL_START + 5 * MINUTE)
        await replyEnds($, 'Done.')
        await clock.set(RAIL_START + 9 * MINUTE)
        await $.session.compact({ trigger: 'auto', messages: [COMPACT_SUMMARY] })
        await clock.set(RAIL_START + 12 * MINUTE)
        await typedPrompt($, 'Run the checks', 'prompt-2')
        const ui = await mountRail($, surface, 'dock', 41)
        const lines = railLines(await ui.drawn(), true)
        expect(lines.slice(0, 1)).toEqual(['*Prompts  2 · at 2 · since 10:02*'])
        expect(lines.slice(3, 6)).toEqual([
          '  1 ~10:02~ Read the design         0 tools',
          '~── compacted at 10:11 ──~',
          '*▸ 2* ~10:14~ *Run the checks       * @▶ 0 tools@',
        ])
        expect(lines.join('\n')).not.toContain('Agent a1')
        expect(lines.join('\n')).not.toContain('A reminder')
        await ui.unmount()
      },
    )

    railTest(
      'an image prompt and a prompt of several lines show their first line',
      surface,
      async (_world, $) => {
        await $.session.append({
          message: {
            type: 'user',
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AA==' } },
              { type: 'text', text: 'what is this' },
            ],
          },
          door: 'prompt',
          origin: { kind: 'composer' },
          uuid: 'prompt-1',
        })
        await replyEnds($, 'A cat.')
        await typedPrompt($, 'Fix the first line\nthen the second line', 'prompt-2')
        const ui = await mountRail($, surface, 'dock', 41)
        const lines = railLines(await ui.drawn())
        expect(lines.slice(3, 5)).toEqual([
          '  1 10:02 [image] what is this    0 tools',
          '▸ 2 10:02 Fix the first line ⏎… ▶ 0 tools',
        ])
        expect(lines.slice(5, 7)).toEqual(['    Fix the first line', '    then the second line'])
        await ui.unmount()
      },
    )

    railTest(
      '/replies prompts opens the tab with the keyboard on next, and again closes it',
      surface,
      async (world, $, clock) => {
        await typedPrompts($, clock, 3)
        expect(await railCommand($, 'prompts')).toBe('Prompts tab opened: 3 prompts, at 3.')
        expect(world.opens).toEqual([{ id: PROMPTS_PANE, focus: true }])
        const ui = await mountRail($, surface, 'dock', 41)
        const buttons = (await ui.findAll({ type: 'Button' })).map((button) => [
          button.key,
          button.props.hotkey,
          button.props.autoFocus,
        ])
        expect(buttons).toEqual([
          ['prev', 'p', undefined],
          ['next', 'n', true],
          ['last', 'l', undefined],
          ['prompt-1', undefined, undefined],
          ['prompt-2', undefined, undefined],
          ['prompt-3', undefined, undefined],
          ['copy-prompt', 'y', undefined],
        ])
        await ui.unmount()
        expect(await railCommand($, 'prompts')).toBe('Prompts tab closed.')
        expect(await railCommand($, 'prompts close')).toBe(
          'The prompts tab is not open. Run /replies prompts to open it.',
        )
        expect(world.closes).toEqual([PROMPTS_PANE])
      },
    )

    railTest('the copy prompt button copies the whole prompt', surface, async (world, $) => {
      await typedPrompt($, 'Fix the first line\nthen the second line', 'prompt-1')
      const ui = await mountRail($, surface, 'dock', 41)
      await ui.press({ key: 'copy-prompt' })
      expect(world.copies).toEqual(['Fix the first line\nthen the second line'])
      expect(world.toasts.at(-1)?.lines).toEqual(['✓ Copied the prompt', '2 lines'])
      await ui.unmount()
    })

    railTest(
      'a pane in the widget placement draws the header line alone',
      surface,
      async (_world, $, clock) => {
        await playScenes($, clock, MOCK_A_SCENES)
        const ui = await mountRail($, surface, 'widget', 41)
        expect(railLines(await ui.drawn())).toEqual(['Prompts  12 · at 12 · since 10:02'])
        expect(await ui.find({ type: 'Button' })).toBeUndefined()
        await ui.unmount()
      },
    )

    for (const { placement, columns } of RAIL_WIDTHS) {
      railTest(
        `every line of the tab fits body ${String(columns)} ${placement}`,
        surface,
        async (_world, $, clock) => {
          await playScenes($, clock, [...MOCK_A_SCENES, WIDE_SCENE])
          await clock.set(RAIL_START + 140 * MINUTE)
          await typedPrompt($, WIDE_SCENE.text, 'prompt-14')
          const ui = await mountRail($, surface, placement, columns)
          const lines = railLines(await ui.drawn())
          expect(lines.length).toBeGreaterThan(placement === 'inline' ? 8 : 16)
          expect(tooWide(lines, columns)).toEqual([])
          await ui.unmount()
        },
      )
    }
  }

  for (const { placement, columns } of RAIL_WIDTHS) {
    for (const surface of SURFACES) {
      test(`every line of the tab with a refused jump fits body ${String(columns)} ${placement} on ${surface}`, async () => {
        const handle = railHandle([...MOCK_A_SCENES, WIDE_SCENE, WIDE_SCENE], surface)
        handle.port.answer = () => Promise.resolve({ deny: 'nothing drawn under that requestId' })
        await pressRail(handle, 'prompt-13')
        const lines = railLines(drawnRail(handle, columns, placement))
        expect(lines.join('\n')).toContain('could not jump to prompt 13')
        expect(tooWide(lines, columns)).toEqual([])
      })
    }
  }

  for (const surface of SURFACES) {
    test(`a widget seat draws the header line alone and no button on ${surface}`, () => {
      const handle = railHandle(MOCK_A_SCENES, surface)
      handle.rail.at = 9
      const tree = drawnRail(handle, 30, 'widget')
      expect(railLines(tree)).toEqual(['Prompts 12 · at 9'])
      for (const key of ['prev', 'next', 'last', 'prompt-9']) {
        expect(foundButton(tree, key)).toBeUndefined()
      }
    })
  }

  test('the rail seat reads inline and widget by name and any other placement as dock', () => {
    expect(['dock', 'inline', 'widget', 'sidebar', ''].map(railSeatOf)).toEqual([
      'dock',
      'inline',
      'widget',
      'dock',
      'dock',
    ])
  })

  test('body 30 keeps the tool count only, and inline at body 76 draws 8 rows around at', () => {
    const handle = railHandle(MOCK_A_SCENES, 'terminal')
    handle.rail.at = 9
    expect(railLines(drawnRail(handle, 30)).slice(0, 4)).toEqual([
      'Prompts 12 · at 9',
      '[ prev ] [ next ] [ last ]',
      '─'.repeat(30),
      '  1 10:02 Read the design …  4',
    ])
    expect(railLines(drawnRail(handle, 76, 'inline'))).toEqual([
      'Prompts 12 · at 9   [ p: prev ] [ n: next ] [ l: last ]   rows 5-12',
      '  5 10:30 Run the checks                                             3 tools',
      '  6 10:41 Commit it                                                  2 tools',
      '  7 10:44 Fix the width test                                         9 tools',
      '  8 10:47 Again, the 30 column frame                                 5 tools',
      '▸ 9 10:51 Draw the mocks for the first batch and check every width… 12 tools',
      ' 10 10:58 Run the checks                                             3 tools',
      ' 11 11:03 Commit it                                                  2 tools',
      ' 12 11:06 Why did the hook refuse the commit?                        0 tools',
    ])
  })

  test('more than 100 prompts draw the last 100 and name the earlier ones', () => {
    const scenes = Array.from({ length: 140 }, (_, index) => ({
      text: `Prompt ${String(index + 1)}`,
      minute: index,
      tools: {},
      ranMinutes: 0,
    }))
    const handle = railHandle(scenes, 'terminal')
    handle.rail.at = 31
    const lines = railLines(drawnRail(handle))
    expect(lines.slice(0, 5)).toEqual([
      'Prompts  140 · at 31 · since 10:02',
      '[ p: prev ] [ n: next ] [ l: last ]',
      '─'.repeat(41),
      '[ 40 earlier prompts · at 31 is here ]',
      '  41 10:42 Prompt 41              0 tools',
    ])
    expect(lines).toHaveLength(104)
  })
})

describe('prompt rail: a long session', () => {
  function railAfter(count: number): RailHandle {
    const handle = railHandle([], 'terminal')
    for (let number = 1; number <= count; number += 1) {
      addPrompt(handle.rail, `prompt-${String(number)}`, `Prompt ${String(number)}`, RAIL_START)
    }
    return handle
  }

  function readsOf(handle: RailHandle, act: (rail: Rail) => unknown): number {
    let reads = 0
    const { rail } = handle
    rail.entries = new Proxy(rail.entries, {
      get(entries, key, receiver) {
        if (typeof key === 'string' && /^\d+$/.test(key)) reads += 1
        return Reflect.get(entries, key, receiver) as unknown
      },
    })
    act(rail)
    return reads
  }

  test('3000 prompts keep the newest 1000 and no number changes', async () => {
    const handle = railAfter(3000)
    expect(handle.rail.entries).toHaveLength(KEPT_ENTRIES)
    expect(promptNumberOf(handle.rail, 'prompt-3000')).toBe(3000)
    expect(promptNumberOf(handle.rail, 'prompt-2001')).toBe(2001)
    expect(promptNumberOf(handle.rail, 'prompt-2000')).toBeUndefined()
    const lines = railLines(drawnRail(handle))
    expect(lines[0]).toBe('Prompts  3000 · at 3000 · since 10:02')
    expect(lines.slice(3, 6)).toEqual([
      'not listed: the first 2000 prompts',
      '[ 900 earlier prompts ]',
      ' 2901 10:02 Prompt 2901           0 tools',
    ])
    expect(await railReply(handle, 'prompt 2001')).toContain('Prompt 2001 of 3000')
    expect(handle.port.scrolled).toEqual(['prompt-2001'])
    expect(await railReply(handle, 'prev')).toBe(
      'Already at the first listed prompt: prompt 2001 of 3000.',
    )
    expect(await railReply(handle, 'prompt 2000')).toBe(
      'No prompt 2000. The list keeps prompts 2001-3000.',
    )
    expect(railLines(drawnRail(handle, 76, 'inline')).join('\n')).toContain(
      '▸2001 10:02 Prompt 2001',
    )
  })

  test('a jump whose prompt leaves the list during the scroll selects no prompt', async () => {
    const handle = railAfter(KEPT_ENTRIES)
    const { scroll } = handle.port
    handle.port.scroll = (requestId) => {
      addPrompt(handle.rail, 'prompt-1001', 'Prompt 1001', RAIL_START)
      return scroll(requestId)
    }
    await railReply(handle, 'prompt 1')
    expect(handle.port.scrolled).toEqual(['prompt-1'])
    expect(railLines(drawnRail(handle))[0]).toBe('Prompts  1001 · at 1001 · since 10:02')
  })

  test('1000 compactions after 3 prompts leave the last prompt in the list', async () => {
    const handle = railAfter(3)
    for (let count = 0; count < KEPT_ENTRIES; count += 1) noteCompaction(handle.rail, RAIL_START)
    expect(handle.rail.entries).toHaveLength(KEPT_ENTRIES)
    expect(await railReply(handle, 'next')).toBe('Already at the last prompt: prompt 3 of 3.')
    expect(await railReply(handle, 'prompt 2')).toBe('No prompt 2. The list keeps prompt 3.')
  })

  test('a compaction that drops the selected prompt selects the newest prompt', async () => {
    const handle = railAfter(KEPT_ENTRIES)
    await railReply(handle, 'prompt 1')
    expect(railLines(drawnRail(handle))[0]).toBe('Prompts  1000 · at 1 · since 10:02')
    noteCompaction(handle.rail, RAIL_START)
    expect(railLines(drawnRail(handle))[0]).toBe('Prompts  1000 · at 1000 · since 10:02')
  })

  test('/clear after a drop starts the numbers at 1 again', async () => {
    const handle = railAfter(3000)
    clearRail(handle.rail)
    addPrompt(handle.rail, 'prompt-new', 'Start again', RAIL_START)
    expect(await railReply(handle, 'prompt 1')).toContain('Prompt 1 of 1')
    expect(handle.port.scrolled).toEqual(['prompt-new'])
    expect(railLines(drawnRail(handle)).join('\n')).not.toContain('not listed')
  })

  test('a tool call and a prompt row read no more entries after 3000 prompts than the list keeps', () => {
    const callReads = (count: number) => readsOf(railAfter(count), (rail) => noteTool(rail, 'Read'))
    expect(callReads(100)).toBeGreaterThan(0)
    expect(callReads(3000)).toBe(callReads(100))
    const rowReads = (count: number) =>
      readsOf(railAfter(count), (rail) => promptNumberOf(rail, 'prompt-1'))
    expect(rowReads(100)).toBeGreaterThanOrEqual(100)
    expect(rowReads(3000)).toBe(rowReads(KEPT_ENTRIES))
  })
})

describe('prompt rail: review repairs', () => {
  for (const surface of SURFACES) {
    test(`a new prompt and a tool call redraw the prompts tab and no transcript row on ${surface}`, async ($, on) => {
      let promptDraws = 0
      on('ui.render', { component: 'UserMessage' }, () => {
        promptDraws += 1
        return ENGINE_ROW
      })
      railBeneath(on)
      mock.clock(on, { now: RAIL_START })
      await $.session.start({ cwd: '/work/app', surface, isInteractive: true })
      await typedPrompt($, 'Read the design', 'prompt-1')
      const row = await mountPrompt($, prompt('Read the design'), surface)
      const pane = await mountRail($, surface, 'dock', 41)
      await row.drawn()
      const drawsBefore = promptDraws
      expect(drawsBefore).toBeGreaterThan(0)
      await $.tool.call(TOOL_CALLS.Read)
      await typedPrompt($, 'Run the checks', 'prompt-2')
      await $.tool.call(TOOL_CALLS.Bash)
      await row.drawn()
      expect(railLines(await pane.drawn()).slice(3, 5)).toEqual([
        '  1 10:02 Read the design          1 tool',
        '▸ 2 10:02 Run the checks         ▶ 1 tool',
      ])
      expect(promptDraws).toBe(drawsBefore)
      await row.unmount()
      await pane.unmount()
    })

    railTest('/clear empties the open tab at once', surface, async (_world, $, clock) => {
      await playScenes($, clock, MOCK_A_SCENES.slice(0, 3))
      const ui = await mountRail($, surface, 'dock', 41)
      expect(railLines(await ui.drawn())[0]).toBe('Prompts  3 · at 3 · since 10:02')
      await $.session.end({ sessionId: 'session-1', reason: 'clear', resume: RESUME })
      expect(railLines(await ui.drawn())).toEqual(['Prompts  none yet'])
      await ui.unmount()
    })

    railTest(
      'after a resume /replies prompts and the tab say that earlier prompts are not listed',
      surface,
      async (world, $, clock) => {
        world.messages.push({ role: 'user', text: 'An earlier prompt', toolUses: [] })
        await $.session.start({ cwd: '/work/app', surface, isInteractive: true })
        expect(await railCommand($, 'prompts')).toBe(
          'No prompt since this session resumed. Prompts from before the resume are not listed. The prompts tab opens after your next prompt.',
        )
        expect(world.opens).toEqual([])
        await clock.set(RAIL_START + MINUTE)
        await typedPrompt($, 'Run the checks', 'prompt-9')
        const ui = await mountRail($, surface, 'dock', 41)
        expect(railLines(await ui.drawn(), true).slice(3, 5)).toEqual([
          '~not listed: the prompts before the resume~',
          '*▸ 1* ~10:03~ *Run the checks       * @▶ 0 tools@',
        ])
        await ui.unmount()
      },
    )

    railTest(
      'a call that the person or a hook refused is not counted',
      surface,
      async (world, $) => {
        world.refusedTools.add('Bash')
        await typedPrompt($, 'Run the checks', 'prompt-1')
        await $.tool.call(TOOL_CALLS.Bash)
        await $.tool.call(TOOL_CALLS.Read)
        await $.tool.call(TOOL_CALLS.Bash)
        const ui = await mountRail($, surface, 'dock', 41)
        const lines = railLines(await ui.drawn())
        expect(lines[3]).toBe('▸ 1 10:02 Run the checks         ▶ 1 tool')
        expect(lines[5]).toBe('    runs 0s · Read 1')
        await ui.unmount()
      },
    )

    railTest(
      'the header names the day when the session crosses midnight, and a task notification is no row',
      surface,
      async (_world, $, clock) => {
        const monday = new Date(2026, 10, 2, 23, 50).getTime()
        await clock.set(monday)
        await typedPrompt($, 'Read the design', 'prompt-1')
        await replyEnds($, 'Done.')
        await clock.set(monday + 20 * MINUTE)
        await typedPrompt($, 'Run the checks', 'prompt-2')
        await typedPrompt($, 'Agent a1 finished', 'note-1', { kind: 'task-notification' })
        const ui = await mountRail($, surface, 'dock', 41)
        const lines = railLines(await ui.drawn())
        expect(lines[0]).toBe('Prompts  2 · at 2 · since Mon 23:50')
        expect(lines.slice(3, 5)).toEqual([
          '  1 23:50 Read the design         0 tools',
          '▸ 2 00:10 Run the checks        ▶ 0 tools',
        ])
        expect(lines).toHaveLength(8)
        await ui.unmount()
      },
    )
  }

  test('a press on a row drawn before /clear says that the prompt is gone and does not move the transcript', async () => {
    const handle = railHandle(MOCK_A_SCENES.slice(0, 3), 'terminal')
    const before = drawnRail(handle)
    clearRail(handle.rail)
    addPrompt(handle.rail, 'prompt-new', 'Run the checks', RAIL_START + 30 * MINUTE)
    for (const key of ['prompt-3', 'prompt-1']) {
      const onPress = foundButton(before, key)?.props?.onPress
      if (typeof onPress !== 'function') throw new Error(`no button ${key}`)
      ;(onPress as (e: unknown) => void)({ surface: 'terminal' })
      await Promise.all(handle.jumps)
    }
    expect(handle.port.scrolled).toEqual([])
    expect(railLines(drawnRail(handle)).slice(-3)).toEqual([
      '■ could not jump to prompt 1',
      '  the transcript did not move:',
      '  that prompt is no longer in this list',
    ])
  })

  test('a new prompt clears an old refusal', async () => {
    const handle = railHandle(MOCK_A_SCENES.slice(0, 3), 'terminal')
    handle.port.answer = () => Promise.resolve({ deny: 'nothing drawn under that requestId' })
    await pressRail(handle, 'prompt-1')
    expect(railLines(drawnRail(handle)).join('\n')).toContain('could not jump to prompt 1')
    addPrompt(handle.rail, 'prompt-4', 'Run the checks', RAIL_START + 30 * MINUTE)
    expect(railLines(drawnRail(handle)).join('\n')).not.toContain('could not jump')
  })

  test('the earlier prompts line is a button that opens the earlier prompts and reaches at', async () => {
    const scenes = Array.from({ length: 140 }, (_, index) => ({
      text: `Prompt ${String(index + 1)}`,
      minute: index,
      tools: {},
      ranMinutes: 0,
    }))
    const handle = railHandle(scenes, 'terminal')
    handle.rail.at = 31
    expect(railLines(drawnRail(handle))[3]).toBe('[ 40 earlier prompts · at 31 is here ]')
    await pressRail(handle, 'earlier')
    const lines = railLines(drawnRail(handle))
    expect(lines[3]).toBe('   1 10:02 Prompt 1               0 tools')
    expect(lines).toContain('▸ 31 10:32 Prompt 31              0 tools')
    expect(lines).toHaveLength(3 + 140 + 3)
  })
})

describe('copy from the keyboard', () => {
  for (const surface of SURFACES) {
    copyTest(
      `/replies copy diagram, table and code copy the last block of that kind and the toast names it on ${surface}`,
      surface,
      async (world, $) => {
        await replyEnds($, KEYBOARD_REPLY)
        for (const kind of ['diagram', 'table', 'code', 'reply']) {
          expect(await commandText($, `copy ${kind}`)).toBe('')
        }
        expect(world.copies).toEqual([
          SEQUENCE_SOURCE,
          SMALL_TABLE,
          'const a = 1\nconst b = 2',
          KEYBOARD_REPLY,
        ])
        expect(world.toasts).toEqual([
          { lines: ['✓ Copied the sequence source', '3 lines'], timeoutMs: 6000 },
          { lines: ['✓ Copied the table as markdown', '3 lines'], timeoutMs: 6000 },
          { lines: ['✓ Copied the ts block', '2 lines'], timeoutMs: 6000 },
          { lines: ['✓ Copied the reply as markdown', '27 lines'], timeoutMs: 6000 },
        ])
      },
    )

    copyTest(
      `/replies copy copies the text that the button of the block copies, with the same toast on ${surface}`,
      surface,
      async (world, $) => {
        for (const [kind, text, key] of BUTTON_COPIES) {
          const ui = await mountReply($, reply(text), surface)
          await ui.press({ key })
          await ui.unmount()
          await replyEnds($, text)
          expect(await commandText($, `copy ${kind}`)).toBe('')
          const [pressed, typed] = world.copies.splice(0)
          expect(pressed).toBeDefined()
          expect(typed).toBe(pressed)
          const [pressedToast, typedToast] = world.toasts.splice(0)
          expect(pressedToast).toBeDefined()
          expect(typedToast).toEqual(pressedToast)
        }
      },
    )

    copyTest(
      `a last reply with no block of that kind names it and the command that copies the whole reply on ${surface}`,
      surface,
      async (world, $) => {
        await replyEnds($, KEYBOARD_REPLY)
        await replyEnds($, PROSE_REPLY)
        expect(await commandText($, 'copy diagram')).toBe(
          'The last reply has no diagram. /replies copy reply copies the whole reply.',
        )
        expect(await commandText($, 'copy table')).toBe(
          'The last reply has no table. /replies copy reply copies the whole reply.',
        )
        expect(await commandText($, 'copy code')).toBe(
          'The last reply has no code block. /replies copy reply copies the whole reply.',
        )
        expect(world.copies).toEqual([])
        expect(world.toasts).toEqual([])
        expect(await commandText($, 'copy reply')).toBe('')
        expect(world.copies).toEqual([PROSE_REPLY])
      },
    )

    copyTest(
      `a mermaid block counts as a diagram and not as code on ${surface}`,
      surface,
      async (world, $) => {
        await replyEnds($, mermaidReply('Tiny:', TINY_SOURCE))
        expect(await commandText($, 'copy code')).toBe(
          'The last reply has no code block. /replies copy reply copies the whole reply.',
        )
        expect(await commandText($, 'copy diagram')).toBe('')
        expect(world.copies).toEqual([TINY_SOURCE])
        expect(world.toasts[0]?.lines[0]).toBe('✓ Copied the flowchart source')
      },
    )
  }

  for (const surface of SURFACES) {
    copyTest(
      `/replies copy diagram copies and names a diagram as its own copy button does, drawn or not, on ${surface}`,
      surface,
      async (world, $) => {
        const cases = [
          [MOCK_9_8_SOURCE, 40, '✓ Copied the mermaid block'],
          [WIDE_SOURCE, 40, '✓ Copied the mermaid block'],
          [WIDE_SOURCE, COLUMNS, '✓ Copied the flowchart source'],
          [TINY_SOURCE, 40, '✓ Copied the flowchart source'],
        ] as const
        for (const [source, columns, toast] of cases) {
          const text = mermaidReply('Here is the flow:', source)
          const ui = await mountReply($, reply(text), surface, columns)
          await ui.press({ key: 'block-1-copy' })
          await ui.unmount()
          await replyEnds($, text)
          expect(await commandText($, 'copy diagram', columns)).toBe('')
          expect(world.copies.splice(0)).toEqual([source, source])
          expect(world.toasts.splice(0).map((shown) => shown.lines[0])).toEqual([toast, toast])
        }
      },
    )

    copyTest(
      `with the diagrams setting off a mermaid block is a code block for /replies copy as for its button on ${surface}`,
      surface,
      async (world, $) => {
        const text = mermaidReply('Tiny:', TINY_SOURCE)
        const ui = await mountReply($, reply(text), surface)
        await ui.press({ key: 'block-1-copy' })
        await ui.unmount()
        await replyEnds($, text)
        expect(await commandText($, 'copy diagram')).toBe(
          'The last reply has no diagram. /replies copy reply copies the whole reply.',
        )
        expect(await commandText($, 'copy code')).toBe('')
        expect(world.copies).toEqual([TINY_SOURCE, TINY_SOURCE])
        expect(world.toasts.map((shown) => shown.lines[0])).toEqual([
          '✓ Copied the mermaid block',
          '✓ Copied the mermaid block',
        ])
      },
      { diagrams: 'off' },
    )

    copyTest(
      `a /clear forgets the last reply, so /replies copy copies nothing from the cleared conversation on ${surface}`,
      surface,
      async (world, $) => {
        await replyEnds($, KEYBOARD_REPLY)
        await $.session.end({
          reason: 'clear',
          sessionId: 'session-1',
          resume: { id: 'session-1' },
        })
        expect(await commandText($, 'copy reply')).toBe(NO_REPLY)
        expect(await commandText($, 'copy code')).toBe(NO_REPLY)
        expect(world.copies).toEqual([])
        await replyEnds($, PROSE_REPLY)
        expect(await commandText($, 'copy reply')).toBe('')
        expect(world.copies).toEqual([PROSE_REPLY])
      },
    )
  }

  copyTest(
    'before the first reply /replies copy says there is none',
    'terminal',
    async (world, $) => {
      expect(await commandText($, 'copy diagram')).toBe(NO_REPLY)
      expect(await commandText($, 'copy reply')).toBe(NO_REPLY)
      expect(await commandText($, 'copy picture')).toBe(USAGE)
      expect(world.copies).toEqual([])
    },
  )

  copyTest(
    'the answer of a subagent and an empty answer leave the last reply as it was',
    'terminal',
    async (world, $) => {
      await replyEnds($, FENCE)
      await replyEnds($, PROSE_REPLY, 'agent-1')
      await replyEnds($, '')
      expect(await commandText($, 'copy code')).toBe('')
      expect(world.copies).toEqual(['1. Write the mocks\n2. Ask the person'])
    },
  )

  copyTest(
    'a copy form that the command does not know gets the forms it takes',
    'terminal',
    async (world, $) => {
      await replyEnds($, KEYBOARD_REPLY)
      for (const args of ['copy', 'copy picture', 'copy diagram table', 'hints copy']) {
        expect(await commandText($, args)).toBe(USAGE)
      }
      expect(world.copies).toEqual([])
    },
  )
})
