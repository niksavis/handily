import type { ConfigRow, ConfigValue } from 'claude-code'
import { describe, expect, test, type Engine } from 'claude-code/testing'
import { displayWidth, graphemesOf } from './hooks/width'
import { pressFold, type FoldPort } from './hooks/fold-press'
import { expectEngineRow, expectNoEngineRow } from './fixtures/engine-row'
import {
  buttonsLine,
  headSketch,
  TABLE_BUTTONS,
  tableHeadSketch,
  tableHeadUnder,
} from './fixtures/buttons'
import {
  SURFACES,
  COLUMNS,
  NEW_COLOR_MARKS,
  type Surface,
  engineBeneath,
  type ViewBody,
  viewTest,
  reply,
  mountReply,
  commandText,
  cellsIn,
  sketchOf,
  LONG_REPLY,
  TABLE,
  RULE_CHARACTERS,
  TECHIE,
  AUSTRIA,
  KEYCAP_ONE,
  WARNING,
  SMALL_TABLE,
  screenColumns,
  plainWidth,
  buttonLines,
  FENCE,
  USAGE,
  MOCK_9_6_SOURCE,
  drawnLines,
  MOCK_9_7_SOURCE,
  MOCK_9_7_DRAWING,
  MOCK_9_7_ALT_SOURCE,
  mermaidReply,
  replyWidth,
  onSurface,
} from './fixtures/reply-view-world'

function rulesTest(name: string, body: ViewBody): void {
  test(name, { options: { tableStyle: 'rules' } }, async ($, on) => {
    const world = engineBeneath(on)
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    await body(world, $)
  })
}

function edges(left: string, right: string, columns = COLUMNS): string {
  return left + ' '.repeat(columns - cellsIn(left) - cellsIn(right)) + right
}

const DIVIDER = `~${'─'.repeat(COLUMNS - 2)}~`

const FOLD_BUTTONS = buttonsLine('more', 'copy reply')

const OPEN_BUTTONS = buttonsLine('less', 'copy reply')

function shownLines(from: number, to: number): string[] {
  return Array.from({ length: to - from + 1 }, (_, index) => `  Line ${String(from + index)}`)
}

function highlightedLines(from: number, to: number): string[] {
  return Array.from({ length: to - from + 1 }, (_, index) => `  Line =${String(from + index)}=`)
}

const LONG_TABLE = [
  '| Mod | Change | Risk | Owner |',
  '| --- | --- | --- | --- |',
  '| reply-view | Tables wrap their long cells inside their columns and keep the rows aligned | A wide table can still take many lines on a narrow screen | Ana |',
  '| task-pane | Each task tool call draws as one row | Low | Bo |',
].join('\n')

const CHANGES_TABLE = [
  '| Change | Why | Effect |',
  '| --- | --- | --- |',
  '| Buttons on the header row | The buttons took a line of their own under every table, so a short table took one line more than it needed | A table that fits draws its buttons after the headings, and the reply is one line shorter |',
  '| Wrapped cells | A wide table drew one block for each row, so the reader lost the columns | Long cells wrap inside their columns and the rows stay aligned on a normal screen |',
].join('\n')

const MODS_TABLE = [
  'The three mods passed every gate but one:',
  '',
  '| Mod | Version | Tests | Lines | Gate | Owner | Next step |',
  '| --- | --: | --: | --: | --- | --- | --- |',
  '| handily-reply-view | 0.6.0 | 212 | 2638 | pass | Ana | diagrams in the terminal |',
  '| handily-simple-view | 0.9.1 | 341 | 4120 | pass | Bo | one row for every tool |',
  '| handily-board | 1.2.0 | 98 | 3310 | fail | Cy | agents of other sessions |',
].join('\n')

const WHO_TABLE = [
  'Who holds which check:',
  '',
  '| Owner | Status | Note |',
  '| --- | --- | --- |',
  `| ${TECHIE} Ana | ✅ done | 表格对齐 |`,
  `| ${AUSTRIA} Bo | ${WARNING} waits | 日本語のテスト |`,
  `| Cy ${KEYCAP_ONE} | ○ to do | plain text |`,
].join('\n')

const WIDE_WHO_TABLE = [
  WHO_TABLE,
  `| ${AUSTRIA} Bo handily-simple-view | ${WARNING} waits | 日本語のテスト ${KEYCAP_ONE} 表格对齐 handily-reply-view keeps every border of the table in line |`,
].join('\n')

const PATHS_TABLE = [
  '| Path | Note |',
  '| --- | --- |',
  '| mods/handily-reply-view/hooks/table-of-the-reply-view.ts | the note names handily-simple-view-and-handily-board as one long word |',
].join('\n')

const FILES_TABLE = [
  '| File | Change | Note |',
  '| --- | --- | --- |',
  '| mods/handily-reply-view/hooks/table-of-the-reply-view.ts | keeps every word whole when room allows | the note is plain words |',
].join('\n')

const SIX_CELLS_TABLE = [
  '| Name | Note |',
  '| --- | --- |',
  `| handily-reply-view/hooks/table | ${Array<string>(10).fill('abc').join(' ')} |`,
].join('\n')

function bordersOf(line: string): number[] {
  const borders: number[] = []
  let column = 0
  for (const grapheme of graphemesOf(line.replace(/[~*]/g, '').replace(NEW_COLOR_MARKS, ''))) {
    if (grapheme === '│' || grapheme === '┼' || grapheme === '╪') borders.push(column)
    column += displayWidth(grapheme)
  }
  return borders
}

function ruled(line: string): string {
  return line.split('│').join('%│%')
}

function headed(line: string): string {
  return line
    .split('│')
    .map((cell) => (cell.trim() === '' ? cell : cell.replace(cell.trim(), `@*${cell.trim()}*@`)))
    .join('%│%')
}

function subtle(line: string): string {
  return `%${line}%`
}

const FAMILY = '👨\u200d👩\u200d👧'

function widerThan(lines: readonly string[], columns: number): string[] {
  return lines.filter((line) => plainWidth(line) > columns)
}

const GATES_TABLE = [
  'The two mods ran their gates:',
  '',
  '| Mod | Tests | Gate | Next |',
  '| --- | --: | --- | --- |',
  '| `handily-board` | 212 | **pass** | frames, see [design](docs/design.md) |',
  '| `reply-view` | 98 | **fail** | `npm test` exits 1 |',
].join('\n')

const GATES_MARKDOWN = GATES_TABLE.split('\n').slice(2).join('\n')

const GATES_RULES = [
  tableHeadSketch(2, 49),
  '@*Mod*@           %│% @*Tests*@ %│% @*Gate*@ %│% @*Next*@',
  `%${'═'.repeat(14)}╪${'═'.repeat(7)}╪${'═'.repeat(6)}╪${'═'.repeat(19)}%`,
  '&handily-board& %│%   =212= %│% *pass* %│% frames, see ^_design_^',
  '&reply-view&    %│%    =98= %│% *fail* %│% &npm test& exits =1=',
]

function boxRule(left: string, fill: string, cross: string, right: string): string {
  return `%${left}${[15, 7, 6, 20].map((width) => fill.repeat(width)).join(cross)}${right}%`
}

const GATES_BOX = [
  tableHeadSketch(2, 53),
  boxRule('┌', '─', '┬', '┐'),
  '%│% @*Mod*@           %│% @*Tests*@ %│% @*Gate*@ %│% @*Next*@               %│%',
  boxRule('╞', '═', '╪', '╡'),
  '%│% &handily-board& %│%   =212= %│% *pass* %│% frames, see ^_design_^ %│%',
  boxRule('├', '─', '┼', '┤'),
  '%│% &reply-view&    %│%    =98= %│% *fail* %│% &npm test& exits =1=   %│%',
  boxRule('└', '─', '┴', '┘'),
]

function gatesBox(): string[] {
  return [...GATES_BOX]
}

function gatesDrawn(surface: Surface): string[] {
  return surface === 'terminal' ? gatesBox() : GATES_RULES
}

const SMALL_BOX = [
  headSketch('table', 'table', 33, '1 row'),
  `${' '.repeat(8)}${TABLE_BUTTONS}`,
  '%┌───┬───┐%',
  '%│% @*A*@ %│% @*B*@ %│%',
  '%╞═══╪═══╡%',
  '%│% =1= %│% =2= %│%',
  '%└───┴───┘%',
]

const SMALL_RULES = [
  headSketch('table', 'table', 33, '1 row'),
  `${' '.repeat(8)}${TABLE_BUTTONS}`,
  '@*A*@ %│% @*B*@',
  '%══╪══%',
  '=1= %│% =2=',
]

const GATES_BLOCKS = [
  headSketch('table', 'table', 37, '2 rows'),
  `${' '.repeat(12)}${TABLE_BUTTONS}`,
  '*&handily-board&*',
  '  @Tests:@ =212=',
  '  @Gate:@ *pass*',
  '  @Next:@ frames, see ^_design_^',
  '',
  '*&reply-view&*',
  '  @Tests:@ =98=',
  '  @Gate:@ *fail*',
  '  @Next:@ &npm test& exits =1=',
]

const TABLE_STYLE_REFUSAL =
  'handily-reply-view: userConfig tableStyle is "fancy"; set it to rules or box in /config. Drawing box.'

const MOCK_9_6_COLOURED = [
  '^╭────────╮^   =╭───────╮=   §┌──────────┐§ °yes°  ^╭─────────╮^',
  '^│ Prompt │^°──°@▶@=│ Reply │=°──°@▶@§│ ◇ Table? │§°──┬──°@▶@^│ Columns │^',
  '^╰────────╯^   =╰───────╯=   §└──────────┘§  °│°   ^╰─────────╯^',
  '                                       °│°°no° =╭────────╮=',
  '                                       °└──°@▶@=│ Engine │=',
  '                                           =╰────────╯=',
]

