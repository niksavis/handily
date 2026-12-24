import {
  MOST_ROWS,
  ROUNDED_CORNERS,
  shown,
  shownLabel,
  tick,
  tooWide,
  widestLabel,
  type LayoutMeter,
} from './flowchart'
import {
  BLANK,
  drawingOf,
  fittedLabel,
  inkRunsOf,
  markedLabel,
  PLAIN_LOOKS,
  plainLabel,
  prefixed,
  relabelled,
  type Ink,
  type InkedCell,
  type InkedDrawing,
  type InkRun,
  type Label,
  type Looks,
} from './ink'
import type {
  Message,
  MessageHead,
  Note,
  NotePlacement,
  Refusal,
  SequenceBlock,
  SequenceDiagram,
  SequenceEvent,
  Stroke,
} from './mermaid'
import { wrapWords } from './table'
import { displayWidth, graphemesOf } from './width'

export type SequenceDrawing = InkedDrawing

type Side = 'right' | 'left'

const BOX_GAP = 8
const LEAST_BOX_GAP = 1
const BOX_PADDING = 4
const LABEL_ROOM = 5
const TIGHT_LABEL_ROOM = 3
const LABEL_INDENT = 2
const LEAST_WRAP = 1
const CLEARANCE = 2
const SPAN_NOTE_MARGIN = 2
const SIDE_NOTE_GAP = 2
const LOOP_COLUMNS = 3
const LOOP_LABEL_OFFSET = 5
const LOOP_ROWS = 2
const MOST_LABEL_LINES = 3
const DEPTH_INDENT = 2
const ROW_HEAD = '\u2504\u2504 '
const ROW_FILL = '\u2504'
const ROW_CROSSING = '\u253c'
const ROW_TAIL_AT_LEAST = 2
const END_WORD = 'end'
const LIFELINE = '\u2502'
const PORT_ABOVE = '\u2534'
const PORT_BELOW = '\u252c'
const NOTE_DOWN = '\u2502'
const NOTE_ACROSS = '\u2500'
const LOOP_TOP = '\u2510'
const LOOP_BOTTOM = '\u2518'
const LONG_LIFELINE_ROWS = 10

const STROKES: Readonly<Record<Stroke, { across: string; down: string }>> = {
  solid: { across: '\u2500', down: '\u2502' },
  dashed: { across: '\u254c', down: '\u254e' },
}

const HEADS: Readonly<Record<Exclude<MessageHead, 'none'>, { right: string; left: string }>> = {
  arrow: { right: '\u25b6', left: '\u25c0' },
  cross: { right: '×', left: '×' },
  open: { right: '\u25b7', left: '\u25c1' },
}

type Box = { lines: Label[]; width: number; height: number }

type Step =
  { kind: 'event'; at: number; event: SequenceEvent } | { kind: 'row'; depth: number; text: Label }

type Reach = { low: number; high: number; left: number; right: number }

type Spacing = { boxGap: number; labelRoom: number }

const ROOMY: Spacing = { boxGap: BOX_GAP, labelRoom: LABEL_ROOM }

type Layout = {
  lifelines: number[]
  left: number
  right: number
  height: number
  foot: number | null
  labels: Label[][]
}

type Parts = {
  diagram: SequenceDiagram
  places: number[][]
  boxes: Box[]
  labels: Labels
  steps: Step[]
  meter: LayoutMeter
}

class DrawingFault extends Error {
  constructor(readonly reason: string) {
    super(reason)
  }
}

function refusal(reason: string): Refusal {
  return { kind: 'refused', reason, line: null, limit: null }
}

export class Grid {
  private readonly rows = new Map<number, Map<number, InkedCell>>()

  put(row: number, col: number, text: string, ink: Ink, looks: Looks = PLAIN_LOOKS): void {
    const cells = this.cellsOf(row)
    let at = col
    let pending = ''
    for (const grapheme of graphemesOf(text)) {
      const columns = displayWidth(grapheme)
      if (columns === 0) {
        const before = cells.get(at - 1)
        if (at === col) pending += grapheme
        else
          cells.set(at - 1, {
            glyph: `${before?.glyph ?? ''}${grapheme}`,
            ink: before?.ink ?? ink,
            looks: before?.looks ?? looks,
          })
        continue
      }
      cells.set(at, { glyph: pending + grapheme, ink, looks })
      pending = ''
      if (columns > 1) cells.set(at + 1, { glyph: '', ink, looks })
      at += columns
    }
  }

