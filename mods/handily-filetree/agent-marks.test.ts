import type { FsEntry, On, PromptOrigin } from 'claude-code'
import { describe, expect, test, type Engine, type Mounted } from 'claude-code/testing'
import { beginShellRun, endShellRun, endTurn, newShell } from './hooks/shellmarks'
import { newTouches } from './hooks/touches'
import {
  ROOT,
  PLUGIN,
  PANE,
  SURFACES,
  NOW_EMPTY,
  type World,
  file,
  folder,
  numbered,
  APP,
  world,
  tree,
  paneProps,
  screen,
  ruleOn,
  controlsOn,
  treeLines,
  inlineRow,
  DOCKED_PANE,
  GIT_APP,
  changed,
  statusOf,
  CLEAN,
  UPSTREAM_LINE,
  APP_CHANGES,
  gitFolder,
  gitWorld,
  openTab,
  mountSettled,
  openFiles,
  headerOf,
  underTool,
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
  trackedFile,
  written,
  modified,
  textFile,
  openRow,
  WORK_CONTROLS,
  WORK_NOTE,
  mountWork,
} from './fixtures/filetree-world'

type ToolThisBuildLacks = (input: { tool: string } & Record<string, unknown>) => Promise<unknown>

async function grep($: Engine, input: Record<string, unknown>): Promise<void> {
  const call = $.tool.call as unknown as ToolThisBuildLacks
  await call({ tool: 'Grep', ...input })
}

const READ_ONLY: ShellRun = { tookMs: 0, writesAt: 0, write: () => undefined }

function editWrites(on: On, seen: World, path: string): void {
  on('tool.call', { tool: 'Edit' }, (_$, e, next) => {
    written(seen, path)
    modified(seen, [path])
    return next(e)
  })
}

const REVEAL_CRITERION =
  'When the person submits a prompt that names a file of the session folder as @docs/design.md, the files tab opens the folders of that file and selects it.'

const REVEALED_DESIGN = [
  '▾ docs/',
  '    design.md',
  '      [ preview ] [ copy path ]',
  '      [ @ to prompt ]',
]

const ALL_APP_TREE = [
  '▸ .git/  not listed',
  '▸ node_modules/  not listed',
  '▸ docs/',
  '▸ hooks/',
  '▸ scripts/',
  '  .gitignore',
  '  README.md',
]

const REVEALED_ALL_TREE = [
  '▸ .git/  not listed',
  '▸ node_modules/  not listed',
  ...REVEALED_DESIGN,
  '    guide.md',
  '    install.md',
  '    mocks.md',
  '▸ hooks/',
  '▸ scripts/',
  '  .gitignore',
  '  README.md',
]

function revealWorld(on: On): World {
  const seen = world(on, APP)
  underTool(on)
  seen.files.set(ROOT, { kind: 'dir', text: '', mtimeMs: 1 })
  for (const path of ['README.md', 'docs/design.md', 'docs/guide.md', 'docs/install.md'])
    textFile(seen, path, 'text')
  return seen
}

async function submitPrompt(
  $: Engine,
  text: string,
  origin: PromptOrigin = { kind: 'composer' },
): Promise<void> {
  await $.prompt.submit({ text, wait: false, origin })
}

async function focusedRows(ui: { findAll: Mounted['findAll'] }): Promise<string[]> {
  const buttons = await ui.findAll({ type: 'Button' })
  return buttons.flatMap((button) => (button.props.autoFocus === true ? [button.key ?? ''] : []))
}

const LIB = '/work/lib'

const TOOLS = '/work/tools'

const FOLLOW_CRITERION =
  'When an agent works in another repository than the session root, the files tab shows that repository and names it in the header'

function secondRepo(seen: World, top: string, branch: string, entries: [string, FsEntry[]][]) {
  seen.files.set(`${top}/.git`, { kind: 'dir', text: '', mtimeMs: 1 })
  gitFolder(seen, `${top}/.git`, `ref: refs/heads/${branch}\n`)
  for (const [path, listing] of entries)
    seen.folders.set(path === '.' ? top : `${top}/${path}`, listing)
}

function followWorld(on: On): World {
  const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
  secondRepo(seen, LIB, 'dev', [
    ['.', [folder('src'), file('package.json')]],
    ['src', [file('util.ts'), file('index.ts')]],
  ])
  secondRepo(seen, TOOLS, 'main', [['.', [file('run.sh')]]])
  return seen
}

async function editAt($: Engine, path: string, agentId?: string): Promise<void> {
  await $.tool.call({
    tool: 'Edit',
    file_path: path,
    old_string: 'a',
    new_string: 'b',
    ...(agentId === undefined ? {} : { agentId }),
  })
}

async function followed($: Engine, seen: World, path: string, agentId?: string) {
  await editAt($, path, agentId)
  await seen.clock.advance(2000)
  await seen.clock.settle()
}

