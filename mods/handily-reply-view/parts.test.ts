import type { On, RenderPropsOf, TurnStepChunk, TurnStepResult } from 'claude-code'
import { describe, expect, mock, test, type Engine } from 'claude-code/testing'
import { treeOf } from './fixtures/layout'
import { nodesOf, sketchOf } from './fixtures/sketch'
import { drawsAsDiagram, FOLD_AFTER_ROWS, newKeptReply, type KeptReply } from './hooks/draw'
import { closeDraft, hasLeftPlace, leavePlace, newDrafts, showDraft } from './hooks/draft'
import { newPartReader } from './hooks/parts'

const COLUMNS = 80
const VIEWPORT = { columns: COLUMNS, rows: 60 }
const FOLD_MARK = /^ *▸ /
const STEP = { turnId: 'turn-1', index: 0, model: 'opus', messageCount: 1 }
const RESULT: TurnStepResult = {
  turnId: 'turn-1',
  index: 0,
  answer: '',
  toolUses: [],
  stopReason: 'end_turn',
  usage: null,
}
const SPINNER: RenderPropsOf['Spinner'] = {
  word: 'Sauteing',
  message: null,
  suffix: '…',
  mode: 'responding',
}

const PARTS = {
  heading: '## A heading',
  setext: 'A title\n=======',
  paragraph: 'One paragraph with 12 ms\nand a second line of it.',
  tight: '- one\n- two\n  - below\n- three',
  loose: '1. first\n\n2. second\n\n   more of it\n\n3. third',
  quote: '> [!NOTE]\n> A note.',
  table: '| Step | Time |\n| --- | --- |\n| read | 3 ms |\n| write | 40 ms |',
  code: `\`\`\`ts\n${Array.from({ length: 12 }, (_, at) => `const v${String(at)} = ${String(at)}`).join('\n\n')}\n\`\`\``,
  diagram: '```mermaid\nflowchart LR\n  A[Read] --> B[Write]\n```',
  definition: '[docs]: https://x.example',
} as const

type PartName = keyof typeof PARTS

const NAMES = Object.keys(PARTS) as PartName[]

function join(...names: PartName[]): string {
  return names.map((name) => PARTS[name]).join('\n\n')
}

function newReader() {
  return newPartReader({
    sharesRow: true,
    drawsAsDiagram: (fence) => drawsAsDiagram(true, fence),
  })
}

function finishedTexts(text: string, size: number): string[] {
  const reader = newReader()
  const found: string[] = []
  for (let at = 0; at < text.length; at += size) {
    const finished = text.slice(0, reader.read(text.slice(at, at + size)))
    if (finished !== (found.at(-1) ?? '')) found.push(finished)
  }
  return found
}

type View = { isWhole: boolean; columns?: number; kept?: KeptReply }

function rowsOf(text: string, { isWhole, columns = COLUMNS, kept }: View): string[] {
  const tree: unknown = JSON.parse(treeOf(text, { columns, isWhole, kept }))
  return sketchOf(tree, columns).filter((line) => !FOLD_MARK.test(line))
}

function movedRow(text: string, size: number, view: View): string | null {
  let before: string[] = []
  for (const part of [...finishedTexts(text, size), text]) {
    const after = rowsOf(part, view)
    const moved = before.find((line, index) => line !== after[index])
    if (moved !== undefined) return moved
    before = after
  }
  return null
}

describe('a part is finished at its end and not before', () => {
  for (const [name, text, parts] of [
    ['a paragraph ends at its blank line', 'One\ntwo\n\nThree\n', ['One\ntwo\n']],
    ['a heading ends with its line', '## Title\nText\n', ['## Title\n']],
    ['a title over a rule stays one part', 'Title\n===\n\nText\n', ['Title\n===\n']],
    ['a list ends at the text after it', '- a\n\n- b\n\nText\n', ['- a\n\n- b\n']],
    [
      'a table ends at the text after it',
      '| a |\n|---|\n| 1 |\n\nText\n',
      ['| a |\n|---|\n| 1 |\n'],
    ],
    ['an open code block is no part', '```ts\na\n\nb\n', []],
    ['a code block ends at its fence', '```ts\na\n\nb\n```\n', ['```ts\na\n\nb\n```\n']],
  ] as const) {
    test(name, () => {
      expect(finishedTexts(text, 1).map((part) => part.trimEnd())).toEqual(
        parts.map((part) => part.trimEnd()),
      )
    })
  }

  test('a table waits for a diagram that can stand beside it', () => {
    const [first] = finishedTexts(join('table', 'diagram', 'paragraph') + '\n\nEnd\n', 1)
    expect(first?.trimEnd()).toBe(join('table', 'diagram'))
  })
})