  putLabel(row: number, col: number, label: Label, ink: Ink): void {
    let at = col
    for (const run of label.runs) {
      this.put(row, at, run.text, ink, run.looks)
      at += displayWidth(run.text)
    }
  }

  line(row: number, left: number, right: number): InkRun[] {
    const cells = this.rows.get(row)
    const inked: InkedCell[] = []
    for (let col = left; col <= right; col++) inked.push(cells?.get(col) ?? BLANK)
    return inkRunsOf(inked)
  }

  private cellsOf(row: number): Map<number, InkedCell> {
    const known = this.rows.get(row)
    if (known !== undefined) return known
    const cells = new Map<number, InkedCell>()
    this.rows.set(row, cells)
    return cells
  }
}

function boxOf(label: readonly Label[]): Box {
  const lines = label.length === 0 ? [plainLabel('')] : [...label]
  return { lines, width: widestLabel(lines) + BOX_PADDING, height: lines.length + 2 }
}

function textOf(event: SequenceEvent): Label[] {
  const lines = event.text.map(shownLabel).filter((line) => line.text.trim() !== '')
  if (event.kind === 'note' || event.number === null) return lines
  const number = `${String(event.number)}.`
  const [first, ...rest] = lines
  return [first === undefined ? plainLabel(number) : prefixed(`${number} `, first), ...rest]
}

class Labels {
  private readonly wraps: Map<number, Label[]>[]
  private readonly least: (number | undefined)[]
  readonly widest: number

  constructor(
    private readonly texts: readonly Label[][],
    private readonly meter: LayoutMeter,
  ) {
    this.wraps = texts.map(() => new Map<number, Label[]>())
    this.least = texts.map(() => undefined)
    this.widest = Math.max(1, ...texts.map(widestLabel))
  }

  at(index: number, wrap: number | null): Label[] {
    const text = this.texts[index] ?? []
    if (wrap === null || wrap >= widestLabel(text)) return text
    const lines = this.wrapped(index, wrap)
    if (lines.length <= Math.max(MOST_LABEL_LINES, text.length)) return lines
    return this.wrapped(index, this.leastOf(index))
  }

  private leastOf(index: number): number {
    const known = this.least[index]
    if (known !== undefined) return known
    const text = this.texts[index] ?? []
    const most = Math.max(MOST_LABEL_LINES, text.length)
    let low = 1
    let high = Math.max(widestLabel(text), 1)
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      if (this.wrapped(index, middle).length <= most) high = middle
      else low = middle + 1
    }
    this.least[index] = low
    return low
  }

  private wrapped(index: number, width: number): Label[] {
    const wraps = this.wraps[index]
    const known = wraps?.get(width)
    if (known !== undefined) return known
    tick(this.meter)
    const lines = (this.texts[index] ?? []).flatMap((line) =>
      relabelled(line, wrapWords(line.text, width)),
    )
    wraps?.set(width, lines)
    return lines
  }
}

function sectionWord(block: SequenceBlock): string {
  return block.kind === 'par' ? 'and' : 'else'
}

function rowText(word: string, label: readonly string[], depth: number, width: number): Label {
  const text = markedLabel(label.map(shown).join(' ').trim())
  if (text.text === '') return plainLabel(word)
  const ends = displayWidth(ROW_HEAD) + 1 + ROW_TAIL_AT_LEAST + 2 * DEPTH_INDENT * depth
  const room = width - ends - displayWidth(`${word}: `)
  return prefixed(`${word}: `, fittedLabel(text, Math.max(room, 1)))
}

function blockEnd(block: SequenceBlock): number {
  return block.sections.at(-1)?.to ?? 0
}

function blockStart(block: SequenceBlock): number {
  return block.sections[0]?.from ?? 0
}

