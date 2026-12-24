import type {
  BoxProps,
  ButtonProps,
  ElementConstructor,
  RenderElement,
  TextProps,
  ThemeKey,
} from 'claude-code'
import type { HistoryRow } from './history'
import {
  type HistoryProblem,
  type HistoryRead,
  dollars,
  localDay,
  localTime,
  plain,
  testsText,
  tokenCount,
  took,
} from './history-read'
import { GLYPH_SETS } from './glyphs'
import { HISTORY_PANE_KEYS, KEYS_HOTKEY, UNFOCUSED_KEYS } from './keys'
import { cutToWidth, displayWidth, fitted, padToWidth } from './width'

export const HISTORY_PANE_ROWS = 20
const PROJECT_WIDTH = 9
const MIN_COLUMNS = 20
const DETAIL_INDENT = '    '
const MORE_HOTKEY = 'm'
const KEYS_PREFIX = `${KEYS_HOTKEY}: `
export const HISTORY_NARROW_BELOW = 41
export const HISTORY_TEXT_HINT = '/board history text prints the rows.'
export const HISTORY_NEEDS_TERMINAL = `The history needs the terminal in version 1. ${HISTORY_TEXT_HINT}`
export const HISTORY_TABLE_FROM = 76
export const HISTORY_WIDE_FROM = 116
const BOARD_HINT = ' · /board: this session'
const EMPTY_TEXT =
  'A row is kept when a board task is done: the project, the task, the time, the cost, the tokens and the tests. Rows older than 30 days drop.'
const EMPTY_LINE =
  'History  nothing in the last 30 days · a row is kept when a board task is done · rows older than 30 days drop'
const TOOK_WIDTH = 6
const COST_WIDTH = 7
const TOKENS_WIDTH = 6
const TESTS_SHORT_WIDTH = 10
const TESTS_WIDE_WIDTH = 12

export type HistoryElements = {
  Box: ElementConstructor<BoxProps>
  Text: ElementConstructor<TextProps>
  Button: ElementConstructor<ButtonProps>
  bodyColumns: number
  toggle: (key: string) => void
  more: (firstAdded: string | undefined) => void
  keys: () => void
}

export type HistoryMarks = { done: string; blocked: string; warning: string }

export type HistoryShown = {
  open: ReadonlySet<string>
  count: number
  marks?: HistoryMarks
  isKeysShown?: boolean
  isFocused?: boolean
  own?: readonly HistoryRow[]
  ownProblem?: string | undefined
}

const PLAIN_MARKS: HistoryMarks = {
  done: GLYPH_SETS.plain.done,
  blocked: GLYPH_SETS.plain.blocked,
  warning: GLYPH_SETS.plain.waitsForYou,
}

function testsCell(row: HistoryRow, marks: HistoryMarks, isShort = false): string {
  const { tests } = row
  if (tests === null) return 'tests \u2014'
  if (tests.total === undefined) return 'no tests'
  const failed = tests.failed ?? 0
  if (failed > 0) return `${marks.blocked} ${String(failed)} failed`
  const passed = String(tests.passed ?? 0)
  return isShort
    ? `${marks.done} ${passed}/${String(tests.total)}`
    : `${marks.done} ${passed} passed`
}

export type HistoryLine =
  | {
      kind: 'text'
      key: string
      text: string
      color?: ThemeKey
      dimColor?: boolean
      bold?: boolean
    }
  | { kind: 'row'; key: string; label: string }
  | { kind: 'more'; key: string; label: string; firstAdded: string | undefined }
  | { kind: 'keys'; key: string; label: string }

export const HISTORY_MORE_KEY = 'history:more'
export const HISTORY_KEYS_KEY = 'history:keys'

export function historyRowKey(row: HistoryRow): string {
  return `history:row:${row.sessionId}:${String(row.task.id)}:${row.started_at ?? row.at}`
}

function costSum(rows: readonly HistoryRow[]): string {
  const costs = rows.filter((row) => row.cost !== null)
  const sum = costs.reduce((total, row) => total + (row.cost?.usd ?? 0), 0)
  const missing = rows.length - costs.length
  return `est. ${dollars(sum)}${missing === 0 ? '' : ` · ${String(missing)} no cost`}`
}

