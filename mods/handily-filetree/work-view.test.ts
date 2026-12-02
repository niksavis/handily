import type { FsEntry, On, RenderSurface } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import {
  ROOT,
  PLUGIN,
  PANE,
  SURFACES,
  CONTROLS,
  NOW_EMPTY,
  file,
  folder,
  numbered,
  APP,
  world,
  start,
  tree,
  isViewShown,
  mountFiles,
  paneProps,
  screen,
  ruleOn,
  controlsOn,
  treeLines,
  inlineRow,
  GIT_DIR,
  DOCKED_PANE,
  GIT_APP,
  changed,
  untracked,
  statusOf,
  CLEAN,
  UPSTREAM_LINE,
  APP_RECORDS,
  gitWorld,
  touch,
  openTab,
  mountSettled,
  openFiles,
  headerOf,
  SCOUT,
  HELPER,
  boardKnowsScout,
  fakeTools,
  edit,
  read,
  mainEditsScoutReads,
  type ShellRun,
  shellTools,
  bash,
  WORK_APP,
  WORK_CHANGES,
  WORK_CONTROLS,
  WORK_NOTE,
  mountWork,
  mountDefault,
  workTouches,
  CUT_NOTE,
  boardTasks,
  taskWork,
  taskTab,
  taskScene,
} from './fixtures/filetree-world'

const KEYED_COLUMN_BUTTON = '[ i: +/- ]'

const WORK_TREE = [
  '▾ docs/  M2 ?1',
  '  M design.md             ◦ scout      2s',
  '  ? filetree.md',
  '  M mocks.md',
  '▾ hooks/  M1 D1',
  '  D old-pane.tsx',
  '  M pane.tsx              ✎ main       4s',
  '    register.tsx          ◦ scout     40s',
  '▸ scratch/  ?',
  'M README.md',
  WORK_NOTE,
]

const ALL_TREE = [
  '▸ .git/  not listed',
  '▸ node_modules/  not listed',
  '▸ docs/  M2 ?1            ◦ scout      2s',
  '▸ hooks/  M1 D1           ✎ main       4s',
  '▸ scratch/  ?',
  '▸ scripts/',
  '  .gitignore',
  'M README.md',
]

const CHAIN_APP: [string, FsEntry[]][] = [['.', [folder('docs'), folder('src'), folder('test')]]]

const CHAIN_CHANGES = statusOf([
  changed('.M', 'src/api/routes/users.ts'),
  changed('.M', 'src/api/auth/session.ts'),
  untracked('test/api/users.test.ts'),
  untracked('docs/notes/draft/plan.md'),
])

const CHAIN_TREE = [
  '▾ docs/notes/draft/  ?1',
  '  ? plan.md',
  '▾ src/api/  M2',
  '  ▾ auth/  M1',
  '    M session.ts',
  '  ▾ routes/  M1',
  '    M users.ts',
  '▾ test/api/  ?1',
  '  ? users.test.ts',
  WORK_NOTE,
]

const MANY_CHANGED = Array.from({ length: 10 }, (_, at) =>
  Array.from({ length: 5 }, (_, index) => `src/m${String(at)}/f${String(index)}.ts`),
).flat()

const ROOT_FILES = numbered(1001)

function padded(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, at) => `${prefix}${String(at).padStart(3, '0')}.ts`)
}

const TASK_TOUCH_CRITERION =
  'When a file is touched while task 2 is in progress, the touch records task 2.'

const TASK_FILES_CRITERION =
  'When the person presses the files button on task 2 in the board, the files tab shows only the files of task 2 with the counts line.'

const TASK_CONTROLS = '{agent: all} [ r: refresh ]'

function taskControlsOn(surface: RenderSurface): string {
  return surface === 'terminal' ? TASK_CONTROLS : `${TASK_CONTROLS} ${KEYED_COLUMN_BUTTON}`
}

function task2Screen(surface: RenderSurface): string[] {
  return [
    'Files  app · main ↑1 · 7 changed',
    UPSTREAM_LINE,
    'Task 2  Write the tab mocks  [ c: clear ]',
    taskControlsOn(surface),
    '✎ 1 edited · ◦ 2 read while task 2 ran',
    ruleOn(surface),
    '▾ docs/  M2 ?1',
    '    install.md            ◦ main       1m',
    '  M mocks.md              ✎ main       4m',
    '▾ hooks/  M1 D1',
    '  M pane.tsx              ◦ scout      3m',
  ]
}

