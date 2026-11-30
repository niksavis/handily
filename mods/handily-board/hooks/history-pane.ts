import type { BoxProps, ElementConstructor, RenderElement, TextProps, ThemeKey } from 'claude-code'
import type { HistoryRow } from './history'
import {
  type HistoryRead,
  dollars,
  localDay,
  localTime,
  plain,
  problemLines,
  tokenCount,
  took,
} from './history-read'
import { fitted, padToWidth } from './width'

export const HISTORY_PANE_ROWS = 20
const PROJECT_WIDTH = 9
const MIN_COLUMNS = 20

export type HistoryElements = {
  Box: ElementConstructor<BoxProps>
  Text: ElementConstructor<TextProps>
  bodyColumns: number
}

type Line = { key: string; text: string; color?: ThemeKey; dimColor?: boolean; bold?: boolean }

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

function rowLines(row: HistoryRow, columns: number, index: number): Line[] {
  const project = padToWidth(fitted(plain(row.project), PROJECT_WIDTH), PROJECT_WIDTH)
  const head = `${localTime(row.at)} ${project} `
  const title = fitted(plain(row.task.title), Math.max(columns - head.length, 1))
  const spent = [
    row.took_ms === null ? 'not timed' : took(row.took_ms).replace(/^took /u, ''),
    row.cost === null ? 'cost —' : dollars(row.cost.usd),
    row.tokens === null
      ? 'tok —'
      : `${tokenCount(row.tokens.input + row.tokens.output + row.tokens.cache_read + row.tokens.cache_write)} tok`,
    'tests —',
  ].join(' · ')
  return [
    { key: `row:${String(index)}`, text: fitted(`${head}${title}`, columns) },
    { key: `spent:${String(index)}`, text: fitted(`    ${spent}`, columns), dimColor: true },
  ]
}

function problemLook(text: string): ThemeKey {
  return text.startsWith('the folder') ? 'error' : 'warning'
}

export function historyLines(read: HistoryRead | undefined, now: number, columns: number): Line[] {
  const width = Math.max(columns, MIN_COLUMNS)
  const rule: Line = { key: 'rule', text: '─'.repeat(width), dimColor: true }
  const footer: Line = {
    key: 'footer',
    text: fitted('/board history text · /board · /board close', width),
    dimColor: true,
  }
  if (read === undefined) {
    return [{ key: 'head', text: 'History  reading the history files…', bold: true }]
  }
  const problems = problemLines(read).map((text, index) => ({
    key: `problem:${String(index)}`,
    text: fitted(text, width),
    color: problemLook(text),
  }))
  if (read.rows.length === 0) {
    return [
      { key: 'head', text: fitted('History  nothing in the last 30 days', width), bold: true },
      ...problems,
      {
        key: 'empty',
        text: fitted(
          'A row is kept when a board task is done. Rows older than 30 days drop.',
          width,
        ),
        dimColor: true,
      },
      rule,
      footer,
    ]
  }
  const projects = new Set(read.rows.map((row) => row.project)).size
  const shown = read.rows.slice(0, HISTORY_PANE_ROWS)
  const days = new Map<string, HistoryRow[]>()
  for (const row of read.rows) {
    const day = localDay(row.at)
    days.set(day, [...(days.get(day) ?? []), row])
  }
  const lines: Line[] = [
    {
      key: 'head',
      text: fitted(
        `History  ${tasksWord(read.rows.length)} · ${String(projects)} project${projects === 1 ? '' : 's'} · 30 days`,
        width,
      ),
      bold: true,
    },
    { key: 'sum', text: fitted(costSum(read.rows), width), dimColor: true },
    ...problems,
    rule,
  ]
  let lastDay: string | undefined
  shown.forEach((row, index) => {
    const day = localDay(row.at)
    if (day !== lastDay) {
      const dayRows = days.get(day) ?? []
      lines.push({
        key: `day:${day}`,
        text: fitted(
          `${dayName(day, now)}  ${tasksWord(dayRows.length)} · ${costSum(dayRows)}`,
          width,
        ),
        bold: true,
      })
      lastDay = day
    }
    lines.push(...rowLines(row, width, index))
  })
  const more = read.rows.length - shown.length
  if (more > 0) {
    lines.push({
      key: 'more',
      text: fitted(`+${String(more)} older; /board history text prints up to 50`, width),
      dimColor: true,
    })
  }
  lines.push(rule, footer)
  return lines
}

export function drawHistory(
  elements: HistoryElements,
  read: HistoryRead | undefined,
  now: number,
): RenderElement {
  const { Box, Text, bodyColumns } = elements
  return Box({
    flexDirection: 'column',
    children: historyLines(read, now, bodyColumns).map((line) =>
      Text({
        ...(line.color === undefined ? {} : { color: line.color }),
        ...(line.dimColor === true ? { dimColor: true } : {}),
        ...(line.bold === true ? { bold: true } : {}),
        children: line.text,
      }),
    ),
  })
}