const MOCK_9_7_COLOURED = [
  '^╭─────╮^        =╭────────╮=        §╭────────────╮§',
  '^│ You │^        =│ Claude │=        §│ reply-view │§',
  '^╰──┬──╯^        =╰────┬───╯=        §╰──────┬─────╯§',
  '   °│°    prompt      °│°                   °│°',
  '   °│°^───────────────▶^°│°                   °│°',
  '   °│°                °│°    reply text     °│°',
  '   °│°                °│°=──────────────────▶=°│°',
  '   °│°  drawn reply   °│°                   °│°',
  '   °│°§◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌§°│°§╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌§°│°',
  '   °│°                °│°                   °│°§──┐§ cache by width',
  '   °│°                °│°                   °│°§◀─┘§',
  '   °│°                °│°       °┌───────────┴───────────┐°',
  '   °│°                °│°       °│° layout once per width °│°',
  '   °│°                °│°       °└───────────┬───────────┘°',
  '^╭──┴──╮^        =╭────┴───╮=        §╭──────┴─────╮§',
  '^│ You │^        =│ Claude │=        §│ reply-view │§',
  '^╰─────╯^        =╰────────╯=        §╰────────────╯§',
]

const MOCK_9_7_ALT_COLOURED = [
  '^╭─────╮^        =╭───────╮=',
  '^│ App │^        =│ Cache │=',
  '^╰──┬──╯^        =╰───┬───╯=',
  '   °│°  1. get key   °│°',
  '   °│°^──────────────▶^°│°',
  '°┄┄ °°alt: hit °°┄┄┄┄┄┄┄┼┄┄┄┄°',
  '   °│°   2. value    °│°',
  '   °│°=◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌=°│°',
  '°┄┄ °°else: miss °°┄┄┄┄┄┼┄┄┄┄°',
  '   °│°   3. none     °│°',
  '   °│°=◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌=°│°',
  '°┄┄ °°end °°┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄°',
]

const ESCAPE = '\u001b'

function colourTest(
  name: string,
  options: Record<string, string>,
  body: ViewBody,
  pluginConfigs?: unknown,
): void {
  test(name, { options }, async ($, on) => {
    const world = engineBeneath(on)
    world.pluginConfigs = pluginConfigs
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    await body(world, $)
  })
}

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

async function setRow($: Engine, key: string, plugin: string): Promise<void> {
  await $.config.set({
    key,
    value: 'nerd',
    previous: 'plain',
    provider: { plugin, tier: 'user' },
    origin: { kind: 'composer' },
  })
}

describe('long reply', () => {
  for (const surface of SURFACES) {
    viewTest(
      `a reply of 30 lines or fewer draws whole with its numbers highlighted on the terminal and as the engine draws it on the desktop on ${surface}`,
      async (_world, $) => {
        const ui = await mountReply($, reply(shownLines(1, 30).join('\n')), surface)
        if (surface === 'terminal') {
          expect(await sketchOf(ui)).toEqual(['● Line =1=', ...highlightedLines(2, 30)])
          expect(await ui.findAll({ type: 'Button' })).toEqual([])
        } else {
          expectEngineRow(await ui.drawn())
        }
        await ui.unmount()
      },
    )

    viewTest(
      `a reply longer than 30 lines draws its first lines, the hidden count, more and copy on ${surface}`,
      async (_world, $) => {
        const ui = await mountReply($, reply(LONG_REPLY), surface)
        const folded = await sketchOf(ui)
        if (surface === 'terminal') {
          expect(folded).toEqual([
            '● Line =1=',
            ...highlightedLines(2, 30),
            edges('  ~▸ 24 more lines~', FOLD_BUTTONS),
          ])
        } else {
          expect(folded).toEqual([
            ...shownLines(1, 30).map((line) => line.trim()),
            edges('~▸ 24 more lines~', FOLD_BUTTONS),
          ])
        }
        await ui.unmount()
      },
    )
  }

  for (const surface of SURFACES) {
    viewTest(
      `more keeps the preview and the pressed button at their lines and draws the hidden lines under the fold row, with no rule, and less folds it again on ${surface}`,
      async (_world, $) => {
        const ui = await mountReply($, reply(LONG_REPLY), surface)
        const folded = await sketchOf(ui)
        await ui.press({ key: 'fold' })
        const opened = await sketchOf(ui)
        const lead = surface === 'terminal' ? '  ' : ''
        expect(opened.slice(0, 30)).toEqual(folded.slice(0, 30))
        expect(folded[30]).toBe(edges(`${lead}~▸ 24 more lines~`, FOLD_BUTTONS))
        expect(opened[30]).toBe(edges(`${lead}~▾ 24 more lines~`, OPEN_BUTTONS))
        expect(opened.slice(31)).toEqual(
          surface === 'terminal'
            ? highlightedLines(31, 54)
            : shownLines(31, 54).map((line) => line.trim()),
        )
        expect(opened.some((line) => line.includes(DIVIDER))).toBe(false)
        expect(await ui.find({ key: 'opened-top' })).toBeUndefined()
        await ui.press({ key: 'fold' })
        expect(await sketchOf(ui)).toEqual(folded)
        await ui.unmount()
      },
    )
  }

  type FoldCalls = { calls: string[]; port: FoldPort }

  function foldPort(keep: () => Promise<void> = () => Promise.resolve()): FoldCalls {
    const calls: string[] = []
    return {
      calls,
      port: {
        keep: (id, next) => {
          calls.push(`keep ${id} ${next}`)
          return keep()
        },
        log: (text) => calls.push(`log ${text}`),
        fail: (what, error) => calls.push(`fail ${what}: ${String(error)}`),
      },
    }
  }

  test('more, less and the more of a code block keep the fold and do not move the transcript', async () => {
    const { calls, port } = foldPort()
    await pressFold(port, 'message-1', 'open')
    await pressFold(port, 'message-1', 'folded')
    await pressFold(port, 'message-1', 'open', 'block-1')
    expect(calls).toEqual([
      'keep message-1 open',
      'keep message-1 folded',
      'keep message-1#block-1 open',
    ])
    expect(Object.keys(port).sort()).toEqual(['fail', 'keep', 'log'])
  })

  test('a fold that could not be kept names what did not open', async () => {
    const { calls, port } = foldPort(() => Promise.reject(new Error('the store failed')))
    await pressFold(port, 'message-1', 'open')
    expect(calls).toEqual([
      'keep message-1 open',
      'fail the reply did not open: Error: the store failed',
    ])
  })

  viewTest('copy copies the whole reply as markdown', async (world, $) => {
    const ui = await mountReply($, reply(LONG_REPLY))
    await ui.press({ key: 'copy-reply' })
    expect(world.copies).toEqual([LONG_REPLY])
    expect(world.toasts).toEqual([
      { lines: ['✓ Copied the reply as markdown', '54 lines'], timeoutMs: 6000 },
    ])
    await ui.unmount()
  })

  viewTest(
    'a reply that ends with a code block names the reply on its copy button and each toast names its part',
    async (world, $) => {
      const kickoff = ['Run this to start:', '', '```sh', 'npm ci', 'npm test', '```']
      const text = [LONG_REPLY, '', ...kickoff].join('\n')
      const ui = await mountReply($, reply(text))
      await ui.press({ key: 'fold' })
      const drawn = await sketchOf(ui)
      expect(drawn.slice(-3)).toEqual([
        `  ${headSketch('sh', 'code', COLUMNS - 2 - 8 - 2)}  [ copy ]`,
        '  ^*npm*^ ci',
        '  ^*npm*^ test',
      ])
      expect(drawn[30]?.startsWith('  ~▾ ')).toBe(true)
      expect(drawn[30]?.endsWith(OPEN_BUTTONS)).toBe(true)
      await ui.press({ key: 'block-1-copy' })
      await ui.press({ key: 'copy-reply' })
      expect(world.copies).toEqual(['npm ci\nnpm test', text])
      expect(world.toasts).toEqual([
        { lines: ['✓ Copied the sh block', '2 lines'], timeoutMs: 6000 },
        { lines: ['✓ Copied the reply as markdown', '61 lines'], timeoutMs: 6000 },
      ])
      await ui.unmount()
    },
  )

  viewTest('the hidden count stays whole on a narrow screen', async (_world, $) => {
    const ui = await mountReply($, reply(LONG_REPLY), 'terminal', 40)
    expect((await ui.find({ type: 'Text', text: '▸ 24 more lines' }))?.props.wrap).toBeUndefined()
    await ui.unmount()
  })

  viewTest('says why a copy failed', async (world, $) => {
    world.copyResult = { isCopied: false, reason: 'no-surface' }
    const ui = await mountReply($, reply(LONG_REPLY))
    await ui.press({ key: 'copy-reply' })
    expect(world.toasts).toEqual([
      { lines: ['■ Not copied', 'no screen is attached to this session'], timeoutMs: 10000 },
    ])
    await ui.unmount()
  })

  viewTest(
    'a clipboard that takes nothing draws the failed mark and Not copied for 10000 ms',
    async (world, $) => {
      world.copyResult = { isCopied: false, reason: 'no-clipboard' }
      const ui = await mountReply($, reply(FENCE))
      await ui.press({ key: 'block-1-copy' })
      expect(world.toasts).toEqual([
        {
          lines: [
            '■ Not copied',
            'the clipboard took nothing',
            'a long text may not fit this terminal',
          ],
          timeoutMs: 10000,
        },
      ])
      await ui.unmount()
    },
  )

  viewTest('a copy that another plugin refuses says so', async (world, $) => {
    world.copyResult = { isCopied: false, reason: 'refused' }
    const ui = await mountReply($, reply(FENCE))
    await ui.press({ key: 'block-1-copy' })
    expect(world.toasts).toEqual([
      { lines: ['■ Not copied', 'another plugin refused the copy'], timeoutMs: 10000 },
    ])
    await ui.unmount()
  })

  viewTest(
    'a copy that no app answered says the text may still have been copied',
    async (world, $) => {
      world.copyResult = { isCopied: false, reason: 'unanswered' }
      const ui = await mountReply($, reply(FENCE))
      await ui.press({ key: 'block-1-copy' })
      expect(world.toasts).toEqual([
        {
          lines: [
            '■ Not copied',
            'no app answered the copy',
            'the text may still have been copied',
          ],
          timeoutMs: 10000,
        },
      ])
      await ui.unmount()
    },
  )

  viewTest(
    'a copy that throws says the transcript shows why and logs the detail there',
    async (world, $) => {
      world.copyError = new Error('the clipboard tool crashed')
      const ui = await mountReply($, reply(FENCE))
      await ui.press({ key: 'block-1-copy' })
      expect(world.toasts).toEqual([
        { lines: ['■ Not copied', 'the transcript shows why'], timeoutMs: 10000 },
      ])
      expect(world.transcript).toHaveLength(1)
      expect(world.transcript[0]).toStartWith('reply-view: the plan block was not copied: ')
      await ui.unmount()
    },
  )

  viewTest(
    'counts a long line by the rows it wraps to and cuts it at a word',
    async (_world, $) => {
      const long = Array.from({ length: 60 }, (_, index) => `word${String(index)}`).join(' ')
      const text = [long, '', long, '', long, '', long, '', long, '', long].join('\n')
      const ui = await mountReply($, reply(text))
      const folded = await sketchOf(ui)
      const rowsOfLong = Math.ceil(long.length / (COLUMNS - 2))
      expect(rowsOfLong).toBe(6)
      expect(folded).toHaveLength(10)
      expect(folded.slice(0, 8)).toEqual([
        `● ${long}`,
        '',
        `  ${long}`,
        '',
        `  ${long}`,
        '',
        `  ${long}`,
        '',
      ])
      const cut = folded[8] ?? ''
      expect(cut).toMatch(/^ {2}word0 word1( word\d+)* word\d+…$/)
      expect(cut.length - 2).toBeLessThanOrEqual(2 * (COLUMNS - 2))
      expect(long.startsWith(cut.slice(2, -1))).toBe(true)
      expect(folded[9]).toBe(edges('  ~▸ 11 more lines~', FOLD_BUTTONS))
      await ui.unmount()
    },
  )

  viewTest(
    'a reply that grows while it streams keeps its first lines in place',
    async (_world, $) => {
      const lines = LONG_REPLY.split('\n')
      const ui = await mountReply($, reply(lines.slice(0, 40).join('\n')))
      const early = await sketchOf(ui)
      await ui.redraw(reply(LONG_REPLY))
      const later = await sketchOf(ui)
      expect(later.slice(0, 30)).toEqual(early.slice(0, 30))
      expect(early.at(-1)).toBe(edges('  ~▸ 10 more lines~', FOLD_BUTTONS))
      expect(later.at(-1)).toBe(edges('  ~▸ 24 more lines~', FOLD_BUTTONS))
      await ui.unmount()
    },
  )

  viewTest('a summary block draws as the engine draws it', async (_world, $) => {
    const ui = await mountReply($, reply(LONG_REPLY, { isSummary: true }))
    expectEngineRow(await ui.drawn())
    await ui.unmount()
  })

  viewTest('a block after the first of a reply draws no bullet', async (_world, $) => {
    const ui = await mountReply($, reply(LONG_REPLY, { isFirstOfReply: false }))
    expect((await sketchOf(ui))[0]).toBe('  Line =1=')
    await ui.unmount()
  })

  viewTest('shows hidden characters in the reply as escapes', async (_world, $) => {
    const ui = await mountReply($, reply(`${LONG_REPLY}\u200b\u0007`))
    await ui.press({ key: 'fold' })
    expect((await sketchOf(ui)).at(-1)).toBe('  Line 54\\u200b\\u0007')
    await ui.unmount()
  })
})