describe('marks: which agent read or edited each file', () => {
  for (const surface of SURFACES) {
    test(`an edit by main and a read by a subagent mark both rows with label and age, and Now lists both agents on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await mainEditsScoutReads($, seen)
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      expect(await screen(ui)).toEqual([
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
      ])
      expect((await ui.find({ type: 'Text', text: 'Now' }))?.props.bold).toBe(true)
      expect((await ui.find({ type: 'Text', text: /^ {2}4s$/ }))?.props.dimColor).toBe(true)
      expect((await ui.find({ type: 'Text', text: /^pane\.tsx$/ }))?.props.color).toBe('warning')
      await ui.unmount()
    })
  }

  test('a file two agents touched shows the latest with +1, and an agent the board has not labelled shows the first 8 characters of its id', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
    fakeTools(on, seen, new Map())
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    await read($, 'docs/mocks.md', SCOUT)
    await seen.clock.advance(60_000)
    await edit($, 'docs/mocks.md')
    await read($, 'hooks/register.tsx', HELPER)
    await seen.clock.advance(1000)
    await ui.press({ key: 'open:docs' })
    await ui.press({ key: 'open:hooks' })
    const lines = await screen(ui)
    expect(lines).toContain('  M mocks.md              ✎ main +1    1s')
    expect(lines).toContain('    register.tsx          ◦ f00dfeed   1s')
    expect(lines.slice(3, 7)).toEqual([
      'Now  3 agents',
      '✎ main      docs/mocks.md              1s',
      '◦ scout     docs/mocks.md              1m',
      '◦ f00dfeed  hooks/register.tsx         1s',
    ])
    await ui.unmount()
  })

  test('the ages follow the short form of the board: seconds, minutes, hours, days, rounded down', async ($, on) => {
    const seen = world(on, APP)
    fakeTools(on, seen, new Map())
    await openTab($)
    const ui = await mountSettled($, seen, 'terminal')
    await read($, 'README.md')
    const ages: string[] = []
    for (const wait of [59_999, 1, 3_480_000, 60_000, 79_200_000, 3_600_000]) {
      await seen.clock.advance(wait)
      await ui.redraw(DOCKED_PANE)
      ages.push(
        (await treeLines(ui)).find((line) => line.startsWith('  README.md'))?.slice(-3) ?? '',
      )
    }
    expect(ages).toEqual(['59s', ' 1m', '59m', ' 1h', '23h', ' 1d'])
    await ui.unmount()
  })
})

describe('marks: narrow docks and inline', () => {
  async function touched($: Engine, seen: World): Promise<void> {
    await read($, 'docs/mocks.md', SCOUT)
    await mainEditsScoutReads($, seen)
    await edit($, 'docs/mocks.md')
    await seen.clock.advance(1000)
  }

  for (const surface of SURFACES) {
    test(`at body 30 the age drops and the agent cuts to 5 on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface, 'dock', 30)
      await touched($, seen)
      await ui.press({ key: 'open:docs' })
      const lines = await screen(ui, 30)
      expect(lines.slice(2, 7)).toEqual([
        '[ work only ] [ refresh ]',
        '{agent: all}',
        'Now  2 agents',
        '✎ main  docs/mocks.md',
        '◦ scout docs/design.md',
      ])
      expect(lines).toContain('▾ docs/  M2 ?1')
      expect(lines).toContain('  M design.md          ◦ scout')
      expect(lines).toContain('  M mocks.md           ✎ main+')
      expect(lines).toContain('▸ hooks/  M1 D1        ✎ main')
      await ui.unmount()
    })

    test(`at body 24 the agent drops from the rows, and the mark and the git letter stay on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface, 'dock', 24)
      await touched($, seen)
      await ui.press({ key: 'open:docs' })
      const lines = await screen(ui, 24)
      expect(lines.slice(2, 7)).toEqual([
        '[ work only ]',
        '[ refresh ] {agent: all}',
        'Now  2 agents',
        '✎ main  docs/mocks.md',
        '◦ scout docs/design.md',
      ])
      expect(lines).toContain('  M design.md          ◦')
      expect(lines).toContain('  M mocks.md           ✎')
      await ui.redraw({ ...paneProps('dock', 24), view: { agentId: SCOUT } })
      expect((await screen(ui, 24)).slice(2, 8)).toEqual([
        '[ v: work only ]',
        '[ r: refresh ]',
        '{agent: scout}',
        'scout is in view, so',
        'only scout shows',
        'Now  scout',
      ])
      await ui.unmount()
    })

    test(`inline above the prompt, the flat rows carry the marks and the header the agent filter on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface, 'inline', 76)
      await touched($, seen)
      await ui.redraw(paneProps('inline', 76))
      const lines = await screen(ui, 76)
      expect(lines[0]).toBe(
        'Files  app · main ↑1 · 6 changed{agent: all}  [ i: +/- ] [ r: refresh ]',
      )
      expect(lines.slice(1)).toEqual([
        inlineRow('M docs/mocks.md', '✎ main +1       1s'),
        inlineRow('M docs/design.md', '◦ scout         3s'),
        '? docs/filetree.md',
        'D hooks/old-pane.tsx',
        inlineRow('M hooks/pane.tsx', '✎ main          5s'),
        'M README.md',
      ])
      expect(lines.some((line) => line.startsWith('Now'))).toBe(false)
      await ui.unmount()
    })
  }
})

