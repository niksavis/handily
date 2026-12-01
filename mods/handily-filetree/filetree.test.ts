import type { ConfigValue, FsEntry, On, RenderSurface } from 'claude-code'
import { describe, expect, test, type Engine } from 'claude-code/testing'
import {
  ROOT,
  PLUGIN,
  PANE,
  SURFACES,
  COLUMN_RULE_41,
  CONTROLS,
  NOW_EMPTY,
  file,
  folder,
  link,
  numbered,
  APP,
  world,
  start,
  tree,
  paneProps,
  mountFiles,
  screen,
  ruleOn,
  controlsOn,
  treeLines,
  inlineRow,
  GIT_DIR,
  HASH,
  DOCKED_PANE,
  GIT_APP,
  changed,
  untracked,
  statusOf,
  CLEAN,
  UPSTREAM_LINE,
  APP_CHANGES,
  gitFolder,
  gitWorld,
  touch,
  openTab,
  mountSettled,
  openFiles,
  headerOf,
  underTool,
  SCOUT,
  boardKnowsScout,
  fakeTools,
  read,
  mainEditsScoutReads,
  type ShellRun,
  shellTools,
  bash,
  trackedFile,
  written,
  modified,
  WORK_APP,
  WORK_CHANGES,
  WORK_CONTROLS,
  WORK_NOTE,
  mountWork,
  workTouches,
  CUT_NOTE,
  taskWork,
  taskTab,
  taskScene,
  editScene,
  threeEdits,
  workFiles,
  pressHotkey,
  numstatLine,
  SLOW_DIFF,
  propsOf,
  inlineCounted,
  changeIndex,
  GLYPHS_KEY,
  glyphsRow,
  copyDesignPath,
  MARKDOWN_ICON,
  TYPESCRIPT_ICON,
  DEFAULT_ICON,
  nerdOn,
} from './fixtures/filetree-world'

function renamed(xy: string, path: string, from: string): string {
  return `2 ${xy} N... 100644 100644 100644 ${HASH} ${HASH} R100 ${path}\0${from}\0`
}

function conflicted(path: string): string {
  return `u UU N... 100644 100644 100644 100644 ${HASH} ${HASH} ${HASH} ${path}\0`
}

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

const WIDGET_CRITERION =
  'When a pane of handily-board, handily-filetree or handily-tests renders in the widget placement, it draws no button, as the types say a click may not reach a widget'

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

async function setRow($: Engine, key: string, value: ConfigValue, plugin: string): Promise<void> {
  await $.config.set({
    key,
    value,
    previous: 'plain',
    provider: { plugin, tier: 'user' },
    origin: { kind: 'composer' },
  })
}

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
