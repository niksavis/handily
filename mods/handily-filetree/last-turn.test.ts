import { describe, expect, test, type Mounted } from 'claude-code/testing'
import {
  ROOT,
  PLUGIN,
  PANE,
  SURFACES,
  RULE_41,
  start,
  tree,
  paneProps,
  mountFiles,
  screen,
  controlsOn,
  DOCKED_PANE,
  UPSTREAM_LINE,
  headerOf,
  SCOUT,
  edit,
  read,
  WORK_CONTROLS,
  patchResult,
  PANE_HUNK,
  PANE_LINES,
  MOCKS_HUNK,
  MOCKS_LINES,
  NEW_FILE,
  createResult,
  endTurnOf,
  write,
  editScene,
  threeEdits,
  workFiles,
  pressHotkey,
} from './fixtures/filetree-world'

async function stepHead(ui: { find: Mounted['find'] }, columns = 41): Promise<string[]> {
  const lines = await screen(ui, columns)
  const rule = lines.indexOf('─'.repeat(columns))
  return lines.slice(2, rule < 0 ? undefined : rule)
}

const STEP_BUTTONS_41 = '[ back ] [ prev ] [ next ] [ copy path ]'

const THIS_EDIT_ONLY = 'this edit only, not the file vs HEAD'

const BASH_NOTE = 'edits by Bash commands are not listed'

function updateResult(content: string, originalFile: string | null) {
  return { type: 'update', filePath: '', content, structuredPatch: [], originalFile }
}

