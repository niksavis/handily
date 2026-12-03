import type { On, PromptOrigin } from 'claude-code'
import { describe, expect, test, type Engine } from 'claude-code/testing'
import { displayWidth, graphemesOf } from './hooks/width'
import { parseMermaid, type Refusal, type SequenceDiagram } from './hooks/mermaid'
import { drawFlowchart, type LayoutMeter } from './hooks/flowchart'
import { drawSequence } from './hooks/sequence'
import { diagramOf, replyTree, type ReplyElements } from './hooks/draw'
import { blocksOf } from './hooks/markdown'
import { drawsSample, hintKinds, MERMAID_KINDS } from './fixtures/mermaid-kinds'
import {
  chartLinks,
  drawnLinks,
  drawnMessages,
  flowchartOf,
  linesOf,
  numbered,
  REPLY_COLUMNS,
  sequenceOf,
} from './fixtures/generated-diagrams'
import { DIAGRAM_BUTTONS, DIAGRAM_RESERVED, headSketch } from './fixtures/buttons'
import {
  SURFACES,
  COLUMNS,
  type Surface,
  engineBeneath,
  type ViewBody,
  viewTest,
  reply,
  mountReply,
  commandText,
  isDrawnNode,
  cellsIn,
  sketchLines,
  sketchOf,
  TECHIE,
  AUSTRIA,
  KEYCAP_ONE,
  WARNING,
  screenColumns,
  plainWidth,
  buttonLines,
  PROMPT,
  MOCK_9_6_SOURCE,
  drawnLines,
  MOCK_9_7_SOURCE,
  MOCK_9_7_DRAWING,
  MOCK_9_7_ALT_SOURCE,
  mermaidReply,
  replyWidth,
  onSurface,
  MOCK_9_8_SOURCE,
  SEQUENCE_SOURCE,
  WIDE_SOURCE,
  TINY_SOURCE,
} from './fixtures/reply-view-world'

function withoutColour(node: unknown): unknown {
  if (!isDrawnNode(node)) return node
  const props = Object.fromEntries(
    Object.entries(node.props ?? {}).filter(([name]) => name !== 'color'),
  )
  return { ...node, props, children: (node.children ?? []).map(withoutColour) }
}

async function uncolouredSketchOf(ui: { drawn: () => Promise<unknown> }, columns = COLUMNS) {
  return sketchLines(withoutColour(await ui.drawn()), columns).map((line) => line.trimEnd())
}

const MEASURED_HINT =
  'The terminal draws a mermaid block in a reply as a diagram. Add one when a diagram reads better than text. Each Mermaid kind draws except zenuml, cynefin-beta, eventmodeling, ishikawa-beta, swimlane-beta, treeView-beta, usecase-beta, venn-beta, wardley-beta. A flowchart is TD or LR and has no subgraph in a subgraph. Keep each label short. Use at most 40 boxes and 12 participants. Do not use direction, box, create or destroy. The reply must read well without the diagram.'

const HINT_CHARACTERS_AT_MOST = 540

const HINTS_ON =
  'diagram hints on for this session. Each prompt that you type carries one hint about mermaid diagrams, about 240 tokens.'

const HINTS_OFF = 'diagram hints off for this session. A prompt that you type carries no hint.'

const HINTS_HELD_BY_VIEW =
  'diagram hints on for this session. No hint goes out while the reply view is off. /replies turns the reply view on.'

const HINTS_HELD_BY_DIAGRAMS =
  'diagram hints on for this session. No hint goes out while the diagrams setting is off. Set the diagrams setting to on in /config.'

const HINTS_HELD_BY_BOTH =
  'diagram hints on for this session. No hint goes out while the reply view is off and the diagrams setting is off. /replies turns the reply view on. Set the diagrams setting to on in /config.'

type Submitted = { text: string; wait: boolean; origin: PromptOrigin; context?: readonly string[] }

function submitted(origin: PromptOrigin, context?: readonly string[]): Submitted {
  return context === undefined
    ? { text: PROMPT, wait: false, origin }
    : { text: PROMPT, wait: false, origin, context }
}

function modelReads(on: On): Submitted[] {
  const read: Submitted[] = []
  on('prompt.submit', (_$, e) => {
    read.push({ text: e.text, wait: e.wait, origin: e.origin, context: e.context })
    return { text: e.text, context: e.context }
  })
  return read
}

function hintsTest(
  name: string,
  hints: 'on' | 'off' | undefined,
  surface: Surface,
  body: (read: Submitted[], $: Engine) => Promise<void>,
  more: Record<string, string> = {},
): void {
  const options: Record<string, string> =
    hints === undefined ? { ...more } : { ...more, diagramHints: hints }
  test(name, { options }, async ($, on) => {
    engineBeneath(on)
    const read = modelReads(on)
    await $.session.start({ cwd: '/work/app', surface, isInteractive: true })
    await body(read, $)
  })
}

const NO_HINT = [undefined]

const NO_HINT_ORIGINS: readonly PromptOrigin[] = [
  { kind: 'plugin', name: 'handily-board' },
  { kind: 'bridge' },
]

function refusedLine(line: number, reason: string): Refusal {
  return { kind: 'refused', reason, line, limit: null }
}

type LimitOf = NonNullable<Refusal['limit']>

function overLimit(name: LimitOf['name'], count: number, most: number, noun: string = name) {
  return {
    kind: 'refused',
    reason: `${String(count)} ${noun}, at most ${String(most)} draw`,
    line: null,
    limit: { name, count, most },
  }
}

const MOCK_9_5_SOURCE = linesOf(
  'flowchart TD',
  '  A([Reply complete]) --> B{Holds a mermaid block?}',
  '  B -->|yes| C[Parse the subset]',
  '  B -->|no| D[Draw as today]',
  '  C --> E{Fits the width?}',
  '  E -->|yes| F[Draw the art]',
  '  E -->|no| G[Source and a note]',
)

const MOCK_9_6_DRAWING = [
  '╭────────╮   ╭───────╮   ┌──────────┐ yes  ╭─────────╮',
  '│ Prompt │──▶│ Reply │──▶│ ◇ Table? │──┬──▶│ Columns │',
  '╰────────╯   ╰───────╯   └──────────┘  │   ╰─────────╯',
  '                                       │no ╭────────╮',
  '                                       └──▶│ Engine │',
  '                                           ╰────────╯',
]

const MOCK_9_6_LOOP_SOURCE = linesOf(
  'flowchart TD',
  '  A[Build] --> B{Test}',
  '  B -->|pass| C[Release]',
  '  B -->|fail| A',
)

const MOCK_9_6_LOOP_DRAWING = [
  '╭───────╮',
  '│ Build │◀───────┐',
  '╰───┬───╯        │',
  '    ▼            │',
  '┌────────┐       │',
  '│ ◇ Test │───────┘ fail',
  '└───┬────┘',
  '    │ pass',
  '    ▼',
  '╭─────────╮',
  '│ Release │',
  '╰─────────╯',
]

const LAYOUT_STEP_BUDGET = 40000

const LONG_LABELS_SOURCE = linesOf(
  'flowchart TD',
  '  A[Pick the next record from the ready set] -->|when the queue holds more work than fits| B[Build the record]',
  '  A --> C[Write the change summary]',
)

function notDrawn(reason: string): Refusal {
  return { kind: 'refused', reason, line: null, limit: null }
}

function chain(count: number, direction = 'TD'): string[] {
  return [
    `flowchart ${direction}`,
    ...numbered('  N', count - 1).map((node, index) => `${node} --> N${String(index + 2)}`),
  ]
}

function loopsBack(count: number): string {
  return linesOf(
    ...chain(5),
    ...['N2', 'N3', 'N4', 'N5'].slice(0, count).map((node) => `  ${node} --> N1`),
  )
}

const MOCK_9_7_ALT_DRAWING = [
  '╭─────╮        ╭───────╮',
  '│ App │        │ Cache │',
  '╰──┬──╯        ╰───┬───╯',
  '   │  1. get key   │',
  '   │──────────────▶│',
  '┄┄ alt: hit ┄┄┄┄┄┄┄┼┄┄┄┄',
  '   │   2. value    │',
  '   │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌│',
  '┄┄ else: miss ┄┄┄┄┄┼┄┄┄┄',
  '   │   3. none     │',
  '   │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌│',
  '┄┄ end ┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄',
]

const MOCK_9_7_ROOMY_COLUMNS = 50

const MOCK_9_7_NARROWEST_COLUMNS = 36

const MOCK_9_9_WIDE_SOURCE = linesOf(
  'sequenceDiagram',
  '  You->>Claude: prompt',
  '  Claude->>reply-view: reply text',
  '  reply-view->>the-terminal-renderer: drawn lines',
)

const SEQUENCE_STEP_BUDGET = 4000

function drawnSequence(source: string, width: number): string[] {
  const result = drawSequence(sequenceOf(source), width)
  if (result.kind !== 'drawing') throw new Error(`not drawn: ${result.reason}`)
  return result.lines
}

function lifelineColumns(lines: readonly string[]): number[][] {
  return lines.map(
    (line) =>
      graphemesOf(line).reduce<{ col: number; found: number[] }>(
        (seen, grapheme) => ({
          col: seen.col + displayWidth(grapheme),
          found: '│┬┴┼'.includes(grapheme) ? [...seen.found, seen.col] : seen.found,
        }),
        { col: 0, found: [] },
      ).found,
  )
}

const DIAGRAM_COLUMNS = [78, 40] as const

const FENCE_BUTTON_ROOM = '  [ copy ]'.length

const FENCE_RESERVED = '[ ■ not copied ]'.length

function titledRule(title: string, columns: number): string {
  const head = title === '' ? '' : `── ${title} `
  return head + '─'.repeat(Math.max(columns - cellsIn(head), 2))
}

function uncolouredHead(name: string, columns: number): string {
  const rule = titledRule(`mermaid · ${name}`, columns).slice(`── mermaid · ${name}`.length)
  return `~── ~*mermaid*~ · ${name}${rule}~`
}

function diagramTitleLines(width: number, name = 'flowchart'): string[] {
  const title = `mermaid · ${name}`
  const room = width - DIAGRAM_BUTTONS.length - 2
  if (cellsIn(titledRule(title, 0)) <= width - DIAGRAM_RESERVED - 2) {
    return [`${uncolouredHead(name, room)}  ${DIAGRAM_BUTTONS}`]
  }
  return [uncolouredHead(name, width), ' '.repeat(width - DIAGRAM_BUTTONS.length) + DIAGRAM_BUTTONS]
}

function refusedHead(room: number): string {
  const rule = titledRule('mermaid · not drawn', room).slice('── mermaid · not drawn'.length)
  return `~── ~^*mermaid*^~ · ~!not drawn!~${rule}~`
}

function todaysFence(source: string, width: number, note?: string): string[] {
  const title = note === undefined ? 'mermaid' : 'mermaid · not drawn'
  const headAt = (room: number) =>
    note === undefined ? headSketch('mermaid', 'code', room) : refusedHead(room)
  const fits = cellsIn(titledRule(title, 0)) <= width - FENCE_RESERVED - 2
  const head = fits
    ? [`${headAt(width - FENCE_BUTTON_ROOM)}  [ copy ]`]
    : [headAt(width), `${' '.repeat(width - 8)}[ copy ]`]
  const lines = [...head, ...(note === undefined ? [] : [`~${note}~`])]
  return source === '' ? lines : [...lines, ...source.split('\n')]
}

function diagramTest(name: string, options: Record<string, string>, body: ViewBody): void {
  test(name, { options }, async ($, on) => {
    const world = engineBeneath(on)
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    await body(world, $)
  })
}

const GANTT_SOURCE = linesOf('gantt', '  title A plan', '  section One')

const PARTIAL_SOURCES = [
  linesOf('flowchart TD', '  A[Start] --> B[Pa'),
  linesOf('flowchart TD', '  A[Start] --> B[Parse]'),
  'flow',
] as const

const UNSEEN_PARTIAL_SOURCES = [
  linesOf('flowchart TD', '  Q[Queue] --> R[Re'),
  linesOf('flowchart TD', '  Q[Queue] --> R[Read]'),
  'flowc',
] as const

function openMermaidReply(partial: string): string {
  return ['Here is the flow:', '', '```mermaid', partial].join('\n')
}

const ELEMENTS_NOT_DRAWN = {
  Box: () => ({}),
  Text: () => ({}),
  Button: () => ({}),
  Markdown: () => ({}),
  Code: () => ({}),
} as unknown as ReplyElements

function laidOut(text: string): void {
  replyTree(
    ELEMENTS_NOT_DRAWN,
    text,
    blocksOf(text),
    {
      columns: COLUMNS,
      hasBullet: true,
      isFirstOfReply: true,
      surface: 'terminal',
      drawsDiagrams: true,
      tableStyle: 'rules',
      headingStyle: 'banner',
      doneGlyph: '✓',
      highlight: true,
      palette: 'theme',
    },
    'folded',
    { copy: () => undefined, fold: () => undefined },
  )
}