function dayName(day: string, now: number): string {
  const today = localDay(new Date(now).toISOString())
  const yesterday = localDay(new Date(now - 24 * 60 * 60 * 1000).toISOString())
  if (day === today) return 'Today'
  if (day === yesterday) return 'Yesterday'
  return day
}

function tasksWord(count: number): string {
  return count === 1 ? '1 task' : `${String(count)} tasks`
}

function tokenSum(row: HistoryRow): number | undefined {
  const { tokens } = row
  return tokens === null
    ? undefined
    : tokens.input + tokens.output + tokens.cache_read + tokens.cache_write
}

function spentText(row: HistoryRow, isNarrow: boolean, marks: HistoryMarks): string {
  const sum = tokenSum(row)
  return [
    row.took_ms === null ? 'not timed' : took(row.took_ms).replace(/^took /u, ''),
    row.cost === null ? 'cost \u2014' : dollars(row.cost.usd),
    ...(isNarrow ? [] : [sum === undefined ? 'tok \u2014' : `${tokenCount(sum)} tok`]),
    testsCell(row, marks),
  ].join(' · ')
}

function wrappedLines(text: string, width: number): string[] {
  const lines: string[] = []
  let rest = text
  while (displayWidth(rest) > width) {
    const head = cutToWidth(rest, width)
    const space = head.lastIndexOf(' ')
    const cut = space > 0 ? head.slice(0, space) : head
    lines.push(cut)
    rest = rest.slice(cut.length).trimStart()
  }
  if (rest !== '') lines.push(rest)
  return lines
}

function byName(by: HistoryRow['task']['by']): string {
  if (by === 'model') return 'claude'
  if (by === 'person') return 'you'
  return by
}

function testsDetail(row: HistoryRow, marks: HistoryMarks): string[] {
  const { tests } = row
  if (tests === null) return []
  const text = testsText(row).replace(/^tests: /u, '')
  if (tests.total === undefined) return [`tests ${text}`]
  const mark = (tests.failed ?? 0) > 0 ? marks.blocked : marks.done
  const last = tests.at === undefined ? '' : `the last run, ${localTime(tests.at)}`
  const runner = [tests.runner ?? '', last].filter((part) => part !== '').join(' · ')
  return [`tests ${mark} ${text}`, ...(runner === '' ? [] : [`  ${runner}`])]
}

function detailTexts(row: HistoryRow, width: number, marks: HistoryMarks): string[] {
  const { tokens } = row
  const inner = Math.max(width - DETAIL_INDENT.length, 1)
  const line = (text: string) => `${DETAIL_INDENT}${fitted(text, inner)}`
  const owner = `task ${String(row.task.id)} · session ${plain(row.session)}`
  const facts = wrappedLines(plain(row.task.title), width - 2).map((text) => `  ${text}`)
  if (row.started_at === null) {
    facts.push(
      line(`${owner} · by ${byName(row.task.by)}`),
      line('not timed · cost \u2014 · tok \u2014 · tests \u2014'),
    )
    if (row.took_ms === null && row.cost === null && tokens === null && row.tests === null) {
      facts.push(line('all four: never in progress'))
    }
    return facts
  }
  const calls = row.calls === null ? '' : ` · ${String(row.calls)} tools`
  facts.push(
    line(owner),
    line(`by ${byName(row.task.by)} · started ${localTime(row.started_at)}${calls}`),
    line(
      `${took(row.took_ms)} · ${row.cost === null ? 'cost \u2014' : `est. ${dollars(row.cost.usd)}`}`,
    ),
  )
  if (row.cost?.split === true) facts.push(line('part of the cost split with others'))
  if (tokens !== null) {
    facts.push(
      line(
        `tokens ${tokenCount(tokenSum(row) ?? 0)}: in ${tokenCount(tokens.input)} · out ${tokenCount(tokens.output)}`,
      ),
      line(
        `  cache read ${tokenCount(tokens.cache_read)} · cache write ${tokenCount(tokens.cache_write)}`,
      ),
    )
  }
  facts.push(...testsDetail(row, marks).map(line))
  if (row.cost === null) facts.push(line('cost \u2014: this host keeps no cost'))
  if (tokens === null) facts.push(line('tok \u2014: no token reading'))
  if (row.tests === null) facts.push(line('tests \u2014: handily-tests not read'))
  return facts
}