function stepsOf(diagram: SequenceDiagram, width: number, meter: LayoutMeter): Step[] {
  const top: SequenceBlock[] = []
  const inner = new Map<SequenceBlock, SequenceBlock[][]>()
  const open: SequenceBlock[] = []
  for (const block of diagram.blocks) {
    tick(meter)
    while ((open.at(-1)?.depth ?? -1) >= block.depth) open.pop()
    const parent = open.at(-1)
    const section = parent === undefined ? top : inner.get(parent)?.[block.section]
    section?.push(block)
    inner.set(
      block,
      block.sections.map(() => []),
    )
    open.push(block)
  }
  const steps: Step[] = []
  const eventStep = (at: number) => {
    const event = diagram.events[at]
    if (event !== undefined) steps.push({ kind: 'event', at, event })
  }
  const events = (from: number, to: number, blocks: readonly SequenceBlock[]) => {
    let at = from
    for (const block of blocks) {
      for (; at < blockStart(block); at++) eventStep(at)
      blockSteps(block)
      at = Math.max(at, blockEnd(block))
    }
    for (; at < to; at++) eventStep(at)
  }
  const row = (word: string, label: readonly string[], depth: number) => {
    tick(meter)
    steps.push({ kind: 'row', depth, text: rowText(word, label, depth, width) })
  }
  const blockSteps = (block: SequenceBlock) => {
    block.sections.forEach((section, index) => {
      row(index === 0 ? block.kind : sectionWord(block), section.label, block.depth)
      events(section.from, section.to, inner.get(block)?.[index] ?? [])
    })
    row(END_WORD, [], block.depth)
  }
  events(0, diagram.events.length, top)
  return steps
}

function placesOf(diagram: SequenceDiagram): number[][] {
  const index = new Map(diagram.participants.map((participant, at) => [participant.id, at]))
  const placeOf = (id: string) => {
    const place = index.get(id)
    if (place === undefined) throw new DrawingFault('a message names no participant')
    return place
  }
  return diagram.events.map((event) =>
    event.kind === 'message'
      ? [placeOf(event.from), placeOf(event.to)]
      : event.participants.map(placeOf),
  )
}

function noteReach(placement: NotePlacement, low: number, high: number, width: number): Reach {
  if (low !== high) return { low, high, left: SPAN_NOTE_MARGIN, right: SPAN_NOTE_MARGIN }
  switch (placement) {
    case 'left of':
      return { low, high, left: width + SIDE_NOTE_GAP - 1, right: -SIDE_NOTE_GAP }
    case 'right of':
      return { low, high, left: -SIDE_NOTE_GAP, right: width + SIDE_NOTE_GAP - 1 }
    case 'over':
      return { low, high, left: Math.floor(width / 2), right: Math.ceil(width / 2) - 1 }
  }
}

function noteReachOf(note: Note, places: readonly number[], label: Label[]): Reach {
  return noteReach(note.placement, Math.min(...places), Math.max(...places), boxOf(label).width)
}

function loopReach(place: number, label: Label[]): Reach {
  const width = widestLabel(label)
  const right = width === 0 ? LOOP_COLUMNS : LOOP_LABEL_OFFSET - 1 + width
  return { low: place, high: place, left: -1, right }
}

function isLoop(places: readonly number[]): boolean {
  return places[0] === places[1]
}

function reachOf(event: SequenceEvent, places: readonly number[], label: Label[]): Reach | null {
  if (event.kind === 'note') return noteReachOf(event, places, label)
  return isLoop(places) ? loopReach(places[0] ?? 0, label) : null
}

function stepHeight(step: Step, label: Label[], places: number[]): number {
  if (step.kind === 'row') return 1
  if (step.event.kind === 'note') return Math.max(label.length, 1) + 2
  if (isLoop(places)) return Math.max(label.length, LOOP_ROWS)
  return label.length + 1
}