const FOLD_STATES = linesOf(
  'stateDiagram-v2',
  '  [*] --> Still',
  '  Still --> [*]',
  '  Still --> Moving',
  '  Moving --> Still',
  '  Moving --> Crash',
  '  Crash --> [*]',
)

const FOLD_CLASSES = linesOf(
  'classDiagram',
  '  class Reply {',
  '    + text: string',
  '    + blocks(): Block[]',
  '  }',
  '  class Block {',
  '    + rows(): number',
  '  }',
  '  class Table {',
  '    + header: string[]',
  '  }',
  '  class Fence {',
  '    + tag: string',
  '  }',
  '  Reply "1" *-- "0..n" Block : holds',
  '  Block <|-- Table',
  '  Block <|-- Fence',
)

const FOLD_ORDERS = linesOf(
  'erDiagram',
  '  CUSTOMER ||--o{ ORDER : places',
  '  ORDER ||--|{ LINE-ITEM : contains',
  '  CUSTOMER }|..|{ DELIVERY-ADDRESS : uses',
  '  PRODUCT ||--o{ LINE-ITEM : "appears in"',
)

const PINGS = linesOf(
  'sequenceDiagram',
  ...Array.from({ length: 30 }, (_, index) =>
    index % 2 === 0 ? `  A->>B: ping ${String(index)}` : `  B->>A: pong ${String(index)}`,
  ),
)

const CHAIN = linesOf(
  'flowchart TD',
  ...Array.from({ length: 14 }, (_, index) => `  N${String(index)} --> N${String(index + 1)}`),
)

const FOLD_COLUMNS = 78

const DIAGRAM_ROWS_IN_PREVIEW_AT_LEAST = 5

function diagramLines(source: string, surface: Surface): string[] {
  const outcome = diagramOf(source, replyWidth(surface, FOLD_COLUMNS), surface)
  if (outcome.kind !== 'drawing') throw new Error(`not drawn: ${outcome.reason}`)
  return outcome.lines.map((line) => line.trimEnd())
}