describe('the edits of the last turn: the button and the steps', () => {
  for (const surface of SURFACES) {
    test(`the last turn edited 3 files: the button reads last turn (3 edits), and n and p walk the edits in turn order from edit 1 of 3, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      expect((await headerOf(ui)).slice(0, 4 + controlsOn(surface).length)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        UPSTREAM_LINE,
        ...controlsOn(surface, WORK_CONTROLS),
        '[ l: last turn (3 edits) ]',
        'Now  2 agents',
      ])
      expect((await ui.find({ key: 'last-turn' }))?.props.hotkey).toBe('l')
      await pressHotkey(ui, 'l')
      expect(await screen(ui)).toEqual([
        'Files  app · main ↑1 · 6 changed',
        STEP_BUTTONS_41,
        'edit 1 of 3 · first · last turn · 4m',
        'hooks/pane.tsx  ✎ main · Edit · +2 -1',
        RULE_41,
        '(Code)',
        RULE_41,
        THIS_EDIT_ONLY,
      ])
      expect((await ui.find({ key: 'next-edit' }))?.props.autoFocus).toBe(true)
      await pressHotkey(ui, 'p')
      expect((await stepHead(ui))[0]).toBe('edit 1 of 3 · first · last turn · 4m')
      await pressHotkey(ui, 'n')
      expect((await stepHead(ui)).slice(0, 2)).toEqual([
        'edit 2 of 3 · last turn · 3m',
        'docs/mocks.md  ✎ main · Edit · +3 -0',
      ])
      await pressHotkey(ui, 'n')
      expect((await stepHead(ui)).slice(0, 2)).toEqual([
        'edit 3 of 3 · last · last turn · 1m',
        'docs/filetree.md  ✎ scout · Write · new',
      ])
      await pressHotkey(ui, 'n')
      expect((await stepHead(ui))[0]).toBe('edit 3 of 3 · last · last turn · 1m')
      await pressHotkey(ui, 'p')
      expect((await stepHead(ui))[0]).toBe('edit 2 of 3 · last turn · 3m')
      await pressHotkey(ui, 'b')
      expect((await headerOf(ui))[2 + controlsOn(surface).length]).toBe(
        '[ l: last turn (3 edits) ]',
      )
      await ui.unmount()
    })

    test(`an edit shows the patch from its Edit or Write result and runs no git diff, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      seen.diffAnswer = { kind: 'ok', stdout: 'diff --git a/hooks/pane.tsx b/hooks/pane.tsx\n' }
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      await ui.press({ key: 'last-turn' })
      expect((await ui.find({ type: 'Code' }))?.props).toMatchObject({
        source: ['@@ -40,2 +40,3 @@', ...PANE_LINES].join('\n'),
        path: 'hooks/pane.tsx',
        format: 'diff',
      })
      await ui.press({ key: 'next-edit' })
      await ui.press({ key: 'next-edit' })
      expect((await ui.find({ type: 'Code' }))?.props.source).toBe(
        ['@@ -0,0 +1,3 @@', '+# Files', '+', '+The tree marks which agent read or'].join('\n'),
      )
      expect(seen.runs.filter((run) => run.argv.includes('diff'))).toEqual([])
      await ui.unmount()
    })

    test(`a turn that ended with no Edit or Write call shows last turn (no edits), and a press says that Bash edits are not listed, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      expect(await ui.find({ key: 'last-turn' })).toBeUndefined()
      await read($, 'docs/design.md')
      await endTurnOf($)
      const controls = controlsOn(surface, WORK_CONTROLS)
      expect((await headerOf(ui)).slice(2, 3 + controls.length)).toEqual([
        ...controls,
        '[ l: last turn (no edits) ]',
      ])
      await ui.press({ key: 'last-turn' })
      expect((await headerOf(ui)).slice(2 + controls.length, 4 + controls.length)).toEqual([
        '[ l: last turn (no edits) ]',
        BASH_NOTE,
      ])
      expect((await ui.find({ type: 'Text', text: BASH_NOTE }))?.props.dimColor).toBe(true)
      await ui.unmount()
    })

    test(`an edit by a subagent counts for the main turn in which it settled and shows the board label, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      await write($, 'docs/filetree.md', NEW_FILE, SCOUT)
      await endTurnOf($, SCOUT)
      expect((await headerOf(ui))[2 + controlsOn(surface).length]).toBe('[ l: last turn (1 edit) ]')
      await ui.press({ key: 'last-turn' })
      expect((await stepHead(ui))[1]).toBe('hooks/pane.tsx  ✎ main · Edit · +2 -1')
      await endTurnOf($)
      await ui.press({ key: 'newest-turn' })
      expect((await stepHead(ui)).slice(0, 2)).toEqual([
        'edit 1 of 1 · last turn · 0s',
        'docs/filetree.md  ✎ scout · Write · new',
      ])
      await ui.unmount()
    })

    test(`an edit that the engine held for review says held and shows no patch, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      results.set(`${ROOT}/hooks/pane.tsx`, patchResult(PANE_HUNK, PANE_LINES, { staged: true }))
      const ui = await workFiles($, seen, surface)
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await screen(ui)).slice(2)).toEqual([
        'edit 1 of 1 · last turn · 0s',
        'hooks/pane.tsx  ✎ main · Edit · held',
        'held for your review; the file is',
        'unchanged until you accept it',
      ])
      expect(await ui.find({ type: 'Code' })).toBeUndefined()
      await ui.unmount()
    })

    test(`in the step view no preview button is drawn, so the hotkey p presses the previous edit button, and each label shows its key at body 60 and drops it at body 24, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      await ui.press({ key: 'last-turn' })
      await ui.press({ key: 'next-edit' })
      const buttons = await ui.findAll({ type: 'Button' })
      expect(buttons.map((button) => [button.key, button.props.hotkey])).toEqual([
        ['back', 'b'],
        ['prev-edit', 'p'],
        ['next-edit', 'n'],
        ['copy-path', 'y'],
      ])
      await pressHotkey(ui, 'p')
      expect((await stepHead(ui))[0]).toBe('edit 1 of 3 · first · last turn · 4m')
      const labels = async () =>
        (await ui.findAll({ type: 'Button' })).map((button) => button.props.label)
      await ui.redraw(paneProps('dock', 60))
      expect(await labels()).toEqual(['b: back', 'p: prev', 'n: next', 'y: copy path'])
      expect(await screen(ui, 60)).toContain('[ b: back ] [ p: prev ] [ n: next ] [ y: copy path ]')
      await ui.redraw(paneProps('dock', 24))
      expect(await labels()).toEqual(['back', 'prev', 'next', 'copy path'])
      expect((await screen(ui, 24)).slice(1, 3)).toEqual([
        '[ back ] [ prev ]',
        '[ next ] [ copy path ]',
      ])
      await ui.unmount()
    })

    test(`copy path in the step view copies the path as it is, while the title escapes a control character, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const copies: { text: string; surface: string | undefined }[] = []
      on('ui.copy', (_$, e) => {
        copies.push({ text: e.text, surface: e.surface })
        return { value: { isCopied: true as const } }
      })
      const ui = await workFiles($, seen, surface)
      await edit($, 'bell\u0007.ts')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await stepHead(ui))[1]).toBe('bell\\u0007.ts  ✎ main · Edit · no patch')
      await pressHotkey(ui, 'y')
      expect(copies).toEqual([{ text: 'bell\u0007.ts', surface }])
      await ui.unmount()
    })
  }
})

describe('the edits of the last turn: /tree edits', () => {
  for (const surface of SURFACES) {
    test(`/tree edits opens edit 1, /tree edits 2 opens edit 2, and /tree edits 9 with 3 edits names the range, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      await start($)
      expect(await tree($, 'edits')).toBe('No turn has ended yet, so no edit is listed.')
      expect(seen.opens).toEqual([])
      await threeEdits($, seen)
      expect(await tree($, 'edits')).toBe('Tree opened: edit 1 of 3 of the last turn.')
      expect(seen.opens.at(-1)).toEqual({ id: PANE, title: 'files', focus: true })
      const ui = await $.ui.mount({
        plugin: PLUGIN,
        surface,
        component: 'Pane',
        requestId: PANE,
        props: DOCKED_PANE,
      })
      expect((await stepHead(ui))[0]).toBe('edit 1 of 3 · first · last turn · 4m')
      expect(await tree($, 'edits 2')).toBe('Tree opened: edit 2 of 3 of the last turn.')
      expect((await stepHead(ui))[0]).toBe('edit 2 of 3 · last turn · 3m')
      expect(await tree($, 'edits 9')).toBe('No edit 9. The last turn has edits 1-3.')
      expect((await stepHead(ui))[0]).toBe('edit 2 of 3 · last turn · 3m')
      expect(await tree($, 'edits two')).toBe(
        '"edits two" names no edit. Use /tree edits and the edit number, for example /tree edits 2.',
      )
      await ui.unmount()
    })
  }

  test('/tree edits after a turn with no edits says so and opens nothing', async ($, on) => {
    const { seen } = editScene(on)
    await start($)
    await endTurnOf($)
    expect(await tree($, 'edits')).toBe(
      'The last turn made no edits. Edits by Bash commands are not listed.',
    )
    expect(seen.opens).toEqual([])
  })
})

