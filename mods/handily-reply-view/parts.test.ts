import type { On, RenderPropsOf, TurnStepChunk, TurnStepResult } from 'claude-code'
import { describe, expect, mock, test, type Engine } from 'claude-code/testing'
import { treeOf } from './fixtures/layout'
import { nodesOf, sketchOf } from './fixtures/sketch'
import { drawsAsDiagram, FOLD_AFTER_ROWS, newKeptReply, type KeptReply } from './hooks/draw'
import {
  clearDrafts,
  closeDraft,
  draftIdOf,
  draftOf,
  hasLeftPlace,
  KEPT_ADOPTED,
  KEPT_REPLIES,
  keptReplyOf,
  leavePlace,
  newDrafts,
  showDraft,
} from './hooks/draft'
import { KEPT_LONG_REPLIES, newLongReplies, noteLong, runFoldKey } from './hooks/fold-keys'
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
const PAIRS = [
  ['a full reference', 'See [docs][d].', '● See [docs][d].', '  See docs (x.example).'],
  ['a reference with empty brackets', 'See [d][].', '● See [d][].', '  See d (x.example).'],
  ['words in single brackets', 'See [d] now.', '● See [d] now.', '  See d (x.example) now.'],
  [
    'words with no letter',
    'Fixed in [#343][d].',
    '● Fixed in [#343][d].',
    '  Fixed in #343 (x.example).',
  ],
  ['a picture reference', 'See ![docs][d].', '● See ![docs][d].', '  See docs (x.example).'],
  ['a picture inside a reference', '[![docs][d]][d]', '● [![docs][d]][d]', '  docs (x.example)'],
  ['a reference in a list', '- See [docs][d]', '● - See [docs][d]', '  • See docs (x.example)'],
  ['a reference in a quote', '> See [docs][d]', '● > See [docs][d]', '  ▌ See docs (x.example)'],
  ['a reference in a heading', '## See [docs][d]', '● ## See [docs][d]', '  See docs (x.example)'],
] as const
const PLAIN_PAIRS = [
  ['two keys', 'Press [Ctrl][C] to stop.'],
  ['two sets of a pattern', 'Match [a-z][0-9] or [A-Za-z][A-Za-z0-9]* here.'],
  ['an index', 'See [i][j].'],
  ['a pair in a code span', 'See `[docs][d]`.'],
] as const

function linksOf(text: string): unknown[] {
  return nodesOf(JSON.parse(treeOf(text, { columns: COLUMNS })))
    .filter((node) => node.type === 'Link')
    .map((node) => node.props?.href)
}

describe('a link by reference reads only the text above it', () => {
  for (const [what, line, written, linked] of PAIRS) {
    test(`${what} stays as written when its definition comes later`, () => {
      const text = `${line}\n\nPlain text.\n\n${DEFINED}\n`
      const rows = rowsOf(text, { isWhole: true })
      expect(rows[0]).toBe(written)
      expect(rows.at(-1)).toBe(`  ${DEFINED}`)
      expect(linksOf(text)).toEqual([])
      expect(movedRow(text, 1, { isWhole: true })).toBeNull()
    })

    test(`${what} is a link when its definition stands above`, () => {
      const text = `${DEFINED}\n\n${line}\n\nPlain text.\n`
      const rows = rowsOf(text, { isWhole: true })
      expect(rows.slice(0, 3)).toEqual([`● ${DEFINED}`, '', linked])
      expect(linksOf(text)).toEqual(['https://x.example'])
      expect(movedRow(text, 1, { isWhole: true })).toBeNull()
    })
  }

  for (const [what, line] of PLAIN_PAIRS) {
    test(`${what} with no definition is whole while the reply grows and at its end`, () => {
      const text = `${line}\n\nPlain text.\n`
      const [first = ''] = finishedTexts(text, 1)
      expect(rowsOf(first, { isWhole: true })).toEqual([`● ${line}`])
      expect(rowsOf(text, { isWhole: true })[0]).toBe(`● ${line}`)
      expect(movedRow(text, 1, { isWhole: true })).toBeNull()
    })
  }

  test('a table cell keeps a pair as written and links it to a definition above', () => {
    const table = '| A |\n| --- |\n| [docs][d] |'
    const below = [table, 'End.', DEFINED].join('\n\n')
    expect(rowsOf(below, { isWhole: true }).join('\n')).toContain('│ [docs][d] │')
    expect(movedRow(`${below}\n`, 1, { isWhole: true })).toBeNull()
    const above = [DEFINED, table, 'End.'].join('\n\n')
    const rows = rowsOf(above, { isWhole: true }).join('\n')
    expect(rows).toContain('│ docs')
    expect(rows).not.toContain('[docs][d]')
  })
})