function leadLines(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Line ${String(index + 1)}`)
}

describe('diagram hints', () => {
  for (const surface of SURFACES) {
    for (const hints of [undefined, 'off'] as const) {
      hintsTest(
        `with the diagramHints setting ${hints ?? 'left out'}, prompt.submit passes a typed prompt unchanged on ${surface}`,
        hints,
        surface,
        async (read, $) => {
          const typed = submitted({ kind: 'composer' })
          const withContext = submitted({ kind: 'composer' }, ['a note of another plugin'])
          await $.prompt.submit(typed)
          await $.prompt.submit(withContext)
          expect(read).toEqual([{ ...typed, context: undefined }, withContext])
        },
      )
    }

    hintsTest(
      `with the diagramHints setting on, a typed prompt carries one hint after the context it had on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        await $.prompt.submit(submitted({ kind: 'composer' }))
        await $.prompt.submit(submitted({ kind: 'composer' }, ['a note of another plugin']))
        expect(read.map((prompt) => prompt.context)).toEqual([
          [MEASURED_HINT],
          ['a note of another plugin', MEASURED_HINT],
        ])
        expect(read.map((prompt) => prompt.text)).toEqual([PROMPT, PROMPT])
      },
    )

    hintsTest(
      `with the diagramHints setting on, a typed prompt carries the body width of the last drawn reply on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        for (const columns of [FOLD_COLUMNS, COLUMNS]) {
          const ui = await mountReply($, reply('A reply.'), surface, columns)
          await ui.unmount()
          await $.prompt.submit(submitted({ kind: 'composer' }))
        }
        expect(read.map((prompt) => prompt.context)).toEqual(
          [FOLD_COLUMNS, COLUMNS].map((columns) => [
            `${MEASURED_HINT} The reply body is ${String(replyWidth(surface, columns))} columns wide, so fit each diagram in it.`,
          ]),
        )
      },
    )

    hintsTest(
      `with the diagramHints setting on, a plugin prompt and a bridge prompt carry no hint on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        for (const origin of NO_HINT_ORIGINS) await $.prompt.submit(submitted(origin))
        expect(read).toEqual(
          NO_HINT_ORIGINS.map((origin) => ({ ...submitted(origin), context: undefined })),
        )
      },
    )

    hintsTest(
      `the hint that a typed prompt carries names each Mermaid kind that draws and no kind that does not draw on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        await $.prompt.submit(submitted({ kind: 'composer' }))
        const hint = read[0]?.context?.at(-1) ?? ''
        const named = hintKinds(hint)
        expect(named.filter((kind) => !drawsSample(kind))).toEqual([])
        expect(MERMAID_KINDS.filter(drawsSample).filter((kind) => !named.includes(kind))).toEqual(
          [],
        )
      },
    )

    hintsTest(
      `the hint that a typed prompt carries is at most 540 characters, under the budget of 250 tokens, on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        await $.prompt.submit(submitted({ kind: 'composer' }))
        const hint = read[0]?.context?.at(-1) ?? ''
        expect(hint.length).toBeGreaterThan(0)
        expect(hint.length).toBeLessThanOrEqual(HINT_CHARACTERS_AT_MOST)
      },
    )

    hintsTest(
      `the hint before the first reply is the text that the README measured at 215 tokens on 2026-11-05, and /replies hints names about 240 tokens on ${surface}`,
      undefined,
      surface,
      async (read, $) => {
        expect(await commandText($, 'hints')).toBe(HINTS_ON)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read[0]?.context).toEqual([MEASURED_HINT])
      },
    )

    hintsTest(
      `/replies hints turns the hints on and off for this session on ${surface}`,
      undefined,
      surface,
      async (read, $) => {
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(await commandText($, 'hints')).toBe(HINTS_ON)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(await commandText($, ' hints ')).toBe(HINTS_OFF)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual([
          undefined,
          [MEASURED_HINT],
          undefined,
        ])
      },
    )

    hintsTest(
      `with the diagramHints setting on, a slash command that you type carries no hint on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        await $.prompt.submit({
          ...submitted({ kind: 'composer' }),
          text: '/review the diff',
          command: { name: 'review', args: 'the diff' },
        })
        expect(read.map((prompt) => prompt.context)).toEqual(NO_HINT)
      },
    )

    hintsTest(
      `with the diagramHints setting on, a typed prompt carries no hint while /replies is off on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        await commandText($)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        await commandText($)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual([undefined, [MEASURED_HINT]])
      },
    )

    hintsTest(
      `with the diagramHints setting on and the diagrams setting off, a typed prompt carries no hint on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual(NO_HINT)
      },
      { diagrams: 'off' },
    )

    hintsTest(
      `/replies hints turns the hints off when the setting is on on ${surface}`,
      'on',
      surface,
      async (read, $) => {
        expect(await commandText($, 'hints')).toBe(HINTS_OFF)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual([undefined])
      },
    )

    hintsTest(
      `/replies hints says that no hint goes out while /replies turned the reply view off on ${surface}`,
      undefined,
      surface,
      async (read, $) => {
        await commandText($)
        expect(await commandText($, 'hints')).toBe(HINTS_HELD_BY_VIEW)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual(NO_HINT)
      },
    )

    hintsTest(
      `/replies hints says that no hint goes out while the mode setting is off on ${surface}`,
      undefined,
      surface,
      async (read, $) => {
        expect(await commandText($, 'hints')).toBe(HINTS_HELD_BY_VIEW)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual(NO_HINT)
      },
      { mode: 'off' },
    )

    hintsTest(
      `/replies hints says that no hint goes out while the diagrams setting is off on ${surface}`,
      undefined,
      surface,
      async (read, $) => {
        expect(await commandText($, 'hints')).toBe(HINTS_HELD_BY_DIAGRAMS)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual(NO_HINT)
        expect(await commandText($, 'hints')).toBe(HINTS_OFF)
      },
      { diagrams: 'off' },
    )

    hintsTest(
      `/replies hints names both reasons while the reply view and the diagrams setting are off on ${surface}`,
      undefined,
      surface,
      async (read, $) => {
        expect(await commandText($, 'hints')).toBe(HINTS_HELD_BY_BOTH)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual(NO_HINT)
      },
      { mode: 'off', diagrams: 'off' },
    )

    hintsTest(
      `/replies hints names the reason again when /replies turns the reply view off after the hints on ${surface}`,
      undefined,
      surface,
      async (read, $) => {
        expect(await commandText($, 'hints')).toBe(HINTS_ON)
        await commandText($)
        expect(await commandText($, 'hints')).toBe(HINTS_OFF)
        expect(await commandText($, 'hints')).toBe(HINTS_HELD_BY_VIEW)
        await commandText($)
        await $.prompt.submit(submitted({ kind: 'composer' }))
        expect(read.map((prompt) => prompt.context)).toEqual([[MEASURED_HINT]])
      },
    )
  }
})

describe('mermaid flowcharts', () => {
  test('a flowchart reads each node shape as a box, a rounded box or a decision', () => {
    const chart = flowchartOf(
      linesOf(
        'flowchart TD',
        '  A[Box] --> B(Round)',
        '  C([Stadium]) --> D((Circle))',
        '  E{Decide} --> F[[Sub]]',
        '  G{{Hex}} --> H>Flag]',
        '  I[(Store)] --> J[/Lean/]',
        '  K[\\Back\\] --> L(((Double)))',
        '  M --> N',
      ),
    )
    expect(chart.nodes.map(({ id, shape, label }) => [id, shape, label])).toEqual([
      ['A', 'box', ['Box']],
      ['B', 'rounded', ['Round']],
      ['C', 'rounded', ['Stadium']],
      ['D', 'rounded', ['Circle']],
      ['E', 'decision', ['Decide']],
      ['F', 'box', ['Sub']],
      ['G', 'box', ['Hex']],
      ['H', 'box', ['Flag']],
      ['I', 'box', ['Store']],
      ['J', 'box', ['Lean']],
      ['K', 'box', ['Back']],
      ['L', 'box', ['Double']],
      ['M', 'box', ['M']],
      ['N', 'box', ['N']],
    ])
  })

  test('TD and TB draw top down, LR draws left to right, and graph is a flowchart', () => {
    const directions = ['flowchart TD', 'flowchart TB', 'flowchart LR', 'graph TB', 'graph LR'].map(
      (header) => flowchartOf(`${header}\n  A --> B`).direction,
    )
    expect(directions).toEqual(['TD', 'TD', 'LR', 'TD', 'LR'])
  })

  test('each edge keeps its stroke and whether it has an arrow', () => {
    const chart = flowchartOf(
      linesOf(
        'flowchart LR',
        '  A --> B',
        '  B --- C',
        '  C -.-> D',
        '  D -.- E',
        '  E ==> F',
        '  F-->G',
      ),
    )
    expect(chart.edges).toEqual([
      { from: 'A', to: 'B', stroke: 'solid', arrow: true, label: [] },
      { from: 'B', to: 'C', stroke: 'solid', arrow: false, label: [] },
      { from: 'C', to: 'D', stroke: 'dashed', arrow: true, label: [] },
      { from: 'D', to: 'E', stroke: 'dashed', arrow: false, label: [] },
      { from: 'E', to: 'F', stroke: 'solid', arrow: true, label: [] },
      { from: 'F', to: 'G', stroke: 'solid', arrow: true, label: [] },
    ])
  })

  test('an edge label comes from pipes or from the text between the dashes', () => {
    const chart = flowchartOf(
      linesOf(
        'flowchart TD',
        '  A -->|yes| B',
        '  A -- no --> C',
        '  B -.->|"maybe | later"| C',
        '  C ---|plain| D',
      ),
    )
    expect(chart.edges).toEqual([
      { from: 'A', to: 'B', stroke: 'solid', arrow: true, label: ['yes'] },
      { from: 'A', to: 'C', stroke: 'solid', arrow: true, label: ['no'] },
      { from: 'B', to: 'C', stroke: 'dashed', arrow: true, label: ['maybe | later'] },
      { from: 'C', to: 'D', stroke: 'solid', arrow: false, label: ['plain'] },
    ])
  })

  test('a quoted label keeps its brackets and a br tag starts a new line in the box', () => {
    const chart = flowchartOf(
      linesOf(
        'flowchart TD',
        '  A["Parse (the subset) [now]"] --> B[One<br>Two<br/>Three<BR />Four]',
        '  C("a {b}") --> D{"Fits?<br>Yes"}',
      ),
    )
    expect(chart.nodes.map(({ shape, label }) => [shape, label])).toEqual([
      ['box', ['Parse (the subset) [now]']],
      ['box', ['One', 'Two', 'Three', 'Four']],
      ['rounded', ['a {b}']],
      ['decision', ['Fits?', 'Yes']],
    ])
  })

  test('a chain links each neighbour and a fan-out links every pair in source order', () => {
    const chart = flowchartOf(linesOf('flowchart TD', '  A --> B --> C', '  D & E --> F & G'))
    expect(chart.edges.map(({ from, to }) => `${from}${to}`)).toEqual([
      'AB',
      'BC',
      'DF',
      'DG',
      'EF',
      'EG',
    ])
  })

  test('a later shape of a node replaces its label and keeps its first place', () => {
    const chart = flowchartOf(linesOf('flowchart TD', '  A --> B', '  B{Ready?} --> A[Start]'))
    expect(chart.nodes).toEqual([
      { id: 'A', shape: 'box', label: ['Start'] },
      { id: 'B', shape: 'decision', label: ['Ready?'] },
    ])
    expect(chart.edges.map(({ from, to }) => `${from}${to}`)).toEqual(['AB', 'BA'])
  })

  test('comments, styles, classes, clicks and semicolons add nothing to the model', () => {
    const chart = flowchartOf(
      linesOf(
        '%% a leading comment',
        'flowchart TD ;',
        '  %% a comment',
        '  A:::hot --> B[Two]:::cold ;',
        '  classDef hot fill:#f00',
        '  class A hot',
        '  style B stroke:#333',
        '  linkStyle 0 stroke:#0f0',
        '  click A "https://example.com"',
      ),
    )
    expect(chart).toEqual({
      kind: 'flowchart',
      direction: 'TD',
      nodes: [
        { id: 'A', shape: 'box', label: ['A'] },
        { id: 'B', shape: 'box', label: ['Two'] },
      ],
      edges: [{ from: 'A', to: 'B', stroke: 'solid', arrow: true, label: [] }],
    })
  })

  test('a node named like an ignored statement keeps its edge', () => {
    const chart = flowchartOf(
      linesOf(
        'flowchart TD',
        '  style --> B',
        '  class & C --> D',
        '  click --- E',
        '  linkStyle -.-> F',
        '  classDef ==> G',
      ),
    )
    expect(chart.nodes.map(({ id }) => id)).toEqual([
      'style',
      'B',
      'class',
      'C',
      'D',
      'click',
      'E',
      'linkStyle',
      'F',
      'classDef',
      'G',
    ])
    expect(chart.edges.map(({ from, to, stroke, arrow }) => [from, to, stroke, arrow])).toEqual([
      ['style', 'B', 'solid', true],
      ['class', 'D', 'solid', true],
      ['C', 'D', 'solid', true],
      ['click', 'E', 'solid', false],
      ['linkStyle', 'F', 'dashed', true],
      ['classDef', 'G', 'solid', true],
    ])
  })

  test('labels and ids with emoji and CJK keep every grapheme', () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'
    const chart = flowchartOf(
      linesOf('flowchart LR', `  開始["🚀 発射"] -->|はい ✅| B[データ ${family}]`, '  B --> 終了'),
    )
    expect(chart.nodes).toEqual([
      { id: '開始', shape: 'box', label: ['🚀 発射'] },
      { id: 'B', shape: 'box', label: [`データ ${family}`] },
      { id: '終了', shape: 'box', label: ['終了'] },
    ])
    expect(chart.edges[0]?.label).toEqual(['はい ✅'])
  })

  test('the mock source of 9.8 names line 3 and draws nothing', () => {
    expect(
      parseMermaid(linesOf('flowchart TD', '  A[Start] --> B[Parse]', '  B => C[Draw]')),
    ).toEqual(refusedLine(3, 'line 3 does not parse'))
  })

  for (const line of [
    'A --o B',
    'A <--> B',
    'A === B',
    'A ---> B',
    'A -->> B',
    'A -. text .- B',
    'A -- yes --- B',
    'A[foo (bar)]',
    'A []',
    'end --> A',
    'A -->',
    'A B',
    'A@{ shape: rect }',
  ]) {
    test(`the flowchart line ${line} is outside the subset and names its line`, () => {
      expect(parseMermaid(linesOf('flowchart TD', '  A --> B', `  ${line}`))).toEqual(
        refusedLine(3, 'line 3 does not parse'),
      )
    })
  }

  for (const [source, line, reason] of [
    [
      linesOf(
        'flowchart TD',
        '  A --> B',
        '  subgraph one',
        '  subgraph two',
        '  C',
        '  end',
        '  end',
      ),
      4,
      'a subgraph inside a subgraph',
    ],
    [linesOf('flowchart TD', '  direction LR'), 2, 'direction'],
    [linesOf('flowchart RL', '  A --> B'), 1, 'flowchart RL'],
    [linesOf('graph BT', '  A --> B'), 1, 'graph BT'],
    [linesOf('flowchart TD', '  A[fa:fa-car Car]'), 2, 'icons'],
    [linesOf('flowchart TD', '  A --> B', '  B@{ icon: "fa:user" }'), 3, 'icons'],
    [linesOf('flowchart TD', '  A["`**bold**`"]'), 2, 'markdown strings'],
    [linesOf('flowchart TD', '  A -->|"`md`"| B'), 2, 'markdown strings'],
    [linesOf('zenuml', '  title A plan'), 1, 'zenuml'],
    [linesOf('ishikawa-beta', '  title Pets'), 1, 'ishikawa-beta'],
    [linesOf('venn-beta', '  title Sets'), 1, 'venn-beta'],
  ] as const) {
    test(`${reason} is refused by name on line ${String(line)}`, () => {
      expect(parseMermaid(source)).toEqual(refusedLine(line, `${reason} does not draw yet`))
    })
  }

  test('a first line that names no diagram does not parse', () => {
    expect(parseMermaid('A --> B')).toEqual(refusedLine(1, 'line 1 does not parse'))
    expect(parseMermaid('flowchart XY\n  A')).toEqual(refusedLine(1, 'line 1 does not parse'))
  })
})

describe('mermaid sequence diagrams', () => {
  test('participants and actors keep their aliases and the place of their first appearance', () => {
    const diagram = sequenceOf(
      linesOf(
        'sequenceDiagram',
        '  participant U as You',
        '  actor C as Claude',
        '  participant R as reply-view',
        '  U->>C: prompt',
        '  X->>U: hi',
        '  participant X as Late',
        '  participant Plain',
      ),
    )
    expect(diagram.participants).toEqual([
      { id: 'U', kind: 'participant', label: ['You'] },
      { id: 'C', kind: 'actor', label: ['Claude'] },
      { id: 'R', kind: 'participant', label: ['reply-view'] },
      { id: 'X', kind: 'participant', label: ['Late'] },
      { id: 'Plain', kind: 'participant', label: ['Plain'] },
    ])
  })

  test('each message arrow keeps its stroke and its head, and drops the activation marks', () => {
    const diagram = sequenceOf(
      linesOf(
        'sequenceDiagram',
        '  A->B: solid line',
        '  A-->B: dashed line',
        '  A->>+B: solid arrow',
        '  B-->>-A: dashed arrow',
        '  A-xB: solid cross',
        '  A--xB: dashed cross',
        '  A-)B: solid open',
        '  A--)B: dashed open',
      ),
    )
    expect(diagram.participants.map(({ id }) => id)).toEqual(['A', 'B'])
    const message = (from: string, to: string, stroke: string, head: string, text: string) => ({
      kind: 'message',
      from,
      to,
      stroke,
      head,
      text: [text],
      number: null,
    })
    expect(diagram.events).toEqual([
      message('A', 'B', 'solid', 'none', 'solid line'),
      message('A', 'B', 'dashed', 'none', 'dashed line'),
      message('A', 'B', 'solid', 'arrow', 'solid arrow'),
      message('B', 'A', 'dashed', 'arrow', 'dashed arrow'),
      message('A', 'B', 'solid', 'cross', 'solid cross'),
      message('A', 'B', 'dashed', 'cross', 'dashed cross'),
      message('A', 'B', 'solid', 'open', 'solid open'),
      message('A', 'B', 'dashed', 'open', 'dashed open'),
    ])
  })

  test('a note takes one side or spans two participants, and adds a participant it names', () => {
    const diagram = sequenceOf(
      linesOf(
        'sequenceDiagram',
        '  A->>A: self',
        '  Note left of A: left',
        '  note right of A: right',
        '  Note over A,B: both<br>lines',
        '  Note over C: alone',
      ),
    )
    expect(diagram.participants.map(({ id }) => id)).toEqual(['A', 'B', 'C'])
    expect(diagram.events.slice(1)).toEqual([
      { kind: 'note', placement: 'left of', participants: ['A'], text: ['left'] },
      { kind: 'note', placement: 'right of', participants: ['A'], text: ['right'] },
      { kind: 'note', placement: 'over', participants: ['A', 'B'], text: ['both', 'lines'] },
      { kind: 'note', placement: 'over', participants: ['C'], text: ['alone'] },
    ])
  })

  test('autonumber numbers each message after it and skips the notes', () => {
    const diagram = sequenceOf(
      linesOf(
        'sequenceDiagram',
        '  A->>B: before',
        '  autonumber',
        '  A->>B: one',
        '  Note over A: not counted',
        '  B-->>A: two',
      ),
    )
    expect(
      diagram.events.map((event) => (event.kind === 'message' ? event.number : 'note')),
    ).toEqual([null, 1, 'note', 2])
  })

  test('a block holds its sections as ranges of events, with the depth of its nesting and the branch it opens in', () => {
    const diagram = sequenceOf(
      linesOf(
        'sequenceDiagram',
        '  loop every minute',
        '    A->>B: ping',
        '    alt hit',
        '      B-->>A: value',
        '    else miss',
        '      B-->>A: none',
        '    end',
        '  end',
        '  opt cached',
        '  end',
        '  par first',
        '    A->>B: one',
        '  and second',
        '    A->>C: two',
        '  end',
        '  critical lock',
        '    A->>B: write',
        '  end',
        '  break failed',
        '    A->>B: stop',
        '  end',
        '  rect rgb(0, 0, 0)',
        '    A->>B: inside',
        '  end',
      ),
    )
    expect(diagram.events.map((event) => event.text[0])).toEqual([
      'ping',
      'value',
      'none',
      'one',
      'two',
      'write',
      'stop',
      'inside',
    ])
    expect(diagram.blocks).toEqual([
      {
        kind: 'loop',
        depth: 0,
        section: 0,
        sections: [{ label: ['every minute'], from: 0, to: 3 }],
      },
      {
        kind: 'alt',
        depth: 1,
        section: 0,
        sections: [
          { label: ['hit'], from: 1, to: 2 },
          { label: ['miss'], from: 2, to: 3 },
        ],
      },
      { kind: 'opt', depth: 0, section: 0, sections: [{ label: ['cached'], from: 3, to: 3 }] },
      {
        kind: 'par',
        depth: 0,
        section: 0,
        sections: [
          { label: ['first'], from: 3, to: 4 },
          { label: ['second'], from: 4, to: 5 },
        ],
      },
      { kind: 'critical', depth: 0, section: 0, sections: [{ label: ['lock'], from: 5, to: 6 }] },
      { kind: 'break', depth: 0, section: 0, sections: [{ label: ['failed'], from: 6, to: 7 }] },
      {
        kind: 'rect',
        depth: 0,
        section: 0,
        sections: [{ label: ['rgb(0, 0, 0)'], from: 7, to: 8 }],
      },
    ])
  })

  test('an empty block keeps the branch it opens in, where two branches meet at one event', () => {
    const diagram = sequenceOf(
      linesOf(
        'sequenceDiagram',
        '  alt first',
        '    loop before',
        '    end',
        '  else second',
        '    loop after',
        '    end',
        '  end',
      ),
    )
    expect(
      diagram.blocks.map(({ kind, depth, section, sections }) => [
        kind,
        depth,
        section,
        sections[0]?.from,
      ]),
    ).toEqual([
      ['alt', 0, 0, 0],
      ['loop', 1, 0, 0],
      ['loop', 1, 1, 0],
    ])
  })

  for (const [source, line] of [
    [linesOf('sequenceDiagram', '  A->>B hi'), 2],
    [linesOf('sequenceDiagram', '  else'), 2],
    [linesOf('sequenceDiagram', '  loop x', '  and y', '  end'), 3],
    [linesOf('sequenceDiagram', '  alt x', '  A->>B: hi', '  end', '  end'), 5],
    [linesOf('sequenceDiagram', '  activate A'), 2],
    [linesOf('sequenceDiagram', '  A<<->>B: both'), 2],
    [linesOf('sequenceDiagram', '  Note over A,B,C: three'), 2],
    [linesOf('sequenceDiagram', '  Note left of A,B: two'), 2],
    [linesOf('sequenceDiagram', '  autonumber 10 5'), 2],
    [linesOf('sequenceDiagram', '  critical x', '  option y', '  end'), 3],
  ] as const) {
    const shown = source.split('\n')[line - 1]?.trim() ?? ''
    test(`the sequence line ${shown} names line ${String(line)}`, () => {
      expect(parseMermaid(source)).toEqual(refusedLine(line, `line ${String(line)} does not parse`))
    })
  }

  test('a block with no end names the line that opens it', () => {
    expect(
      parseMermaid(linesOf('sequenceDiagram', '  A->>B: hi', '  loop forever', '  A->>B: again')),
    ).toEqual(refusedLine(3, 'line 3 opens a block with no end'))
  })

  for (const [source, line, name] of [
    [linesOf('sequenceDiagram', '  box Aqua Group', '  participant A', '  end'), 2, 'box'],
    [linesOf('sequenceDiagram', '  A->>B: hi', '  create participant C'), 3, 'create'],
    [linesOf('sequenceDiagram', '  A->>B: hi', '  destroy B'), 3, 'destroy'],
  ] as const) {
    test(`${name} is refused by name on line ${String(line)}`, () => {
      expect(parseMermaid(source)).toEqual(refusedLine(line, `${name} does not draw yet`))
    })
  }
})

describe('mermaid input and limits', () => {
  const PARSE_BUDGET_MS = 50
  const SPACES = ' '.repeat(7950)
  const FAN = Array<string>(1990).fill('A').join('&')

  for (const [name, source, expected] of [
    [
      'a text edge label with no closing arrow',
      `flowchart TD\nA --${SPACES}x`,
      refusedLine(2, 'line 2 does not parse'),
    ],
    [
      'a pipe edge label with no closing pipe',
      `flowchart TD\nA -->|${SPACES}x`,
      refusedLine(2, 'line 2 does not parse'),
    ],
    [
      'a note with no colon',
      `sequenceDiagram\nNote over A${SPACES}x`,
      refusedLine(2, 'line 2 does not parse'),
    ],
    [
      'a participant with no alias',
      `sequenceDiagram\nparticipant a${SPACES}x`,
      {
        kind: 'sequence',
        participants: [{ id: `a${SPACES}x`, kind: 'participant', label: [`a${SPACES}x`] }],
        events: [],
        blocks: [],
      },
    ],
    [
      'a fan-out of 1990 boxes to 1990 boxes',
      `flowchart TD\n${FAN}-->${FAN}`,
      overLimit('edges', 1990 * 1990, 60),
    ],
  ] as const) {
    test(`${name} over 7900 characters parses within the budget`, () => {
      expect(Array.from(source).length).toBeGreaterThan(7900)
      const started = performance.now()
      const result = parseMermaid(source)
      const elapsed = performance.now() - started
      expect(result).toEqual(expected)
      expect(elapsed).toBeLessThan(PARSE_BUDGET_MS)
    })
  }

  test('CRLF input reads like LF input and keeps its line numbers', () => {
    const flow = linesOf('flowchart TD', '  A[Start] --> B', '  B --> C', '')
    const sequence = linesOf('sequenceDiagram', '  A->>B: hi', '  Note over B: ok', '')
    expect(flowchartOf(flow.replace(/\n/g, '\r\n'))).toEqual(flowchartOf(flow))
    expect(sequenceOf(sequence.replace(/\n/g, '\r\n'))).toEqual(sequenceOf(sequence))
    expect(flowchartOf(flow).nodes.map(({ label }) => label)).toEqual([['Start'], ['B'], ['C']])
    expect(parseMermaid('flowchart TD\r\n  A --> B\r\n  B => C\r\n')).toEqual(
      refusedLine(3, 'line 3 does not parse'),
    )
  })

  for (const [name, source] of [
    ['no text', ''],
    ['two line breaks', '\n\n'],
    ['spaces, a CRLF and a tab', '   \r\n\t'],
    ['a comment only', '%% only a comment'],
    ['90 blank lines over the line limit', '\n'.repeat(90)],
  ] as const) {
    test(`a block of ${name} is refused as empty`, () => {
      expect(parseMermaid(source)).toEqual({
        kind: 'refused',
        reason: 'the block is empty',
        line: null,
        limit: null,
      })
    })
  }

  test('80 lines draw and 81 lines name the limit, and a final line break is no line', () => {
    const lines = (count: number) => ['flowchart TD', ...Array<string>(count - 1).fill('%% c')]
    expect(flowchartOf(linesOf(...lines(80))).kind).toBe('flowchart')
    expect(flowchartOf(`${linesOf(...lines(80))}\n`).kind).toBe('flowchart')
    expect(parseMermaid(linesOf(...lines(81)))).toEqual(overLimit('lines', 81, 80))
  })

  test('8000 characters draw and 8001 name the limit, and a CR adds no character', () => {
    const source = (count: number) => `flowchart TD\nA[${'x'.repeat(count - 16)}]`
    expect(source(8000)).toHaveLength(8000)
    expect(flowchartOf(source(8000)).nodes).toHaveLength(1)
    expect(flowchartOf(source(8000).replace('\n', '\r\n')).nodes).toHaveLength(1)
    expect(parseMermaid(source(8001))).toEqual(overLimit('characters', 8001, 8000))
  })

  test('40 boxes draw and 41 boxes name the limit', () => {
    const source = (count: number) => linesOf('flowchart TD', ...numbered('  N', count))
    expect(flowchartOf(source(40)).nodes).toHaveLength(40)
    expect(parseMermaid(source(41))).toEqual(overLimit('boxes', 41, 40))
  })

  test('60 edges draw and 61 edges name the limit', () => {
    const fan = `  ${numbered('A', 6).join(' & ')} --> ${numbered('B', 10).join(' & ')}`
    expect(flowchartOf(linesOf('flowchart TD', fan)).edges).toHaveLength(60)
    expect(parseMermaid(linesOf('flowchart TD', fan, '  A1 --> A2'))).toEqual(
      overLimit('edges', 61, 60),
    )
  })

  test('12 participants draw and 13 participants name the limit', () => {
    const source = (count: number) =>
      linesOf('sequenceDiagram', ...numbered('  participant P', count))
    expect(sequenceOf(source(12)).participants).toHaveLength(12)
    expect(parseMermaid(source(13))).toEqual(overLimit('participants', 13, 12))
  })

  test('60 messages and notes draw and 61 name the limit', () => {
    const source = (notes: number) =>
      linesOf(
        'sequenceDiagram',
        ...Array<string>(30).fill('  A->>B: ask'),
        ...Array<string>(notes).fill('  Note over A: wait'),
      )
    expect(sequenceOf(source(30)).events).toHaveLength(60)
    expect(parseMermaid(source(31))).toEqual(overLimit('events', 61, 60, 'messages and notes'))
  })
})

describe('flowchart drawings', () => {
  test('the source of mock 9.6 draws the mock at 78 columns', () => {
    expect(drawnLines(MOCK_9_6_SOURCE, REPLY_COLUMNS)).toEqual(MOCK_9_6_DRAWING)
  })

  test('the loop of mock 9.6 draws the mock at 78 columns, in a channel on the right', () => {
    expect(drawnLines(MOCK_9_6_LOOP_SOURCE, REPLY_COLUMNS)).toEqual(MOCK_9_6_LOOP_DRAWING)
  })

  test('the flowchart LR of mock 9.10 draws the same lines at 80 columns with no indent', () => {
    expect(drawnLines(MOCK_9_6_SOURCE, 80)).toEqual(MOCK_9_6_DRAWING)
  })

  test('the source of mock 9.5 draws top down at 78 columns with a bus under each decision', () => {
    expect(drawnLines(MOCK_9_5_SOURCE, REPLY_COLUMNS)).toEqual([
      '                  ╭────────────────╮',
      '                  │ Reply complete │',
      '                  ╰────────┬───────╯',
      '                           ▼',
      '             ┌──────────────────────────┐',
      '             │ ◇ Holds a mermaid block? │',
      '             └─────────────┬────────────┘',
      '                 ┌─────────┴─────────┐',
      '                 │ yes               │ no',
      '                 ▼                   ▼',
      '       ╭──────────────────╮  ╭───────────────╮',
      '       │ Parse the subset │  │ Draw as today │',
      '       ╰─────────┬────────╯  ╰───────────────╯',
      '                 ▼',
      '       ┌───────────────────┐',
      '       │ ◇ Fits the width? │',
      '       └─────────┬─────────┘',
      '       ┌─────────┴─────────┐',
      '       │ yes               │ no',
      '       ▼                   ▼',
      '╭──────────────╮ ╭───────────────────╮',
      '│ Draw the art │ │ Source and a note │',
      '╰──────────────╯ ╰───────────────────╯',
    ])
  })

  test('an LR flowchart draws LR when it fits and redraws as TD one column narrower', () => {
    const width = Math.max(...MOCK_9_6_DRAWING.map(displayWidth))
    expect(drawnLines(MOCK_9_6_SOURCE, width)).toEqual(MOCK_9_6_DRAWING)
    const fallback = [
      '     ╭────────╮',
      '     │ Prompt │',
      '     ╰────┬───╯',
      '          ▼',
      '      ╭───────╮',
      '      │ Reply │',
      '      ╰───┬───╯',
      '          ▼',
      '    ┌──────────┐',
      '    │ ◇ Table? │',
      '    └─────┬────┘',
      '    ┌─────┴──────┐',
      '    │ yes        │ no',
      '    ▼            ▼',
      '╭─────────╮ ╭────────╮',
      '│ Columns │ │ Engine │',
      '╰─────────╯ ╰────────╯',
    ]
    expect(drawnLines(MOCK_9_6_SOURCE, width - 1)).toEqual(fallback)
    expect(drawnLines(MOCK_9_6_SOURCE, 38)).toEqual(fallback)
  })

  test('box labels wrap at 16 columns, then at 12, and an edge label is cut to 12 with an ellipsis', () => {
    expect(drawnLines(LONG_LABELS_SOURCE, REPLY_COLUMNS).slice(0, 5)).toEqual([
      '         ╭─────────────────────────────────────────╮',
      '         │ Pick the next record from the ready set │',
      '         ╰────────────────────┬────────────────────╯',
      '         ┌────────────────────┴─────────────────────┐',
      '         │ when the queue holds more work than fits │',
    ])
    expect(drawnLines(LONG_LABELS_SOURCE, 41)).toEqual([
      '           ╭─────────────────╮',
      '           │ Pick the next   │',
      '           │ record from the │',
      '           │ ready set       │',
      '           ╰────────┬────────╯',
      '         ┌──────────┴──────────┐',
      '         │ when the qu…        │',
      '         ▼                     ▼',
      '╭──────────────────╮ ╭──────────────────╮',
      '│ Build the record │ │ Write the change │',
      '╰──────────────────╯ │ summary          │',
      '                     ╰──────────────────╯',
    ])
    expect(drawnLines(LONG_LABELS_SOURCE, 40)).toEqual([
      '     ╭─────────────╮',
      '     │ Pick the    │',
      '     │ next record │',
      '     │ from the    │',
      '     │ ready set   │',
      '     ╰──────┬──────╯',
      '     ┌──────┴───────┐',
      '     │ when the qu… │',
      '     ▼              ▼',
      '╭───────────╮ ╭───────────╮',
      '│ Build the │ │ Write the │',
      '│ record    │ │ change    │',
      '╰───────────╯ │ summary   │',
      '              ╰───────────╯',
    ])
  })

  test('a flowchart still too wide after the cuts names its narrowest width', () => {
    expect(drawnLines(LONG_LABELS_SOURCE, 27)).toHaveLength(14)
    expect(drawFlowchart(flowchartOf(LONG_LABELS_SOURCE), 26)).toEqual(
      notDrawn('it takes 27 columns, the screen has 26. Widen the window or shorten the labels'),
    )
    expect(drawFlowchart(flowchartOf(MOCK_9_6_SOURCE), 20)).toEqual(
      notDrawn('it takes 22 columns, the screen has 20. Widen the window or shorten the labels'),
    )
  })

  test('119 drawn rows draw and 123 rows name the limit of 120', () => {
    expect(drawnLines(linesOf(...chain(30)), REPLY_COLUMNS)).toHaveLength(119)
    expect(drawFlowchart(flowchartOf(linesOf(...chain(31))), REPLY_COLUMNS)).toEqual(
      notDrawn('123 rows, at most 120 draw'),
    )
  })

  test('CJK and emoji labels keep every border in its column', () => {
    const lines = drawnLines(
      linesOf(
        'flowchart TD',
        `  A[表格对齐] --> B[${TECHIE} Ana]`,
        `  B -->|日本語| C[${AUSTRIA} Bo ${KEYCAP_ONE}]`,
        '  A --> C',
      ),
      REPLY_COLUMNS,
    )
    expect(lines).toEqual([
      ' ╭──────────╮',
      ' │ 表格对齐 │',
      ' ╰─────┬────╯',
      '    ┌──┴───┐',
      '    ▼      │',
      '╭────────╮ │',
      `│ ${TECHIE} Ana │ │`,
      '╰───┬────╯ │',
      '    │      └─┐',
      '    │ 日本語 │',
      '    ▼        ▼',
      ' ╭────────────╮',
      ` │ ${AUSTRIA} Bo ${KEYCAP_ONE}   │`,
      ' ╰────────────╯',
    ])
    for (const box of [lines.slice(0, 3), lines.slice(11, 14)]) {
      expect(new Set(box.map(displayWidth)).size).toBe(1)
    }
    const middle = lines
      .slice(5, 8)
      .map((line) => displayWidth(line.slice(0, line.lastIndexOf('│'))))
    expect(middle).toEqual([11, 11, 11])
  })

  test('a rounded box, a decision mark, dashed lines and edges with no arrow', () => {
    expect(
      drawnLines(
        linesOf(
          'flowchart TD',
          '  A(Round) -.-> B{Pick}',
          '  B ---|keep| C[Plain]',
          '  B -.- D[Dashed]',
        ),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '     ╭───────╮',
      '     │ Round │',
      '     ╰───┬───╯',
      '         ▼',
      '    ┌────────┐',
      '    │ ◇ Pick │',
      '    └────┬───┘',
      '   ┌─────┴╌╌╌╌╌┐',
      '   │ keep      ╎',
      '   │           ╎',
      '╭──┴────╮ ╭────┴───╮',
      '│ Plain │ │ Dashed │',
      '╰───────╯ ╰────────╯',
    ])
  })

  test('an edge across two levels keeps its own drop, and two boxes that link only that box share one', () => {
    expect(
      drawnLines(
        linesOf(
          'flowchart TD',
          '  A[Start] --> B[Left]',
          '  A --> C[Right]',
          '  B --> D[Join]',
          '  C --> D',
          '  A --> D',
        ),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '        ╭───────╮',
      '        │ Start │',
      '        ╰───┬───╯',
      '   ┌────────┴┬──────┐',
      '   ▼         ▼      │',
      '╭──────╮ ╭───────╮  │',
      '│ Left │ │ Right │  │',
      '╰──┬───╯ ╰───┬───╯  │',
      '   └────────┬┘┌─────┘',
      '            ▼ ▼',
      '         ╭──────╮',
      '         │ Join │',
      '         ╰──────╯',
    ])
  })

  test('a box moves beside the boxes it links, so its lines do not cross', () => {
    expect(
      drawnLines(
        linesOf('flowchart TD', '  A --> B & C & D', '  B & C & D --> E', '  C --> F'),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '       ╭───╮',
      '       │ A │',
      '       ╰─┬─╯',
      '  ┌──────┼──────┐',
      '  ▼      ▼      ▼',
      '╭───╮  ╭───╮  ╭───╮',
      '│ B │  │ D │  │ C │',
      '╰─┬─╯  ╰─┬─╯  ╰─┬─╯',
      '  └─────┬┘┌─────┴┐',
      '        ▼ ▼      ▼',
      '      ╭─────╮  ╭───╮',
      '      │ E   │  │ F │',
      '      ╰─────╯  ╰───╯',
    ])
  })

  test('boxes that link every box below share one bus row', () => {
    expect(drawnLines('flowchart TD\n  A1 & A2 --> B1 & B2', REPLY_COLUMNS)).toEqual([
      '╭────╮  ╭────╮',
      '│ A1 │  │ A2 │',
      '╰──┬─╯  ╰──┬─╯',
      '   ├───────┤',
      '   ▼       ▼',
      '╭────╮  ╭────╮',
      '│ B1 │  │ B2 │',
      '╰────╯  ╰────╯',
    ])
  })

  test('two edges between the same boxes draw as one line with both labels', () => {
    expect(drawnLines('flowchart TD\n  A -->|first| B\n  A -.->|second| B', REPLY_COLUMNS)).toEqual(
      ['╭───╮', '│ A │', '╰─┬─╯', '  │ first', '  │ second', '  ▼', '╭───╮', '│ B │', '╰───╯'],
    )
  })

  test('three loops draw in channels on the right, and a box that a loop leaves and enters grows a row', () => {
    expect(
      drawnLines(
        linesOf(
          'flowchart TD',
          '  A --> B',
          '  B --> C',
          '  C --> D',
          '  D -->|back to b| B',
          '  C -->|back to a| A',
          '  D -->|again| C',
        ),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '╭───╮',
      '│ A │◀─────────┐',
      '╰─┬─╯          │',
      '  ▼            │',
      '╭───╮          │',
      '│ B │◀───────┐ │',
      '╰─┬─╯        │ │',
      '  ▼          │ │',
      '╭───╮        │ │',
      '│ C │◀─────┐ │ │',
      '│   │──────│─│─┘ back to a',
      '╰─┬─╯      │ │',
      '  ▼        │ │',
      '╭───╮      │ │',
      '│ D │──────┴─┘   again',
      '╰───╯            back to b',
    ])
  })

  test('a link into a shared box shows no link the chart does not have', () => {
    const down = linesOf('flowchart TD', '  A --> C', '  B --> C', '  B --> D')
    const across = linesOf('flowchart LR', '  B --> A', '  C --> A', '  C --> D')
    expect(drawnLines(down, REPLY_COLUMNS)).toEqual([
      '╭───╮  ╭───╮',
      '│ A │  │ B │',
      '╰─┬─╯  ╰─┬─╯',
      '  │ ┌────┴─┐',
      '  ▼ ▼      ▼',
      '╭─────╮  ╭───╮',
      '│ C   │  │ D │',
      '╰─────╯  ╰───╯',
    ])
    expect(drawnLines(across, REPLY_COLUMNS)).toEqual([
      '╭───╮      ╭───╮',
      '│ B │──┐   │ A │',
      '╰───╯  └──▶│   │',
      '╭───╮  ┌──▶│   │',
      '│ C │──┤   ╰───╯',
      '╰───╯  │   ╭───╮',
      '       └──▶│ D │',
      '           ╰───╯',
    ])
    for (const source of [down, across]) {
      expect(drawnLinks(drawnLines(source, REPLY_COLUMNS))).toEqual(chartLinks(flowchartOf(source)))
    }
  })

  test('the link reader finds the false link of two links that join', () => {
    expect(
      drawnLinks([
        '╭───╮  ╭───╮',
        '│ A │  │ B │',
        '╰─┬─╯  ╰─┬─╯',
        '  └───┬──┴───┐',
        '      ▼      ▼',
        '    ╭───╮  ╭───╮',
        '    │ C │  │ D │',
        '    ╰───╯  ╰───╯',
      ]),
    ).toEqual(['A>C', 'A>D', 'B>C', 'B>D'])
  })

  test('each label and each arrowhead belongs to one link', () => {
    expect(drawnLines('flowchart TD\n  A -->|yes| C\n  B --> C\n  B --> D', REPLY_COLUMNS)).toEqual(
      [
        '  ╭───╮  ╭───╮',
        '  │ A │  │ B │',
        '  ╰─┬─╯  ╰─┬─╯',
        ' ┌──┘  ┌───┴──┐',
        ' │ yes │      │',
        ' ▼     ▼      ▼',
        '╭─────────╮ ╭───╮',
        '│ C       │ │ D │',
        '╰─────────╯ ╰───╯',
      ],
    )
    expect(drawnLines('flowchart TD\n  A -->|yes| C\n  B -->|no| C', REPLY_COLUMNS)).toEqual([
      '╭───╮  ╭───╮',
      '│ A │  │ B │',
      '╰─┬─╯  ╰─┬─╯',
      '  └┐     │',
      '   │ yes │ no',
      '   ▼     ▼',
      ' ╭─────────╮',
      ' │ C       │',
      ' ╰─────────╯',
    ])
    expect(drawnLines('flowchart TD\n  A --- C\n  B --> C', REPLY_COLUMNS)).toEqual([
      '╭───╮  ╭───╮',
      '│ A │  │ B │',
      '╰─┬─╯  ╰─┬─╯',
      '  └──┐ ┌─┘',
      '     │ ▼',
      '   ╭─┴───╮',
      '   │ C   │',
      '   ╰─────╯',
    ])
  })

  test('a crossing draws the vertical line through, so it differs from a join', () => {
    const source = linesOf('flowchart TD', '  A --> B & C & D', '  E --> C')
    const lines = drawnLines(source, REPLY_COLUMNS)
    expect(lines).toEqual([
      '      ╭───╮  ╭───╮',
      '      │ A │  │ E │',
      '      ╰─┬─╯  ╰─┬─╯',
      '  ┌─────┴┬─────│┐',
      '  │      │     └│─┐',
      '  ▼      ▼      ▼ ▼',
      '╭───╮  ╭───╮  ╭─────╮',
      '│ B │  │ D │  │ C   │',
      '╰───╯  ╰───╯  ╰─────╯',
    ])
    expect(lines.join('\n')).not.toContain('┼')
    expect(drawnLinks(lines)).toEqual(chartLinks(flowchartOf(source)))
  })

  test('a loop into a subgraph draws when the subgraphs keep one order with its box last, and draws only its links', () => {
    const source = linesOf(
      'flowchart TD',
      '  subgraph G0',
      '    N1',
      '    N6',
      '  end',
      '  subgraph G1',
      '    N2',
      '    N4',
      '  end',
      '  N1 --> N7',
      '  N7 --> N1',
      '  N4 --> N1',
      '  N6 --> N2',
    )
    const lines = drawnLines(source, REPLY_COLUMNS)
    expect(lines).toEqual([
      '┌┄ G1 ┄┄┄┐ ┌┄ G0 ┄┄┄┐',
      '┆        ┆ ┆        ┆',
      '┆ ╭────╮ ┆ ┆ ╭────╮ ┆',
      '┆ │ N4 │ ┆ ┆ │ N6 │ ┆',
      '┆ ╰──┬─╯ ┆ ┆ ╰──┬─╯ ┆',
      '┆    └──────────│┐  ┆',
      '┆     ┌─────────┘│  ┆',
      '┆     ▼  ┆ ┆     ▼  ┆',
      '┆ ╭────╮ ┆ ┆ ╭────╮ ┆',
      '┆ │ N2 │ ┆ ┆ │ N1 │◀───────┐',
      '┆ ╰────╯ ┆ ┆ ╰──┬─╯ ┆      │',
      '└┄┄┄┄┄┄┄┄┘ └┄┄┄┄│┄┄┄┘      │',
      '                ▼          │',
      '             ╭────╮        │',
      '             │ N7 │────────┘',
      '             ╰────╯',
    ])
    expect(drawnLinks(lines)).toEqual(chartLinks(flowchartOf(source)))
  })

  test('the label of a loop is cut to 12 columns when the labels must fit', () => {
    const source = MOCK_9_6_LOOP_SOURCE.replace('|fail|', '|fail after the third retry|')
    expect(drawnLines(source, REPLY_COLUMNS)[5]).toBe(
      '│ ◇ Test │───────┘ fail after the third retry',
    )
    expect(drawnLines(source, 40)[5]).toBe('│ ◇ Test │───────┘ fail after …')
  })

  test('a loop of an LR flowchart draws in a channel below', () => {
    expect(
      drawnLines(
        linesOf('flowchart LR', '  A --> B & C & D', '  B & C & D --> E', '  E -->|retry| A'),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '╭───╮      ╭───╮',
      '│ A │──┬──▶│ B │──┐',
      '╰───╯  │   ╰───╯  │',
      '  ▲    │   ╭───╮  │   ╭───╮',
      '  │    ├──▶│ C │──┼──▶│ E │',
      '  │    │   ╰───╯  │   ╰─┬─╯',
      '  │    │   ╭───╮  │     │',
      '  │    └──▶│ D │──┘     │',
      '  │        ╰───╯        │',
      '  │                     │',
      '  └─────────────────────┘',
      '                        retry',
    ])
  })

  test('three loops draw and a fourth names the limit', () => {
    expect(drawFlowchart(flowchartOf(loopsBack(3)), REPLY_COLUMNS).kind).toBe('drawing')
    expect(drawFlowchart(flowchartOf(loopsBack(4)), REPLY_COLUMNS)).toEqual(
      notDrawn('4 loops back, at most 3 draw'),
    )
  })

  test('an edge from a box to itself draws as a loop on the right of the box', () => {
    expect(drawnLines('flowchart TD\n  A --> A', REPLY_COLUMNS)).toEqual([
      '╭───╮',
      '│ A │──┐',
      '│   │◀─┘',
      '╰───╯',
    ])
  })

  test('an edge from a box to itself in an LR flowchart draws as a loop above the box', () => {
    expect(drawnLines('flowchart LR\n  A --> A', REPLY_COLUMNS)).toEqual([
      ' ┌─┐',
      ' │ ▼',
      '╭┴──╮',
      '│ A │',
      '╰───╯',
    ])
  })

  test('a loop on a box keeps its label clear of the next box and of a loop back', () => {
    expect(
      drawnLines(linesOf('flowchart TD', '  A --> B & C', '  B -->|retry| B'), REPLY_COLUMNS),
    ).toEqual([
      '        ╭───╮',
      '        │ A │',
      '        ╰─┬─╯',
      '  ┌───────┴───────┐',
      '  ▼               ▼',
      '╭───╮           ╭───╮',
      '│ B │──┐ retry  │ C │',
      '│   │◀─┘        ╰───╯',
      '╰───╯',
    ])
    expect(
      drawnLines(
        linesOf('flowchart TD', '  A --> B --> C --> D', '  D -->|back up| A', '  C -->|again| C'),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '╭───╮',
      '│ A │◀─────────┐',
      '╰─┬─╯          │',
      '  ▼            │',
      '╭───╮          │',
      '│ B │          │',
      '╰─┬─╯          │',
      '  ▼            │',
      '╭───╮          │',
      '│ C │──┐ again │',
      '│   │◀─┘       │',
      '╰─┬─╯          │',
      '  ▼            │',
      '╭───╮          │',
      '│ D │──────────┘ back up',
      '╰───╯',
    ])
  })

  test('a loop on a box adds no loop back, so three loops back still draw', () => {
    const source = linesOf(loopsBack(3), '  N1 --> N1', '  N5 --> N5')
    expect(drawFlowchart(flowchartOf(source), REPLY_COLUMNS).kind).toBe('drawing')
  })

  for (const [name, source, reason] of [
    [
      'loops at two boxes of one level',
      'flowchart TD\n  A --> B\n  A --> C\n  B --> A\n  C --> A',
      'loops at 2 boxes of one level do not draw yet',
    ],
    ['a flowchart with no boxes', 'flowchart TD', 'the flowchart has no boxes'],
    [
      'a crossing that would show a link the source does not have',
      linesOf(
        'flowchart TD',
        '  N1 --> N3',
        '  N1 --> N7',
        '  N2 --> N5',
        '  N2 --> N6',
        '  N3 --> N6',
        '  N4 --> N6',
        '  N5 --> N6',
        '  N5 --> N7',
      ),
      'its lines overlap',
    ],
  ] as const) {
    test(`${name} is refused by name`, () => {
      expect(drawFlowchart(flowchartOf(source), REPLY_COLUMNS)).toEqual(notDrawn(reason))
    })
  }

  test('a tab and a bidi control in a label do not move a border', () => {
    expect(drawnLines('flowchart LR\n  A[Tab\there] --> B[Bidi\u202Ex]', REPLY_COLUMNS)).toEqual([
      '╭──────────╮   ╭───────╮',
      '│ Tab here │──▶│ Bidix │',
      '╰──────────╯   ╰───────╯',
    ])
  })

  for (const [name, source] of [
    [
      'a chain of 40 with 21 edges into its last box, LR',
      linesOf(...chain(40, 'LR'), ...numbered('  N', 21).map((node) => `${node} --> N40`)),
    ],
    [
      'a chain of 40 with 21 edges that cross it, LR',
      linesOf(
        ...chain(40, 'LR'),
        ...numbered('  N', 21).map((node, index) => `${node} --> N${String(40 - index)}`),
      ),
    ],
    [
      'a chain of 40 with 21 edges into its last box, TD',
      linesOf(...chain(40), ...numbered('  N', 21).map((node) => `${node} --> N40`)),
    ],
  ] as const) {
    test(`${name} lays out within the step budget`, () => {
      const chart = flowchartOf(source)
      expect([chart.nodes.length, chart.edges.length]).toEqual([40, 60])
      const meter: LayoutMeter = { steps: 0 }
      expect(drawFlowchart(chart, REPLY_COLUMNS, meter).kind).toBe('refused')
      expect(meter.steps).toBeGreaterThan(0)
      expect(meter.steps).toBeLessThan(LAYOUT_STEP_BUDGET)
    })
  }
})

describe('sequence drawings', () => {
  test('the source of mock 9.7 draws the mock at 78 columns, with the lifeline drawn through where the reply crosses it', () => {
    expect(drawnSequence(MOCK_9_7_SOURCE, REPLY_COLUMNS)).toEqual(MOCK_9_7_DRAWING)
  })

  test('the source of mock 9.7 alt draws numbered messages and the alt rows at 78 columns', () => {
    expect(drawnSequence(MOCK_9_7_ALT_SOURCE, REPLY_COLUMNS)).toEqual(MOCK_9_7_ALT_DRAWING)
  })

  test('labels wrap to fit the width in at most 3 lines, the gaps narrow below the roomy width, and a drawing still too wide names its width', () => {
    expect(drawnSequence(MOCK_9_7_SOURCE, 53).slice(9, 15)).toEqual([
      '   │                │                   │──┐ cache by',
      '   │                │                   │◀─┘ width',
      '   │                │            ┌──────┴──────┐',
      '   │                │            │ layout once │',
      '   │                │            │ per width   │',
      '   │                │            └──────┬──────┘',
    ])
    expect(drawnSequence(MOCK_9_7_SOURCE, MOCK_9_7_ROOMY_COLUMNS)).toEqual([
      '╭─────╮        ╭────────╮        ╭────────────╮',
      '│ You │        │ Claude │        │ reply-view │',
      '╰──┬──╯        ╰────┬───╯        ╰──────┬─────╯',
      '   │    prompt      │                   │',
      '   │───────────────▶│                   │',
      '   │                │      reply        │',
      '   │                │      text         │',
      '   │                │──────────────────▶│',
      '   │     drawn      │                   │',
      '   │     reply      │                   │',
      '   │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│',
      '   │                │                   │──┐ cache',
      '   │                │                   │  │ by',
      '   │                │                   │◀─┘ width',
      '   │                │             ┌─────┴────┐',
      '   │                │             │ layout   │',
      '   │                │             │ once per │',
      '   │                │             │ width    │',
      '   │                │             └─────┬────┘',
      '╭──┴──╮        ╭────┴───╮        ╭──────┴─────╮',
      '│ You │        │ Claude │        │ reply-view │',
      '╰─────╯        ╰────────╯        ╰────────────╯',
    ])
    expect(drawnSequence(MOCK_9_7_SOURCE, MOCK_9_7_NARROWEST_COLUMNS).slice(0, 5)).toEqual([
      '╭─────╮ ╭────────╮ ╭────────────╮',
      '│ You │ │ Claude │ │ reply-view │',
      '╰──┬──╯ ╰────┬───╯ ╰──────┬─────╯',
      '   │ prompt  │            │',
      '   │────────▶│            │',
    ])
    expect(drawSequence(sequenceOf(MOCK_9_7_SOURCE), MOCK_9_7_NARROWEST_COLUMNS - 1)).toEqual(
      notDrawn(
        `it takes ${String(MOCK_9_7_NARROWEST_COLUMNS)} columns, the screen has 35. Widen the window or shorten the labels`,
      ),
    )
  })

  test('each stroke and head, notes on each side and over two, a dashed loop and nested blocks', () => {
    expect(
      drawnSequence(
        linesOf(
          'sequenceDiagram',
          '  participant A as Alice',
          '  participant B as Bob',
          '  actor C as Carol',
          '  loop every minute',
          '    A-xC: ping',
          '    alt fine',
          '      C--)A: pong',
          '    else down',
          '      Note left of A: retry',
          '      Note right of C: wake up',
          '    end',
          '  end',
          '  Note over A,C: all three hear it',
          '  B-->B: think it over',
          '  A->B: plain',
          '  B--xA: lost',
          '  A-)B: async',
        ),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '      ╭───────╮        ╭─────╮           ╭───────╮',
      '      │ Alice │        │ Bob │           │ Carol │',
      '      ╰───┬───╯        ╰──┬──╯           ╰───┬───╯',
      '┄┄ loop: every minute ┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄',
      '          │     ping      │                  │',
      '          │───────────────│─────────────────×│',
      '  ┄┄ alt: fine ┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄',
      '          │     pong      │                  │',
      '          │◁╌╌╌╌╌╌╌╌╌╌╌╌╌╌│╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│',
      '  ┄┄ else: down ┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄',
      '┌───────┐ │               │                  │',
      '│ retry │ │               │                  │',
      '└───────┘ │               │                  │',
      '          │               │                  │ ┌─────────┐',
      '          │               │                  │ │ wake up │',
      '          │               │                  │ └─────────┘',
      '  ┄┄ end ┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄',
      '┄┄ end ┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄',
      '        ┌─┴───────────────┴──────────────────┴─┐',
      '        │          all three hear it           │',
      '        └─┬───────────────┬──────────────────┬─┘',
      '          │               │╌╌┐ think it over │',
      '          │               │╌╌┘               │',
      '          │    plain      │                  │',
      '          │───────────────│                  │',
      '          │     lost      │                  │',
      '          │×╌╌╌╌╌╌╌╌╌╌╌╌╌╌│                  │',
      '          │    async      │                  │',
      '          │──────────────▷│                  │',
      '      ╭───┴───╮        ╭──┴──╮           ╭───┴───╮',
      '      │ Alice │        │ Bob │           │ Carol │',
      '      ╰───────╯        ╰─────╯           ╰───────╯',
    ])
  })

  test('par, opt, critical, break and rect rows name their word and label, and an empty section keeps its rows', () => {
    expect(
      drawnSequence(
        linesOf(
          'sequenceDiagram',
          '  par to Bo',
          '    A->>B: one',
          '  and to Cy',
          '    A->>C: two',
          '  end',
          '  opt',
          '  end',
          '  critical lock',
          '    break full',
          '      B->>A: stop',
          '    end',
          '  end',
          '  rect rgb(1, 2, 3)',
          '    C->>A: tint',
          '  end',
        ),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '╭───╮        ╭───╮        ╭───╮',
      '│ A │        │ B │        │ C │',
      '╰─┬─╯        ╰─┬─╯        ╰─┬─╯',
      '┄┄ par: to Bo ┄┼┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄',
      '  │    one     │            │',
      '  │───────────▶│            │',
      '┄┄ and: to Cy ┄┼┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄',
      '  │    two     │            │',
      '  │────────────│───────────▶│',
      '┄┄ end ┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄',
      '┄┄ opt ┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄',
      '┄┄ end ┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄',
      '┄┄ critical: lock ┄┄┄┄┄┄┄┄┄┄┼┄┄',
      '  ┄┄ break: full ┄┄┄┄┄┄┄┄┄┄┄┼',
      '  │   stop     │            │',
      '  │◀───────────│            │',
      '  ┄┄ end ┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┼',
      '┄┄ end ┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄',
      '┄┄ rect: rgb(1, 2, 3) ┄┄┄┄┄┄┼┄┄',
      '  │   tint     │            │',
      '  │◀───────────│────────────│',
      '┄┄ end ┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄',
      '╭─┴─╮        ╭─┴─╮        ╭─┴─╮',
      '│ A │        │ B │        │ C │',
      '╰───╯        ╰───╯        ╰───╯',
    ])
  })

  test('an empty block at the end of an alt branch draws in that branch, before the else row', () => {
    expect(
      drawnSequence(
        linesOf(
          'sequenceDiagram',
          'A->>B: a',
          'alt first',
          'loop inner',
          'end',
          'else second',
          'B->>A: b',
          'end',
        ),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '╭───╮        ╭───╮',
      '│ A │        │ B │',
      '╰─┬─╯        ╰─┬─╯',
      '  │     a      │',
      '  │───────────▶│',
      '┄┄ alt: first ┄┼┄┄┄┄┄',
      '  ┄┄ loop: inner ┄┄',
      '  ┄┄ end ┄┄┄┄┄┄┼┄┄┄',
      '┄┄ else: second ┄┄┄┄┄',
      '  │     b      │',
      '  │◀───────────│',
      '┄┄ end ┄┄┄┄┄┄┄┄┼┄┄┄┄┄',
    ])
  })

  test('an empty block at the end of a par branch draws in that branch, before the and row', () => {
    expect(
      drawnSequence(
        linesOf('sequenceDiagram', 'par one', 'opt o', 'end', 'and two', 'A->>B: y', 'end'),
        REPLY_COLUMNS,
      ),
    ).toEqual([
      '╭───╮        ╭───╮',
      '│ A │        │ B │',
      '╰─┬─╯        ╰─┬─╯',
      '┄┄ par: one ┄┄┄┼┄┄',
      '  ┄┄ opt: o ┄┄┄┼',
      '  ┄┄ end ┄┄┄┄┄┄┼',
      '┄┄ and: two ┄┄┄┼┄┄',
      '  │     y      │',
      '  │───────────▶│',
      '┄┄ end ┄┄┄┄┄┄┄┄┼┄┄',
    ])
  })

  test('a block label too wide for the screen is cut with an ellipsis', () => {
    expect(
      drawnSequence(
        linesOf(
          'sequenceDiagram',
          '  loop while the cache holds no drawing for this width',
          '    A->>B: hi',
          '  end',
        ),
        30,
      ),
    ).toEqual([
      '╭───╮        ╭───╮',
      '│ A │        │ B │',
      '╰─┬─╯        ╰─┬─╯',
      '┄┄ loop: while the cache h… ┄┄',
      '  │    hi      │',
      '  │───────────▶│',
      '┄┄ end ┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄',
    ])
  })

  test('CJK and emoji labels keep every lifeline in its column', () => {
    const lines = drawnSequence(
      linesOf(
        'sequenceDiagram',
        '  participant T as 表格对齐',
        `  participant A as ${TECHIE} Ana`,
        '  T->>A: 日本語のテスト',
        `  A-->>T: ${AUSTRIA} Bo ${KEYCAP_ONE}`,
        `  Note over A: ${WARNING} 表格`,
        '  A->>A: tab\there',
      ),
      REPLY_COLUMNS,
    )
    expect(lines).toEqual([
      '╭──────────╮        ╭────────╮',
      `│ 表格对齐 │        │ ${TECHIE} Ana │`,
      '╰─────┬────╯        ╰────┬───╯',
      '      │ 日本語のテスト   │',
      '      │─────────────────▶│',
      `      │    ${AUSTRIA} Bo ${KEYCAP_ONE}      │`,
      '      │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│',
      '      │             ┌────┴────┐',
      `      │             │ ${WARNING} 表格 │`,
      '      │             └────┬────┘',
      '      │                  │──┐ tab here',
      '      │                  │◀─┘',
    ])
    expect(
      lifelineColumns(lines.slice(2)).map((found) => [6, 25].filter((col) => found.includes(col))),
    ).toEqual([...Array<number[]>(6).fill([6, 25]), [6], ...Array<number[]>(3).fill([6, 25])])
  })

  test('120 drawn rows with the participants at the bottom draw and 122 rows name the limit of 120', () => {
    const source = (count: number) =>
      linesOf('sequenceDiagram', ...Array<string>(count).fill('  A->>B: ask'))
    expect(drawnSequence(source(57), REPLY_COLUMNS)).toHaveLength(120)
    expect(drawSequence(sequenceOf(source(58)), REPLY_COLUMNS)).toEqual(
      notDrawn('122 rows, at most 120 draw'),
    )
  })

  test('a diagram with no participants and a message that names none are refused by name', () => {
    expect(drawSequence(sequenceOf('sequenceDiagram'), REPLY_COLUMNS)).toEqual(
      notDrawn('the sequence diagram has no participants'),
    )
    const diagram = sequenceOf(linesOf('sequenceDiagram', '  A->>B: hi'))
    const unnamed: SequenceDiagram = {
      ...diagram,
      participants: diagram.participants.filter((participant) => participant.id === 'A'),
    }
    expect(drawSequence(unnamed, REPLY_COLUMNS)).toEqual(notDrawn('a message names no participant'))
  })

  test('the message reader tells a reply that crosses a lifeline from a reply that starts there', () => {
    expect(drawnMessages(MOCK_9_7_DRAWING)).toEqual(['0>1', '1>2', '2>0', '2>2'])
    const shorter = MOCK_9_7_DRAWING.map((line, row) =>
      row === 8 ? `   │◀${'╌'.repeat(15)}│                   │` : line,
    )
    expect(drawnMessages(shorter)).toEqual(['0>1', '1>2', '1>0', '2>2'])
  })

  for (const [count, width, reason] of [
    [
      12,
      REPLY_COLUMNS,
      'it takes 355 columns, the screen has 78. Widen the window or shorten the labels',
    ],
    [2, 60, '246 rows, at most 120 draw'],
  ] as const) {
    test(`${String(count)} participants and 60 long messages lay out within the step budget at ${String(width)} columns`, () => {
      const people = numbered('P', count)
      const diagram = sequenceOf(
        linesOf(
          'sequenceDiagram',
          ...people.map((person) => `  participant ${person}`),
          ...Array.from(
            { length: 60 },
            (_, index) =>
              `  ${people[index % count] ?? 'P1'}->>${people[(index * 5 + 7) % count] ?? 'P2'}: ${'word '.repeat(20)}${String(index)}`,
          ),
        ),
      )
      const meter: LayoutMeter = { steps: 0 }
      expect(drawSequence(diagram, width, meter)).toEqual(notDrawn(reason))
      expect(meter.steps).toBeGreaterThan(0)
      expect(meter.steps).toBeLessThan(SEQUENCE_STEP_BUDGET)
    })
  }
})

describe('a folded reply around its diagrams', () => {
  for (const surface of SURFACES) {
    const width = replyWidth(surface, FOLD_COLUMNS)

    viewTest(
      `a reply with a state, a class and an ER diagram folds after the whole class diagram on ${surface}`,
      async (_world, $) => {
        const states = diagramLines(FOLD_STATES, surface)
        const classes = diagramLines(FOLD_CLASSES, surface)
        const orders = diagramLines(FOLD_ORDERS, surface)
        const text = mermaidReply('Three diagrams:', FOLD_STATES, FOLD_CLASSES, FOLD_ORDERS)
        const ui = await mountReply($, reply(text), surface, FOLD_COLUMNS)
        const folded = await uncolouredSketchOf(ui, FOLD_COLUMNS)
        expect(folded.slice(0, -1)).toEqual(
          onSurface(surface, [
            'Three diagrams:',
            '',
            ...diagramTitleLines(width, 'state'),
            ...states,
            '',
            ...diagramTitleLines(width, 'class'),
            ...classes,
          ]),
        )
        expect(folded.at(-1)).toContain(`~▸ ${String(2 + orders.length)} more lines~`)
        await ui.unmount()
      },
    )

    viewTest(
      `a diagram taller than the preview shows its first rows and the fold row names its kind and its remaining rows on ${surface}`,
      async (world, $) => {
        const pings = diagramLines(PINGS, surface)
        const shownRows = 30 - 3
        const text = mermaidReply('Here are the pings:', PINGS)
        const ui = await mountReply($, reply(text), surface, FOLD_COLUMNS)
        const folded = await uncolouredSketchOf(ui, FOLD_COLUMNS)
        expect(folded.slice(0, -1)).toEqual(
          onSurface(surface, [
            'Here are the pings:',
            '',
            ...diagramTitleLines(width, 'sequence'),
            ...pings.slice(0, shownRows),
          ]),
        )
        expect(folded.at(-1)).toContain(
          `~▸ sequence diagram, ${String(pings.length - shownRows)} more rows~`,
        )
        await ui.press({ key: 'block-1-drawing' })
        expect(world.copies).toEqual([pings.join('\n')])
        await ui.unmount()
      },
    )

    viewTest(
      `a cut diagram with prose after it names its remaining rows, then the lines after it on ${surface}`,
      async (_world, $) => {
        const pings = diagramLines(PINGS, surface)
        const text = `${mermaidReply('Here are the pings:', PINGS)}\n\nAfter 1\nAfter 2`
        const ui = await mountReply($, reply(text), surface, FOLD_COLUMNS)
        const lines = await uncolouredSketchOf(ui, FOLD_COLUMNS)
        expect(lines.find((line) => line.includes('▸'))).toContain(
          `~▸ sequence diagram, ${String(pings.length - 27)} more rows, then 3 more lines~`,
        )
        await ui.unmount()
      },
    )
  }

  viewTest('a tall flowchart names itself flowchart in the fold row', async (_world, $) => {
    const chain = diagramLines(CHAIN, 'terminal')
    const ui = await mountReply(
      $,
      reply(mermaidReply('Here is the chain:', CHAIN)),
      'terminal',
      FOLD_COLUMNS,
    )
    expect((await uncolouredSketchOf(ui, FOLD_COLUMNS)).at(-1)).toContain(
      `~▸ flowchart, ${String(chain.length - 27)} more rows~`,
    )
    await ui.unmount()
  })

  for (const [leadCount, shownRows] of [
    [30 - 2 - DIAGRAM_ROWS_IN_PREVIEW_AT_LEAST, DIAGRAM_ROWS_IN_PREVIEW_AT_LEAST],
    [30 - 1 - DIAGRAM_ROWS_IN_PREVIEW_AT_LEAST, 0],
    [28, 0],
  ] as const) {
    viewTest(
      `after ${String(leadCount)} lines a diagram too tall to show whole shows ${String(shownRows)} of its rows and never its title alone`,
      async (_world, $) => {
        const pings = diagramLines(PINGS, 'terminal')
        const lead = leadLines(leadCount)
        const ui = await mountReply(
          $,
          reply(mermaidReply(lead.join('\n'), PINGS)),
          'terminal',
          FOLD_COLUMNS,
        )
        const folded = await uncolouredSketchOf(ui, FOLD_COLUMNS)
        const width = replyWidth('terminal', FOLD_COLUMNS)
        const diagram =
          shownRows === 0
            ? []
            : ['', ...diagramTitleLines(width, 'sequence'), ...pings.slice(0, shownRows)]
        expect(folded.slice(0, -1)).toEqual(onSurface('terminal', [...lead, ...diagram]))
        expect(folded.at(-1)).toContain(
          shownRows === 0
            ? `~▸ ${String(2 + pings.length)} more lines~`
            : `~▸ sequence diagram, ${String(pings.length - shownRows)} more rows~`,
        )
        await ui.unmount()
      },
    )
  }
})

describe('diagram blocks', () => {
  for (const surface of SURFACES) {
    for (const columns of DIAGRAM_COLUMNS) {
      viewTest(
        `a flowchart that fits draws its title, its drawing, copy and copy drawing on ${surface} at ${String(columns)} columns`,
        async (world, $) => {
          const width = replyWidth(surface, columns)
          const drawing = drawnLines(MOCK_9_6_SOURCE, width)
          const ui = await mountReply(
            $,
            reply(mermaidReply('The view decides per block:', MOCK_9_6_SOURCE)),
            surface,
            columns,
          )
          expect(await uncolouredSketchOf(ui, columns)).toEqual(
            onSurface(surface, [
              'The view decides per block:',
              '',
              ...diagramTitleLines(width),
              ...drawing.map((line) => line.trimEnd()),
            ]),
          )
          const code = await ui.find({ type: 'Code' })
          expect(code?.props.source).toBe(surface === 'desktop' ? drawing.join('\n') : undefined)
          expect(code?.props.language).toBeUndefined()
          await ui.press({ key: 'block-1-copy' })
          await ui.press({ key: 'block-1-drawing' })
          expect(world.copies).toEqual([MOCK_9_6_SOURCE, drawing.join('\n')])
          expect(world.toasts).toEqual([
            { lines: ['✓ Copied the flowchart source', '5 lines'], timeoutMs: 6000 },
            {
              lines: ['✓ Copied the flowchart drawing', `${String(drawing.length)} lines`],
              timeoutMs: 6000,
            },
          ])
          await ui.unmount()
        },
      )

      viewTest(
        `a block that does not draw keeps the fence of today under a dim note with the reason on ${surface} at ${String(columns)} columns`,
        async (world, $) => {
          const width = replyWidth(surface, columns)
          const ui = await mountReply(
            $,
            reply(mermaidReply('Here is the flow:', MOCK_9_8_SOURCE, GANTT_SOURCE, '')),
            surface,
            columns,
          )
          expect(await sketchOf(ui, columns)).toEqual(
            onSurface(surface, [
              'Here is the flow:',
              '',
              ...todaysFence(MOCK_9_8_SOURCE, width, 'diagram not drawn: line 3 does not parse.'),
              '',
              ...todaysFence(
                GANTT_SOURCE,
                width,
                'diagram not drawn: the gantt diagram has no tasks.',
              ),
              '',
              ...todaysFence('', width, 'diagram not drawn: the block is empty.'),
            ]),
          )
          expect(await ui.find({ key: 'block-2-drawing' })).toBeUndefined()
          await ui.press({ key: 'block-2-copy' })
          expect(world.copies).toEqual([GANTT_SOURCE])
          expect(world.toasts).toEqual([
            { lines: ['✓ Copied the mermaid block', '3 lines'], timeoutMs: 6000 },
          ])
          await ui.unmount()
        },
      )

      viewTest(
        `when the fold ends inside a diagram the reply draws whole with no fold row on ${surface} at ${String(columns)} columns`,
        async (_world, $) => {
          const width = replyWidth(surface, columns)
          const drawing = drawnLines(MOCK_9_5_SOURCE, width)
          const lead = Array.from({ length: 26 }, (_, index) => `Line ${String(index + 1)}`)
          const ui = await mountReply(
            $,
            reply(mermaidReply(lead.join('\n'), MOCK_9_5_SOURCE)),
            surface,
            columns,
          )
          expect(await uncolouredSketchOf(ui, columns)).toEqual(
            onSurface(surface, [
              ...lead,
              '',
              ...diagramTitleLines(width),
              ...drawing.map((line) => line.trimEnd()),
            ]),
          )
          expect(await ui.find({ key: 'fold' })).toBeUndefined()
          await ui.unmount()
        },
      )

      viewTest(
        `when the fold ends inside a diagram the preview ends after the whole diagram and counts the lines after it on ${surface} at ${String(columns)} columns`,
        async (world, $) => {
          const width = replyWidth(surface, columns)
          const drawing = drawnLines(MOCK_9_5_SOURCE, width)
          const lead = Array.from({ length: 26 }, (_, index) => `Line ${String(index + 1)}`)
          const text = `${mermaidReply(lead.join('\n'), MOCK_9_5_SOURCE)}\n\nAfter 1\nAfter 2`
          const ui = await mountReply($, reply(text), surface, columns)
          const folded = await uncolouredSketchOf(ui, columns)
          const count = folded.findIndex((line) => line.includes('▸'))
          expect(folded.slice(0, count)).toEqual(
            onSurface(surface, [
              ...lead,
              '',
              ...diagramTitleLines(width),
              ...drawing.map((line) => line.trimEnd()),
            ]),
          )
          expect(folded[count]).toContain('~▸ 3 more lines~')
          await ui.press({ key: 'block-1-drawing' })
          await ui.press({ key: 'copy-reply' })
          expect(world.copies).toEqual([drawing.join('\n'), text])
          await ui.press({ key: 'fold' })
          const opened = await uncolouredSketchOf(ui, columns)
          const after = opened.findIndex((line) => line.endsWith('After 2'))
          expect(opened.slice(after - 1, after + 1)).toEqual(
            onSurface(surface, ['', 'After 1', 'After 2']).slice(-2),
          )
          await ui.unmount()
        },
      )
    }

    diagramTest(
      `with the diagrams setting off every mermaid block draws as today on ${surface}`,
      { diagrams: 'off' },
      async (_world, $) => {
        const width = replyWidth(surface, COLUMNS)
        const ui = await mountReply(
          $,
          reply(mermaidReply('Two diagrams:', MOCK_9_6_SOURCE, SEQUENCE_SOURCE)),
          surface,
        )
        expect(await sketchOf(ui)).toEqual(
          onSurface(surface, [
            'Two diagrams:',
            '',
            ...todaysFence(MOCK_9_6_SOURCE, width),
            '',
            ...todaysFence(SEQUENCE_SOURCE, width),
          ]),
        )
        expect(await ui.find({ key: 'block-1-drawing' })).toBeUndefined()
        await ui.unmount()
      },
    )

    diagramTest(
      `with the diagrams setting on the same reply draws its flowchart and its sequence diagram on ${surface}`,
      { diagrams: 'on' },
      async (_world, $) => {
        const width = replyWidth(surface, COLUMNS)
        const ui = await mountReply(
          $,
          reply(mermaidReply('Two diagrams:', MOCK_9_6_SOURCE, SEQUENCE_SOURCE)),
          surface,
        )
        expect(await uncolouredSketchOf(ui)).toEqual(
          onSurface(surface, [
            'Two diagrams:',
            '',
            ...diagramTitleLines(width),
            ...drawnLines(MOCK_9_6_SOURCE, width),
            '',
            ...diagramTitleLines(width, 'sequence'),
            '╭─────╮        ╭────────╮',
            '│ You │        │ Claude │',
            '╰──┬──╯        ╰────┬───╯',
            '   │    prompt      │',
            '   │───────────────▶│',
            '   │     reply      │',
            '   │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│',
          ]),
        )
        await ui.unmount()
      },
    )

    viewTest(
      `the source of mock 9.7 draws its title, its drawing, copy and copy drawing on ${surface}`,
      async (world, $) => {
        const width = replyWidth(surface, COLUMNS)
        const ui = await mountReply(
          $,
          reply(mermaidReply('The reply takes three steps:', MOCK_9_7_SOURCE)),
          surface,
        )
        expect(await uncolouredSketchOf(ui)).toEqual(
          onSurface(surface, [
            'The reply takes three steps:',
            '',
            ...diagramTitleLines(width, 'sequence'),
            ...MOCK_9_7_DRAWING,
          ]),
        )
        expect((await ui.find({ type: 'Code' }))?.props.source).toBe(
          surface === 'desktop' ? MOCK_9_7_DRAWING.join('\n') : undefined,
        )
        await ui.press({ key: 'block-1-copy' })
        await ui.press({ key: 'block-1-drawing' })
        expect(world.copies).toEqual([MOCK_9_7_SOURCE, MOCK_9_7_DRAWING.join('\n')])
        expect(world.toasts).toEqual([
          { lines: ['✓ Copied the sequence source', '6 lines'], timeoutMs: 6000 },
          { lines: ['✓ Copied the sequence drawing', '17 lines'], timeoutMs: 6000 },
        ])
        await ui.unmount()
      },
    )
  }

  viewTest(
    'the title line of a drawn sequence diagram at 80 columns is the line of mock 9.7',
    async (_world, $) => {
      const ui = await mountReply(
        $,
        reply(mermaidReply('The reply takes three steps:', MOCK_9_7_ALT_SOURCE)),
      )
      const title = (await sketchOf(ui))[2] ?? ''
      expect(title.replace(/[~^*]/g, '')).toBe(
        `  ${titledRule('mermaid · sequence', 76 - DIAGRAM_BUTTONS.length)}  ${DIAGRAM_BUTTONS}`,
      )
      await ui.unmount()
    },
  )

  viewTest(
    'a sequence diagram too wide for 40 columns draws whole as its source under the width note, as in mock 9.9',
    async (_world, $) => {
      const ui = await mountReply(
        $,
        reply(mermaidReply('The reply takes three steps:', MOCK_9_9_WIDE_SOURCE)),
        'terminal',
        40,
      )
      expect(await sketchOf(ui, 40)).toEqual([
        '● The reply takes three steps:',
        '',
        `  ${refusedHead(38)}`,
        `  ${' '.repeat(30)}[ copy ]`,
        '  ~diagram not drawn: it takes 59 columns, the screen has 38. Widen the window or shorten the labels.~',
        ...MOCK_9_9_WIDE_SOURCE.split('\n').map((line) => `  ${line}`),
      ])
      expect(await ui.find({ key: 'block-1-drawing' })).toBeUndefined()
      await ui.unmount()
    },
  )

  viewTest(
    'the title line of a drawn flowchart at 80 columns is the line of mock 9.5',
    async (_world, $) => {
      const ui = await mountReply($, reply(mermaidReply('This is how:', MOCK_9_5_SOURCE)))
      const title = (await sketchOf(ui))[2] ?? ''
      expect(title.replace(/[~^*]/g, '')).toBe(
        `  ${titledRule('mermaid · flowchart', 76 - DIAGRAM_BUTTONS.length)}  ${DIAGRAM_BUTTONS}`,
      )
      await ui.unmount()
    },
  )

  viewTest(
    'a flowchart too wide for the screen draws whole as its source, never in part',
    async (_world, $) => {
      const ui = await mountReply($, reply(mermaidReply('Wide:', WIDE_SOURCE)), 'terminal', 40)
      expect(await sketchOf(ui, 40)).toEqual([
        '● Wide:',
        '',
        `  ${refusedHead(38)}`,
        `  ${' '.repeat(30)}[ copy ]`,
        '  ~diagram not drawn: it takes 59 columns, the screen has 38. Widen the window or shorten the labels.~',
        '  flowchart TD',
        '    A[Start] --> B[Alpha box] & C[Bravo box] & D[Charlie box] & E[Delta box]',
      ])
      await ui.unmount()
    },
  )

  viewTest(
    'at 40 columns the buttons of a drawn flowchart stand under its title line, as in mock 9.9',
    async (_world, $) => {
      const ui = await mountReply(
        $,
        reply(mermaidReply('The view decides per block:', MOCK_9_6_SOURCE)),
        'terminal',
        40,
      )
      expect((await uncolouredSketchOf(ui, 40)).slice(2, 5)).toEqual([
        `  ${uncolouredHead('flowchart', 38)}`,
        `  ${' '.repeat(38 - DIAGRAM_BUTTONS.length)}${DIAGRAM_BUTTONS}`,
        `  ${drawnLines(MOCK_9_6_SOURCE, 38)[0] ?? ''}`,
      ])
      await ui.unmount()
    },
  )

  test('a drawing is kept for its source, width and surface, and the least recent of 33 is dropped', () => {
    const source = linesOf('flowchart TD', '  Keep[Kept drawing] --> Next[Next box]')
    const first = diagramOf(source, 78, 'terminal')
    expect(first.kind).toBe('drawing')
    expect(diagramOf(source, 78, 'terminal')).toBe(first)
    expect(diagramOf(source, 76, 'terminal')).not.toBe(first)
    expect(diagramOf(source, 78, 'desktop')).not.toBe(first)
    expect(diagramOf(source, 78, 'desktop')).toEqual(first)
    const others = Array.from({ length: 31 }, (_, index) =>
      linesOf('flowchart TD', `  K${String(index)}[Other ${String(index)}] --> Next[Next box]`),
    )
    expect(diagramOf(source, 78, 'terminal')).toBe(first)
    for (const other of others) diagramOf(other, 78, 'terminal')
    expect(diagramOf(source, 78, 'terminal')).toBe(first)
    for (const other of [...others, linesOf('flowchart TD', '  X --> Y')]) {
      diagramOf(other, 78, 'desktop')
    }
    expect(diagramOf(source, 78, 'terminal')).not.toBe(first)
  })

  for (const surface of SURFACES) {
    viewTest(
      `a mermaid block that is still open draws as the fence of today with no note on ${surface}`,
      async (_world, $) => {
        const width = replyWidth(surface, COLUMNS)
        for (const partial of PARTIAL_SOURCES) {
          const ui = await mountReply($, reply(openMermaidReply(partial)), surface)
          expect(await sketchOf(ui)).toEqual(
            onSurface(surface, ['Here is the flow:', '', ...todaysFence(partial, width)]),
          )
          await ui.unmount()
        }
      },
    )
  }

  test('a mermaid block that is still open takes no place among the kept drawings', () => {
    const held = linesOf('flowchart TD', '  Held[Held drawing] --> Next[Next box]')
    const fill = (name: string) => {
      for (let index = 0; index < 31; index += 1) {
        diagramOf(
          linesOf('flowchart TD', `  ${name}${String(index)}[Filler] --> Next[Next box]`),
          78,
          'terminal',
        )
      }
    }
    const first = diagramOf(held, 78, 'terminal')
    fill('F')
    for (const partial of UNSEEN_PARTIAL_SOURCES) laidOut(openMermaidReply(partial))
    expect(diagramOf(held, 78, 'terminal')).toBe(first)
    fill('G')
    laidOut(mermaidReply('Closed:', linesOf('flowchart TD', '  Closed[Closed] --> Next[Next box]')))
    expect(diagramOf(held, 78, 'terminal')).not.toBe(first)
  })

  viewTest(
    'at 20 columns each diagram button stands on its own line and no title line is wider than the reply',
    async (_world, $) => {
      const ui = await mountReply($, reply(mermaidReply('Tiny:', TINY_SOURCE)), 'terminal', 20)
      const drawn = await uncolouredSketchOf(ui, 20)
      expect(drawn.slice(0, 5)).toEqual([
        '● Tiny:',
        '',
        '  ~── ~*mermaid*~ · flow…~',
        `  ${' '.repeat(10)}[ copy ]`,
        `  ${' '.repeat(2)}[ copy drawing ]`,
      ])
      expect(drawn.slice(5)).toEqual(
        drawnLines(TINY_SOURCE, 18).map((line) => `  ${line}`.trimEnd()),
      )
      expect(drawn.filter((line) => cellsIn(line.replace(/[~*]/g, '')) > 20)).toEqual([])
      await ui.unmount()
    },
  )

  viewTest('at 20 columns the fold counts the three title rows of a diagram', async (_world, $) => {
    const lead = Array.from({ length: 26 }, (_, index) => `Line ${String(index + 1)}`)
    const ui = await mountReply(
      $,
      reply(`${mermaidReply(lead.join('\n'), TINY_SOURCE)}\n\nAfter`),
      'terminal',
      20,
    )
    const drawing = drawnLines(TINY_SOURCE, 18)
    const folded = await uncolouredSketchOf(ui, 20)
    expect(folded.slice(-6 - drawing.length)).toEqual([
      '  ~── ~*mermaid*~ · flow…~',
      `  ${' '.repeat(10)}[ copy ]`,
      `  ${' '.repeat(2)}[ copy drawing ]`,
      ...drawing.map((line) => `  ${line}`.trimEnd()),
      '  ~▸ 2 more lines~',
      `  ${' '.repeat(10)}[ more ]`,
      `  ${' '.repeat(4)}[ copy reply ]`,
    ])
    expect(folded).toHaveLength(26 + 1 + 3 + drawing.length + 3)
    await ui.unmount()
  })

  for (const surface of SURFACES) {
    viewTest(
      `a diagram button wider than a reply of 12 columns cuts its label to fit and still copies on ${surface}`,
      async (world, $) => {
        const columns = screenColumns(surface, 12)
        const drawing = drawnLines(TINY_SOURCE, 12)
        const ui = await mountReply($, reply(mermaidReply('Tiny:', TINY_SOURCE)), surface, columns)
        const drawn = await uncolouredSketchOf(ui, columns)
        expect(drawn.slice(3, 5)).toEqual(
          onSurface(surface, ['', '    [ copy ]', '[ copy dr… ]']).slice(1),
        )
        expect(drawn.slice(5)).toEqual(
          onSurface(surface, ['', ...drawing])
            .slice(1)
            .map((line) => line.trimEnd()),
        )
        expect(buttonLines(drawn).filter((line) => plainWidth(line) > columns)).toEqual([])
        await ui.press({ key: 'block-1-drawing' })
        expect(world.copies).toEqual([drawing.join('\n')])
        await ui.unmount()
      },
    )
  }
})