function titleFit(title: string, room: number): string {
  return fitted(plain(title), room).replace(/ +\u2026$/u, '\u2026')
}

function padStartTo(text: string, width: number): string {
  return ' '.repeat(Math.max(width - displayWidth(text), 0)) + text
}

function tableRight(row: HistoryRow, marks: HistoryMarks, isShort: boolean): string {
  const sum = tokenSum(row)
  return [
    padStartTo(
      row.took_ms === null ? '\u2014' : took(row.took_ms).replace(/^took /u, ''),
      TOOK_WIDTH - (isShort ? 1 : 0),
    ),
    padStartTo(
      row.cost === null ? '\u2014' : dollars(row.cost.usd),
      COST_WIDTH - (isShort ? 1 : 0),
    ),
    padStartTo(sum === undefined ? '\u2014' : tokenCount(sum), TOKENS_WIDTH - (isShort ? 1 : 0)),
    ` ${padToWidth(testsCell(row, marks, isShort), isShort ? TESTS_SHORT_WIDTH : TESTS_WIDE_WIDTH)}`,
  ].join(' ')
}

function tableHead(width: number): HistoryLine {
  const left = `  ${padToWidth('time', 5)} ${padToWidth('project', PROJECT_WIDTH)} `
  const isShort = width < HISTORY_WIDE_FROM
  const right = [
    padStartTo('took', TOOK_WIDTH - (isShort ? 1 : 0)),
    padStartTo('cost', COST_WIDTH - (isShort ? 1 : 0)),
    padStartTo(isShort ? 'tok' : 'tokens', TOKENS_WIDTH - (isShort ? 1 : 0)),
    ` ${padToWidth('tests', isShort ? TESTS_SHORT_WIDTH : TESTS_WIDE_WIDTH)}`,
  ].join(' ')
  const task = padToWidth('task', Math.max(width - displayWidth(left) - displayWidth(right) - 1, 1))
  return {
    kind: 'text',
    key: 'columns',
    text: fitted(`${left}${task} ${right}`, width),
    dimColor: true,
  }
}

function tableRowLines(
  row: HistoryRow,
  width: number,
  isOpen: boolean,
  marks: HistoryMarks,
): HistoryLine[] {
  const key = historyRowKey(row)
  const project = padToWidth(fitted(plain(row.project), PROJECT_WIDTH), PROJECT_WIDTH)
  const left = `${isOpen ? '\u25be' : '\u25b8'} ${localTime(row.at)} ${project} `
  const right = tableRight(row, marks, width < HISTORY_WIDE_FROM)
  const room = Math.max(width - displayWidth(left) - displayWidth(right) - 1, 1)
  const title = padToWidth(titleFit(row.task.title, room), room)
  const first: HistoryLine = { kind: 'row', key, label: fitted(`${left}${title} ${right}`, width) }
  if (!isOpen) return [first]
  return [
    first,
    ...detailTexts(row, width, marks).map((text, index) => ({
      kind: 'text' as const,
      key: `${key}:detail:${String(index)}`,
      text,
      dimColor: index > 0,
    })),
  ]
}

function rowLines(
  row: HistoryRow,
  width: number,
  isOpen: boolean,
  marks: HistoryMarks,
): HistoryLine[] {
  if (width >= HISTORY_TABLE_FROM) return tableRowLines(row, width, isOpen, marks)
  const key = historyRowKey(row)
  const project = padToWidth(fitted(plain(row.project), PROJECT_WIDTH), PROJECT_WIDTH)
  const head = `${isOpen ? '\u25be' : '\u25b8'} ${localTime(row.at)} ${project} `
  const title = titleFit(row.task.title, Math.max(width - displayWidth(head), 1))
  const first: HistoryLine = { kind: 'row', key, label: fitted(`${head}${title}`, width) }
  if (isOpen) {
    return [
      first,
      ...detailTexts(row, width, marks).map((text, index) => ({
        kind: 'text' as const,
        key: `${key}:detail:${String(index)}`,
        text,
        dimColor: index > 0,
      })),
    ]
  }
  return [
    first,
    {
      kind: 'text',
      key: `${key}:spent`,
      text: fitted(`    ${spentText(row, width < HISTORY_NARROW_BELOW, marks)}`, width),
      dimColor: true,
    },
  ]
}