describe('the line of a definition always shows', () => {
  for (const [what, lines] of [
    ['a list of sources', ['[1]: https://x.example/_a_b_', '[2]: https://y.example']],
    ['footnotes', ['[^1]: https://x.example', '[^2]: https://y.example']],
    ['a list with bullets', ['- [1]: https://x.example', '- [2]: https://y.example']],
    ['lines of a log', ['[info]: started', '[warn]: deprecated']],
    ['one address with two names', ['[d]: https://x.example', '[1]: https://x.example']],
    ['an address that is no web link', ['[d]: javascript:alert']],
  ] as const) {
    test(what, () => {
      const text = `See [docs][d] and [1].\n\nPlain text.\n\n${lines.join('\n')}\n\nEnd.\n`
      const rows = rowsOf(text, { isWhole: true })
      expect(rows.slice(4, -2)).toEqual(lines.map((line) => `  ${line}`))
      expect(linksOf(text)).toEqual([])
      expect(movedRow(text, 1, { isWhole: true })).toBeNull()
    })
  }

  for (const [what, lines] of [
    ['a list with one other item', ['- [docs]: https://x.example', '- other text']],
    ['a list with a nested item', ['- Sources', '    - [docs]: https://x.example']],
    ['a quote with a title', ['> Sources:', '>', '> [docs]: https://x.example']],
    ['the text under a heading line', ['Sources', '---', '[docs]: https://x.example']],
    ['an address on the next line', ['[docs]:', '  https://x.example']],
    ['a title with quotes in it', ['[docs]: https://x.example "a \\" b"']],
    ['a label with a bracket in it', ['[a\\]b]: https://x.example']],
  ] as const) {
    test(`${what} goes to Claude Code with no definition that it can hide`, () => {
      const text = `Use [docs] here.\n\n${lines.join('\n')}\n\nEnd.\n`
      const tree = treeOf(text, { isWhole: true })
      const sent = nodesOf(JSON.parse(tree)).flatMap((node) =>
        node.type === 'Markdown' ? String(node.props?.text).split('\n') : [],
      )
      expect(sent.filter((line) => /^[\s>-]*\[(?:\\.|[^\]\\])+\]:/.test(line))).toEqual([])
      expect(tree).toContain('https://x.example')
      expect(linksOf(text)).toEqual([])
      expect(movedRow(text, 1, { isWhole: true })).toBeNull()
    })
  }

  test('indented code is no definition and goes to Claude Code as written', () => {
    const text = 'Plain.\n\n    [C]: https://x.example\n\nPress [Ctrl][C].\n'
    expect(rowsOf(text, { isWhole: true }).at(-1)).toBe('  Press [Ctrl][C].')
    expect(treeOf(text, { isWhole: true })).toContain('    [C]: https://x.example')
  })

  test('two tables with a definition between them do not move', () => {
    const table = '| Key | Use |\n| --- | --- |\n| a | one |'
    const text = ['See [docs][d].', table, DEFINED, table, 'End.'].join('\n\n')
    expect(movedRow(text, 7, { isWhole: true, columns: 130 })).toBeNull()
  })

  test('two references where the second address has brackets do not move', () => {
    const text = `See [one][d] and [two][b].\n\n${DEFINED}\n\nText.\n\n[b]: https://y.example/A_(b)\n`
    expect(rowsOf(text, { isWhole: true })[0]).toBe('● See [one][d] and [two][b].')
    expect(movedRow(text, 1, { isWhole: true })).toBeNull()
  })
})

