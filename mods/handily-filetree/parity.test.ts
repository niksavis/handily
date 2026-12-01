import type { FsEntry, On } from 'claude-code'
import { describe, expect, test, type Mounted } from 'claude-code/testing'
import { displayWidth } from './hooks/width'
import {
  ROOT,
  PLUGIN,
  SURFACES,
  COLUMN_RULE_41,
  COLUMN_BUTTON,
  type GitAnswer,
  type World,
  file,
  folder,
  link,
  world,
  tree,
  paneProps,
  type Viewed,
  drawnOf,
  screen,
  treeLines,
  GIT_DIR,
  HASH,
  DOCKED_PANE,
  GIT_APP,
  changed,
  statusOf,
  APP_CHANGES,
  gitFolder,
  gitWorld,
  touch,
  mountSettled,
  openFiles,
  headerOf,
  SCOUT,
  boardKnowsScout,
  fakeTools,
  edit,
  read,
  mainEditsScoutReads,
  MIB,
  NUL,
  textFile,
  lineText,
  pressHotkey,
  numstatLine,
  SLOW_DIFF,
  type Found,
  propsOf,
  inlineCounted,
  changeIndex,
  glyphsRow,
  MARKDOWN_ICON,
  TYPESCRIPT_ICON,
  DEFAULT_ICON,
  nerdOn,
} from './fixtures/filetree-world'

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

const ABORTED = 'HooksError: handily-filetree: $.process.run(git) aborted'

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