describe('the edits of the last turn: one edit', () => {
  for (const surface of SURFACES) {
    test(`a changed edit, an edit with no patch, a notebook edit and a file edited again each say so, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      const oneLine = { oldStart: 1, oldLines: 1, newStart: 1, newLines: 1 }
      results.set(`${ROOT}/hooks/a.ts`, patchResult(oneLine, ['-a', '+b'], { userModified: true }))
      results.set(`${ROOT}/hooks/c.ts`, patchResult(oneLine, []))
      const ui = await workFiles($, seen, surface)
      await edit($, 'hooks/a.ts')
      await edit($, 'hooks/c.ts')
      await $.tool.call({
        tool: 'NotebookEdit',
        notebook_path: `${ROOT}/app.ipynb`,
        new_source: 'x',
      })
      await edit($, 'hooks/a.ts')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await stepHead(ui)).slice(1)).toEqual([
        'hooks/a.ts  ✎ main · Edit · +1 -1',
        'you changed this edit before it ran',
        'a later edit changed this file again',
      ])
      await ui.press({ key: 'next-edit' })
      expect((await screen(ui)).slice(3)).toEqual([
        'hooks/c.ts  ✎ main · Edit · no patch',
        'no patch in the result',
      ])
      await ui.press({ key: 'next-edit' })
      expect((await screen(ui)).slice(3)).toEqual([
        'app.ipynb  ✎ main · NotebookEdit',
        'a notebook cell changed; diff in the tree',
        'shows the file against HEAD',
      ])
      await ui.press({ key: 'next-edit' })
      expect((await stepHead(ui)).slice(0, 3)).toEqual([
        'edit 4 of 4 · last · last turn · 0s',
        'hooks/a.ts  ✎ main · Edit · +1 -1',
        'you changed this edit before it ran',
      ])
      await ui.unmount()
    })

    test(`more than 50 edits keep the first 50, and a patch over 400 lines keeps 400 with a note, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      const big = Array.from({ length: 420 }, (_, index) => `line ${String(index + 1)}`)
      results.set(`${ROOT}/docs/big.md`, createResult(big.join('\n')))
      const ui = await workFiles($, seen, surface)
      await write($, 'docs/big.md', big.join('\n'))
      for (let index = 1; index < 52; index += 1) await edit($, `hooks/a${String(index)}.ts`)
      await endTurnOf($)
      expect((await headerOf(ui))[2 + controlsOn(surface).length]).toBe(
        '[ l: last turn (52 edits) ]',
      )
      await ui.press({ key: 'last-turn' })
      expect((await screen(ui)).slice(2)).toEqual([
        'edit 1 of 50 · first 50 kept · 0s',
        'docs/big.md  ✎ main · Write · new',
        RULE_41,
        '(Code)',
        '+20 lines not kept; 400 per edit',
        RULE_41,
        THIS_EDIT_ONLY,
      ])
      const source = String((await ui.find({ type: 'Code' }))?.props.source).split('\n')
      expect(source).toHaveLength(401)
      expect(source[0]).toBe('@@ -0,0 +1,400 @@')
      expect(source.at(-1)).toBe('+line 400')
      await ui.unmount()
    })
  }
})