describe('each Markdown of a reply has its own key', () => {
  const keysOf = (tree: string) =>
    nodesOf(JSON.parse(tree)).flatMap((node) => (node.type === 'Markdown' ? [node.props?.key] : []))

  test('three texts with a code block between them', () => {
    const text = [
      '# A\n# B\n# C\nUse [docs].',
      PARTS.code,
      '# D\nUse [docs].',
      PARTS.code,
      'Use [docs].',
    ].join('\n\n')
    for (const kept of [undefined, newKeptReply()]) {
      const keys = keysOf(treeOf(text, { isWhole: true, kept }))
      expect(keys.length).toBe(3)
      expect(new Set(keys).size).toBe(3)
    }
  })

  test('an open reply where the fold row stands inside one text', () => {
    const text = Array.from({ length: 60 }, (_, at) => `Line ${String(at)} of [docs]`).join('\n')
    const keys = keysOf(treeOf(text, {}, 'open'))
    expect(keys.length).toBe(2)
    expect(new Set(keys).size).toBe(2)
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

describe('an answer that is no longer the newest one', () => {
  const answerOf = (at: number) => `Answer ${String(at)}.\n\n${join('code', 'table', 'heading')}`

  function newAnswers() {
    const drafts = newDrafts()
    const drawRow = (at: number) => {
      const kept = keptReplyOf(
        drafts,
        `reply-${String(at)}`,
        draftOf(drafts, `reply-${String(at)}`, answerOf(at)),
      )
      const before = kept.made
      const tree = treeOf(answerOf(at), { kept })
      return { tree, made: kept.made - before }
    }
    const arrive = (at: number) => {
      const { kept } = showDraft(drafts, answerOf(at), at)
      treeOf(answerOf(at), { kept })
      closeDraft(drafts, answerOf(at))
      return drawRow(at)
    }
    return { drafts, drawRow, arrive }
  }

  test('a new answer calculates no part of the answer before it again', () => {
    const { arrive, drawRow } = newAnswers()
    const parts = [1, 2, 3, 4, 5, 6].map((at) => {
      arrive(at)
      return at === 1 ? 0 : drawRow(at - 1).made
    })
    expect(parts).toEqual([0, 0, 0, 0, 0, 0])
  })

  test('the answer before the newest one draws the same tree as a calculation from zero', () => {
    const { arrive, drawRow } = newAnswers()
    arrive(1)
    arrive(2)
    expect(drawRow(1).tree).toBe(treeOf(answerOf(1), {}))
  })

  test('the drawings of the last 4 answers stay and an older answer is calculated again', () => {
    const { drafts, arrive, drawRow } = newAnswers()
    for (let at = 1; at <= 20; at += 1) arrive(at)
    expect(drafts.kept.size).toBe(KEPT_REPLIES)
    expect([17, 18, 19, 20].map((at) => drawRow(at).made)).toEqual([0, 0, 0, 0])
    expect(drawRow(1).made).toBeGreaterThan(0)
    expect(drafts.kept.size).toBe(KEPT_REPLIES)
  })

  test('a table in the same row shows a link when a later text brings its definition', () => {
    const drafts = newDrafts()
    const table = '| Page |\n| --- |\n| [docs] |'
    const freshOf = (value: string) => treeOf(value, { linksAhead: true })
    const drawText = (value: string) =>
      treeOf(value, {
        linksAhead: true,
        kept: keptReplyOf(drafts, 'reply-1', draftOf(drafts, 'reply-1', value)),
      })
    const linked = `${table}\n\n${PARTS.definition}`
    expect(freshOf(linked)).toContain('https://x.example')
    expect(drawText(table)).toBe(freshOf(table))
    expect(drawText(linked)).toBe(freshOf(linked))
    expect(drawText(table)).toBe(freshOf(table))
  })

  test('the end of a session drops the kept drawings', () => {
    const { drafts, arrive } = newAnswers()
    arrive(1)
    clearDrafts(drafts)
    expect(drafts.kept.size).toBe(0)
  })
})

describe('the lists of a long session', () => {
  test('3000 replies that were opened while they streamed keep the newest 500', () => {
    const drafts = newDrafts()
    for (let at = 1; at <= 3000; at += 1) {
      showDraft(drafts, `Answer ${String(at)}`, at).isPressed = true
      closeDraft(drafts, `Answer ${String(at)}`)
      draftOf(drafts, `reply-${String(at)}`, `Answer ${String(at)}`)
    }
    expect(drafts.adopted.size).toBe(KEPT_ADOPTED)
    expect(draftIdOf(drafts, 'reply-2501')).toBeDefined()
    expect(draftIdOf(drafts, 'reply-2500')).toBeUndefined()
  })

  test('/replies less reads at most 500 folds after 3000 long replies and more opens the last one', async () => {
    const readsAfter = async (count: number) => {
      const replies = newLongReplies()
      for (let at = 1; at <= count; at += 1) noteLong(replies, `reply-${String(at)}`, true)
      let reads = 0
      const opened: string[] = []
      const port = {
        foldOf: () => {
          reads += 1
          return Promise.resolve('folded' as const)
        },
        keep: (id: string) => {
          opened.push(id)
          return Promise.resolve()
        },
      }
      await runFoldKey(replies, port, 'less')
      const lessReads = reads
      await runFoldKey(replies, port, 'more')
      return { lessReads, opened }
    }
    expect(await readsAfter(100)).toEqual({ lessReads: 100, opened: ['reply-100'] })
    expect(await readsAfter(3000)).toEqual({
      lessReads: KEPT_LONG_REPLIES,
      opened: ['reply-3000'],
    })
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
