import { describe, expect, test, type Mounted } from 'claude-code/testing'
import { notFilledWhy } from './hooks/looking'
import { TOAST_COLUMNS, marked, toastText } from './hooks/toast'
import {
  ROOT,
  SURFACES,
  RULE_41,
  type GitAnswer,
  type GitRun,
  type World,
  file,
  folder,
  numbered,
  APP,
  world,
  screen,
  treeLines,
  GIT_APP,
  changed,
  untracked,
  statusOf,
  CLEAN,
  APP_CHANGES,
  gitFolder,
  gitWorld,
  openFiles,
  SCOUT,
  boardKnowsScout,
  fakeTools,
  edit,
  read,
  MIB,
  NUL,
  textFile,
  lineText,
  openRow,
  copyDesignPath,
} from './fixtures/filetree-world'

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

const HUNK_A = [
  '@@ -1,3 +1,4 @@',
  ' const a = 1',
  '-const b = 2',
  '+const b = 3',
  '+const c = 4',
  ' const d = 5',
].join('\n')

const HUNK_B = ['@@ -40,2 +41,2 @@', '-old', '+new', ' same'].join('\n')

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

async function folderDiff(
  ui: { press: Mounted['press'] },
  folders: readonly string[],
  path: string,
): Promise<void> {
  await openRow(ui, folders, path)
  await ui.press({ key: 'diff-folder' })
}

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