describe('the edits of the last turn: widths', () => {
  for (const surface of SURFACES) {
    test(`the step view fits body 30 docked, with the buttons wrapped and the short header, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface, 30)
      await threeEdits($, seen)
      expect((await headerOf(ui, 30)).includes('[ l: last turn (3 edits) ]')).toBe(true)
      await ui.redraw(paneProps('dock', 24))
      expect(await headerOf(ui, 24)).toContain('[ last turn (3 edits) ]')
      await ui.redraw(paneProps('dock', 30))
      await ui.press({ key: 'last-turn' })
      expect(await screen(ui, 30)).toEqual([
        'Files  app · main ↑1 · 6 chan…',
        '[ b: back ] [ p: prev ]',
        '[ n: next ] [ y: copy path ]',
        'edit 1 of 3 · first · 4m',
        'hooks/pane.tsx  ✎ main +2 -1',
        '─'.repeat(30),
        '(Code)',
        '─'.repeat(30),
        'this edit only, not the file',
        'vs HEAD',
      ])
      await ui.unmount()
    })

    test(`the step view inline above the prompt fits body 76 in at most 8 rows, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      const longer = [...MOCKS_LINES, '+', '+Keys n and p walk them.', '+The header counts them.']
      results.set(`${ROOT}/docs/mocks.md`, patchResult({ ...MOCKS_HUNK, newLines: 6 }, longer))
      await start($)
      await threeEdits($, seen)
      expect(await tree($, 'edits 2')).toBe('Tree opened: edit 2 of 3 of the last turn.')
      const ui = await mountFiles($, surface, 'inline', 76)
      expect(await screen(ui, 76)).toEqual([
        'Files  app · main ↑1 · 6 changed[ back ] [ prev ] [ next ] [ copy path ]',
        'edit 2 of 3 · last turn · 3m · docs/mocks.md  ✎ main · Edit · +6 -0',
        '(Code)',
        '+2 more: a dock (fullscreen, 110 columns) shows the whole patch',
      ])
      expect(String((await ui.find({ type: 'Code' }))?.props.source).split('\n')).toEqual([
        '@@ -1261,0 +1262,4 @@',
        ...MOCKS_LINES,
        '+',
      ])
      await ui.unmount()
    })
  }
})