function layoutOf(parts: Parts, wrap: number | null, spacing: Spacing): Layout {
  const { diagram, places, boxes, steps, meter } = parts
  const labels = diagram.events.map((_, at) => parts.labels.at(at, wrap))
  const need = boxes
    .slice(1)
    .map(
      (box, at) =>
        spacing.boxGap + Math.ceil((boxes[at]?.width ?? 0) / 2) + Math.floor(box.width / 2),
    )
  const atLeast = (gap: number, columns: number) => {
    if (gap >= 0 && gap < need.length) need[gap] = Math.max(need[gap] ?? 0, columns)
  }
  const reaches: Reach[] = []
  diagram.events.forEach((event, at) => {
    tick(meter)
    const label = labels[at] ?? []
    const place = places[at] ?? []
    const reach = reachOf(event, place, label)
    if (reach === null) {
      atLeast(Math.min(...place), widestLabel(label) + spacing.labelRoom)
      return
    }
    reaches.push(reach)
    atLeast(reach.low - 1, reach.left + CLEARANCE)
    atLeast(reach.high, reach.right + CLEARANCE)
    if (reach.high > reach.low) {
      atLeast(reach.low, boxOf(label).width - 2 * SPAN_NOTE_MARGIN - 1)
    }
  })
  const lifelines = [Math.floor((boxes[0]?.width ?? 0) / 2)]
  for (const gap of need) lifelines.push((lifelines.at(-1) ?? 0) + gap)
  let left = 0
  let right = 0
  boxes.forEach((box, at) => {
    right = Math.max(right, (lifelines[at] ?? 0) + Math.ceil(box.width / 2) - 1)
  })
  for (const reach of reaches) {
    left = Math.min(left, (lifelines[reach.low] ?? 0) - reach.left)
    right = Math.max(right, (lifelines[reach.high] ?? 0) + reach.right)
  }
  const header = Math.max(...boxes.map((box) => box.height))
  let height = header
  for (const step of steps) {
    tick(meter)
    if (step.kind === 'row') {
      const least = displayWidth(ROW_HEAD) + displayWidth(step.text.text) + 1 + ROW_TAIL_AT_LEAST
      right = Math.max(right, left + 2 * DEPTH_INDENT * step.depth + least - 1)
    }
    const at = step.kind === 'event' ? step.at : -1
    height += stepHeight(step, labels[at] ?? [], places[at] ?? [])
  }
  const foot = height - header > LONG_LIFELINE_ROWS ? height : null
  if (foot !== null) height += header
  return { lifelines, left, right, height, foot, labels }
}

function drawBox(grid: Grid, box: Box, top: number, left: number, ink: Ink) {
  const [topLeft, topRight, bottomLeft, bottomRight] = ROUNDED_CORNERS
  const across = NOTE_ACROSS.repeat(box.width - 2)
  grid.put(top, left, `${topLeft}${across}${topRight}`, ink)
  box.lines.forEach((line, index) => {
    grid.put(top + 1 + index, left, `${NOTE_DOWN}${' '.repeat(box.width - 2)}${NOTE_DOWN}`, ink)
    grid.putLabel(top + 1 + index, left + 2, line, ink)
  })
  grid.put(top + box.height - 1, left, `${bottomLeft}${across}${bottomRight}`, ink)
}

function drawNote(grid: Grid, layout: Layout, top: number, reach: Reach, label: Label[]): void {
  const left = (layout.lifelines[reach.low] ?? 0) - reach.left
  const right = (layout.lifelines[reach.high] ?? 0) + reach.right
  const lines = label.length === 0 ? [plainLabel('')] : label
  const inner = right - left - 1
  const indent = Math.floor((inner - 2 - widestLabel(lines)) / 2)
  const bottom = top + lines.length + 1
  grid.put(top, left, `\u250c${NOTE_ACROSS.repeat(inner)}\u2510`, 'line')
  grid.put(bottom, left, `\u2514${NOTE_ACROSS.repeat(inner)}\u2518`, 'line')
  lines.forEach((line, index) => {
    grid.put(top + 1 + index, left, NOTE_DOWN, 'line')
    grid.put(top + 1 + index, left + 1, ' '.repeat(inner), 'plain')
    grid.putLabel(top + 1 + index, left + 2 + indent, line, 'plain')
    grid.put(top + 1 + index, right, NOTE_DOWN, 'line')
  })
  for (const lifeline of layout.lifelines) {
    if (lifeline <= left || lifeline >= right) continue
    grid.put(top, lifeline, PORT_ABOVE, 'line')
    grid.put(bottom, lifeline, PORT_BELOW, 'line')
  }
}