type HeldRead = { arrived: Promise<void>; release: () => void }

function holdReads(on: On): HeldRead {
  let arrive: () => void = () => undefined
  let release: () => void = () => undefined
  const arrived = new Promise<void>((resolve) => {
    arrive = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  on('tool.call', async () => {
    arrive()
    await gate
    return { result: '' }
  })
  return { arrived, release }
}

describe('the work view', () => {
  for (const surface of SURFACES) {
    test(`the docked tab opens on the work view: only touched or changed files under their folders, with the all files button, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      await openTab($)
      const ui = await mountDefault($, surface)
      await seen.clock.settle()
      await workTouches($, seen)
      await ui.redraw(DOCKED_PANE)
      expect(await screen(ui)).toEqual([
        'Files  app · main ↑1 · 7 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface, WORK_CONTROLS),
        'Now  2 agents',
        '✎ main      hooks/pane.tsx             4s',
        '◦ scout     docs/design.md             2s',
        ruleOn(surface),
        ...WORK_TREE,
      ])
      expect((await ui.find({ type: 'Text', text: WORK_NOTE }))?.props.dimColor).toBe(true)
      expect((await ui.find({ key: 'view' }))?.props.hotkey).toBe('v')
      expect(new Set(seen.listed)).toEqual(new Set(['.']))
      await ui.unmount()
    })

    test(`all files shows the whole tree, and the button returns to the work view, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      await workTouches($, seen)
      await ui.press({ key: 'view' })
      expect((await headerOf(ui))[2]).toBe(CONTROLS)
      expect(await treeLines(ui)).toEqual(ALL_TREE)
      await ui.unmount()
      const again = await mountDefault($, surface)
      expect(await treeLines(again)).toEqual(ALL_TREE)
      await again.press({ key: 'view' })
      expect((await headerOf(again))[2]).toBe(WORK_CONTROLS)
      expect(await treeLines(again)).toEqual(WORK_TREE)
      await again.unmount()
    })

    test(`with nothing touched or changed, the work view says so and points to all files, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
      const ui = await mountWork($, seen, surface)
      expect(await screen(ui)).toEqual([
        'Files  app · main · clean',
        ...controlsOn(surface, WORK_CONTROLS),
        NOW_EMPTY,
        ruleOn(surface),
        'No changed or touched files.',
        '[ all files ] shows the whole tree.',
      ])
      await ui.redraw(paneProps('dock', 60))
      const wide = await screen(ui, 60)
      expect(wide[1]?.startsWith('[ v: all files ]')).toBe(true)
      expect(wide.slice(-2)).toEqual([
        'No changed or touched files.',
        '[ v: all files ] shows the whole tree.',
      ])
      await ui.redraw(paneProps('dock', 41))
      await ui.press({ key: 'all-files' })
      expect((await headerOf(ui))[1]).toBe(CONTROLS)
      expect(await treeLines(ui)).toContain('▸ docs/')
      await ui.unmount()
    })

    test(`an empty repo with no commit says the folder is empty in the work view, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', []]], {
        kind: 'ok',
        stdout: '# branch.oid (initial)\0# branch.head main\0',
      })
      const ui = await mountWork($, seen, surface)
      expect(await screen(ui)).toEqual([
        'Files  app · main · no commits yet',
        ...controlsOn(surface, WORK_CONTROLS),
        NOW_EMPTY,
        ruleOn(surface),
        'This folder is empty.',
      ])
      await ui.unmount()
    })

    test(`a narrow dock moves the filter below the buttons at body 30, and beside refresh at body 24, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
      const narrow = await mountWork($, seen, surface, 30)
      expect((await screen(narrow, 30)).slice(1, 3)).toEqual([
        '[ all files ] [ refresh ]',
        '{agent: all}',
      ])
      await narrow.unmount()
      const ui = await mountFiles($, surface, 'dock', 24, 'work')
      expect((await screen(ui, 24)).slice(1)).toEqual([
        '[ all files ]',
        '[ refresh ] {agent: all}',
        'Now  nothing read or ed…',
        '─'.repeat(24),
        'No changed or touched',
        'files.',
        '[ all files ]',
        'shows the whole tree.',
      ])
      await ui.unmount()
    })
  }

  test('inline at 80 columns, the work view is a flat list of at most 8 rows, the files in Now first, and the more line', async ($, on) => {
    const stdout = statusOf([...APP_RECORDS, untracked('scratch/'), untracked('notes.txt')])
    const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    await openTab($)
    await edit($, 'scratch/notes.md', HELPER)
    await seen.clock.advance(120_000)
    await edit($, 'hooks/old-pane.tsx', HELPER)
    await read($, 'docs/mocks.md', SCOUT)
    await seen.clock.advance(120_000)
    await edit($, 'docs/mocks.md')
    await seen.clock.advance(20_000)
    await read($, 'hooks/register.tsx', SCOUT)
    await seen.clock.advance(10_000)
    await edit($, 'docs/filetree.md')
    await seen.clock.advance(26_000)
    await edit($, 'hooks/pane.tsx')
    await seen.clock.advance(2000)
    await read($, 'docs/design.md', SCOUT)
    await seen.clock.advance(2000)
    for (const surface of SURFACES) {
      const ui = await mountSettled($, seen, surface, 'inline', 76)
      const lines = await screen(ui, 76)
      expect(lines).toEqual([
        'Files  app · main · 8 changed{agent: all}  [ i: +/- ] [ r: refresh ]',
        inlineRow('M hooks/pane.tsx', '✎ main          4s'),
        inlineRow('D hooks/old-pane.tsx', '✎ f00dfeed      3m'),
        inlineRow('M docs/design.md', '◦ scout         2s'),
        inlineRow('? docs/filetree.md', '✎ main         30s'),
        inlineRow('M docs/mocks.md', '✎ main +1       1m'),
        inlineRow('  hooks/register.tsx', '◦ scout        40s'),
        inlineRow('  scratch/  ?', '✎ f00dfeed      5m'),
        '+2 more: a dock (fullscreen, 110 columns) shows the tree',
      ])
      expect(lines.length - 1).toBe(8)
      expect(await ui.find({ key: 'view' })).toBeUndefined()
      await ui.unmount()
    }
  })

  test('a press on a folder in the work view closes and opens it, and an untracked folder opens to its listing', async ($, on) => {
    const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    const ui = await mountWork($, seen, 'terminal')
    await workTouches($, seen)
    await ui.press({ key: 'open:docs' })
    await ui.press({ key: 'open:scratch' })
    expect(await treeLines(ui)).toEqual([
      '▸ docs/  M2 ?1            ◦ scout      2s',
      ...WORK_TREE.slice(4, 8),
      '▾ scratch/  ?',
      '  ? notes.md',
      'M README.md',
      WORK_NOTE,
    ])
    await ui.press({ key: 'view' })
    expect(await treeLines(ui)).toContain('▸ docs/  M2 ?1            ◦ scout      2s')
    expect(await treeLines(ui)).toContain('▾ scratch/  ?')
    await ui.press({ key: 'view' })
    await ui.press({ key: 'open:docs' })
    expect((await treeLines(ui)).slice(0, 4)).toEqual(WORK_TREE.slice(0, 4))
    await ui.unmount()
  })

  test('with an agent picked, the work view shows only the files that agent touched', async ($, on) => {
    const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    await openTab($)
    const ui = await $.ui.mount({
      plugin: PLUGIN,
      surface: 'terminal',
      component: 'Pane',
      requestId: PANE,
      props: DOCKED_PANE,
    })
    await seen.clock.settle()
    await workTouches($, seen)
    await ui.select({ key: 'agent', value: 'main' })
    expect(await treeLines(ui)).toEqual([
      '▾ hooks/  M1 D1',
      '  M pane.tsx              ✎ main       4s',
      WORK_NOTE,
    ])
    await ui.unmount()
  })

  test('a touched file inside a folder that the tree does not list shows in the work view', async ($, on) => {
    const seen = gitWorld(on, APP, { kind: 'ok', stdout: CLEAN })
    fakeTools(on, seen, new Map())
    const ui = await mountWork($, seen, 'terminal')
    await read($, 'node_modules/lib/index.d.ts')
    await ui.redraw(DOCKED_PANE)
    expect(await treeLines(ui)).toEqual([
      '▾ node_modules/lib/',
      '    index.d.ts            ◦ main       0s',
      WORK_NOTE,
    ])
    expect(seen.listed).not.toContain('node_modules')
    await ui.unmount()
  })
})

describe('the work view: review repairs', () => {
  for (const surface of SURFACES) {
    test(`outside a git repo a folder that a Bash call wrote into shows as a folder that opens, on the ${surface}`, async ($, on) => {
      const seen = world(on, APP)
      const write: ShellRun = {
        tookMs: 1000,
        writesAt: 500,
        write: (world) => {
          const at = world.clock.now()
          world.folders.set(
            '.',
            (APP[0]?.[1] ?? []).map((entry) =>
              entry.name === 'hooks' ? { ...entry, mtimeMs: at } : entry,
            ),
          )
          world.folders.set('hooks', [file('pane.tsx'), folder('dist'), file('new.tsx')])
          world.files.set(`${ROOT}/hooks`, { kind: 'dir', text: '', mtimeMs: at })
        },
      }
      shellTools(on, seen, new Map([['make hooks', write]]))
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      const call = bash($, 'make hooks', SCOUT)
      await seen.clock.advance(6000)
      await call
      await ui.redraw(DOCKED_PANE)
      expect(await treeLines(ui)).toEqual(['▸ hooks/                  ✎ scout      5s', WORK_NOTE])
      await ui.press({ key: 'open:hooks' })
      expect(await treeLines(ui)).toEqual([
        '▾ hooks/',
        '  ▸ dist/  not listed',
        '    new.tsx',
        '    pane.tsx',
        WORK_NOTE,
      ])
      await ui.unmount()
    })

    test(`a touched path with a dot segment shows at its real place, and a path that leaves the working folder does not show, on the ${surface}`, async ($, on) => {
      const seen = world(on, APP)
      fakeTools(on, seen, new Map())
      const ui = await mountWork($, seen, surface)
      await read($, '../other/secret.ts')
      await read($, 'hooks/../README.md')
      await read($, './docs/./design.md')
      await ui.redraw(DOCKED_PANE)
      expect(await treeLines(ui)).toEqual([
        '▾ docs/',
        '    design.md             ◦ main       0s',
        '  README.md               ◦ main       0s',
        WORK_NOTE,
      ])
      await ui.unmount()
    })

    test(`the more button of the work view does not lift the 200 entry cap of all files, on the ${surface}`, async ($, on) => {
      const gen = numbered(201)
      const seen = gitWorld(
        on,
        [
          ['.', [folder('src')]],
          ['src', [folder('gen')]],
          ['src/gen', gen],
        ],
        {
          kind: 'ok',
          stdout: statusOf(gen.map((entry) => changed('.M', `src/gen/${entry.name}`))),
        },
      )
      const ui = await mountWork($, seen, surface)
      await ui.press({ key: 'more-work' })
      await ui.press({ key: 'more:src/gen' })
      expect(await ui.find({ key: 'more:src/gen' })).toBeUndefined()
      expect(await treeLines(ui)).toContain('  M a0201.ts')
      await ui.press({ key: 'view' })
      await ui.press({ key: 'open:src' })
      await ui.press({ key: 'open:src/gen' })
      expect(await ui.find({ key: 'more:src/gen' })).toBeDefined()
      expect(await treeLines(ui)).not.toContain('    M a0201.ts')
      await ui.unmount()
    })
  }
})

describe('the work view of a large repo', () => {
  for (const surface of SURFACES) {
    test(`a folder chain with one child folder at each level joins into one row that closes and opens, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, CHAIN_APP, { kind: 'ok', stdout: CHAIN_CHANGES })
      const ui = await mountWork($, seen, surface)
      expect(await treeLines(ui)).toEqual(CHAIN_TREE)
      await ui.press({ key: 'open:src/api' })
      expect(await treeLines(ui)).toEqual([
        ...CHAIN_TREE.slice(0, 2),
        '▸ src/api/  M2',
        ...CHAIN_TREE.slice(7),
      ])
      await ui.press({ key: 'open:src/api' })
      expect(await treeLines(ui)).toEqual(CHAIN_TREE)
      expect(new Set(seen.listed)).toEqual(new Set(['.']))
      await ui.unmount()
    })

    test(`over 40 rows the work view shows 40 and a more row that counts the hidden changed files and their folders, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('src')]]], {
        kind: 'ok',
        stdout: statusOf(MANY_CHANGED.map((path) => changed('.M', path))),
      })
      const ui = await mountWork($, seen, surface)
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(42)
      expect(lines.slice(0, 3)).toEqual(['▾ src/  M50', '  ▾ m0/  M5', '    M f0.ts'])
      expect(lines.slice(36)).toEqual([
        '    M f4.ts',
        '  ▾ m6/  M5',
        '    M f0.ts',
        '    M f1.ts',
        '[ +18 changed in 4 folders ]',
        WORK_NOTE,
      ])
      await ui.press({ key: 'more-work' })
      const all = await treeLines(ui)
      expect(all).toHaveLength(62)
      expect(all.slice(-2)).toEqual(['    M f4.ts', WORK_NOTE])
      expect(await ui.find({ key: 'more-work' })).toBeUndefined()
      await ui.unmount()
    })

    test(`a work view of exactly 40 rows has no more row, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('src')]]], {
        kind: 'ok',
        stdout: statusOf(
          Array.from({ length: 39 }, (_, at) => changed('.M', `src/f${String(at + 10)}.ts`)),
        ),
      })
      const ui = await mountWork($, seen, surface)
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(41)
      expect(lines.slice(-2)).toEqual(['  M f48.ts', WORK_NOTE])
      expect(await ui.find({ key: 'more-work' })).toBeUndefined()
      await ui.unmount()
    })

    test(`the all files view stops at 1,000 rows with the row cap note and its work only button, on the ${surface}`, async ($, on) => {
      const seen = world(on, [['.', ROOT_FILES]])
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'more:.' })
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(1002)
      expect(lines.slice(-3)).toEqual(['  a1000.ts', CUT_NOTE, 'Close a folder, or [ work only ].'])
      await ui.press({ key: 'cut-view' })
      expect(await isViewShown(ui, 'work')).toBe(true)
      await ui.unmount()
    })

    test(`the more row of the work view counts the files behind the 200 entry cap, and the work view also stops at 1,000 rows, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', ROOT_FILES]], {
        kind: 'ok',
        stdout: statusOf(ROOT_FILES.map((entry) => changed('.M', entry.name))),
      })
      const ui = await mountWork($, seen, surface)
      expect(seen.stats.filter((path) => path.endsWith('.ts'))).toEqual([])
      expect((await treeLines(ui)).slice(-3)).toEqual([
        'M a0040.ts',
        '[ +961 changed in 1 folder ]',
        WORK_NOTE,
      ])
      await ui.press({ key: 'more-work' })
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(1003)
      expect(lines.slice(-4)).toEqual(['M a1000.ts', CUT_NOTE, 'Close a folder.', WORK_NOTE])
      expect(await ui.find({ key: 'cut-view' })).toBeUndefined()
      await ui.unmount()
    })

    test(`with the scout transcript in view or scout picked, the folder rows of the work view keep their counts, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      await read($, 'docs/mocks.md', SCOUT)
      await seen.clock.advance(140_000)
      await read($, 'hooks/register.tsx', SCOUT)
      await seen.clock.advance(36_000)
      await mainEditsScoutReads($, seen)
      const scoutTree = [
        '▾ docs/  M2 ?1',
        '  M design.md             ◦ scout      2s',
        '  M mocks.md              ◦ scout      3m',
        '▾ hooks/  M1 D1',
        '    register.tsx          ◦ scout     40s',
        WORK_NOTE,
      ]
      await ui.redraw({ ...DOCKED_PANE, view: { agentId: SCOUT } })
      const scoutControls = controlsOn(surface, '[ all files ] {agent: scout} [ refresh ]')
      expect((await headerOf(ui)).slice(2, 3 + scoutControls.length)).toEqual([
        ...scoutControls,
        'scout is in view, so only scout shows',
      ])
      expect(await treeLines(ui)).toEqual(scoutTree)
      await ui.redraw(DOCKED_PANE)
      await $.ui.select({ plugin: PLUGIN, key: 'agent', value: `agent:${SCOUT}` })
      expect((await headerOf(ui))[2]).toBe('[ all files ] {agent: scout} [ refresh ]')
      expect(await treeLines(ui)).toEqual(scoutTree)
      await ui.unmount()
    })
  }
})