describe('the edits of the last turn: review repairs', () => {
  for (const surface of SURFACES) {
    test(`a Write with an empty patch says what the result says: no change, or an old file too large to diff, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      results.set(`${ROOT}/docs/same.md`, updateResult('same\n', 'same\n'))
      results.set(`${ROOT}/docs/huge.md`, updateResult('new\n', null))
      const ui = await workFiles($, seen, surface)
      await write($, 'docs/same.md', 'same\n')
      await write($, 'docs/huge.md', 'new\n')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await screen(ui)).slice(3)).toEqual([
        'docs/same.md  ✎ main · Write · no change',
        'no change to the file',
      ])
      await ui.press({ key: 'next-edit' })
      expect((await screen(ui)).slice(3)).toEqual([
        'docs/huge.md  ✎ main · Write · no patch',
        'the old file was too large to diff',
      ])
      await ui.unmount()
    })

    test(`a patch cut by the character budget names that reason, not the 400 line cap, on the ${surface}`, async ($, on) => {
      const { seen, results } = editScene(on)
      const long = `+${'x'.repeat(100_001)}`
      const hunk = { oldStart: 1, oldLines: 0, newStart: 1, newLines: 2 }
      results.set(`${ROOT}/hooks/wide.ts`, patchResult(hunk, ['+short', long]))
      const ui = await workFiles($, seen, surface)
      await edit($, 'hooks/wide.ts')
      await endTurnOf($)
      await ui.press({ key: 'last-turn' })
      expect((await screen(ui)).slice(4)).toEqual([
        RULE_41,
        '(Code)',
        '+1 line not kept; over 100,000 characters',
        RULE_41,
        THIS_EDIT_ONLY,
      ])
      expect((await ui.find({ type: 'Code' }))?.props.source).toBe('@@ -1,0 +1,1 @@\n+short')
      await ui.unmount()
    })

    test(`/tree edits past the kept edits names the whole count and the kept range, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      await start($)
      for (let index = 1; index <= 60; index += 1) await edit($, `hooks/a${String(index)}.ts`)
      await endTurnOf($)
      expect(await tree($, 'edits 55')).toBe(
        'No edit 55. The last turn has 60 edits; edits 1-50 are kept.',
      )
      expect(seen.opens).toEqual([])
    })

    test(`an open step view keeps the turn it shows when a newer turn ends, says so, and newest shows the newer turn, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface)
      await threeEdits($, seen)
      await ui.press({ key: 'last-turn' })
      await ui.press({ key: 'next-edit' })
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      expect((await stepHead(ui)).slice(0, 3)).toEqual([
        'edit 2 of 3 · earlier turn · 3m',
        'a newer turn ended · [ newest ]',
        'docs/mocks.md  ✎ main · Edit · +3 -0',
      ])
      expect((await ui.find({ type: 'Text', text: 'a newer turn ended · ' }))?.props.dimColor).toBe(
        true,
      )
      await ui.press({ key: 'newest-turn' })
      expect((await stepHead(ui)).slice(0, 2)).toEqual([
        'edit 1 of 1 · last turn · 0s',
        'hooks/pane.tsx  ✎ main · Edit · +2 -1',
      ])
      await ui.unmount()
    })

    test(`at body 30 the sign of a newer turn puts newest on its own row, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      const ui = await workFiles($, seen, surface, 30)
      await threeEdits($, seen)
      await ui.press({ key: 'last-turn' })
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      expect((await stepHead(ui, 30)).slice(0, 4)).toEqual([
        '[ n: next ] [ y: copy path ]',
        'edit 1 of 3 · first · 4m',
        'a newer turn ended',
        '[ newest ]',
      ])
      await ui.unmount()
    })

    test(`the inline step view also says that a newer turn ended, on the ${surface}`, async ($, on) => {
      const { seen } = editScene(on)
      await start($)
      await threeEdits($, seen)
      await tree($, 'edits 2')
      await edit($, 'hooks/pane.tsx')
      await endTurnOf($)
      const ui = await mountFiles($, surface, 'inline', 76)
      expect((await screen(ui, 76)).slice(1, 3)).toEqual([
        'edit 2 of 3 · earlier turn · 3m · docs/mocks.md  ✎ main · Edit · +3 -0',
        'a newer turn ended · [ newest ]',
      ])
      await ui.unmount()
    })
  }
})