type Arrow = { head: MessageHead; side: Side; stroke: Stroke; sender: number }

function putHead(grid: Grid, row: number, col: number, arrow: Arrow) {
  const { head, side, stroke, sender } = arrow
  grid.put(row, col, head === 'none' ? STROKES[stroke].across : HEADS[head][side], sender)
}

function drawLoop(
  grid: Grid,
  top: number,
  place: number,
  lifeline: number,
  event: Message,
  label: Label[],
) {
  const { across, down } = STROKES[event.stroke]
  const rows = Math.max(label.length, LOOP_ROWS)
  grid.put(top, lifeline + 1, `${across}${across}${LOOP_TOP}`, place)
  for (let row = 1; row < rows - 1; row++) {
    grid.put(top + row, lifeline + LOOP_COLUMNS, down, place)
  }
  const arrow: Arrow = { head: event.head, side: 'left', stroke: event.stroke, sender: place }
  putHead(grid, top + rows - 1, lifeline + 1, arrow)
  grid.put(top + rows - 1, lifeline + 2, `${across}${LOOP_BOTTOM}`, place)
  label.forEach((line, index) => {
    grid.putLabel(top + index, lifeline + LOOP_LABEL_OFFSET, line, 'plain')
  })
}

function drawMessage(
  grid: Grid,
  layout: Layout,
  top: number,
  event: Message,
  places: number[],
  label: Label[],
): void {
  const [from = 0, to = 0] = places
  const low = Math.min(from, to)
  const high = Math.max(from, to)
  const start = layout.lifelines[low] ?? 0
  const end = layout.lifelines[high] ?? 0
  const centred = Math.floor((start + (layout.lifelines[low + 1] ?? end) - widestLabel(label)) / 2)
  const column = Math.max(centred, start + LABEL_INDENT)
  label.forEach((line, index) => {
    grid.putLabel(top + index, column, line, 'plain')
  })
  const row = top + label.length
  const crossed = new Set(layout.lifelines.slice(low + 1, high))
  const { across } = STROKES[event.stroke]
  for (let col = start + 1; col < end; col++) {
    if (!crossed.has(col)) grid.put(row, col, across, from)
  }
  const arrow = { head: event.head, stroke: event.stroke, sender: from }
  if (to > from) putHead(grid, row, end - 1, { ...arrow, side: 'right' })
  else putHead(grid, row, start + 1, { ...arrow, side: 'left' })
}

function drawRow(grid: Grid, layout: Layout, row: number, step: Step & { kind: 'row' }): void {
  const left = layout.left + DEPTH_INDENT * step.depth
  const right = layout.right - DEPTH_INDENT * step.depth
  grid.put(row, left, ROW_HEAD, 'line')
  const labelLeft = left + displayWidth(ROW_HEAD)
  grid.putLabel(row, labelLeft, step.text, 'label')
  grid.put(row, labelLeft + displayWidth(step.text.text), ' ', 'label')
  const lifelines = new Set(layout.lifelines)
  for (let col = labelLeft + displayWidth(step.text.text) + 1; col <= right; col++) {
    grid.put(row, col, lifelines.has(col) ? ROW_CROSSING : ROW_FILL, 'line')
  }
}