describe('the work view of a large repo: review repairs', () => {
  for (const surface of SURFACES) {
    test(`the more row counts only the hidden files that git shows as changed, and their folders, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('src'), folder('zdocs')]]], {
        kind: 'ok',
        stdout: statusOf(padded('src/f', 45).map((path) => changed('.M', path))),
      })
      fakeTools(on, seen, new Map())
      const ui = await mountWork($, seen, surface)
      for (const path of padded('zdocs/r', 20)) await read($, path)
      await ui.redraw(DOCKED_PANE)
      expect((await treeLines(ui)).slice(-3)).toEqual([
        '  M f038.ts',
        '[ +6 changed in 1 folder ]',
        WORK_NOTE,
      ])
      await ui.unmount()
    })

    test(`with no changed file behind the cap, the more row counts the hidden rows, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('zdocs')]]], { kind: 'ok', stdout: CLEAN })
      fakeTools(on, seen, new Map())
      const ui = await mountWork($, seen, surface)
      for (const path of padded('zdocs/r', 60)) await read($, path)
      await ui.redraw(DOCKED_PANE)
      expect((await treeLines(ui)).slice(-2)).toEqual(['[ +21 more ]', WORK_NOTE])
      await ui.press({ key: 'more-work' })
      expect(await treeLines(ui)).toHaveLength(62)
      await ui.unmount()
    })

    test(`the more row counts the changed files and folders behind a hidden 200 entry more row, on the ${surface}`, async ($, on) => {
      const subfolders = padded('big/d', 250).map((path) => path.slice(0, -3))
      const seen = gitWorld(on, [['.', [folder('big')]]], {
        kind: 'ok',
        stdout: statusOf(
          subfolders.flatMap((path) => [
            changed('.M', `${path}/a.ts`),
            changed('.M', `${path}/b.ts`),
          ]),
        ),
      })
      const ui = await mountWork($, seen, surface)
      expect((await treeLines(ui)).slice(-2)).toEqual([
        '[ +474 changed in 237 folders ]',
        WORK_NOTE,
      ])
      await ui.unmount()
    })

    test(`a joined chain row shows the counts of the top folder of the chain while an agent is picked, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('docs')]]], {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'docs/x.md'), changed('.M', 'docs/notes/draft/plan.md')]),
      })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await mountWork($, seen, surface)
      await edit($, 'docs/x.md')
      await read($, 'docs/notes/draft/plan.md', SCOUT)
      await ui.redraw(DOCKED_PANE)
      await $.ui.select({ plugin: PLUGIN, key: 'agent', value: `agent:${SCOUT}` })
      expect((await headerOf(ui))[1]).toBe('[ all files ] {agent: scout} [ refresh ]')
      expect(await treeLines(ui)).toEqual([
        '▾ docs/notes/draft/  M2',
        '  M plan.md               ◦ scout      0s',
        WORK_NOTE,
      ])
      await ui.press({ key: 'file:docs/notes/draft/plan.md' })
      expect((await ui.find({ key: 'diff-folder' }))?.props.label).toBe('diff docs/notes/draft/')
      await ui.unmount()
    })

    test(`a chain does not join through a folder that the person closed, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('docs')]]], {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'docs/a.md'), changed('.M', 'docs/notes/draft/plan.md')]),
      })
      const ui = await mountWork($, seen, surface)
      expect(await treeLines(ui)).toEqual([
        '▾ docs/  M2',
        '  ▾ notes/draft/  M1',
        '    M plan.md',
        '  M a.md',
        WORK_NOTE,
      ])
      await ui.press({ key: 'open:docs' })
      seen.answer = { kind: 'ok', stdout: statusOf([changed('.M', 'docs/notes/draft/plan.md')]) }
      touch(seen, `${GIT_DIR}/index`)
      await seen.clock.advance(2000)
      expect(await treeLines(ui)).toEqual(['▸ docs/  M1', WORK_NOTE])
      await ui.press({ key: 'open:docs' })
      expect(await treeLines(ui)).toEqual(['▾ docs/notes/draft/  M1', '  M plan.md', WORK_NOTE])
      await ui.unmount()
    })
  }
})