describe('a row on the screen does not change while the reply grows', () => {
  for (const first of NAMES) {
    test(`a reply that starts with the part ${first}`, () => {
      const moved = NAMES.flatMap((second) =>
        [7, 24].flatMap((size) => {
          const row = movedRow(join(first, second, 'paragraph'), size, { isWhole: false })
          return row === null ? [] : [`${second}: ${row}`]
        }),
      )
      expect(moved).toEqual([])
    })
  }

  test('a table and a diagram that stand side by side', () => {
    const text = join('paragraph', 'table', 'diagram', 'paragraph')
    const narrow = rowsOf(text, { isWhole: true }).length
    expect(rowsOf(text, { isWhole: true, columns: 130 }).length).toBeLessThan(narrow)
    expect(movedRow(text, 7, { isWhole: true, columns: 130 })).toBeNull()
  })

  for (const isWhole of [false, true]) {
    test(`a reply over the fold when it draws ${isWhole ? 'whole' : 'folded'}`, () => {
      const text = [...NAMES, ...NAMES.toReversed()].map((name) => PARTS[name]).join('\n\n')
      expect(rowsOf(text, { isWhole: true }).length).toBeGreaterThan(FOLD_AFTER_ROWS * 2)
      expect(movedRow(text, 24, { isWhole })).toBeNull()
    })
  }
})

const DEFINED = '[d]: https://x.example'
const REFERENCES = [
  ['a full reference with its definition at the end', 'See [docs][d].', '● See docs.', 1],
  ['a reference with empty brackets', 'See [d][].', '● See d.', 1],
  ['a picture reference', 'See ![docs][d].', '● See docs.', 1],
  ['a picture inside a reference', 'See [![docs][d]][d].', '● See docs.', 1],
  ['bold words in a reference', 'See **[docs][d]** now.', '● See docs now.', 0],
  ['a reference in a numbered list', '1. See [docs][d]', '● 1. See docs', 1],
  ['a reference in a list', '- See [docs][d]', '● • See docs', 1],
  ['a reference in a quote', '> See [docs][d]', '● ▌ See docs', 1],
  ['a reference with no definition', 'See [docs][other].', '● See docs.', 0],
  ['an index that looks like a reference', 'See [i][j].', '● See [i][j].', 0],
  ['a reference in a code span', 'See `[docs][d]`.', '● See `[docs][d]`.', 0],
  ['words in single brackets', 'See [d] now.', '● See [d] now.', 0],
] as const

function linksOf(text: string): unknown[] {
  return nodesOf(JSON.parse(treeOf(text, { columns: COLUMNS })))
    .filter((node) => node.type === 'Link')
    .map((node) => node.props?.href)
}

