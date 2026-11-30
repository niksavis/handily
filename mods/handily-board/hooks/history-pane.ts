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
  type HistoryRead,
  dollars,
  localDay,
  localTime,
  plain,
  problemLines,
  testsText,
  tokenCount,
  took,
} from './history-read'
import { GLYPH_SETS } from './glyphs'
import { HISTORY_PANE_KEYS } from './keys'
import { cutToWidth, displayWidth, fitted, padToWidth } from './width'

export const HISTORY_PANE_ROWS = 20
const PROJECT_WIDTH = 9
const MIN_COLUMNS = 20
const DETAIL_INDENT = '    '
const MORE_HOTKEY = 'm'
const KEYS_HOTKEY = 'h'
const KEYS_PREFIX = `${KEYS_HOTKEY}: `
export const UNFOCUSED_KEYS = `keys: ctrl+x tab, then ${KEYS_HOTKEY}`
export const HISTORY_NARROW_BELOW = 41
export const HISTORY_TEXT_HINT = '/board history text prints the rows.'
export const HISTORY_NEEDS_TERMINAL = `The history needs the terminal in version 1. ${HISTORY_TEXT_HINT}`
export const HISTORY_TABLE_FROM = 76
const TOOK_WIDTH = 6
const COST_WIDTH = 7
const TOKENS_WIDTH = 6
const TESTS_CELL = 'tests —'

export type HistoryElements = {
  Box: ElementConstructor<BoxProps>
  Text: ElementConstructor<TextProps>
  Button: ElementConstructor<ButtonProps>
  bodyColumns: number
  toggle: (key: string) => void
  more: (firstAdded: string | undefined) => void
  keys: () => void
}

export type HistoryMarks = { done: string; blocked: string }

export type HistoryShown = {
  open: ReadonlySet<string>
  count: number
  marks?: HistoryMarks
  isKeysShown?: boolean
  isFocused?: boolean
}

const PLAIN_MARKS: HistoryMarks = {
  done: GLYPH_SETS.plain.done,
  blocked: GLYPH_SETS.plain.blocked,
}