describe(TASK_TOUCH_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`a touch in either run of task 2 stays with task 2, and a touch while it waits does not, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      await taskWork($, seen, board)
      const ui = await taskTab($, seen, surface, 2)
      const lines = await treeLines(ui)
      expect(lines.join('\n')).toContain('mocks.md')
      expect(lines.join('\n')).toContain('pane.tsx')
      expect(lines.join('\n')).toContain('install.md')
      expect(lines.join('\n')).not.toContain('README.md')
      expect(lines.join('\n')).not.toContain('design.md')
      expect(lines.join('\n')).not.toContain('register.tsx')
      await ui.unmount()
    })

    test(`each task keeps its own touches, and a touch with no task in progress records none, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      await taskWork($, seen, board)
      const first = await taskTab($, seen, surface, 1)
      expect((await headerOf(first)).at(-1)).toBe('◦ 1 read while task 1 ran')
      expect(await treeLines(first)).toEqual([
        '▾ docs/  M2 ?1',
        '  M design.md             ◦ main       5m',
      ])
      await first.unmount()
      const third = await taskTab($, seen, surface, 3)
      expect((await headerOf(third)).at(-1)).toBe('✎ 1 edited while task 3 ran')
      expect((await treeLines(third)).join('\n')).not.toContain('README.md')
      await third.unmount()
    })
  }
})