describe('a link by reference never shows its brackets', () => {
  for (const [what, line, row, links] of REFERENCES) {
    const text = `${line}\n\nPlain text.\n\n${DEFINED}\n`
    const address = Array.from({ length: links }, () => 'https://x.example')

    test(`${what} while the reply grows`, () => {
      const [first = ''] = finishedTexts(text, 1)
      expect(first.trimEnd()).toBe(line)
      expect(rowsOf(first, { isWhole: true })).toEqual([row])
      expect(movedRow(text, 1, { isWhole: true })).toBeNull()
    })

    test(`${what} at the end`, () => {
      const source = links === 0 ? ['', `  ${DEFINED}`] : []
      expect(rowsOf(text, { isWhole: true })).toEqual([row, '', '  Plain text.', ...source])
      expect(linksOf(text)).toEqual(address)
    })
  }

  test('a definition above gives the address at once, also to words in single brackets', () => {
    const text = `${DEFINED}\n\nSee [d] and [docs][D].\n`
    expect(rowsOf(text, { isWhole: true })).toEqual([
      `● ${DEFINED}`,
      '',
      '  See d (x.example) and docs (x.example).',
    ])
    expect(linksOf(text)).toEqual(['https://x.example', 'https://x.example'])
    expect(movedRow(text, 1, { isWhole: true })).toBeNull()
  })

  test('a list of sources keeps each address that no link above it has', () => {
    const sources = [
      '[1]: https://x.example/_a_b_',
      '[2]: https://y.example',
      '[3]: https://z.example',
    ]
    const text = `Read [1].\n\nRead [the second][2].\n\n${sources.join('\n')}\n`
    expect(rowsOf(text, { isWhole: true })).toEqual([
      '● Read [1].',
      '',
      '  Read the second.',
      '',
      '  [1]: https://x.example/_a_b_',
      '  [3]: https://z.example',
    ])
    expect(linksOf(text)).toEqual(['https://y.example'])
    expect(movedRow(text, 1, { isWhole: true })).toBeNull()
  })

  test('a reference in prose that Claude Code draws keeps the address in its own line', () => {
    const text = `See [docs][d] and <b>more</b>.\n\n${DEFINED}\n`
    const engine = nodesOf(JSON.parse(treeOf(text, { columns: COLUMNS })))
      .filter((node) => node.type === 'Markdown')
      .map((node) => node.props?.text ?? node.children)
    expect(JSON.stringify(engine)).toContain('See docs and')
    expect(rowsOf(text, { isWhole: true }).at(-1)).toBe(`  ${DEFINED}`)
    expect(movedRow(text, 1, { isWhole: true })).toBeNull()
  })

  test('a reference in a heading shows its words over the rule of the heading', () => {
    const text = `## See [docs][d]\n\nPlain text.\n\n${DEFINED}\n`
    expect(rowsOf(text, { isWhole: true }).slice(0, 2)).toEqual(['● See docs', '  ━━━━━━━━'])
    expect(linksOf(text)).toEqual(['https://x.example'])
    expect(movedRow(text, 1, { isWhole: true })).toBeNull()
  })

  test('a definition behind a code block reaches a reference before it', () => {
    const text = `See [docs][d].\n\n${PARTS.code}\n\n${DEFINED}\n`
    expect(linksOf(text)).toEqual(['https://x.example'])
    expect(movedRow(text, 7, { isWhole: true })).toBeNull()
  })

  for (const [place, before, cell] of [
    ['below', false, '│ docs │'],
    ['above', true, '│ docs'],
  ] as const) {
    test(`a reference in a table cell with its definition ${place}`, () => {
      const table = '| A |\n| --- |\n| [docs][d] |'
      const text = (before ? [DEFINED, table, 'End.'] : [table, 'End.', DEFINED]).join('\n\n')
      const rows = rowsOf(`${text}\n`, { isWhole: true }).join('\n')
      expect(rows).toContain(cell)
      expect(rows).not.toContain('[docs][d]')
      expect(rows).toContain(DEFINED)
      expect(movedRow(`${text}\n`, 1, { isWhole: true })).toBeNull()
    })
  }

  test('an address that would show beside its words does not change the row', () => {
    const text = 'See [docs][d].\n\nPlain text.\n\n[d]: javascript:alert\n'
    expect(rowsOf(text, { isWhole: true })).toEqual([
      '● See docs.',
      '',
      '  Plain text.',
      '',
      '  [d]: javascript:alert',
    ])
    expect(linksOf(text)).toEqual([])
    expect(movedRow(text, 1, { isWhole: true })).toBeNull()
  })
})

describe('a finished part is formatted once', () => {
  test('a reply that grows part by part formats each part one time and draws the same rows', () => {
    const text = Array.from(
      { length: 4 },
      (_, at) => `Group ${String(at)}.\n\n${join('code', 'table')}`,
    ).join('\n\n')
    const kept = newKeptReply()
    const grown = [...finishedTexts(text, 24), text]
    for (const part of grown)
      expect(rowsOf(part, { isWhole: false, kept })).toEqual(rowsOf(part, { isWhole: false }))
    expect(grown.length).toBeGreaterThan(8)
    expect(kept.made).toBe(12)
  })

  test('a part that grows with its neighbors keeps only its last version', () => {
    const text = Array.from({ length: 40 }, (_, at) => `See [${String(at)}].`).join('\n\n')
    const kept = newKeptReply()
    for (const part of [...finishedTexts(text, 24), text]) rowsOf(part, { isWhole: true, kept })
    expect(kept.made).toBeGreaterThan(10)
    expect(kept.items.size).toBe(1)
  })

  test('a new width formats the parts again', () => {
    const kept = newKeptReply()
    const text = join('paragraph', 'table')
    treeOf(text, { columns: 80, kept })
    const narrow = treeOf(text, { columns: 50, kept })
    expect(narrow).toBe(treeOf(text, { columns: 50 }))
  })
})