type Problem = { look: ThemeKey; mark: string; text: string }

function filesWord(count: number): string {
  return count === 1 ? '1 file' : `${String(count)} files`
}

function shortName(name: string): string {
  const stem = name.replace(/\.jsonl$/u, '')
  return stem.length > 4 ? `${stem.slice(0, 4)}\u2026.jsonl` : name
}

function fileProblems(read: HistoryRead | undefined, marks: HistoryMarks): Problem[] {
  if (read === undefined) return []
  const problems: Problem[] = []
  const names = (files: readonly string[]) => files.map(shortName).join(', ')
  if (read.bigFiles.length > 0) {
    problems.push({
      look: 'error',
      mark: marks.blocked,
      text: `${filesWord(read.bigFiles.length)} not read: ${names(read.bigFiles)} ${read.bigFiles.length === 1 ? 'is' : 'are'} over 512 KiB`,
    })
  }
  if (read.failedFiles.length > 0) {
    problems.push({
      look: 'error',
      mark: marks.blocked,
      text: `${filesWord(read.failedFiles.length)} not read: ${names(read.failedFiles)}: the read failed`,
    })
  }
  if (read.badLines > 0) {
    problems.push({
      look: 'warning',
      mark: marks.warning,
      text: `${read.badLines === 1 ? '1 line' : `${String(read.badLines)} lines`} not read in ${filesWord(read.badLineFiles)}: not JSON or not version 1`,
    })
  }
  if (read.overFiles > 0) {
    problems.push({
      look: 'warning',
      mark: marks.warning,
      text: `${read.overFiles === 1 ? '1 older file' : `${String(read.overFiles)} older files`} not read: the reader reads the newest 200`,
    })
  }
  return problems
}

function hanging(text: string, width: number): string[] {
  const [first = ''] = wrappedLines(text, width)
  const rest = text.slice(first.length).trimStart()
  return [
    first,
    ...(rest === '' ? [] : wrappedLines(rest, Math.max(width - 2, 1)).map((line) => `  ${line}`)),
  ]
}

function problemTexts(
  read: HistoryRead | undefined,
  shownState: HistoryShown,
  width: number,
  isTable: boolean,
): HistoryLine[] {
  const marks = shownState.marks ?? PLAIN_MARKS
  const problems = fileProblems(read, marks)
  const lines: HistoryLine[] = []
  const add = (text: string, look: ThemeKey) => {
    lines.push({ kind: 'text', key: `problem:${String(lines.length)}`, text, color: look })
  }
  if (isTable && problems.length > 0) {
    add(
      fitted(problems.map((problem) => `${problem.mark} ${problem.text}`).join(' · '), width),
      problems.some((problem) => problem.look === 'error') ? 'error' : 'warning',
    )
  } else {
    for (const problem of problems) {
      for (const text of hanging(`${problem.mark} ${problem.text}`, width)) add(text, problem.look)
    }
  }
  if (shownState.ownProblem !== undefined) {
    const kept = `${marks.warning} rows of this session not kept: ${shownState.ownProblem}`
    const until = 'they show here until the session ends'
    if (isTable) add(fitted(`${kept} · ${until}`, width), 'warning')
    else {
      add(fitted(kept, width), 'warning')
      add(fitted(`  ${until}`, width), 'warning')
    }
  }
  return lines
}

function folderHead(
  problem: HistoryProblem,
  folder: string | undefined,
  width: number,
  isTable: boolean,
  marks: HistoryMarks,
): HistoryLine[] {
  const head = (text: string, look: ThemeKey): HistoryLine => ({
    kind: 'text',
    key: 'head',
    text: fitted(text, width),
    color: look,
    bold: true,
  })
  const more = (texts: readonly string[], look: ThemeKey, dimColor = false): HistoryLine[] =>
    texts.map((text, index) => ({
      kind: 'text',
      key: `head:${String(index)}`,
      text,
      color: look,
      ...(dimColor ? { dimColor } : {}),
    }))
  if (problem.kind === 'refused') {
    const reason = `${problem.reason}. Nothing is kept or read.`
    if (isTable)
      return [head(`History  ${marks.warning} the folder is refused: ${reason}`, 'warning')]
    return [
      head(`History  ${marks.warning} the folder is refused:`, 'warning'),
      ...more(
        wrappedLines(`${reason} Set an absolute path, or unset it.`, Math.max(width - 2, 1)).map(
          (line) => `  ${line}`,
        ),
        'warning',
      ),
    ]
  }
  const where = `${problem.code}: ${folder ?? ''}`
  if (isTable) {
    return [
      head(
        `History  ${marks.blocked} the folder was not read: ${where} · this session shows from memory`,
        'error',
      ),
    ]
  }
  return [
    head(`History  ${marks.blocked} the folder was not read`, 'error'),
    ...more([fitted(`  ${where}`, width)], 'error'),
    {
      kind: 'text',
      key: 'head:memory',
      text: fitted('  this session shows from memory', width),
      dimColor: true,
    },
  ]
}