describe(TASK_FILES_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`/tree task 2, which the files button runs, shows only the files of task 2 under the counts line, as mock 10.9b, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      await taskWork($, seen, board)
      const ui = await taskTab($, seen, surface, 2)
      expect(await screen(ui)).toEqual(task2Screen(surface))
      expect(seen.opens.at(-1)).toEqual({ id: PANE, title: 'files', focus: true })
      expect((await ui.find({ key: 'clear-task' }))?.props.hotkey).toBe('c')
      await ui.unmount()
    })

    test(`clear returns to the work view of every touched and changed file, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      await taskWork($, seen, board)
      const ui = await taskTab($, seen, surface, 2)
      await ui.press({ key: 'clear-task' })
      const lines = await headerOf(ui)
      expect(lines[2]).toBe(WORK_CONTROLS)
      expect(lines.join('\n')).not.toContain('Task 2')
      expect((await treeLines(ui)).join('\n')).toContain('README.md')
      await ui.unmount()
    })

    test(`a task with no touched file says so, and a task that is not on the list shows its number alone, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      board.start(3)
      const ui = await taskTab($, seen, surface, 3)
      expect((await headerOf(ui)).slice(2)).toEqual([
        'Task 3  Review the mocks  [ c: clear ]',
        taskControlsOn(surface),
        'No file touched while task 3 ran.',
      ])
      expect((await ui.find({ type: 'Text', text: /^No file touched/ }))?.props.dimColor).toBe(true)
      expect(await treeLines(ui)).toEqual([])
      await ui.unmount()
      const unknown = await taskTab($, seen, surface, 9)
      expect((await headerOf(unknown))[2]).toBe('Task 9  [ c: clear ]')
      await unknown.unmount()
    })
  }

  test('/tree task with no number or a bad one names the form and opens nothing', async ($, on) => {
    const seen = world(on, APP)
    await start($)
    expect(await tree($, 'task')).toBe(
      '"task" names no task. Use /tree task and the task number, for example /tree task 2.',
    )
    expect(await tree($, 'task 0')).toBe(
      '"task 0" names no task. Use /tree task and the task number, for example /tree task 2.',
    )
    expect(await tree($, 'task two')).toContain('names no task')
    expect(seen.opens).toEqual([])
  })

  test('the inline tab ignores the task and keeps its flat work list', async ($, on) => {
    const { seen, board } = taskScene(on, 'terminal')
    await start($)
    await taskWork($, seen, board)
    await tree($, 'task 2')
    const ui = await mountSettled($, seen, 'terminal', 'inline', 76)
    expect((await screen(ui, 76)).join('\n')).not.toContain('Task 2')
    expect((await screen(ui, 76)).join('\n')).toContain('docs/design.md')
    expect((await screen(ui, 76)).join('\n')).toContain('hooks/old-pane.tsx')
    await ui.unmount()
  })

  test('a new session clears the task', async ($, on) => {
    const { seen, board } = taskScene(on, 'terminal')
    await start($)
    await taskWork($, seen, board)
    await tree($, 'task 2')
    await $.session.end({ reason: 'clear', sessionId: 's1', resume: { id: 's1' } })
    await start($)
    const ui = await mountDefault($, 'terminal')
    await seen.clock.settle()
    expect((await headerOf(ui)).join('\n')).not.toContain('Task 2')
    await ui.unmount()
  })
})

describe('the files of one task in a large repo', () => {
  for (const surface of SURFACES) {
    test(`the task view joins a folder chain and leaves out the folders that the task did not touch, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, CHAIN_APP, { kind: 'ok', stdout: CHAIN_CHANGES })
      fakeTools(on, seen, new Map())
      const board = boardTasks(on, seen)
      await start($)
      board.start(2)
      await read($, 'src/api/routes/users.ts')
      await read($, 'src/api/auth/session.ts')
      const ui = await taskTab($, seen, surface, 2)
      expect((await headerOf(ui)).at(-1)).toBe('◦ 2 read while task 2 ran')
      const lines = await treeLines(ui)
      expect(lines.map((line) => line.slice(0, 22).trimEnd())).toEqual([
        '▾ src/api/  M2',
        '  ▾ auth/  M1',
        '    M session.ts',
        '  ▾ routes/  M1',
        '    M users.ts',
      ])
      await ui.press({ key: 'open:src/api' })
      expect((await treeLines(ui)).map((line) => line.slice(0, 22).trimEnd())).toEqual([
        '▸ src/api/  M2',
      ])
      await ui.unmount()
    })

    test(`over 40 rows the task view shows 40 and a more row, and the more row shows the rest, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, [['.', [folder('src')]]], {
        kind: 'ok',
        stdout: statusOf(MANY_CHANGED.map((path) => changed('.M', path))),
      })
      fakeTools(on, seen, new Map())
      const board = boardTasks(on, seen)
      await start($)
      board.start(2)
      for (const path of MANY_CHANGED) await read($, path)
      const ui = await taskTab($, seen, surface, 2)
      expect((await headerOf(ui)).at(-1)).toBe('◦ 50 read while task 2 ran')
      const lines = await treeLines(ui)
      expect(lines).toHaveLength(41)
      expect(lines.at(-1)).toBe('[ +21 more ]')
      await ui.press({ key: 'more-work' })
      expect(await treeLines(ui)).toHaveLength(61)
      await ui.unmount()
    })
  }
})

describe('the files of one task: review repairs', () => {
  for (const surface of SURFACES) {
    test(`a new task with the number of a removed task shows only its own files, on the ${surface}`, async ($, on) => {
      const { seen, board } = taskScene(on, surface)
      await start($)
      board.start(1)
      await edit($, 'docs/mocks.md')
      board.end(1)
      board.remove(1)
      await seen.clock.advance(60_000)
      board.start(1)
      await read($, 'docs/design.md')
      const ui = await taskTab($, seen, surface, 1)
      expect((await headerOf(ui)).at(-1)).toBe('◦ 1 read while task 1 ran')
      const lines = (await treeLines(ui)).join('\n')
      expect(lines).toContain('design.md')
      expect(lines).not.toContain('mocks.md')
      await ui.unmount()
    })

    test(`a call that starts while task 2 runs keeps task 2 when the task is done and reopened before the call ends, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, WORK_APP, { kind: 'ok', stdout: WORK_CHANGES })
      const held = holdReads(on)
      const board = boardTasks(on, seen)
      await start($)
      board.start(2)
      const call = read($, 'docs/install.md')
      await held.arrived
      await seen.clock.advance(1000)
      board.end(2)
      await seen.clock.advance(1000)
      board.start(2)
      held.release()
      await call
      const ui = await taskTab($, seen, surface, 2)
      expect((await headerOf(ui)).at(-1)).toBe('◦ 1 read while task 2 ran')
      expect((await treeLines(ui)).join('\n')).toContain('install.md')
      await ui.unmount()
    })
  }
})

test('a task view over 1,000 rows keeps the row cap note of the work view when the person picked all files', async ($, on) => {
  const seen = gitWorld(on, [['.', ROOT_FILES]], { kind: 'ok', stdout: CLEAN })
  fakeTools(on, seen, new Map())
  const board = boardTasks(on, seen)
  await openTab($)
  const all = await mountFiles($, 'terminal', 'dock', 41, 'all')
  await all.unmount()
  board.start(2)
  for (const entry of ROOT_FILES) await read($, entry.name)
  const ui = await taskTab($, seen, 'terminal', 2)
  await ui.press({ key: 'more-work' })
  const lines = await treeLines(ui)
  expect(lines).toHaveLength(1002)
  expect(lines.slice(-2)).toEqual([CUT_NOTE, 'Close a folder.'])
  expect(await ui.find({ key: 'cut-view' })).toBeUndefined()
  await ui.unmount()
})