describe('tables', () => {
  rulesTest(
    'a table that fits draws subtle column rules and a subtle double rule under a bold header, and no row rules',
    async (_world, $) => {
      const ui = await mountReply($, reply(TABLE))
      expect(await sketchOf(ui)).toEqual([
        '● The state of the mods:',
        '',
        `  ${tableHeadSketch(2, 41)}`,
        `  ${headed('Mod         │ State    │ Next')}`,
        `  ${subtle('════════════╪══════════╪═════════════════')}`,
        `  ${ruled('task-pane   │ released │ follows the work')}`,
        '  *simple-view* %│% &released& %│% click to expand',
      ])
      const header = await ui.find({ key: 'header' })
      expect(header?.text).toBe('Mod         │ State    │ Next')
      const heading = await ui.find({ type: 'Text', text: /^Mod$/ })
      expect(heading?.props.bold).toBe(true)
      expect(heading?.props.underline).toBeUndefined()
      await ui.unmount()
    },
  )

  test('every rule character of a table measures one column', () => {
    expect(RULE_CHARACTERS.map((rule) => displayWidth(rule))).toEqual([1, 1, 1, 1, 1])
  })

  rulesTest(
    'a table that does not fit 39 columns draws one block per row under its head and buttons',
    async (_world, $) => {
      const ui = await mountReply($, reply(TABLE), 'terminal', 39)
      expect(await sketchOf(ui, 39)).toEqual([
        '● The state of the mods:',
        '',
        ...tableHeadUnder(2, 37).map((line) => `  ${line}`),
        '  *task-pane*',
        '    @State:@ released',
        '    @Next:@ follows the work',
        '',
        '  *simple-view*',
        '    @State:@ &released&',
        '    @Next:@ click to expand',
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'at 36 columns the buttons of the row blocks stand under the table head, above the blocks',
    async (_world, $) => {
      const ui = await mountReply($, reply(TABLE), 'terminal', 36)
      expect((await sketchOf(ui, 36)).slice(2)).toEqual([
        ...tableHeadUnder(2, 34).map((line) => `  ${line}`),
        '  *task-pane*',
        '    @State:@ released',
        '    @Next:@ follows the work',
        '',
        '  *simple-view*',
        '    @State:@ &released&',
        '    @Next:@ click to expand',
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a wrapped table at 40 columns with no room beside its head puts the buttons under the head',
    async (_world, $) => {
      const ui = await mountReply($, reply(TABLE), 'terminal', 40)
      expect((await sketchOf(ui, 40)).slice(2)).toEqual([
        ...tableHeadUnder(2, 38).map((line) => `  ${line}`),
        `  ${headed('Mod         │ State    │ Next')}`,
        `  ${subtle('════════════╪══════════╪══════════════')}`,
        `  ${ruled('task-pane   │ released │ follows the')}`,
        `  ${ruled('            │          │ work')}`,
        `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄')}`,
        '  *simple-view* %│% &released& %│% click to',
        `  ${ruled('            │          │ expand')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a wrapped table at 80 columns separates its rows by a dotted rule and copies no rule characters',
    async (world, $) => {
      const ui = await mountReply($, reply(LONG_TABLE))
      const drawn = await sketchOf(ui)
      expect(drawn).toEqual([
        `● ${tableHeadSketch(2, 78)}`,
        `  ${headed('Mod        │ Change                          │ Risk                    │ Owner')}`,
        `  ${subtle('═══════════╪═════════════════════════════════╪═════════════════════════╪══════')}`,
        `  ${ruled('reply-view │ Tables wrap their long cells    │ A wide table can still  │ Ana')}`,
        `  ${ruled('           │ inside their columns and keep   │ take many lines on a    │')}`,
        `  ${ruled('           │ the rows aligned                │ narrow screen           │')}`,
        `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄')}`,
        `  ${ruled('task-pane  │ Each task tool call draws as    │ Low                     │ Bo')}`,
        `  ${ruled('           │ one row                         │                         │')}`,
      ])
      expect(RULE_CHARACTERS.filter((rule) => drawn.join('').includes(rule))).toEqual([
        ...RULE_CHARACTERS,
      ])
      await ui.press({ key: 'block-0-copy' })
      await ui.press({ key: 'block-0-text' })
      expect(
        world.copies.filter((text) => RULE_CHARACTERS.some((rule) => text.includes(rule))),
      ).toEqual([])
      expect(world.copies).toEqual([
        LONG_TABLE,
        [
          'Mod: reply-view',
          'Change: Tables wrap their long cells inside their columns and keep the rows aligned',
          'Risk: A wide table can still take many lines on a narrow screen',
          'Owner: Ana',
          '',
          'Mod: task-pane',
          'Change: Each task tool call draws as one row',
          'Risk: Low',
          'Owner: Bo',
        ].join('\n'),
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a wrapped table whose header line is full has its buttons on its head',
    async (_world, $) => {
      const table = [
        '| Name | What the view does with a column of twelve cells or less while a long column wraps |',
        '| --- | --- |',
        '| twelve-cells | The view keeps a column of twelve cells or less at its natural width |',
        '| short | x |',
      ].join('\n')
      const ui = await mountReply($, reply(table))
      expect(await sketchOf(ui)).toEqual([
        `● ${tableHeadSketch(2, 78)}`,
        `  ${headed('Name         │ What the view does with a column of twelve cells or less while')}`,
        `  ${headed('             │ a long column wraps')}`,
        `  ${subtle('═════════════╪════════════════════════════════════════════════════════════════')}`,
        `  ${ruled('twelve-cells │ The view keeps a column of twelve cells or less at its natural')}`,
        `  ${ruled('             │ width')}`,
        `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄')}`,
        `  ${ruled('short        │ x')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a wrapped table at 120 columns whose last row is full has its buttons on its head',
    async (_world, $) => {
      const ui = await mountReply($, reply(LONG_TABLE), 'terminal', 120)
      expect(await sketchOf(ui, 120)).toEqual([
        `● ${tableHeadSketch(2, 118)}`,
        `  ${headed('Mod        │ Change                                                │ Risk                                      │ Owner')}`,
        `  ${subtle('═══════════╪═══════════════════════════════════════════════════════╪═══════════════════════════════════════════╪══════')}`,
        `  ${ruled('reply-view │ Tables wrap their long cells inside their columns and │ A wide table can still take many lines on │ Ana')}`,
        `  ${ruled('           │ keep the rows aligned                                 │ a narrow screen                           │')}`,
        `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄')}`,
        `  ${ruled('task-pane  │ Each task tool call draws as one row                  │ Low                                       │ Bo')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a column wider than 12 cells wraps and shares the width by the width of its widest cell',
    async (_world, $) => {
      const ui = await mountReply($, reply(CHANGES_TABLE), 'terminal', 120)
      expect(await sketchOf(ui, 120)).toEqual([
        `● ${tableHeadSketch(2, 118)}`,
        `  ${headed('Change        │ Why                                                    │ Effect')}`,
        `  ${subtle('══════════════╪════════════════════════════════════════════════════════╪══════════════════════════════════════════════')}`,
        `  ${ruled('Buttons on    │ The buttons took a line of their own under every       │ A table that fits draws its buttons after the')}`,
        `  ${ruled('the header    │ table, so a short table took one line more than it     │ headings, and the reply is one line shorter')}`,
        `  ${ruled('row           │ needed                                                 │')}`,
        `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄')}`,
        `  ${ruled('Wrapped cells │ A wide table drew one block for each row, so the       │ Long cells wrap inside their columns and the')}`,
        `  ${ruled('              │ reader lost the columns                                │ rows stay aligned on a normal screen')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a column of 12 cells keeps its natural width beside a column that wraps',
    async (_world, $) => {
      const table = [
        '| Name | Note |',
        '| --- | --- |',
        '| twelve-cells | The view keeps a column of twelve cells or less at its natural width while the long column wraps inside its own width |',
        '| short | x |',
      ].join('\n')
      const ui = await mountReply($, reply(table))
      expect(await sketchOf(ui)).toEqual([
        `● ${tableHeadSketch(2, 78)}`,
        `  ${headed('Name         │ Note')}`,
        `  ${subtle('═════════════╪════════════════════════════════════════════════════════════════')}`,
        `  ${ruled('twelve-cells │ The view keeps a column of twelve cells or less at its natural')}`,
        `  ${ruled('             │ width while the long column wraps inside its own width')}`,
        `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄')}`,
        `  ${ruled('short        │ x')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a table whose cells are all 12 cells or less keeps its natural widths and draws no row rules',
    async (_world, $) => {
      const table = [
        '| Step | Lint | Test | Ship |',
        '| --- | --- | --- | --- |',
        '| build-checks | passed | passed | passed |',
        '| release-note | skipped | failed | skipped |',
      ].join('\n')
      const ui = await mountReply($, reply(table))
      expect(await sketchOf(ui)).toEqual([
        `● ${tableHeadSketch(2, 41)}`,
        `  ${headed('Step         │ Lint    │ Test   │ Ship')}`,
        `  ${subtle('═════════════╪═════════╪════════╪════════')}`,
        `  ${ruled('build-checks │ passed  │ passed │ passed')}`,
        `  ${ruled('release-note │ skipped │ failed │ skipped')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a table of a head, a header, its rule and 27 rows takes 30 lines and does not fold',
    async (_world, $) => {
      const rows = Array.from({ length: 27 }, (_, index) => `| row ${String(index + 1)} | ok |`)
      const ui = await mountReply(
        $,
        reply(['| Name | State |', '| --- | --- |', ...rows].join('\n')),
      )
      const drawn = await sketchOf(ui)
      expect(drawn).toHaveLength(30)
      expect(drawn.slice(0, 3)).toEqual([
        `● ${tableHeadSketch(27, 14)}`,
        `  ${headed('Name   │ State')}`,
        `  ${subtle('═══════╪══════')}`,
      ])
      expect(drawn.at(-1)).toBe(`  ${ruled('row =27= │ ok')}`)
      await ui.unmount()
    },
  )

  rulesTest(
    'a wrapped table counts the header rule and the rule between its rows when it folds',
    async (_world, $) => {
      const rows = Array.from(
        { length: 11 },
        (_, index) => `| row ${String(index + 1)} name | released | follows the work |`,
      )
      const ui = await mountReply(
        $,
        reply(['| Mod | State | Next |', '| --- | --- | --- |', ...rows].join('\n')),
        'terminal',
        40,
      )
      const drawn = await sketchOf(ui, 40)
      expect(drawn.slice(0, 8)).toEqual([
        `● ${headSketch('table', 'table', 38, '11 rows')}`,
        `  ${' '.repeat(38 - displayWidth(TABLE_BUTTONS))}${TABLE_BUTTONS}`,
        `  ${headed('Mod         │ State    │ Next')}`,
        `  ${subtle('════════════╪══════════╪══════════════')}`,
        `  ${ruled('row =1= name  │ released │ follows the')}`,
        `  ${ruled('            │          │ work')}`,
        `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄')}`,
        `  ${ruled('row =2= name  │ released │ follows the')}`,
      ])
      expect(drawn.slice(27)).toEqual([
        `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄')}`,
        `  ${ruled('row =9= name  │ released │ follows the')}`,
        `  ${ruled('            │          │ work')}`,
        '  ~▸ 6 more lines~',
        `  ${' '.repeat(38 - displayWidth(FOLD_BUTTONS))}${FOLD_BUTTONS}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'copy copies the table as markdown and copy as text copies label and value lines',
    async (world, $) => {
      const ui = await mountReply($, reply(TABLE))
      await ui.press({ key: 'block-1-copy' })
      await ui.press({ key: 'block-1-text' })
      expect(world.copies).toEqual([
        TABLE.split('\n').slice(2).join('\n'),
        [
          'Mod: task-pane',
          'State: released',
          'Next: follows the work',
          '',
          'Mod: simple-view',
          'State: released',
          'Next: click to expand',
        ].join('\n'),
      ])
      expect(world.toasts).toEqual([
        { lines: ['✓ Copied the table as markdown', '4 lines'], timeoutMs: 6000 },
        { lines: ['✓ Copied the table as text', '7 lines'], timeoutMs: 6000 },
      ])
      await ui.unmount()
    },
  )

  rulesTest('keeps a column right-aligned when the table says so', async (_world, $) => {
    const table = ['| Mod | Tests |', '| :-- | --: |', '| a | 7 |', '| b | 140 |'].join('\n')
    const ui = await mountReply($, reply(table))
    expect((await sketchOf(ui)).slice(0, 5)).toEqual([
      `● ${tableHeadSketch(2, 11)}`,
      `  ${headed('Mod │ Tests')}`,
      `  ${subtle('════╪══════')}`,
      '  a   %│%     =7=',
      '  b   %│%   =140=',
    ])
    await ui.unmount()
  })

  rulesTest(
    'a cell keeps the text inside backticks as written on the screen and in copy as text',
    async (world, $) => {
      const table = [
        '| Path | Glob |',
        '| --- | --- |',
        '| `__init__.py` | `**/*.ts` |',
        '| `~~x~~` | `[x](y)` |',
        '| `C:\\*` | **bold** `code` |',
        '| a \\| b | [docs](https://x.example) |',
      ].join('\n')
      const ui = await mountReply($, reply(table))
      expect(await sketchOf(ui)).toEqual([
        `● ${tableHeadSketch(4, 23)}`,
        `  ${headed('Path        │ Glob')}`,
        `  ${subtle('════════════╪══════════')}`,
        '  &__init__.py& %│% &**/*.ts&',
        '  &~~x~~&       %│% &[x](y)&',
        '  &C:\\*&        %│% *bold* &code&',
        '  a | b       %│% ^_docs_^',
      ])
      await ui.press({ key: 'block-0-text' })
      expect(world.copies).toEqual([
        [
          'Path: __init__.py',
          'Glob: **/*.ts',
          '',
          'Path: ~~x~~',
          'Glob: [x](y)',
          '',
          'Path: C:\\*',
          'Glob: bold code',
          '',
          'Path: a | b',
          'Glob: docs (https://x.example)',
        ].join('\n'),
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a line with a bar but no delimiter row draws as prose and not as a table',
    async (_world, $) => {
      const ui = await mountReply($, reply('a | b\nnext line'))
      expect(await sketchOf(ui)).toEqual(['● a | b', '  next line'])
      expect(await ui.findAll({ type: 'Button' })).toEqual([])
      await ui.unmount()
    },
  )

  rulesTest('a line indented by four spaces is code, not a table row', async (_world, $) => {
    const text = ['    a | b', '    --- | ---', '    c | d', '', '```sh', 'ls', '```'].join('\n')
    const ui = await mountReply($, reply(text))
    expect(await sketchOf(ui)).toEqual([
      '●     a | b',
      '      --- | ---',
      '      c | d',
      '',
      `  ${headSketch('sh', 'code', COLUMNS - 2 - 8 - 2)}  [ copy ]`,
      '  ^*ls*^',
    ])
    await ui.unmount()
  })

  rulesTest(
    'a table ends where a code fence opens, even when the fence line holds a bar',
    async (world, $) => {
      const text = [
        '| Name | Value |',
        '| --- | --- |',
        '| example | ok |',
        '```sh | example',
        'echo a | cat',
        '```',
      ].join('\n')
      const ui = await mountReply($, reply(text))
      expect(await sketchOf(ui)).toEqual([
        `● ${tableHeadSketch(1, 15)}`,
        `  ${headed('Name    │ Value')}`,
        `  ${subtle('════════╪══════')}`,
        `  ${ruled('example │ ok')}`,
        '',
        `  ${headSketch('sh', 'code', COLUMNS - 2 - 8 - 2)}  [ copy ]`,
        '  ^*echo*^ a °|° ^*cat*^',
      ])
      await ui.press({ key: 'block-1-copy' })
      expect(world.copies).toEqual(['echo a | cat'])
      await ui.unmount()
    },
  )

  rulesTest(
    'a table with no data rows that does not fit shows its headings and no copy as text',
    async (_world, $) => {
      const text = '| Very long heading | Another very long heading |\n| --- | --- |'
      const ui = await mountReply($, reply(text), 'terminal', 30)
      expect(await sketchOf(ui, 30)).toEqual([
        `● ${headSketch('table', 'table', 28, '0 rows')}`,
        `  ${' '.repeat(20)}[ copy ]`,
        '  *@Very long heading@*',
        '  *@Another very long heading@*',
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a long column keeps its longest word whole when the longest words of the long columns fit together',
    async (_world, $) => {
      const ui = await mountReply($, reply(MODS_TABLE))
      const dotted = `  ${subtle('┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┼┄┄┄┄┄┄┼┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄')}`
      expect(await sketchOf(ui)).toEqual([
        '● The three mods passed every gate but one:',
        '',
        `  ${tableHeadSketch(3, 78)}`,
        `  ${headed('Mod                 │ Version │ Tests │ Lines │ Gate │ Owner │ Next step')}`,
        `  ${subtle('════════════════════╪═════════╪═══════╪═══════╪══════╪═══════╪════════════════')}`,
        '  handily-reply-view  %│%   =0.6.0= %│%   =212= %│%  =2638= %│% pass %│% Ana   %│% diagrams in the',
        `  ${ruled('                    │         │       │       │      │       │ terminal')}`,
        dotted,
        '  handily-simple-view %│%   =0.9.1= %│%   =341= %│%  =4120= %│% pass %│% Bo    %│% one row for',
        `  ${ruled('                    │         │       │       │      │       │ every tool')}`,
        dotted,
        '  handily-board       %│%   =1.2.0= %│%    =98= %│%  =3310= %│% fail %│% Cy    %│% agents of other',
        `  ${ruled('                    │         │       │       │      │       │ sessions')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a long column keeps its longest word whole on desktop, where the table has two columns more',
    async (_world, $) => {
      const ui = await mountReply($, reply(MODS_TABLE), 'desktop')
      const dotted = subtle(
        '┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┼┄┄┄┄┄┄┼┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄',
      )
      expect(await sketchOf(ui)).toEqual([
        'The three mods passed every gate but one:',
        '',
        tableHeadSketch(3, 80),
        headed('Mod                 │ Version │ Tests │ Lines │ Gate │ Owner │ Next step'),
        subtle('════════════════════╪═════════╪═══════╪═══════╪══════╪═══════╪══════════════════'),
        'handily-reply-view  %│%   =0.6.0= %│%   =212= %│%  =2638= %│% pass %│% Ana   %│% diagrams in the',
        ruled('                    │         │       │       │      │       │ terminal'),
        dotted,
        'handily-simple-view %│%   =0.9.1= %│%   =341= %│%  =4120= %│% pass %│% Bo    %│% one row for every',
        ruled('                    │         │       │       │      │       │ tool'),
        dotted,
        'handily-board       %│%   =1.2.0= %│%    =98= %│%  =3310= %│% fail %│% Cy    %│% agents of other',
        ruled('                    │         │       │       │      │       │ sessions'),
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a long column splits a word at its width as before when the longest words of the long columns do not fit together',
    async (_world, $) => {
      const ui = await mountReply($, reply(PATHS_TABLE))
      expect(await sketchOf(ui)).toEqual([
        `● ${tableHeadSketch(1, 78)}`,
        `  ${headed('Path                               │ Note')}`,
        `  ${subtle('═══════════════════════════════════╪══════════════════════════════════════════')}`,
        '  §mods/handily-reply-view/hooks/tabl§ %│% the note names',
        '  §e-of-the-reply-view.ts§             %│% handily-simple-view-and-handily-board as',
        `  ${ruled('                                   │ one long word')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a long column keeps its longest word whole when the words fit but the 12 cell width of each long column does not',
    async (_world, $) => {
      const ui = await mountReply($, reply(FILES_TABLE))
      expect(await sketchOf(ui)).toEqual([
        `● ${tableHeadSketch(1, 78)}`,
        `  ${headed('File                                                     │ Change     │ Note')}`,
        `  ${subtle('═════════════════════════════════════════════════════════╪════════════╪═══════')}`,
        '  §mods/handily-reply-view/hooks/table-of-the-reply-view.ts§ %│% keeps      %│% the',
        `  ${ruled('                                                         │ every word │ note')}`,
        `  ${ruled('                                                         │ whole when │ is')}`,
        `  ${ruled('                                                         │ room       │ plain')}`,
        `  ${ruled('                                                         │ allows     │ words')}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a long column keeps its longest word whole when the other long column keeps 6 cells',
    async (_world, $) => {
      const ui = await mountReply($, reply(SIX_CELLS_TABLE), 'terminal', 41)
      expect(await sketchOf(ui, 41)).toEqual([
        ...tableHeadUnder(1, 39).map((line, index) => `${index === 0 ? '●' : ' '} ${line}`),
        `  ${headed('Name                           │ Note')}`,
        `  ${subtle('═══════════════════════════════╪═══════')}`,
        '  handily-reply-view/hooks/table %│% abc',
        ...Array.from({ length: 9 }, () => `  ${ruled('                               │ abc')}`),
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'a long column splits a word as before when a whole word leaves another long column under 6 cells',
    async (_world, $) => {
      const ui = await mountReply($, reply(SIX_CELLS_TABLE), 'terminal', 40)
      expect(await sketchOf(ui, 40)).toEqual([
        ...tableHeadUnder(1, 38).map((line, index) => `${index === 0 ? '●' : ' '} ${line}`),
        `  ${headed('Name            │ Note')}`,
        `  ${subtle('════════════════╪═════════════════════')}`,
        '  handily-reply-v %│% abc abc abc abc abc',
        `  ${ruled('iew/hooks/table │ abc abc abc abc abc')}`,
      ])
      await ui.unmount()
    },
  )

  for (const surface of SURFACES) {
    const indent = surface === 'terminal' ? 2 : 0
    const lead = ' '.repeat(indent)

    rulesTest(
      `every column border of a table of emoji, flags, keycaps and CJK text lines up on ${surface}`,
      async (_world, $) => {
        const ui = await mountReply($, reply(WHO_TABLE), surface)
        const drawn = await sketchOf(ui)
        expect(drawn.slice(2)).toEqual([
          `${lead}${tableHeadSketch(3, 34)}`,
          `${lead}${headed('Owner  │ Status   │ Note')}`,
          `${lead}${subtle('═══════╪══════════╪═══════════════')}`,
          `${lead}${ruled(`${TECHIE} Ana │ ✅ done  │ 表格对齐`)}`,
          `${lead}${ruled(`${AUSTRIA} Bo  │ ${WARNING} waits │ 日本語のテスト`)}`,
          `${lead}${ruled(`Cy ${KEYCAP_ONE}  │ ○ to do  │ plain text`)}`,
        ])
        expect(drawn.map(bordersOf).filter((borders) => borders.length > 0)).toEqual(
          Array.from({ length: 5 }, () => [indent + 7, indent + 18]),
        )
        await ui.unmount()
      },
    )

    rulesTest(
      `a table of emoji, flags, keycaps and CJK text keeps each word whole and its borders in line when it wraps on ${surface}`,
      async (_world, $) => {
        const ui = await mountReply($, reply(WIDE_WHO_TABLE), surface, 60)
        const drawn = await sketchOf(ui, 60)
        const dotted = `${lead}${subtle('┄'.repeat(20) + '┼' + '┄'.repeat(10) + '┼' + '┄'.repeat(60 - indent - 32))}`
        expect(drawn.slice(3, 13)).toEqual([
          `${lead}${headed('Owner               │ Status   │ Note')}`,
          `${lead}${subtle('═'.repeat(20) + '╪' + '═'.repeat(10) + '╪' + '═'.repeat(60 - indent - 32))}`,
          `${lead}${ruled(`${TECHIE} Ana              │ ✅ done  │ 表格对齐`)}`,
          dotted,
          `${lead}${ruled(`${AUSTRIA} Bo               │ ${WARNING} waits │ 日本語のテスト`)}`,
          dotted,
          `${lead}${ruled(`Cy ${KEYCAP_ONE}               │ ○ to do  │ plain text`)}`,
          dotted,
          `${lead}${ruled(`${AUSTRIA} Bo               │ ${WARNING} waits │ 日本語のテスト ${KEYCAP_ONE}${surface === 'terminal' ? '' : ' 表格对齐'}`)}`,
          `${lead}${ruled(`handily-simple-view │          │ ${surface === 'terminal' ? '表格对齐' : 'handily-reply-view keeps'}`)}`,
        ])
        expect(drawn.join('\n')).toContain('handily-reply-view keeps')
        expect(drawn.map(bordersOf).filter((borders) => borders.length > 0)).toEqual(
          Array.from({ length: surface === 'terminal' ? 13 : 12 }, () => [
            indent + 20,
            indent + 31,
          ]),
        )
        await ui.unmount()
      },
    )
  }

  rulesTest('an emoji takes two columns when the columns of a table align', async (_world, $) => {
    const text = [
      '| Check | Result | Note |',
      '| --- | --- | --- |',
      '| build | ✅ | ok |',
      '| lint | ❌ | ok |',
      '| ship | 🚀 | ok |',
      '| melt | 🫠 | ok |',
      '| warn | ⚠️ | ok |',
      `| family | ${FAMILY} | ok |`,
    ].join('\n')
    const ui = await mountReply($, reply(text))
    expect((await sketchOf(ui)).slice(0, 9)).toEqual([
      `● ${tableHeadSketch(6, 22)}`,
      `  ${headed('Check  │ Result │ Note')}`,
      `  ${subtle('═══════╪════════╪═════')}`,
      `  ${ruled('build  │ ✅     │ ok')}`,
      `  ${ruled('lint   │ ❌     │ ok')}`,
      `  ${ruled('ship   │ 🚀     │ ok')}`,
      `  ${ruled('melt   │ 🫠     │ ok')}`,
      `  ${ruled('warn   │ ⚠️     │ ok')}`,
      `  ${ruled(`family │ ${FAMILY}     │ ok`)}`,
    ])
    await ui.unmount()
  })

  rulesTest(
    'a table of emoji that is wider than the screen in columns draws one block per row',
    async (_world, $) => {
      const text = ['| Step | State |', '| --- | --- |', `| build | ${'✅'.repeat(10)} |`].join(
        '\n',
      )
      const ui = await mountReply($, reply(text), 'terminal', 26)
      expect(await sketchOf(ui, 26)).toEqual([
        `● ${headSketch('table', 'table', 24, '1 row')}`,
        `  ${' '.repeat(16)}[ copy ]`,
        `  ${' '.repeat(8)}[ copy as text ]`,
        '  *build*',
        `    @State:@ ${'✅'.repeat(10)}`,
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'copy as text drops markdown marks, escapes and entities and keeps the address of a link',
    async (world, $) => {
      const table = [
        '| Item | Note |',
        '| --- | --- |',
        '| \\#1 | _draft_ &amp; <https://x.example> |',
        '| [docs](https://x.example/a_b) | 5 \\* 3 &lt; 4 |',
      ].join('\n')
      const ui = await mountReply($, reply(table))
      expect((await sketchOf(ui)).slice(2)).toEqual([
        `  ${subtle('═════╪══════════════════════════')}`,
        '  #1   %│% draft & ^_https://x.example_^',
        '  ^_docs_^ %│% =5= * =3= < =4=',
      ])
      await ui.press({ key: 'block-0-text' })
      expect(world.copies).toEqual([
        [
          'Item: #1',
          'Note: draft & https://x.example',
          '',
          'Item: docs (https://x.example/a_b)',
          'Note: 5 * 3 < 4',
        ].join('\n'),
      ])
      await ui.unmount()
    },
  )

  rulesTest(
    'copy as text copies a hidden character as written while the screen shows its escape',
    async (world, $) => {
      const text = ['| Name | Value |', '| --- | --- |', '| zero\u200bwidth | ok |'].join('\n')
      const ui = await mountReply($, reply(text))
      expect((await sketchOf(ui))[3]).toBe(`  ${ruled('zero\\u200bwidth │ ok')}`)
      await ui.press({ key: 'block-0-text' })
      expect(world.copies).toEqual(['Name: zero\u200bwidth\nValue: ok'])
      await ui.unmount()
    },
  )

  for (const surface of SURFACES) {
    rulesTest(
      `a small table in a reply of 18 columns puts each button on its own line under its head on ${surface}`,
      async (_world, $) => {
        const columns = screenColumns(surface, 18)
        const ui = await mountReply($, reply(SMALL_TABLE), surface, columns)
        const drawn = await sketchOf(ui, columns)
        expect(drawn).toEqual(
          onSurface(surface, [
            '~── ~@*table*@~ · 1 row …~',
            `${' '.repeat(10)}[ copy ]`,
            '  [ copy as text ]',
            headed('A \u2502 B'),
            subtle('\u2550\u2550\u256a\u2550\u2550'),
            '=1= %\u2502% =2=',
          ]),
        )
        expect(drawn.filter((line) => plainWidth(line) > columns)).toEqual([])
        await ui.unmount()
      },
    )

    rulesTest(
      `the blocks of a table in a reply of 18 columns put each button on its own line under the table head on ${surface}`,
      async (_world, $) => {
        const columns = screenColumns(surface, 18)
        const ui = await mountReply($, reply(TABLE), surface, columns)
        const drawn = await sketchOf(ui, columns)
        expect(drawn.slice(2, 5)).toEqual(
          onSurface(surface, [
            '',
            '~── ~@*table*@~ · 2 rows…~',
            `${' '.repeat(10)}[ copy ]`,
            '  [ copy as text ]',
          ]).slice(1),
        )
        expect(buttonLines(drawn).filter((line) => plainWidth(line) > columns)).toEqual([])
        await ui.unmount()
      },
    )

    rulesTest(
      `a table button wider than a reply of 12 columns cuts its label to fit and still copies on ${surface}`,
      async (world, $) => {
        const columns = screenColumns(surface, 12)
        const cases = [
          [SMALL_TABLE, 0, 'block-0-text'],
          [TABLE, 2, 'block-1-text'],
        ] as const
        for (const [table, headAt, textKey] of cases) {
          const ui = await mountReply($, reply(table), surface, columns)
          const drawn = await sketchOf(ui, columns)
          expect(drawn.slice(headAt + 1, headAt + 3)).toEqual(
            onSurface(surface, ['', '    [ copy ]', '[ copy as\u2026 ]']).slice(1),
          )
          expect(buttonLines(drawn).filter((line) => plainWidth(line) > columns)).toEqual([])
          await ui.press({ key: textKey })
          await ui.unmount()
        }
        expect(world.copies).toEqual([
          'A: 1\nB: 2',
          [
            'Mod: task-pane',
            'State: released',
            'Next: follows the work',
            '',
            'Mod: simple-view',
            'State: released',
            'Next: click to expand',
          ].join('\n'),
        ])
      },
    )
  }
})

describe('fenced blocks', () => {
  viewTest(
    'a fenced block draws a title line from its tag and a copy button that copies the content only',
    async (world, $) => {
      const ui = await mountReply($, reply(FENCE))
      expect(await sketchOf(ui)).toEqual([
        '● Here is the plan:',
        '',
        `  ${headSketch('plan', 'code', COLUMNS - 2 - 8 - 2)}  [ copy ]`,
        '  1. Write the mocks',
        '  2. Ask the person',
      ])
      expect((await ui.find({ type: 'Code' }))?.props.language).toBe('plan')
      await ui.press({ key: 'block-1-copy' })
      expect(world.copies).toEqual(['1. Write the mocks\n2. Ask the person'])
      expect(world.toasts).toEqual([
        { lines: ['✓ Copied the plan block', '2 lines'], timeoutMs: 6000 },
      ])
      await ui.unmount()
    },
  )

  viewTest('a block without a tag draws a rule with no title', async (_world, $) => {
    const ui = await mountReply($, reply('~~~\necho hi\n~~~'))
    expect((await sketchOf(ui))[0]).toBe(`● ~${'─'.repeat(COLUMNS - 2 - 8 - 2)}~  [ copy ]`)
    await ui.unmount()
  })

  viewTest('a block that is still open draws up to the end of the text', async (world, $) => {
    const ui = await mountReply($, reply('```sh\nnpm ci\nnpm test'))
    expect(await sketchOf(ui)).toEqual([
      `● ${headSketch('sh', 'code', COLUMNS - 2 - 8 - 2)}  [ copy ]`,
      '  ^*npm*^ ci',
      '  ^*npm*^ test',
    ])
    await ui.press({ key: 'block-0-copy' })
    expect(world.copies).toEqual(['npm ci\nnpm test'])
    await ui.unmount()
  })

  viewTest(
    'a block indented inside a list item loses that indent on each line of its content',
    async (world, $) => {
      const text = [
        '1. Add:',
        '   ```python',
        '   def f():',
        '       return 1',
        '   ```',
        '2. Run it',
      ].join('\n')
      const ui = await mountReply($, reply(text))
      expect(await sketchOf(ui)).toEqual([
        '● °1.°Add:',
        '',
        `  ${headSketch('python', 'code', COLUMNS - 2 - 8 - 2)}  [ copy ]`,
        '  def f():',
        '      return 1',
        '',
        '  °2.°Run it',
      ])
      await ui.press({ key: 'block-1-copy' })
      expect(world.copies).toEqual(['def f():\n    return 1'])
      await ui.unmount()
    },
  )
})

describe('/replies', () => {
  viewTest(
    'turns the reply view off and on, and the engine draws replies unchanged while it is off',
    async (_world, $) => {
      const ui = await mountReply($, reply(LONG_REPLY))
      expect(await commandText($)).toBe(
        'off for this session. Replies and prompts draw as Claude Code draws them.',
      )
      expectEngineRow(await ui.drawn())
      const table = await mountReply($, reply(TABLE), 'terminal', COLUMNS, 'message-2')
      expectEngineRow(await table.drawn())
      expect(await commandText($)).toBe(
        'on for this session. A reply longer than 30 lines folds to its first lines. Tables draw in a full box, or with rules between their columns when the Table style setting is rules. Numbers, durations, versions and paths in replies draw in their own colours unless the Highlight setting is off. Tables and code blocks get copy buttons. Each prompt that you type opens under a rule labelled you.',
      )
      expect((await sketchOf(ui)).at(-1)).toBe(edges('  ~▸ 24 more lines~', FOLD_BUTTONS))
      await ui.unmount()
      await table.unmount()
    },
  )

  viewTest('registers /replies with a description that starts with the handily mark', (world) => {
    expect(world.commandDescriptions).toEqual([
      'handily · Turn the folded view of long replies, tables, code blocks and prompt rules off or on, and move between your prompts',
    ])
  })

  viewTest(
    'refuses an argument that it does not know and names the forms it takes',
    async (_world, $) => {
      expect(await commandText($, 'off')).toBe(USAGE)
    },
  )

  for (const surface of SURFACES) {
    test(
      `starts off from the mode setting off, and /replies turns the reply view on on ${surface}`,
      { options: { mode: 'off' } },
      async ($, on) => {
        engineBeneath(on)
        const written: unknown[] = []
        on('state.set', { plugin: 'handily-reply-view', key: 'mode' }, (_$, e, next) => {
          written.push(e.value)
          return next(e)
        })
        await $.session.start({ cwd: '/work/app', surface, isInteractive: true })
        expect(written).toEqual(['off'])
        const ui = await mountReply($, reply(LONG_REPLY), surface)
        expectEngineRow(await ui.drawn())
        expect(await commandText($)).toMatch(/^on for this session/)
        expect(written).toEqual(['off', 'on'])
        expectNoEngineRow(await ui.drawn())
        await ui.unmount()
      },
    )
  }

  test('stores on as its mode when the session starts, and keeps off when it starts again', async ($, on) => {
    engineBeneath(on)
    const written: unknown[] = []
    on('state.set', { plugin: 'handily-reply-view', key: 'mode' }, (_$, e, next) => {
      written.push(e.value)
      return next(e)
    })
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    await commandText($)
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    expect(written).toEqual(['on', 'off'])
    expect(await commandText($)).toMatch(/^on for this session/)
  })

  test('writes the ready value that /handily reads when the session starts', async ($, on) => {
    engineBeneath(on)
    const ready: unknown[] = []
    on('state.set', { plugin: 'handily-reply-view', key: 'ready' }, (_$, e, next) => {
      ready.push(e.value)
      return next(e)
    })
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    expect(ready).toEqual([{ root: expect.stringMatching(/[\\/]handily-reply-view$/) }])
  })
})

describe('a very narrow reply', () => {
  for (const surface of SURFACES) {
    for (const width of [27, 28]) {
      viewTest(
        `in a reply of ${String(width)} columns the fold row leaves room for the gap and puts its buttons under the count on ${surface}`,
        async (_world, $) => {
          const columns = screenColumns(surface, width)
          const ui = await mountReply($, reply(LONG_REPLY), surface, columns)
          const folded = await sketchOf(ui, columns)
          expect(folded.slice(-2)).toEqual(
            onSurface(surface, [
              '',
              '~▸ 24 more lines~',
              `${' '.repeat(width - displayWidth(FOLD_BUTTONS))}${FOLD_BUTTONS}`,
            ]).slice(1),
          )
          expect(widerThan(folded, columns)).toEqual([])
          await ui.unmount()
        },
      )
    }

    viewTest(
      `in a reply of 30 columns the open fold row puts less and copy reply under its count at the lines of more on ${surface}`,
      async (_world, $) => {
        const columns = screenColumns(surface, 30)
        const ui = await mountReply($, reply(LONG_REPLY), surface, columns)
        const folded = await sketchOf(ui, columns)
        const at = folded.findIndex((line) => line.includes('▸'))
        await ui.press({ key: 'fold' })
        const opened = await sketchOf(ui, columns)
        expect(opened.slice(0, at)).toEqual(folded.slice(0, at))
        expect(opened.slice(at, at + 2)).toEqual(
          onSurface(surface, [
            '',
            '~▾ 24 more lines~',
            `${' '.repeat(30 - displayWidth(OPEN_BUTTONS))}${OPEN_BUTTONS}`,
          ]).slice(1),
        )
        expect(folded[at + 1]).toBe(opened[at + 1]?.replace('less', 'more'))
        expect(widerThan(opened, columns)).toEqual([])
        await ui.unmount()
      },
    )

    viewTest(
      `in a reply of 18 columns the fold row puts more and copy reply each on its own line on ${surface}`,
      async (world, $) => {
        const columns = screenColumns(surface, 18)
        const ui = await mountReply($, reply(LONG_REPLY), surface, columns)
        const folded = await sketchOf(ui, columns)
        expect(folded.slice(-3)).toEqual(
          onSurface(surface, [
            '',
            '~▸ 24 more lines~',
            `${' '.repeat(10)}[ more ]`,
            `${' '.repeat(4)}[ copy reply ]`,
          ]).slice(1),
        )
        expect(widerThan(folded, columns)).toEqual([])
        const at = folded.findIndex((line) => line.includes('▸'))
        await ui.press({ key: 'fold' })
        const opened = await sketchOf(ui, columns)
        expect(opened.slice(0, at)).toEqual(folded.slice(0, at))
        expect(opened.slice(at, at + 3)).toEqual(
          onSurface(surface, [
            '',
            '~▾ 24 more lines~',
            `${' '.repeat(10)}[ less ]`,
            `${' '.repeat(4)}[ copy reply ]`,
          ]).slice(1),
        )
        expect(widerThan(opened, columns)).toEqual([])
        await ui.press({ key: 'copy-reply' })
        expect(world.copies).toEqual([LONG_REPLY])
        await ui.unmount()
      },
    )

    viewTest(
      `in a reply of 12 columns the fold row cuts the copy reply label to fit and still copies on ${surface}`,
      async (world, $) => {
        const columns = screenColumns(surface, 12)
        const ui = await mountReply($, reply(LONG_REPLY), surface, columns)
        const folded = await sketchOf(ui, columns)
        expect(folded.slice(-2)).toEqual(
          onSurface(surface, ['', `${' '.repeat(4)}[ more ]`, '[ copy re… ]']).slice(1),
        )
        expect(widerThan(buttonLines(folded), columns)).toEqual([])
        expect(
          (await ui.find({ type: 'Text', text: '▸ 24 more lines' }))?.props.wrap,
        ).toBeUndefined()
        await ui.press({ key: 'copy-reply' })
        expect(world.copies).toEqual([LONG_REPLY])
        await ui.unmount()
      },
    )

    viewTest(
      `in a reply of 18 columns the copy button of a code block moves under its title on ${surface}`,
      async (world, $) => {
        const columns = screenColumns(surface, 18)
        const ui = await mountReply($, reply(FENCE), surface, columns)
        const drawn = await sketchOf(ui, columns)
        expect(drawn).toEqual(
          onSurface(surface, [
            'Here is the plan:',
            '',
            headSketch('plan', 'code', 18),
            `${' '.repeat(10)}[ copy ]`,
            '1. Write the mocks',
            '2. Ask the person',
          ]),
        )
        expect(widerThan(drawn, columns)).toEqual([])
        await ui.press({ key: 'block-1-copy' })
        expect(world.copies).toEqual(['1. Write the mocks\n2. Ask the person'])
        await ui.unmount()
      },
    )

    viewTest(
      `in a reply of 11 columns the copy button of a block with no tag moves under its rule on ${surface}`,
      async (_world, $) => {
        const columns = screenColumns(surface, 11)
        const ui = await mountReply($, reply('~~~\necho hi\n~~~'), surface, columns)
        const drawn = await sketchOf(ui, columns)
        expect(drawn).toEqual(
          onSurface(surface, [`~${'─'.repeat(11)}~`, `${' '.repeat(3)}[ copy ]`, 'echo hi']),
        )
        expect(widerThan(drawn, columns)).toEqual([])
        await ui.unmount()
      },
    )
  }

  viewTest(
    'in a reply of 12 columns the copy button of a block with no tag stands under its rule, with room for its pressed label',
    async (_world, $) => {
      const ui = await mountReply($, reply('~~~\necho hi\n~~~'), 'desktop', 12)
      expect(await sketchOf(ui, 12)).toEqual([`~${'─'.repeat(12)}~`, '    [ copy ]', 'echo hi'])
      await ui.unmount()
    },
  )

  viewTest(
    'the fold counts the two title rows of a code block in a narrow reply',
    async (_world, $) => {
      const lead = Array.from({ length: 27 }, (_, index) => `Line ${String(index + 1)}`)
      const text = [...lead, '', '```plan', '1. Write the mocks', '2. Ask the person', '```'].join(
        '\n',
      )
      const ui = await mountReply($, reply(text), 'desktop', 18)
      const folded = await sketchOf(ui, 18)
      expect(folded.slice(-6)).toEqual([
        '',
        headSketch('plan', 'code', 18),
        `${' '.repeat(10)}[ copy ]`,
        '~▸ 2 more lines~',
        `${' '.repeat(10)}[ more ]`,
        `${' '.repeat(4)}[ copy reply ]`,
      ])
      await ui.unmount()
    },
  )
})

describe('the glyph setting', () => {
  for (const surface of SURFACES) {
    test(`keeps glyphs nerd from the handily row at session start and draws the copy toasts with the nerd icons on ${surface}`, async ($, on) => {
      const world = engineBeneath(on)
      world.config = [glyphsRow('nerd')]
      await $.session.start({ cwd: '/work/app', surface, isInteractive: true })
      expect(world.glyphs).toEqual(['nerd'])
      const ui = await mountReply($, reply(LONG_REPLY), surface)
      await ui.press({ key: 'copy-reply' })
      world.copyResult = { isCopied: false, reason: 'no-clipboard' }
      await ui.press({ key: 'copy-reply' })
      expect(world.toasts).toEqual([
        { lines: ['\u{EAB2} Copied the reply as markdown', '54 lines'], timeoutMs: 6000 },
        {
          lines: [
            '\u{EA87} Not copied',
            'the clipboard took nothing',
            'a long text may not fit this terminal',
          ],
          timeoutMs: 10000,
        },
      ])
      await ui.unmount()
    })

    test(`keeps glyphs plain with no glyphs row and draws the plain copy toast on ${surface}`, async ($, on) => {
      const world = engineBeneath(on)
      await $.session.start({ cwd: '/work/app', surface, isInteractive: true })
      expect(world.glyphs).toEqual(['plain'])
      const ui = await mountReply($, reply(LONG_REPLY), surface)
      await ui.press({ key: 'copy-reply' })
      expect(world.toasts).toEqual([
        { lines: ['\u2713 Copied the reply as markdown', '54 lines'], timeoutMs: 6000 },
      ])
      await ui.unmount()
    })
  }

  test('reads the setting again after a config set of the glyphs row, and not after another row', async ($, on) => {
    const world = engineBeneath(on)
    world.config = [glyphsRow('plain')]
    await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
    world.config = [glyphsRow('nerd')]
    await setRow($, 'theme', 'engine')
    await setRow($, 'handily-reply-view.glyphs', 'handily-reply-view@niksavis')
    expect(world.glyphs).toEqual(['plain'])
    await setRow($, GLYPHS_KEY, 'handily@niksavis')
    expect(world.glyphs).toEqual(['plain', 'nerd'])
  })
})

describe('colour pass', () => {
  for (const surface of SURFACES) {
    viewTest(
      `the header cells draw bold in claude, the rules in subtle and a number cell in planMode on ${surface}`,
      async (_world, $) => {
        const ui = await mountReply($, reply(GATES_TABLE), surface)
        expect(await sketchOf(ui)).toEqual(
          onSurface(surface, ['The two mods ran their gates:', '', ...gatesDrawn(surface)]),
        )
        const headers = await ui.findAll({ type: 'Text', text: /^(Mod|Tests|Gate|Next)$/ })
        expect(headers.map((found) => [found.text, found.props.color, found.props.bold])).toEqual([
          ['Mod', 'claude', true],
          ['Tests', 'claude', true],
          ['Gate', 'claude', true],
          ['Next', 'claude', true],
        ])
        const rules = await ui.findAll({ type: 'Text', text: /^[│═╪]+$/ })
        expect(rules.length).toBeGreaterThan(0)
        expect(rules.filter((found) => found.props.color !== 'subtle')).toEqual([])
        expect((await ui.find({ type: 'Text', text: /^212$/ }))?.props.color).toBe('planMode')
        await ui.unmount()
      },
    )

    colourTest(
      `a cell draws inline code in permission, bold text bold and a link underlined in suggestion, counts only the shown text and copies its markdown on ${surface}`,
      { tableStyle: 'rules' },
      async (world, $) => {
        const ui = await mountReply($, reply(GATES_TABLE), surface)
        const drawn = await sketchOf(ui)
        expect(drawn.filter((line) => /`|\*\*|\]\(/.test(line))).toEqual([])
        const code = await ui.findAll({ type: 'Text', text: /^(handily-board|npm test)$/ })
        expect(code.map((found) => found.props.color)).toEqual(['permission', 'permission'])
        const bold = await ui.find({ type: 'Text', text: /^pass$/ })
        expect([bold?.props.bold, bold?.props.color]).toEqual([true, undefined])
        const link = await ui.find({ type: 'Text', text: /^design$/ })
        expect([link?.props.color, link?.props.underline]).toEqual(['suggestion', true])
        const indent = surface === 'terminal' ? 2 : 0
        expect(drawn.slice(3).map(bordersOf)).toEqual(
          Array.from({ length: 4 }, () => [indent + 14, indent + 22, indent + 29]),
        )
        await ui.press({ key: 'block-1-copy' })
        expect(world.copies).toEqual([GATES_MARKDOWN])
        await ui.unmount()
      },
    )

    colourTest(
      `the box style draws a full box with a double rule under the header and a rule between rows at 80 columns on the terminal and the rules layout on the desktop on ${surface}`,
      { tableStyle: 'box' },
      async (world, $) => {
        const ui = await mountReply($, reply(GATES_TABLE), surface)
        expect(await sketchOf(ui)).toEqual(
          onSurface(surface, ['The two mods ran their gates:', '', ...gatesDrawn(surface)]),
        )
        await ui.press({ key: 'block-1-copy' })
        expect(world.copies).toEqual([GATES_MARKDOWN])
        expect(world.debugLogs).toEqual([])
        await ui.unmount()
      },
    )

    colourTest(
      `the box style draws a full box at 40 columns on the terminal and the rules layout on the desktop on ${surface}`,
      { tableStyle: 'box' },
      async (_world, $) => {
        const ui = await mountReply($, reply(SMALL_TABLE), surface, 40)
        expect(await sketchOf(ui, 40)).toEqual(
          onSurface(surface, surface === 'terminal' ? SMALL_BOX : SMALL_RULES),
        )
        await ui.unmount()
      },
    )

    colourTest(
      `the table draws the rules layout when the setting is rules on ${surface}`,
      { tableStyle: 'rules' },
      async (_world, $) => {
        const ui = await mountReply($, reply(GATES_TABLE), surface)
        expect(await sketchOf(ui)).toEqual(
          onSurface(surface, ['The two mods ran their gates:', '', ...GATES_RULES]),
        )
        await ui.unmount()
      },
    )

    colourTest(
      `the table draws a box with a rule between every row on the terminal and the rules layout on the desktop when the setting is unset on ${surface}`,
      {},
      async (world, $) => {
        const ui = await mountReply($, reply(GATES_TABLE), surface)
        expect(await sketchOf(ui)).toEqual(
          onSurface(surface, ['The two mods ran their gates:', '', ...gatesDrawn(surface)]),
        )
        expect(world.debugLogs).toEqual([])
        await ui.unmount()
      },
    )

    for (const tableStyle of ['rules', 'box']) {
      colourTest(
        `under 40 columns the ${tableStyle} style draws one block for each row with coloured cells on ${surface}`,
        { tableStyle },
        async (_world, $) => {
          const columns = screenColumns(surface, 37)
          const ui = await mountReply($, reply(GATES_TABLE), surface, columns)
          expect((await sketchOf(ui, columns)).slice(2)).toEqual(
            onSurface(surface, ['', ...GATES_BLOCKS]).slice(1),
          )
          await ui.unmount()
        },
      )

      colourTest(
        `under 40 columns the ${tableStyle} style draws a small table that fits without a box on ${surface}`,
        { tableStyle },
        async (_world, $) => {
          const columns = screenColumns(surface, 37)
          const ui = await mountReply($, reply(SMALL_TABLE), surface, columns)
          expect(await sketchOf(ui, columns)).toEqual(
            onSurface(surface, [
              headSketch('table', 'table', 33, '1 row'),
              `${' '.repeat(8)}${TABLE_BUTTONS}`,
              '@*A*@ %│% @*B*@',
              '%══╪══%',
              '=1= %│% =2=',
            ]),
          )
          await ui.unmount()
        },
      )
    }

    colourTest(
      `a stored table style that is neither rules nor box draws the box on the terminal and the log names it on ${surface}`,
      { tableStyle: 'fancy' },
      async (world, $) => {
        const ui = await mountReply($, reply(GATES_TABLE), surface)
        expect(await sketchOf(ui)).toEqual(
          onSurface(surface, ['The two mods ran their gates:', '', ...gatesDrawn(surface)]),
        )
        expect(world.debugLogs).toEqual([TABLE_STYLE_REFUSAL])
        await ui.unmount()
      },
      { 'handily-reply-view@niksavis': { options: { tableStyle: 'fancy' } } },
    )

    colourTest(
      `the log names no stored table style when it holds box or belongs to another plugin on ${surface}`,
      { tableStyle: 'box' },
      async (world, $) => {
        const ui = await mountReply($, reply(GATES_TABLE), surface)
        expect(await sketchOf(ui)).toEqual(
          onSurface(surface, ['The two mods ran their gates:', '', ...gatesDrawn(surface)]),
        )
        expect(world.debugLogs).toEqual([])
        await ui.unmount()
      },
      {
        'handily-reply-view@niksavis': { options: { tableStyle: 'box' } },
        'handily-board@niksavis': { options: { tableStyle: 'fancy' } },
        'handily-reply-view-extra': { options: { tableStyle: 'fancy' } },
      },
    )

    viewTest(
      `the copy drawing button copies the drawn lines with no colour codes on ${surface}`,
      async (world, $) => {
        const width = replyWidth(surface, COLUMNS)
        const ui = await mountReply(
          $,
          reply(mermaidReply('Two diagrams:', MOCK_9_6_SOURCE, MOCK_9_7_SOURCE)),
          surface,
        )
        await ui.press({ key: 'block-1-drawing' })
        await ui.press({ key: 'block-2-drawing' })
        expect(world.copies).toEqual([
          drawnLines(MOCK_9_6_SOURCE, width).join('\n'),
          MOCK_9_7_DRAWING.join('\n'),
        ])
        expect(world.copies.filter((text) => text.includes(ESCAPE))).toEqual([])
        await ui.unmount()
      },
    )
  }

  for (const [diagram, source, coloured, links] of [
    ['flowchart', MOCK_9_6_SOURCE, MOCK_9_6_COLOURED, 'heads in claude and lines'],
    [
      'sequence',
      MOCK_9_7_SOURCE,
      MOCK_9_7_COLOURED,
      'messages in the key of the sender and lifelines',
    ],
    [
      'sequence',
      MOCK_9_7_ALT_SOURCE,
      MOCK_9_7_ALT_COLOURED,
      'messages in the key of the sender and lifelines',
    ],
  ] as const) {
    viewTest(
      `a terminal ${diagram} draws each box in the next key of the cycle, ${links} and labels in inactive: ${coloured[1] ?? ''}`,
      async (_world, $) => {
        const ui = await mountReply($, reply(mermaidReply('The flow:', source)))
        const drawn = await sketchOf(ui)
        expect(drawn.slice(3)).toEqual(coloured.map((line) => `  ${line}`.trimEnd()))
        expect(await ui.find({ type: 'Code' })).toBeUndefined()
        await ui.unmount()
      },
    )
  }

  colourTest(
    'an entity that names a private use character shows that character and starts no mark',
    { tableStyle: 'rules' },
    async (world, $) => {
      const ui = await mountReply($, reply('| Name | Note |\n| - | - |\n| &#xE001;x | `y` |'))
      expect((await sketchOf(ui))[3]).toBe('  \u{E001}x   %│% &y&')
      await ui.press({ key: 'block-0-text' })
      expect(world.copies).toEqual(['Name: \u{E001}x\nNote: y'])
      await ui.unmount()
    },
  )

  colourTest(
    'a code span of two backticks keeps a backtick inside it, and a code span with a space at each end drops one at each end',
    { tableStyle: 'rules' },
    async (world, $) => {
      const ui = await mountReply(
        $,
        reply('| Code | Tick |\n| - | - |\n| ``a`b`` | `` `tick` `` |'),
      )
      expect((await sketchOf(ui))[3]).toBe('  &a`b&  %│% &`tick`&')
      expect((await ui.find({ type: 'Text', text: /^a`b$/ }))?.props.color).toBe('permission')
      expect((await ui.find({ type: 'Text', text: /^`tick`$/ }))?.props.color).toBe('permission')
      await ui.press({ key: 'block-0-text' })
      expect(world.copies).toEqual(['Code: a`b\nTick: `tick`'])
      await ui.unmount()
    },
  )

  colourTest(
    'two underscores inside a word stay as written while two stars inside a word draw bold',
    { tableStyle: 'rules' },
    async (_world, $) => {
      const ui = await mountReply(
        $,
        reply('| Name | Note |\n| - | - |\n| my__private__var | x**bold**y |\n| __loud__ | ok |'),
      )
      expect((await sketchOf(ui)).slice(3)).toEqual([
        '  my__private__var %│% x*bold*y',
        '  *loud*             %│% ok',
      ])
      expect(await ui.find({ type: 'Text', text: /^my__private__var$/ })).toBeUndefined()
      expect((await ui.find({ type: 'Text', text: /^bold$/ }))?.props.bold).toBe(true)
      await ui.unmount()
    },
  )

  viewTest(
    'a box keeps its key of the cycle at 40 columns, where the flowchart turns top down',
    async (_world, $) => {
      const ui = await mountReply(
        $,
        reply(mermaidReply('The flow:', MOCK_9_6_SOURCE)),
        'terminal',
        40,
      )
      const drawn = await sketchOf(ui, 40)
      const lineOf = (label: string) => drawn.find((line) => line.includes(`│ ${label}`))
      expect(['Prompt', 'Reply', '◇ Table?', 'Columns'].map(lineOf)).toEqual([
        '       ^│ Prompt │^',
        '        =│ Reply │=',
        '      §│ ◇ Table? │§',
        '  ^│ Columns │^ =│ Engine │=',
      ])
      await ui.unmount()
    },
  )

  viewTest(
    'on the desktop a drawn diagram stays in the engine Code element with no colour',
    async (_world, $) => {
      const ui = await mountReply(
        $,
        reply(mermaidReply('Two diagrams:', MOCK_9_6_SOURCE, MOCK_9_7_SOURCE)),
        'desktop',
      )
      const codes = await ui.findAll({ type: 'Code' })
      expect(codes.map((found) => found.props.source)).toEqual([
        drawnLines(MOCK_9_6_SOURCE, COLUMNS).join('\n'),
        MOCK_9_7_DRAWING.join('\n'),
      ])
      expect(await ui.findAll({ type: 'Text', text: /[▶◀]/ })).toEqual([])
      await ui.unmount()
    },
  )
})