function testsCell(row: HistoryRow, marks: HistoryMarks): string {
  const { tests } = row
  if (tests === null) return 'tests —'
  if (tests.total === undefined) return 'no tests'
  const failed = tests.failed ?? 0
  return failed > 0
    ? `${marks.blocked} ${String(failed)} failed`
    : `${marks.done} ${String(tests.passed ?? 0)} passed`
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
    row.cost === null ? 'cost —' : dollars(row.cost.usd),
    ...(isNarrow ? [] : [sum === undefined ? 'tok —' : `${tokenCount(sum)} tok`]),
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

function detailTexts(row: HistoryRow, width: number): string[] {
  const { tests } = row
  const inner = Math.max(width - DETAIL_INDENT.length, 1)
  const started =
    row.started_at === null ? 'never in progress' : `started ${localTime(row.started_at)}`
  const calls = row.calls === null ? '' : ` · ${String(row.calls)} tools`
  const facts = [
    ...wrappedLines(plain(row.task.title), width - 2).map((line) => `  ${line}`),
    `${DETAIL_INDENT}${fitted(`task ${String(row.task.id)} · session ${plain(row.session)}`, inner)}`,
    `${DETAIL_INDENT}${fitted(`by ${row.task.by} · ${started}${calls}`, inner)}`,
  ]
  const cost =
    row.cost === null
      ? `cost —: ${row.why.cost === 'never_started' ? 'never in progress' : 'no cost reading'}`
      : `est. ${dollars(row.cost.usd)}${row.cost.split ? ' · part split with another task' : ''}`
  facts.push(
    `${DETAIL_INDENT}${fitted(`${row.took_ms === null ? 'not timed' : took(row.took_ms)} · ${cost}`, inner)}`,
  )
  const { tokens } = row
  if (tokens !== null) {
    facts.push(
      `${DETAIL_INDENT}${fitted(`tokens ${tokenCount(tokenSum(row) ?? 0)}: in ${tokenCount(tokens.input)} · out ${tokenCount(tokens.output)}`, inner)}`,
      `${DETAIL_INDENT}${fitted(`  cache read ${tokenCount(tokens.cache_read)} · cache write ${tokenCount(tokens.cache_write)}`, inner)}`,
    )
  }
  const testsLine =
    tests === null
      ? 'tests —: handily-tests not read'
      : `${testsText(row).replace(/^tests: /u, 'tests ')}${tests.runner === undefined ? '' : ` · ${tests.runner}`}${tests.at === undefined ? '' : ` · the last run, ${localTime(tests.at)}`}`
  facts.push(`${DETAIL_INDENT}${fitted(testsLine, inner)}`)
  return facts
}

function padStartTo(text: string, width: number): string {
  return ' '.repeat(Math.max(width - displayWidth(text), 0)) + text
}

function tableRight(row: HistoryRow, marks: HistoryMarks): string {
  const sum = tokenSum(row)
  return [
    padStartTo(row.took_ms === null ? '—' : took(row.took_ms).replace(/^took /u, ''), TOOK_WIDTH),
    padStartTo(row.cost === null ? '—' : dollars(row.cost.usd), COST_WIDTH),
    padStartTo(sum === undefined ? '—' : tokenCount(sum), TOKENS_WIDTH),
    ` ${testsCell(row, marks)}`,
  ].join(' ')
}

function tableHead(width: number): HistoryLine {
  const left = `  ${padToWidth('time', 5)} ${padToWidth('project', PROJECT_WIDTH)} `
  const right = [
    padStartTo('took', TOOK_WIDTH),
    padStartTo('cost', COST_WIDTH),
    padStartTo('tokens', TOKENS_WIDTH),
    ` ${padToWidth('tests', TESTS_CELL.length)}`,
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
  const left = `${isOpen ? '▾' : '▸'} ${localTime(row.at)} ${project} `
  const right = tableRight(row, marks)
  const room = Math.max(width - displayWidth(left) - displayWidth(right) - 1, 1)
  const title = padToWidth(fitted(plain(row.task.title), room), room)
  const first: HistoryLine = { kind: 'row', key, label: fitted(`${left}${title} ${right}`, width) }
  if (!isOpen) return [first]
  return [
    first,
    ...detailTexts(row, width).map((text, index) => ({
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
  const head = `${isOpen ? '▾' : '▸'} ${localTime(row.at)} ${project} `
  const title = fitted(plain(row.task.title), Math.max(width - displayWidth(head), 1))
  const first: HistoryLine = { kind: 'row', key, label: fitted(`${head}${title}`, width) }
  if (isOpen) {
    return [
      first,
      ...detailTexts(row, width).map((text, index) => ({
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

function problemLook(text: string): ThemeKey {
  return text.startsWith('the folder') ? 'error' : 'warning'
}

export function historyLines(
  read: HistoryRead | undefined,
  now: number,
  columns: number,
  shownState: HistoryShown = { open: new Set(), count: HISTORY_PANE_ROWS },
): HistoryLine[] {
  const width = Math.max(columns, MIN_COLUMNS)
  const isNarrow = width < HISTORY_NARROW_BELOW
  const rule: HistoryLine = { kind: 'text', key: 'rule', text: '─'.repeat(width), dimColor: true }
  if (read === undefined) {
    return [{ kind: 'text', key: 'head', text: 'History  reading the history files…', bold: true }]
  }
  const problems: HistoryLine[] = problemLines(read).map((text, index) => ({
    kind: 'text',
    key: `problem:${String(index)}`,
    text: fitted(text, width),
    color: problemLook(text),
  }))
  if (read.rows.length === 0) {
    return [
      {
        kind: 'text',
        key: 'head',
        text: fitted('History  nothing in the last 30 days', width),
        bold: true,
      },
      ...problems,
      {
        kind: 'text',
        key: 'empty',
        text: fitted(
          'A row is kept when a board task is done. Rows older than 30 days drop.',
          width,
        ),
        dimColor: true,
      },
      rule,
      ...keyLines(width, shownState),
      footer(width, 'keys · Esc: leave', shownState),
    ]
  }
  const projects = new Set(read.rows.map((row) => row.project)).size
  const count = Math.max(shownState.count, HISTORY_PANE_ROWS)
  const shown = read.rows.slice(0, count)
  const days = new Map<string, HistoryRow[]>()
  for (const row of read.rows) {
    const day = localDay(row.at)
    days.set(day, [...(days.get(day) ?? []), row])
  }
  const lines: HistoryLine[] = [
    {
      kind: 'text',
      key: 'head',
      text: fitted(
        `History  ${tasksWord(read.rows.length)} · ${String(projects)} project${projects === 1 ? '' : 's'}${isNarrow ? '' : ' · 30 days'}`,
        width,
      ),
      bold: true,
    },
    {
      kind: 'text',
      key: 'sum',
      text: fitted(
        `${isNarrow ? '30 days · ' : ''}${read.rows.length > shown.length ? `rows 1-${String(shown.length)} of ${String(read.rows.length)} · ` : ''}${costSum(read.rows)}`,
        width,
      ),
      dimColor: true,
    },
    ...problems,
    rule,
    ...(width >= HISTORY_TABLE_FROM ? [tableHead(width)] : []),
  ]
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
    lines.push(
      ...rowLines(
        row,
        width,
        shownState.open.has(historyRowKey(row)),
        shownState.marks ?? PLAIN_MARKS,
      ),
    )
  }
  const more = read.rows.length - shown.length
  if (more > 0) {
    const next = read.rows[shown.length]
    const oldest = read.rows.at(-1)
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
        : `keys · Enter: open${more > 0 ? ' · m: more' : ' · Esc: leave'}`,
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