describe('marks: a call that is denied or fails', () => {
  for (const surface of SURFACES) {
    for (const answer of ['deny', 'error', 'throw'] as const) {
      test(`a ${answer} removes the mark of the call, and an earlier read of the file shows again on the ${surface}`, async ($, on) => {
        const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
        fakeTools(on, seen, new Map([['Edit', { answer, tookMs: 1000 }]]))
        const ui = await openFiles($, seen, surface)
        await ui.press({ key: 'open:hooks' })
        await read($, 'hooks/pane.tsx')
        await seen.clock.advance(5000)
        const call = edit($, 'hooks/register.tsx', SCOUT).catch(() => undefined)
        const again = edit($, 'hooks/pane.tsx').catch(() => undefined)
        await seen.clock.advance(500)
        expect(await treeLines(ui)).toContain('    register.tsx          ✎ a1b2c3d4  now')
        expect(await treeLines(ui)).toContain('  M pane.tsx              ✎ main      now')
        expect(await headerOf(ui)).toContain('Now  2 agents')
        await seen.clock.advance(500)
        await Promise.all([call, again])
        await ui.redraw(DOCKED_PANE)
        expect(await treeLines(ui)).toContain('    register.tsx')
        expect(await treeLines(ui)).toContain('  M pane.tsx              ◦ main       6s')
        expect((await headerOf(ui)).slice(2 + controlsOn(surface).length)).toEqual([
          'Now  1 agent',
          '◦ main      hooks/pane.tsx             6s',
        ])
        await ui.unmount()
      })
    }
  }

  test('a denied call that was the only touch leaves Now empty', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    fakeTools(on, seen, new Map([['Read', { answer: 'deny' }]]))
    const ui = await openFiles($, seen)
    await read($, 'README.md', SCOUT)
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    expect(await treeLines(ui)).toContain('  README.md')
    await ui.unmount()
  })
})

describe('marks: the agent filter', () => {
  for (const surface of SURFACES) {
    test(`when the person opens the scout transcript, only scout shows, and the main view shows all again on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
      fakeTools(on, seen, new Map())
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await read($, 'hooks/register.tsx', SCOUT)
      await mainEditsScoutReads($, seen)
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      await ui.redraw({ ...DOCKED_PANE, view: { agentId: SCOUT } })
      expect(await headerOf(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface, '[ work only ] {agent: scout} [ refresh ]'),
        'scout is in view, so only scout shows',
        'Now  scout',
        '◦ scout     docs/design.md             2s',
      ])
      const tree = await treeLines(ui)
      expect(tree).toContain('▾ docs/  M2 ?1')
      expect(tree).toContain('▾ hooks/  M1 D1')
      expect(tree).toContain('  M pane.tsx')
      expect(tree).toContain('    register.tsx          ◦ scout      4s')
      expect(tree.filter((line) => line.includes('main'))).toEqual([])
      await ui.redraw(DOCKED_PANE)
      const controls = controlsOn(surface)
      expect((await headerOf(ui)).slice(2, 3 + controls.length)).toEqual([
        ...controls,
        'Now  2 agents',
      ])
      expect(await treeLines(ui)).toContain('  M pane.tsx              ✎ main       4s')
      await ui.unmount()
    })
  }

  test('the person picks an agent in the filter, and the view of a transcript wins over the pick', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: APP_CHANGES })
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
    await mainEditsScoutReads($, seen)
    const filter = await ui.find({ key: 'agent' })
    expect(filter?.props.options).toEqual([
      { value: 'all', label: 'all' },
      { value: 'main', label: 'main' },
      { value: `agent:${SCOUT}`, label: 'scout' },
    ])
    await ui.select({ key: 'agent', value: 'main' })
    expect((await headerOf(ui)).slice(2)).toEqual([
      '[ all files ] {agent: main} [ refresh ]',
      'Now  main',
      '✎ main      hooks/pane.tsx             4s',
    ])
    await ui.redraw({ ...DOCKED_PANE, view: { agentId: SCOUT } })
    expect((await headerOf(ui))[2]).toBe('[ all files ] {agent: scout} [ refresh ]')
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[2]).toBe('[ all files ] {agent: main} [ refresh ]')
    await ui.select({ key: 'agent', value: 'all' })
    expect((await headerOf(ui))[3]).toBe('Now  2 agents')
    await ui.unmount()
  })
})

describe('marks: a Grep', () => {
  const GEN = numbered(40).map((entry) => `src/gen/${entry.name}`)
  const BIG: [string, FsEntry[]][] = [
    ['.', [folder('src'), file('README.md')]],
    ['src', [folder('gen')]],
    ['src/gen', numbered(40)],
  ]
  const forms = [
    { surface: 'terminal' as const, form: 'relative', names: GEN },
    { surface: 'desktop' as const, form: 'absolute', names: GEN.map((name) => `${ROOT}/${name}`) },
  ]

  for (const { surface, form, names } of forms) {
    test(`a Grep that returns 40 files with ${form} paths reveals 12, and Now counts the other 28 on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, BIG, { kind: 'ok', stdout: CLEAN })
      const result = { mode: 'files_with_matches', numFiles: names.length, filenames: names }
      fakeTools(on, seen, new Map([['Grep', { answer: 'ok', result }]]))
      const ui = await openFiles($, seen, surface)
      await grep($, { pattern: 'export', output_mode: 'files_with_matches' })
      await seen.clock.advance(9000)
      await ui.press({ key: 'open:src' })
      await ui.press({ key: 'open:src/gen' })
      expect((await headerOf(ui)).slice(1 + controlsOn(surface).length)).toEqual([
        'Now  1 agent',
        '◦ main      src/gen/a0001.ts           9s',
        '  and 28 more files from one Grep',
      ])
      const tree = await treeLines(ui)
      const marked = tree.filter((line) => line.includes('◦ main'))
      expect(marked).toEqual([
        ...numbered(12).map((entry) => `      ${entry.name}${' '.repeat(12)}◦ main       9s`),
      ])
      expect(tree).toContain('      a0013.ts')
      await ui.unmount()
    })
  }

  test('a Grep that fails or finds nothing marks no file', async ($, on) => {
    const seen = gitWorld(on, BIG, { kind: 'ok', stdout: CLEAN })
    fakeTools(on, seen, new Map([['Grep', { answer: 'ok', result: { filenames: [] } }]]))
    const ui = await openFiles($, seen)
    await grep($, { pattern: 'nothing' })
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    await ui.unmount()
  })
})