function shownRows(read: HistoryRead | undefined, own: readonly HistoryRow[]): HistoryRow[] {
  const rows = [...(read?.rows ?? [])]
  const keys = new Set(rows.map(historyRowKey))
  for (const row of own) {
    if (!keys.has(historyRowKey(row))) {
      rows.push(row)
      keys.add(historyRowKey(row))
    }
  }
  return rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

export function historyLines(
  read: HistoryRead | undefined,
  now: number,
  columns: number,
  shownState: HistoryShown = { open: new Set(), count: HISTORY_PANE_ROWS },
): HistoryLine[] {
  const width = Math.max(columns, MIN_COLUMNS)
  const isNarrow = width < HISTORY_NARROW_BELOW
  const isTable = width >= HISTORY_TABLE_FROM
  const isWide = width >= HISTORY_WIDE_FROM
  const marks = shownState.marks ?? PLAIN_MARKS
  const rule: HistoryLine = {
    kind: 'text',
    key: 'rule',
    text: '\u2500'.repeat(width),
    dimColor: true,
  }
  const rows = shownRows(read, shownState.own ?? [])
  const problems = problemTexts(read, shownState, width, isTable)
  const closing = (label: string): HistoryLine[] => [
    ...(isTable ? [] : [rule]),
    ...keyLines(width, shownState),
    footer(width, label, shownState),
  ]
  let head: HistoryLine[]
  if (read === undefined) {
    head = isTable
      ? [
          {
            kind: 'text',
            key: 'head',
            text: fitted(
              'History  reading the history files\u2026 · this session first, from memory',
              width,
            ),
            bold: true,
          },
        ]
      : [
          {
            kind: 'text',
            key: 'head',
            text: fitted('History  reading the history files\u2026', width),
            bold: true,
          },
          {
            kind: 'text',
            key: 'memory',
            text: fitted('this session first, from memory', width),
            dimColor: true,
          },
        ]
  } else if (read.problem !== undefined) {
    head = folderHead(read.problem, read.folder, width, isTable, marks)
  } else if (rows.length === 0) {
    const empty: HistoryLine[] = isTable
      ? [{ kind: 'text', key: 'head', text: fitted(EMPTY_LINE, width), dimColor: true }]
      : [
          {
            kind: 'text',
            key: 'head',
            text: fitted('History  nothing in the last 30 days', width),
            dimColor: true,
          },
          ...wrappedLines(EMPTY_TEXT, width).map((text, index): HistoryLine => ({
            kind: 'text',
            key: `empty:${String(index)}`,
            text,
            dimColor: true,
          })),
        ]
    return [...empty, ...problems, ...closing('keys · Esc: leave')]
  } else {
    head = []
  }
  if (rows.length === 0) return [...head, ...problems, ...closing('keys · Esc: leave')]
  const projects = new Set(rows.map((row) => row.project)).size
  const count = Math.max(shownState.count, HISTORY_PANE_ROWS)
  const shown = rows.slice(0, count)
  const days = new Map<string, HistoryRow[]>()
  for (const row of rows) {
    const day = localDay(row.at)
    days.set(day, [...(days.get(day) ?? []), row])
  }
  if (head.length === 0) {
    head = [
      {
        kind: 'text',
        key: 'head',
        text: fitted(
          `History  ${tasksWord(rows.length)} · ${String(projects)} project${projects === 1 ? '' : 's'}${isNarrow ? '' : ' · 30 days'}`,
          width,
        ),
        bold: true,
      },
      {
        kind: 'text',
        key: 'sum',
        text: fitted(
          `${isNarrow ? '30 days · ' : ''}${rows.length > shown.length ? `rows 1-${String(shown.length)} of ${String(rows.length)} · ` : ''}${costSum(rows)}`,
          width,
        ),
        dimColor: true,
      },
    ]
  }
  const lines: HistoryLine[] = [...head, ...problems, rule, ...(isTable ? [tableHead(width)] : [])]
  let lastDay: string | undefined
  for (const row of shown) {
    const day = localDay(row.at)
    if (day !== lastDay) {
      const dayRows = days.get(day) ?? []
      lines.push({
        kind: 'text',
        key: `day:${day}`,
        text: fitted(
          `${dayName(day, now)}  ${isNarrow ? String(dayRows.length) : tasksWord(dayRows.length)} · ${costSum(dayRows)}`,
          width,
        ),
        bold: true,
      })
      lastDay = day
    }
    lines.push(...rowLines(row, width, shownState.open.has(historyRowKey(row)), marks))
  }
  const more = rows.length - shown.length
  if (more > 0) {
    const next = rows[shown.length]
    const oldest = rows.at(-1)
    lines.push({
      kind: 'more',
      key: HISTORY_MORE_KEY,
      label: fitted(
        `${MORE_HOTKEY}: +${String(more)} older · to ${oldest === undefined ? '' : localDay(oldest.at)}`,
        Math.max(width - 4, 1),
      ),
      firstAdded: next === undefined ? undefined : historyRowKey(next),
    })
  }
  lines.push(
    rule,
    ...keyLines(width, shownState),
    footer(
      width,
      isNarrow
        ? `keys · Enter${more > 0 ? ' · m' : ' · Esc'}`
        : `keys · Enter: open${more > 0 ? ' · m: more' : ' · Esc: leave'}${isWide ? BOARD_HINT : ''}`,
      shownState,
    ),
  )
  return lines
}

function keyLines(width: number, shownState: HistoryShown): HistoryLine[] {
  if (shownState.isKeysShown !== true) return []
  return [
    { kind: 'text', key: 'keys:head', text: fitted('Keys', width), bold: true },
    ...HISTORY_PANE_KEYS.map(([key, effect]): HistoryLine => ({
      kind: 'text',
      key: `keys:${key}`,
      text: fitted(`${key}: ${effect}`, width),
      dimColor: true,
    })),
    { kind: 'text', key: 'keys:text', text: fitted(HISTORY_TEXT_HINT, width), dimColor: true },
  ]
}

function footer(width: number, label: string, shownState: HistoryShown): HistoryLine {
  if (shownState.isFocused === false) {
    return {
      kind: 'text',
      key: 'keys:unfocused',
      text: fitted(UNFOCUSED_KEYS, width),
      dimColor: true,
    }
  }
  return {
    kind: 'keys',
    key: HISTORY_KEYS_KEY,
    label: fitted(label, Math.max(width - KEYS_PREFIX.length, 1)),
  }
}

export function drawHistory(
  elements: HistoryElements,
  read: HistoryRead | undefined,
  now: number,
  shownState: HistoryShown,
): RenderElement {
  const { Box, Text, Button, bodyColumns } = elements
  return Box({
    flexDirection: 'column',
    children: historyLines(read, now, bodyColumns, shownState).map((line) => {
      switch (line.kind) {
        case 'row':
          return Button({
            key: line.key,
            label: line.label,
            plain: true,
            onPress: () => {
              elements.toggle(line.key)
            },
          })
        case 'more':
          return Button({
            key: line.key,
            label: line.label,
            hotkey: MORE_HOTKEY,
            onPress: () => {
              elements.more(line.firstAdded)
            },
          })
        case 'keys':
          return Button({
            key: line.key,
            label: line.label,
            hotkey: KEYS_HOTKEY,
            plain: true,
            dimColor: true,
            onPress: () => {
              elements.keys()
            },
          })
        case 'text':
          return Text({
            ...(line.color === undefined ? {} : { color: line.color }),
            ...(line.dimColor === true ? { dimColor: true } : {}),
            ...(line.bold === true ? { bold: true } : {}),
            children: line.text,
          })
      }
    }),
  })
}
