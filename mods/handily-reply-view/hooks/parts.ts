import { fenceAt, isTableRow, openingOf, tableAt, type Fence } from './markdown'
import { unitLength } from './prose'

export type PartRule = { sharesRow: boolean; drawsAsDiagram: (fence: Fence) => boolean }

export type PartReader = { read: (chunk: string) => number }

type Line = { text: string; end: number }

type NextBlock = { length: number | null; canShareRow: boolean | null }

function proseLength(lines: readonly string[]): number | null {
  for (let at = 1; at < lines.length; at += 1) {
    const line = lines[at] ?? ''
    const isBlockStart = openingOf(line) !== null || tableAt(lines, at) !== null
    if (isBlockStart) return unitLength(lines.slice(0, at)) ?? at
    if (isTableRow(line) && at + 1 === lines.length) return unitLength(lines.slice(0, at))
  }
  return unitLength(lines)
}

function nextBlock(lines: readonly string[], rule: PartRule): NextBlock {
  const found = fenceAt(lines, 0)
  if (found !== null) {
    const { fence, end } = found
    return {
      length: fence.isClosed ? end : null,
      canShareRow: rule.sharesRow && rule.drawsAsDiagram({ ...fence, isClosed: true }),
    }
  }
  if (isTableRow(lines[0] ?? '')) {
    if (lines.length === 1) return { length: null, canShareRow: rule.sharesRow ? null : false }
    const table = tableAt(lines, 0)
    if (table !== null) {
      return { length: table.end < lines.length ? table.end : null, canShareRow: rule.sharesRow }
    }
  }
  return { length: proseLength(lines), canShareRow: false }
}

export function newPartReader(rule: PartRule): PartReader {
  let open: Line[] = []
  let line = ''
  let length = 0
  let closedEnd = 0
  let finished = 0

  const take = (chunk: string) => {
    const pieces = chunk.split('\n')
    pieces.forEach((piece, index) => {
      line += piece
      length += piece.length
      if (index === pieces.length - 1) return
      length += 1
      open.push({ text: line.endsWith('\r') ? line.slice(0, -1) : line, end: length })
      line = ''
    })
  }

  const settle = () => {
    for (;;) {
      const start = open.findIndex((one) => one.text.trim() !== '')
      if (start === -1) return
      open = open.slice(start)
      const next = nextBlock(
        open.map((one) => one.text),
        rule,
      )
      if (next.canShareRow === false) finished = closedEnd
      if (next.length === null) return
      closedEnd = open[next.length - 1]?.end ?? closedEnd
      open = open.slice(next.length)
      if (next.canShareRow === false) finished = closedEnd
    }
  }

  return {
    read: (chunk) => {
      take(chunk)
      if (chunk.includes('\n')) settle()
      return finished
    },
  }
}