describe('marks: a Bash call', () => {
  for (const surface of SURFACES) {
    test(`a Bash call by a subagent that changes two tracked files marks both rows with that agent after one status run on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, {
        kind: 'ok',
        stdout: statusOf([changed('.M', 'docs/design.md')]),
      })
      trackedFile(seen, 'docs/design.md')
      trackedFile(seen, 'hooks/pane.tsx')
      trackedFile(seen, 'docs/mocks.md')
      const build: ShellRun = {
        tookMs: 0,
        writesAt: 0,
        write: (world) => {
          written(world, 'docs/design.md')
          written(world, 'hooks/pane.tsx')
          modified(world, ['docs/design.md', 'hooks/pane.tsx'])
        },
      }
      shellTools(on, seen, new Map([['npm run build', build]]))
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      const call = bash($, 'npm run build', SCOUT)
      await seen.clock.advance(2000)
      await call
      expect(seen.runs).toHaveLength(2)
      await ui.press({ key: 'open:docs' })
      await ui.press({ key: 'open:hooks' })
      expect((await headerOf(ui)).slice(1 + controlsOn(surface).length)).toEqual([
        'Now  1 agent',
        '✎ scout     docs/design.md             2s',
        '  and 1 more file from one Bash',
      ])
      const tree = await treeLines(ui)
      expect(tree.filter((line) => line.includes('✎'))).toEqual([
        '  M design.md             ✎ scout      2s',
        '  M pane.tsx              ✎ scout      2s',
      ])
      expect(tree).toContain('    mocks.md')
      await seen.clock.advance(60_000)
      expect(seen.runs).toHaveLength(2)
      await ui.unmount()
    })

    test(`two Bash calls that write and overlap mark the changed rows 2 agents, and the open row names both, on the ${surface}`, async ($, on) => {
      const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
      trackedFile(seen, 'docs/mocks.md')
      trackedFile(seen, 'hooks/pane.tsx')
      const generate: ShellRun = {
        tookMs: 3000,
        writesAt: 1000,
        write: (world) => {
          written(world, 'hooks/pane.tsx')
          modified(world, ['hooks/pane.tsx'])
        },
      }
      const format: ShellRun = {
        tookMs: 3000,
        writesAt: 2000,
        write: (world) => {
          written(world, 'docs/mocks.md')
          modified(world, ['docs/mocks.md', 'hooks/pane.tsx'])
        },
      }
      shellTools(
        on,
        seen,
        new Map([
          ['npm run gen', generate],
          ['npm run format', format],
        ]),
      )
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      const main = bash($, 'npm run gen')
      await seen.clock.advance(500)
      const scout = bash($, 'npm run format', SCOUT)
      await seen.clock.advance(3500)
      await Promise.all([main, scout])
      await seen.clock.advance(2000)
      expect(seen.runs).toHaveLength(3)
      await openRow(ui, ['docs', 'hooks'], 'docs/mocks.md')
      expect((await headerOf(ui)).slice(1 + controlsOn(surface).length)).toEqual([NOW_EMPTY])
      const tree = await treeLines(ui)
      const row = tree.indexOf('  M mocks.md              ✎ 2 agents   2s')
      expect(tree.slice(row, row + 3)).toEqual([
        '  M mocks.md              ✎ 2 agents   2s',
        '      changed while Bash of main and',
        '      scout ran 2s ago',
      ])
      expect(tree).toContain('  M pane.tsx              ✎ 2 agents   2s')
      expect(tree.some((line) => / ✎ (main|scout) /.test(line))).toBe(false)
      await ui.unmount()
    })
  }

  test('a file that the person changed before a read-only Bash call gets no mark', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    shellTools(on, seen, new Map([['git diff', READ_ONLY]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    await seen.clock.advance(10_000)
    written(seen, 'README.md')
    modified(seen, ['README.md'])
    await seen.clock.advance(10_000)
    expect(seen.runs).toHaveLength(1)
    const call = bash($, 'git diff', SCOUT)
    await seen.clock.advance(2000)
    await call
    expect(seen.runs).toHaveLength(3)
    expect(await treeLines(ui)).toContain('M README.md')
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    await ui.unmount()
  })

  test('a file that a background writer changed after the Bash call ended gets no mark', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    shellTools(on, seen, new Map([['npm test', READ_ONLY]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const call = bash($, 'npm test', SCOUT)
    await seen.clock.advance(1000)
    await call
    written(seen, 'README.md')
    modified(seen, ['README.md'])
    await seen.clock.advance(1000)
    expect(seen.runs).toHaveLength(2)
    expect(await treeLines(ui)).toContain('M README.md')
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    await ui.unmount()
  })

  test('a call that ended before the change is not counted, even when it overlaps the call that made it', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'hooks/pane.tsx')
    const lint: ShellRun = { tookMs: 1000, writesAt: 0, write: () => undefined }
    const generate: ShellRun = {
      tookMs: 2500,
      writesAt: 2000,
      write: (world) => {
        written(world, 'hooks/pane.tsx')
        modified(world, ['hooks/pane.tsx'])
      },
    }
    shellTools(
      on,
      seen,
      new Map([
        ['npm run lint', lint],
        ['npm run gen', generate],
      ]),
    )
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const main = bash($, 'npm run lint')
    await seen.clock.advance(500)
    const scout = bash($, 'npm run gen', SCOUT)
    await seen.clock.advance(4500)
    await Promise.all([main, scout])
    expect(seen.runs).toHaveLength(3)
    await ui.press({ key: 'open:hooks' })
    expect(await treeLines(ui)).toContain('  M pane.tsx              ✎ scout      2s')
    await ui.unmount()
  })

  test('an Edit by a subagent during a read-only Bash call of main marks 2 agents, never main alone', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    editWrites(on, seen, 'README.md')
    shellTools(on, seen, new Map([['npm run lint', { ...READ_ONLY, tookMs: 3000 }]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const main = bash($, 'npm run lint')
    await seen.clock.advance(1000)
    await edit($, 'README.md', SCOUT)
    await seen.clock.advance(4000)
    await main
    await ui.redraw(DOCKED_PANE)
    const tree = await treeLines(ui)
    expect(tree).toContain('M README.md               ✎ 2 agents   2s')
    expect(tree.some((line) => line.includes('✎ main'))).toBe(false)
    await ui.unmount()
  })

  test('an Edit and then a Bash call that writes nothing leave the Edit mark alone', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    editWrites(on, seen, 'README.md')
    shellTools(on, seen, new Map())
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    await edit($, 'README.md')
    await bash($, 'npm test', SCOUT)
    await seen.clock.advance(2000)
    expect(seen.runs).toHaveLength(3)
    expect(await treeLines(ui)).toContain('M README.md               ✎ main       2s')
    expect((await headerOf(ui)).slice(2)).toEqual([
      'Now  1 agent',
      '✎ main      README.md                  2s',
    ])
    await ui.unmount()
  })

  test('a Bash call that the person denies marks no file', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    on('tool.call', { tool: 'Bash' }, () => {
      written(seen, 'README.md')
      modified(seen, ['README.md'])
      return { deny: 'The person refused the call.' }
    })
    const ui = await openFiles($, seen)
    await bash($, 'npm run build', SCOUT).catch(() => undefined)
    await seen.clock.advance(2000)
    expect(seen.runs).toHaveLength(2)
    expect(await treeLines(ui)).toContain('M README.md')
    await ui.unmount()
  })

  test('a Bash call that starts during a git status run waits for it and starts no run beside it', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    const build: ShellRun = {
      tookMs: 0,
      writesAt: 0,
      write: (world) => {
        written(world, 'README.md')
        modified(world, ['README.md'])
      },
    }
    shellTools(on, seen, new Map([['npm run build', build]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    seen.answer = { kind: 'ok', stdout: CLEAN, tookMs: 500 }
    await seen.clock.advance(2000)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    const call = bash($, 'npm run build', SCOUT)
    await seen.clock.advance(400)
    expect(seen.runs).toHaveLength(2)
    await seen.clock.advance(4000)
    await call
    expect(seen.runs).toHaveLength(3)
    expect(seen.mostInFlight).toBe(1)
    await ui.redraw(DOCKED_PANE)
    expect(await treeLines(ui)).toContain('M README.md               ✎ scout      3s')
    await ui.unmount()
  })

  test('a Bash call that waits over 1 s for a slow git status runs on with no baseline and marks no file', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    const build: ShellRun = {
      tookMs: 1000,
      writesAt: 500,
      write: (world) => {
        written(world, 'README.md')
        modified(world, ['README.md'])
      },
    }
    shellTools(on, seen, new Map([['npm run build', build]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    seen.answer = { kind: 'ok', stdout: CLEAN, tookMs: 3000 }
    await seen.clock.advance(2000)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    const call = bash($, 'npm run build', SCOUT)
    await seen.clock.advance(20_000)
    await call
    expect(seen.mostInFlight).toBe(1)
    expect(await treeLines(ui)).toContain('M README.md')
    expect((await screen(ui)).some((line) => line.includes('scout'))).toBe(false)
    await ui.unmount()
  })

  test('a change while a call with no baseline ran gets no mark, even for the call that has one', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    const build: ShellRun = {
      tookMs: 1000,
      writesAt: 500,
      write: (world) => {
        written(world, 'README.md')
        modified(world, ['README.md'])
      },
    }
    shellTools(
      on,
      seen,
      new Map([
        ['npm run serve', { ...READ_ONLY, tookMs: 6000 }],
        ['npm run build', build],
      ]),
    )
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const main = bash($, 'npm run serve')
    seen.answer = { kind: 'ok', stdout: CLEAN, tookMs: 3000 }
    await seen.clock.advance(2000)
    await $.tool.call({ tool: 'Write', file_path: `${ROOT}/b.md`, content: 'b' })
    const scout = bash($, 'npm run build', SCOUT)
    await seen.clock.advance(10_000)
    await Promise.all([main, scout])
    expect(seen.runs).toHaveLength(4)
    const tree = await treeLines(ui)
    expect(tree).toContain('M README.md')
    expect(tree.some((line) => line.includes('✎'))).toBe(false)
    await ui.unmount()
  })

  test('a Bash call that never ends stops counting at the end of the turn', async ($, on) => {
    const seen = gitWorld(on, GIT_APP, { kind: 'ok', stdout: CLEAN })
    trackedFile(seen, 'README.md')
    shellTools(on, seen, new Map([['npm run serve', { ...READ_ONLY, tookMs: 60_000 }]]))
    on('turn.complete', () => ({ text: '' }))
    on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    const call = bash($, 'npm run serve', SCOUT)
    await seen.clock.advance(1000)
    await $.turn.complete({
      turnId: 'main-turn',
      reason: 'answer',
      answer: 'done',
      durationMs: 1,
      isAborted: false,
    })
    await seen.clock.advance(1000)
    written(seen, 'README.md')
    modified(seen, ['README.md'])
    await $.prompt.submit({ text: 'go on', wait: false, origin: { kind: 'composer' } })
    await seen.clock.settle()
    expect(seen.runs).toHaveLength(2)
    expect(await treeLines(ui)).toContain('M README.md')
    expect((await headerOf(ui)).at(-1)).toBe(NOW_EMPTY)
    await seen.clock.advance(60_000)
    await call
    await ui.unmount()
  })

  for (const surface of SURFACES) {
    test(`outside a git repo a Bash call lists the open folders again and marks the new and changed files, with no process, on the ${surface}`, async ($, on) => {
      const seen = world(on, APP)
      const write: ShellRun = {
        tookMs: 1000,
        writesAt: 500,
        write: (world) => {
          world.folders.set('docs', [
            file('mocks.md'),
            file('design.md'),
            file('install.md'),
            { ...file('guide.md'), size: 9, mtimeMs: world.clock.now() },
            { ...file('plan.md'), mtimeMs: world.clock.now() },
          ])
          world.folders.set('hooks', [file('pane.tsx'), folder('dist'), file('new.tsx')])
        },
      }
      shellTools(on, seen, new Map([['make notes', write]]))
      boardKnowsScout(on)
      const ui = await openFiles($, seen, surface)
      await ui.press({ key: 'open:docs' })
      const listedBefore = seen.listed.length
      const call = bash($, 'make notes', SCOUT)
      await seen.clock.advance(6000)
      await call
      await ui.redraw(DOCKED_PANE)
      expect(seen.listed.slice(listedBefore)).toEqual(['.', 'docs', '.', 'docs'])
      expect(seen.runs).toEqual([])
      expect(await screen(ui)).toEqual([
        'Files  app · not a git repo',
        ...controlsOn(surface),
        'No git status here; git init adds it.',
        'Now  1 agent',
        '✎ scout     docs/guide.md              5s',
        '  and 1 more file from one Bash',
        ruleOn(surface),
        '▸ .git/  not listed',
        '▸ node_modules/  not listed',
        '▾ docs/',
        '    design.md',
        '    guide.md              ✎ scout      5s',
        '    install.md',
        '    mocks.md',
        '    plan.md               ✎ scout      5s',
        '▸ hooks/',
        '▸ scripts/',
        '  .gitignore',
        '  README.md',
      ])
      await ui.unmount()
    })
  }

  test('outside a git repo a file that the person added before a read-only Bash call gets no mark', async ($, on) => {
    const seen = world(on, APP)
    shellTools(on, seen, new Map([['ls', READ_ONLY]]))
    boardKnowsScout(on)
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:docs' })
    await seen.clock.advance(10_000)
    seen.folders.set('docs', [
      file('mocks.md'),
      file('design.md'),
      file('install.md'),
      file('guide.md'),
      { ...file('person.md'), mtimeMs: seen.clock.now() },
    ])
    await seen.clock.advance(60_000)
    const call = bash($, 'ls', SCOUT)
    await seen.clock.advance(1000)
    await call
    await ui.redraw(DOCKED_PANE)
    const lines = await screen(ui)
    expect(lines).toContain('    person.md')
    expect(lines.some((line) => line.includes('✎'))).toBe(false)
    expect(seen.runs).toEqual([])
    await ui.unmount()
  })

  test('outside a git repo a Bash call lists again only the open folders, not a closed one', async ($, on) => {
    const seen = world(on, APP)
    shellTools(on, seen, new Map([['ls', READ_ONLY]]))
    const ui = await openFiles($, seen)
    await ui.press({ key: 'open:docs' })
    await ui.press({ key: 'open:docs' })
    const listedBefore = seen.listed.length
    const call = bash($, 'ls')
    await seen.clock.advance(1000)
    await call
    expect(seen.listed.slice(listedBefore)).toEqual(['.', '.'])
    await ui.unmount()
  })

  test('the call records stay bounded while no baseline is taken, and a call that never ends goes at the turn end', () => {
    const shell = newShell(newTouches())
    beginShellRun(shell, { id: 'stuck', agent: SCOUT, baseline: undefined, startedAt: 0 })
    for (let index = 1; index <= 200; index += 1) {
      const id = `call-${String(index)}`
      beginShellRun(shell, { id, agent: '', baseline: undefined, startedAt: index * 10 })
      endShellRun(shell, { id, hasRun: true, endedAt: index * 10 + 5 })
    }
    expect(shell.runs.size).toBe(1)
    endTurn(shell, { agent: SCOUT, at: 5000 })
    expect(shell.runs.size).toBe(0)
  })
})

describe(REVEAL_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`a prompt that names @docs/design.md opens docs and selects the file in the whole tree, on the ${surface}`, async ($, on) => {
      const seen = revealWorld(on)
      const ui = await openFiles($, seen, surface)
      expect(await treeLines(ui)).toEqual(ALL_APP_TREE)
      await submitPrompt($, 'Read @docs/design.md and sum it up')
      expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
      expect(await focusedRows(ui)).toEqual(['file:docs/design.md'])
      await ui.unmount()
    })

    test(`a prompt that names @docs/design.md shows and selects the file in the work view, on the ${surface}`, async ($, on) => {
      const seen = revealWorld(on)
      const ui = await mountWork($, seen, surface)
      expect((await treeLines(ui)).join('\n')).not.toContain('design.md')
      await submitPrompt($, 'Read @docs/design.md and sum it up')
      expect(await treeLines(ui)).toEqual([...REVEALED_DESIGN, WORK_NOTE])
      expect(await focusedRows(ui)).toEqual(['file:docs/design.md'])
      await ui.unmount()
    })
  }

  test('a second prompt with the same @path keeps the folders open and the file selected', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    await submitPrompt($, 'Read @docs/design.md')
    await submitPrompt($, 'Read @docs/design.md again')
    expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
    await ui.unmount()
  })

  test('an absolute path inside the session folder reveals the file', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    await submitPrompt($, `Read @${ROOT}/docs/design.md`)
    expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
    await ui.unmount()
  })

  test('of several @paths the last one that is a file of the folder is revealed', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    await submitPrompt($, 'Compare @README.md with @docs/design.md and @docs/missing.md')
    expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
    await ui.unmount()
  })

  test('a quoted @path with a space and an @path with a line range reveal the file', async ($, on) => {
    const seen = revealWorld(on)
    seen.folders.set('docs', [file('design.md'), file('my notes.md')])
    textFile(seen, 'docs/my notes.md', 'text')
    const ui = await openFiles($, seen)
    await submitPrompt($, 'Read @"docs/my notes.md" first')
    const quoted = await treeLines(ui)
    expect(
      quoted.slice(quoted.indexOf('    my notes.md'), quoted.indexOf('    my notes.md') + 2),
    ).toEqual(['    my notes.md', '      [ preview ] [ copy path ]'])
    await submitPrompt($, 'Read @docs/design.md#L10-20')
    const ranged = await treeLines(ui)
    expect(
      ranged.slice(ranged.indexOf('    design.md'), ranged.indexOf('    design.md') + 2),
    ).toEqual(['    design.md', '      [ preview ] [ copy path ]'])
    await ui.unmount()
  })
})

describe('the @path reveal: punctuation, views and filters', () => {
  const ended: readonly string[] = [
    'Read @docs/design.md.',
    'Can you read @docs/design.md?',
    'Read @docs/design.md, then stop',
    'Read @docs/design.md#L10-20.',
  ]
  for (const text of ended) {
    test(`a mark after the @path does not stop the reveal: ${text}`, async ($, on) => {
      const seen = revealWorld(on)
      const ui = await openFiles($, seen)
      await submitPrompt($, text)
      expect(await treeLines(ui)).toEqual(REVEALED_ALL_TREE)
      await ui.unmount()
    })
  }

  test('the list inline above the prompt does not show the named file', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen, 'terminal', 'inline')
    await submitPrompt($, 'Read @docs/design.md')
    expect((await screen(ui)).join('\n')).not.toContain('design.md')
    await ui.unmount()
  })

  test('after the tab closes, the work view no longer shows the named file', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await mountWork($, seen, 'terminal')
    await submitPrompt($, 'Read @docs/design.md')
    expect(await treeLines(ui)).toEqual([...REVEALED_DESIGN, WORK_NOTE])
    await ui.unmount()
    expect(await tree($, 'close')).toBe('Tree closed.')
    const again = await mountWork($, seen, 'terminal')
    expect((await treeLines(again)).join('\n')).not.toContain('design.md')
    await again.unmount()
  })

  test('with an agent filter, the work view does not show the named file', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await mountWork($, seen, 'terminal')
    await read($, 'README.md')
    await submitPrompt($, 'Read @docs/design.md')
    expect((await treeLines(ui)).join('\n')).toContain('design.md')
    await ui.select({ key: 'agent', value: 'main' })
    const filtered = (await treeLines(ui)).join('\n')
    expect(filtered).toContain('README.md')
    expect(filtered).not.toContain('design.md')
    await ui.unmount()
  })
})

describe('the @path reveal: refusals', () => {
  const refused: readonly [string, string][] = [
    ['a path that leaves the folder with ..', 'Read @../other/notes.md'],
    ['an absolute path outside the folder', 'Read @/etc/hosts'],
    ['a link inside the folder that leads outside it', 'Read @docs/leak.md'],
    ['a name that is not there', 'Read @docs/missing.md'],
    ['a folder', 'Read @docs'],
    ['an @ inside a word', 'Write to me@docs/design.md'],
  ]
  for (const [name, text] of refused) {
    test(`${name} changes nothing, and a file of the folder still reveals after it`, async ($, on) => {
      const seen = revealWorld(on)
      seen.files.set('/work/other/notes.md', { kind: 'file', text: 'x', mtimeMs: 1 })
      seen.files.set('/etc/hosts', { kind: 'file', text: 'x', mtimeMs: 1 })
      textFile(seen, 'docs/leak.md', 'x', { realPath: '/home/someone/leak.md' })
      seen.folders.set('docs', [...(APP[1]?.[1] ?? []), file('leak.md')])
      const ui = await openFiles($, seen)
      await submitPrompt($, text)
      expect(await treeLines(ui)).toEqual(ALL_APP_TREE)
      expect(await focusedRows(ui)).toEqual([])
      await submitPrompt($, 'Read @docs/design.md')
      expect((await treeLines(ui)).slice(2, 6)).toEqual(REVEALED_DESIGN)
      await ui.unmount()
    })
  }

  const notThePerson: readonly [string, PromptOrigin][] = [
    ['another session', { kind: 'peer' }],
    ['a background task', { kind: 'task-notification' }],
  ]
  for (const [name, origin] of notThePerson) {
    test(`a prompt from ${name} reveals nothing`, async ($, on) => {
      const seen = revealWorld(on)
      const ui = await openFiles($, seen)
      await submitPrompt($, 'Read @docs/design.md', origin)
      expect(await treeLines(ui)).toEqual(ALL_APP_TREE)
      await ui.unmount()
    })
  }

  test('a slash command line reveals nothing', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    await $.prompt.submit({
      text: '/review @docs/design.md',
      wait: false,
      origin: { kind: 'composer' },
      command: { name: 'review', args: '@docs/design.md' },
    })
    expect(await treeLines(ui)).toEqual(ALL_APP_TREE)
    await ui.unmount()
  })

  test('a prompt with no @path reads no file state', async ($, on) => {
    const seen = revealWorld(on)
    const ui = await openFiles($, seen)
    const before = seen.stats.length
    await submitPrompt($, 'go on and mail me@example.com')
    expect(seen.stats.slice(before)).toEqual([])
    await ui.unmount()
  })
})

describe(FOLLOW_CRITERION, () => {
  for (const surface of SURFACES) {
    test(`an edit in a second repository moves the files tab to the tree of that repository with its name in the header, on the ${surface}`, async ($, on) => {
      const seen = followWorld(on)
      fakeTools(on, seen, new Map())
      const ui = await mountWork($, seen, surface)
      expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
      seen.answer = { kind: 'ok', stdout: statusOf([changed('.M', 'src/util.ts')]) }
      await followed($, seen, `${LIB}/src/util.ts`)
      await ui.redraw(DOCKED_PANE)
      expect(await screen(ui)).toEqual([
        'Files  lib · dev · 1 changed',
        ...controlsOn(surface, WORK_CONTROLS),
        'Now  1 agent',
        '✎ main      src/util.ts                2s',
        ruleOn(surface),
        '▾ src/  M1',
        '  M util.ts               ✎ main       2s',
        WORK_NOTE,
      ])
      expect(seen.runs.map((run) => run.cwd)).toEqual([ROOT, LIB])
      await ui.unmount()
      const widget = await mountSettled($, seen, surface, 'widget', 41)
      expect(await screen(widget, 41)).toEqual(['Files  lib · dev · 1 changed'])
      await widget.unmount()
    })
  }

  test('the newest edit of any agent picks the repository, and an edit in the session folder brings the tree back', async ($, on) => {
    const seen = followWorld(on)
    fakeTools(on, seen, new Map())
    const ui = await mountWork($, seen, 'terminal')
    await followed($, seen, `${LIB}/src/util.ts`)
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  lib · dev · clean')
    await followed($, seen, `${TOOLS}/run.sh`, SCOUT)
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  tools · main · clean')
    expect(await treeLines(ui)).toEqual([
      `  run.sh                  ✎ ${SCOUT.slice(0, 8)}   2s`,
      WORK_NOTE,
    ])
    await followed($, seen, `${ROOT}/hooks/pane.tsx`)
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
    const folders = seen.runs.map((run) => run.cwd)
    const moves = folders.filter((cwd, at) => at === 0 || folders[at - 1] !== cwd)
    expect(moves).toEqual([ROOT, LIB, TOOLS, ROOT])
    await ui.unmount()
  })

  test('a read, a denied edit, an edit outside any repository and an unreadable git file leave the tree on the session folder', async ($, on) => {
    const seen = followWorld(on)
    fakeTools(on, seen, new Map([['Edit', { answer: 'deny' }]]))
    seen.files.set('/work/broken/.git', {
      kind: 'file',
      text: '',
      mtimeMs: 1,
      denial: "EACCES: permission denied, open '/work/broken/.git'",
    })
    const ui = await mountWork($, seen, 'terminal')
    await $.tool.call({ tool: 'Read', file_path: `${LIB}/src/index.ts` })
    await followed($, seen, `${LIB}/src/util.ts`)
    await $.tool.call({ tool: 'Write', file_path: '/scratch/notes.md', content: 'n' })
    await $.tool.call({ tool: 'Write', file_path: '/work/broken/a.ts', content: 'a' })
    expect(seen.logs.some((line) => line.includes('cannot find the repository'))).toBe(true)
    await seen.clock.advance(2000)
    await seen.clock.settle()
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
    expect(seen.runs.every((run) => run.cwd === ROOT)).toBe(true)
    await ui.unmount()
  })

  test('a prompt that names a file of the session folder brings the tree back and reveals the file', async ($, on) => {
    const seen = followWorld(on)
    underTool(on)
    seen.files.set(ROOT, { kind: 'dir', text: '', mtimeMs: 1 })
    textFile(seen, 'docs/design.md', 'text')
    const ui = await mountWork($, seen, 'terminal')
    await followed($, seen, `${LIB}/src/util.ts`)
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  lib · dev · clean')
    await submitPrompt($, 'Read @docs/design.md and sum it up')
    await seen.clock.settle()
    await ui.redraw(DOCKED_PANE)
    expect((await headerOf(ui))[0]).toBe('Files  app · main · clean')
    expect(await treeLines(ui)).toContain('    design.md')
    await ui.unmount()
  })
})