const LONG = Array.from({ length: 40 }, (_, at) => `Line ${String(at)}\n\n`).join('')

function text(value: string): TurnStepChunk {
  return { kind: 'text', index: 0, text: value }
}

type Wait = { reached: Promise<void>; open: () => void; stop: () => Promise<void> }

function newWait(): Wait {
  let arrive = (): void => undefined
  let open = (): void => undefined
  const reached = new Promise<void>((resolve) => {
    arrive = resolve
  })
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return {
    reached,
    open,
    stop: async () => {
      arrive()
      await opened
    },
  }
}

type Site = { isFullscreen: boolean; isRefused: boolean }

const INLINE: Site = { isFullscreen: false, isRefused: false }

async function streaming($: Engine, on: On, before: string, after: string, site = INLINE) {
  const wait = newWait()
  const viewport = { ...VIEWPORT, isFullscreen: site.isFullscreen }
  const placed: string[] = []
  const clock = mock.clock(on, { now: 1_000 })
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('settings.read', () => ({ value: {} }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('ui.render', () => ({ type: 'engine', ref: 0 }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.place', (_$, { id }) => {
    placed.push(id)
    return {
      value: site.isRefused
        ? { isPlaced: false, reason: 'no room' }
        : { isPlaced: true, requestId: id },
    }
  })
  on('turn.step', async function* () {
    yield text(before)
    await wait.stop()
    yield text(after)
    return RESULT
  })
  await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
  const mountSpinner = () =>
    $.ui.mount({
      plugin: 'handily-reply-view',
      surface: 'terminal',
      component: 'Spinner',
      props: SPINNER,
      requestId: 'spinner',
      viewport,
    })
  const early = await mountSpinner()
  await early.drawn()
  await early.unmount()
  const read: string[] = []
  const done = (async () => {
    for await (const chunk of $.turn.step(STEP)) if (chunk.kind === 'text') read.push(chunk.text)
  })()
  await wait.reached
  const spinner = await mountSpinner()
  const mountPlace = (id: string) =>
    $.ui.mount({
      plugin: 'handily-reply-view',
      surface: 'terminal',
      component: 'Placed',
      props: { id, plugin: 'handily-reply-view' },
      requestId: id,
      viewport,
    })
  const finish = async (ended: () => Promise<void> = () => Promise.resolve()) => {
    wait.open()
    await done
    await ended()
    return $.ui.mount({
      plugin: 'handily-reply-view',
      surface: 'terminal',
      component: 'AssistantMessage',
      props: { text: before + after, isFirstOfReply: true },
      requestId: 'reply-1',
      viewport,
    })
  }
  return { clock, read, spinner, placed, mountPlace, finish }
}

function shown(ui: { drawn: () => unknown }): Promise<string[]> {
  return Promise.resolve(ui.drawn()).then((tree) => sketchOf(tree, COLUMNS))
}

describe('a streaming reply draws part by part', () => {
  test('the finished parts stand above the spinner and the open part waits', async ($, on) => {
    const { read, spinner, finish } = await streaming($, on, 'One **bold**.\n\nTwo **half', '** x.')
    expect(await shown(spinner)).toEqual(['● One bold.', '(engine)'])
    expect(read).toEqual([])
    const reply = await finish()
    expect(read).toEqual(['One **bold**.\n\nTwo **half', '** x.'])
    expect(await shown(reply)).toEqual(['● One bold.', '', '  Two half x.'])
    expect(await shown(spinner)).toEqual(['(engine)'])
  })

  test('a link definition at the end does not change the look of the parts before it', async ($, on) => {
    const { spinner, finish } = await streaming(
      $,
      on,
      'Wait for **3** s.\n\nNext\n',
      '\n[docs]: https://x.example\n',
    )
    const [first] = await shown(spinner)
    expect(first).toBe('● Wait for 3 s.')
    expect((await shown(await finish()))[0]).toBe(first)
  })

  test('a press on the fold row opens the reply while it streams', async ($, on) => {
    const { spinner, finish } = await streaming($, on, LONG, 'Last.\n')
    await spinner.press({ key: 'fold' })
    expect((await shown(spinner)).join('\n')).toContain('Line 38')
    await finish()
  })

  test('a reply that was opened while it streamed is open at its end', async ($, on) => {
    const { spinner, finish } = await streaming($, on, LONG, 'Last.\n')
    await spinner.press({ key: 'fold' })
    const reply = await finish()
    expect((await shown(reply)).join('\n')).toContain('Last.')
    await reply.press({ key: 'fold' })
    expect((await shown(reply)).join('\n')).not.toContain('Last.')
  })

  test('/replies less folds a reply that was opened while it streamed', async ($, on) => {
    const { spinner, finish } = await streaming($, on, LONG, 'Last.\n')
    await spinner.press({ key: 'fold' })
    const reply = await finish()
    expect((await shown(reply)).join('\n')).toContain('Last.')
    const { text: answer } = await $.command.run({
      command: 'replies',
      args: 'less',
      origin: { kind: 'sdk' },
      presentation: { isFullscreen: false, columns: COLUMNS },
    })
    expect(answer).toBe(
      'Folded the last opened reply. /replies more opens the last long reply again.',
    )
    expect((await shown(reply)).join('\n')).not.toContain('Last.')
  })

  test('in a full window the finished parts stand in the place of the reply', async ($, on) => {
    const { placed, mountPlace, finish } = await streaming($, on, 'One.\n\nTwo', ' x.', {
      isFullscreen: true,
      isRefused: false,
    })
    expect(placed).toHaveLength(1)
    const place = await mountPlace(placed[0] ?? '')
    const row = await place.drawn()
    expect(sketchOf(row, COLUMNS)).toEqual(['● One.'])
    expect(nodesOf(row)[0]?.props?.width).toBe('100%')
    const reply = await finish(async () => {
      expect(await shown(place)).toEqual(['(engine)'])
    })
    expect(await shown(reply)).toEqual(['● One.', '', '  Two x.'])
  })

  test('in a full window the reply does not wait for a place out of sight', async ($, on) => {
    const { clock, spinner, finish } = await streaming($, on, 'One.\n\nTwo', ' x.', {
      isFullscreen: true,
      isRefused: false,
    })
    expect(await shown(spinner)).toEqual(['(engine)'])
    const mounted = { isDrawn: false }
    const reply = finish().finally(() => {
      mounted.isDrawn = true
    })
    while (!mounted.isDrawn) await clock.advance(100)
    expect(await shown(await reply)).toEqual(['● One.', '', '  Two x.'])
  })

  test('the parts stand above the spinner when the window refuses the place', async ($, on) => {
    const { spinner, placed, finish } = await streaming($, on, 'One.\n\nTwo', ' x.', {
      isFullscreen: true,
      isRefused: true,
    })
    expect(placed).toHaveLength(1)
    expect(await shown(spinner)).toEqual(['● One.', '(engine)'])
    await finish()
  })
})

describe('the finished reply takes the place of its parts', () => {
  const placedDraft = () => {
    const drafts = newDrafts()
    const draft = showDraft(drafts, 'One.', 1_000)
    draft.isPlaced = true
    closeDraft(drafts, 'One.')
    return { drafts, draft }
  }

  test('it waits until the place is empty', async () => {
    const { drafts, draft } = placedDraft()
    const order: string[] = []
    const left = hasLeftPlace(draft).then(() => order.push('reply'))
    leavePlace(drafts, 'the place of an older reply')
    await Promise.resolve()
    order.push('empty')
    leavePlace(drafts, draft.id)
    await left
    expect(order).toEqual(['empty', 'reply'])
  })

  test('it does not wait for a place that is empty or was never given', async () => {
    const { drafts, draft } = placedDraft()
    leavePlace(drafts, draft.id)
    await hasLeftPlace(draft)
    draft.isPlaced = false
    draft.hasLeft = false
    await hasLeftPlace(draft)
    expect(drafts.last).toBe(draft)
  })
})