function inkedLinesOf(parts: Parts, layout: Layout): InkRun[][] {
  const { places, boxes, steps } = parts
  const grid = new Grid()
  const end = layout.foot ?? layout.height
  boxes.forEach((box, at) => {
    const lifeline = layout.lifelines[at] ?? 0
    const left = lifeline - Math.floor(box.width / 2)
    for (let row = box.height; row < end; row++) {
      grid.put(row, lifeline, LIFELINE, 'line')
    }
    drawBox(grid, box, 0, left, at)
    grid.put(box.height - 1, lifeline, PORT_BELOW, at)
    if (layout.foot === null) return
    drawBox(grid, box, layout.foot, left, at)
    grid.put(layout.foot, lifeline, PORT_ABOVE, at)
  })
  let row = Math.max(...boxes.map((box) => box.height))
  for (const step of steps) {
    if (step.kind === 'row') {
      drawRow(grid, layout, row, step)
      row += 1
      continue
    }
    const { event } = step
    const label = layout.labels[step.at] ?? []
    const place = places[step.at] ?? []
    if (event.kind === 'note') drawNote(grid, layout, row, noteReachOf(event, place, label), label)
    else if (isLoop(place)) {
      const sender = place[0] ?? 0
      drawLoop(grid, row, sender, layout.lifelines[sender] ?? 0, event, label)
    } else drawMessage(grid, layout, row, event, place, label)
    row += stepHeight(step, label, place)
  }
  return Array.from({ length: layout.height }, (_, at) => grid.line(at, layout.left, layout.right))
}

function columnsOf(layout: Layout): number {
  return layout.right - layout.left + 1
}

function partsOf(diagram: SequenceDiagram, width: number, meter: LayoutMeter): Parts {
  if (diagram.participants.length === 0) {
    throw new DrawingFault('the sequence diagram has no participants')
  }
  return {
    diagram,
    places: placesOf(diagram),
    boxes: diagram.participants.map((participant) => boxOf(participant.label.map(shownLabel))),
    labels: new Labels(diagram.events.map(textOf), meter),
    steps: stepsOf(diagram, width, meter),
    meter,
  }
}

function tight(boxGap: number): Spacing {
  return { boxGap, labelRoom: TIGHT_LABEL_ROOM }
}

function wrappedLayout(parts: Parts, width: number, spacing: Spacing): Layout | number {
  let fitting: Layout | null = null
  let fits = 0
  let wide = parts.labels.widest + 1
  let narrowest = Infinity
  while (wide - fits > 1) {
    const middle = Math.floor((fits + wide) / 2)
    const layout = layoutOf(parts, middle, spacing)
    narrowest = Math.min(narrowest, columnsOf(layout))
    if (columnsOf(layout) <= width) {
      fitting = layout
      fits = middle
    } else wide = middle
  }
  return fitting ?? narrowest
}

function widestBoxGap(parts: Parts, width: number): number {
  let fits = LEAST_BOX_GAP
  let wide = BOX_GAP + 1
  while (wide - fits > 1) {
    const middle = Math.floor((fits + wide) / 2)
    if (columnsOf(layoutOf(parts, LEAST_WRAP, tight(middle))) <= width) fits = middle
    else wide = middle
  }
  return fits
}

function fittedLayout(parts: Parts, width: number): Layout | number {
  const plain = layoutOf(parts, null, ROOMY)
  if (columnsOf(plain) <= width) return plain
  const roomy = wrappedLayout(parts, width, ROOMY)
  if (typeof roomy !== 'number') return roomy
  const tightest = layoutOf(parts, LEAST_WRAP, tight(LEAST_BOX_GAP))
  if (columnsOf(tightest) > width) return Math.min(roomy, columnsOf(plain), columnsOf(tightest))
  const spacing = tight(widestBoxGap(parts, width))
  const wrapped = wrappedLayout(parts, width, spacing)
  return typeof wrapped === 'number' ? layoutOf(parts, LEAST_WRAP, spacing) : wrapped
}

export function drawSequence(
  diagram: SequenceDiagram,
  width: number,
  meter: LayoutMeter = { steps: 0 },
): SequenceDrawing | Refusal {
  let parts: Parts
  try {
    parts = partsOf(diagram, width, meter)
  } catch (error) {
    if (error instanceof DrawingFault) return refusal(error.reason)
    throw error
  }
  const layout = fittedLayout(parts, width)
  if (typeof layout === 'number') {
    return tooWide(layout, width)
  }
  if (layout.height > MOST_ROWS) {
    return refusal(`${String(layout.height)} rows, at most ${String(MOST_ROWS)} draw`)
  }
  return drawingOf(inkedLinesOf(parts, layout))
}
