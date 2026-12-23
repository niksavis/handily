import {
  headingOf,
  interruptsText,
  listOf,
  proseRunsOf,
  quoteOf,
  topListsOf,
  withoutEdgeSpaces,
  type AlertKind,
  type ListEntry,
  type ListLine,
  type ListMark,
} from './blocks'
import { isSimpleLine, PLAIN_MARK, shownText, textOfRuns, type Run } from './markdown'
import {
  definedAddress,
  definitionsOf,
  resolvedReferences,
  type Definitions,
  type ReferenceLook,
} from './references'

export type DrawnLine = { indent: number; marker: string; mark: ListMark; runs: Run[] }

export type QuoteLine = { depth: number; runs: Run[] }

export type ProsePart =
  | { kind: 'drawn'; line: DrawnLine }
  | { kind: 'engine'; text: string }
  | { kind: 'blank' }
  | { kind: 'heading'; level: number; runs: Run[] }
  | { kind: 'quote'; lines: QuoteLine[] }
  | { kind: 'alert'; alert: AlertKind; lines: Run[][] }
  | { kind: 'tally'; done: number; total: number }

type UnitKind = 'paragraph' | 'list' | 'heading' | 'quote' | 'engine'

type Unit = { kind: UnitKind; lines: string[]; blanksBefore: number; start: number }

const THEMATIC_BREAK = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/
const QUOTE = /^ {0,3}>/
const HTML_BLOCK = /^ {0,3}<(?:\/?[A-Za-z][\w-]*|!--)/
const LINK_DEFINITION = /^ {0,3}\[[^\]]+\]:/
const LIST_ITEM = /^( *)([-*+]|\d{1,9}[.)])(?: +(.*))?$/
const INDENTED = /^(?: {4}|\t)/
const INDENTED_AT_ALL = /^\s/

function isBlank(line: string): boolean {
  return line.trim() === ''
}

function isSingleLine(line: string): boolean {
  return headingOf(line) !== null || THEMATIC_BREAK.test(line) || LINK_DEFINITION.test(line)
}

function startsRun(line: string): boolean {
  return QUOTE.test(line) || HTML_BLOCK.test(line)
}

function openingKind(line: string): UnitKind {
  if (INDENTED.test(line)) return 'engine'
  if (headingOf(line) !== null) return 'heading'
  if (QUOTE.test(line)) return 'quote'
  if (isSingleLine(line) || startsRun(line)) return 'engine'
  return LIST_ITEM.test(line) ? 'list' : 'paragraph'
}

function joins(unit: Unit | null, line: string, blanks: number): unit is Unit {
  if (unit === null) return false
  if (unit.kind === 'list' && INDENTED_AT_ALL.test(line)) return true
  if (isSingleLine(line) || startsRun(line)) {
    return (unit.kind === 'engine' || unit.kind === 'quote') && blanks === 0
  }
  if (unit.kind === 'list') return blanks === 0 || LIST_ITEM.test(line)
  return blanks === 0 && !interruptsText(line)
}

function takes(unit: Unit | null, line: string, blanks: number): unit is Unit {
  if (unit?.kind === 'paragraph' && blanks === 0 && SETEXT_UNDERLINE.test(line)) {
    unit.kind = 'engine'
    return true
  }
  return joins(unit, line, blanks)
}

export function unitLength(lines: readonly string[]): number | null {
  const [first = '', ...rest] = lines
  if (isSingleLine(first)) return 1
  const unit: Unit = { kind: openingKind(first), lines: [], blanksBefore: 0, start: 0 }
  let blanks = 0
  for (const [index, line] of rest.entries()) {
    if (isBlank(line)) {
      if (unit.kind !== 'list') return index + 1
      blanks += 1
      continue
    }
    if (!takes(unit, line, blanks)) return index + 1
    blanks = 0
  }
  return null
}

function unitsOf(lines: readonly string[]): Unit[] {
  const units: Unit[] = []
  let blanks = 0
  let current: Unit | null = null
  for (const [start, line] of lines.entries()) {
    if (isBlank(line)) {
      blanks += 1
      continue
    }
    if (takes(current, line, blanks)) {
      current.lines.push(...(blanks > 0 ? [''] : []), line)
    } else {
      current = { kind: openingKind(line), lines: [line], blanksBefore: blanks, start }
      units.push(current)
      if (isSingleLine(line)) current = null
    }
    blanks = 0
  }
  return units.flatMap(eachList)
}

function eachList(unit: Unit): Unit[] {
  if (unit.kind !== 'list') return [unit]
  return topListsOf(unit.lines).map((list, index) => ({
    kind: 'list',
    lines: list.lines,
    blanksBefore: index === 0 ? unit.blanksBefore : list.blanksBefore,
    start: unit.start,
  }))
}

function hasParagraphAfterBlank(unit: Unit): boolean {
  return unit.lines.some(
    (line, index) =>
      index > 0 && isBlank(unit.lines[index - 1] ?? '') && !isBlank(line) && !LIST_ITEM.test(line),
  )
}

function runsOf(text: string): Run[] {
  return proseRunsOf(text)
    .map((run) => ({ ...run, text: shownText(run.text) }))
    .filter((run) => run.text !== '')
}

function drawn(line: ListLine): ProsePart {
  const { indent, marker, mark, text } = line
  return { kind: 'drawn', line: { indent, marker, mark, runs: runsOf(text) } }
}

function paragraphParts(unit: Unit): ProsePart[] | null {
  const texts = unit.lines.map(withoutEdgeSpaces)
  if (!texts.every(isSimpleLine)) return null
  return texts.map((text) => drawn({ indent: 0, marker: '', mark: 'none', text }))
}

function isSimpleEntry(entry: ListEntry): boolean {
  return entry.kind === 'tally' || isSimpleLine(entry.line.text)
}

function listParts(unit: Unit, doneGlyph: string): ProsePart[] | null {
  if (hasParagraphAfterBlank(unit)) return null
  const entries = listOf(unit.lines, doneGlyph)
  if (entries === null || !entries.every(isSimpleEntry)) return null
  return entries.map((entry) => (entry.kind === 'line' ? drawn(entry.line) : entry))
}

function headingParts(unit: Unit): ProsePart[] | null {
  const heading = headingOf(unit.lines[0] ?? '')
  if (heading === null || !isSimpleLine(heading.text)) return null
  return [{ kind: 'heading', level: heading.level, runs: runsOf(heading.text) }]
}

function quoteParts(unit: Unit): ProsePart[] | null {
  const quote = quoteOf(unit.lines)
  if (quote === null) return null
  if (quote.kind === 'alert') {
    if (!quote.rows.every(isSimpleLine)) return null
    return [{ kind: 'alert', alert: quote.alert, lines: quote.rows.map(runsOf) }]
  }
  if (!quote.rows.every((row) => isSimpleLine(row.text))) return null
  return [
    {
      kind: 'quote',
      lines: quote.rows.map((row) => ({ depth: row.depth, runs: runsOf(row.text) })),
    },
  ]
}

function partsOf(unit: Unit, doneGlyph: string): ProsePart[] | null {
  switch (unit.kind) {
    case 'engine':
      return null
    case 'paragraph':
      return paragraphParts(unit)
    case 'list':
      return listParts(unit, doneGlyph)
    case 'heading':
      return headingParts(unit)
    case 'quote':
      return quoteParts(unit)
  }
}

export type ProsePlace = { definitions: Definitions; start: number; linked: Set<string> }

function keepsReferences(unit: Unit): boolean {
  const [first = ''] = unit.lines
  return unit.kind === 'engine' && (INDENTED.test(first) || HTML_BLOCK.test(first))
}

function resolvedUnit(unit: Unit, place: ProsePlace, look: ReferenceLook): Unit {
  if (keepsReferences(unit)) return unit
  const start = place.start + unit.start
  return { ...unit, lines: resolvedReferences(unit.lines, start, place.definitions, look) }
}

function linkedRuns(words: readonly Run[], links: readonly Run[]): Run[] {
  const text = textOfRuns(words)
  const shown: Run[] = []
  let at = 0
  for (const run of links) {
    const isSame = text.startsWith(run.text, at)
    if (!isSame && run.isDim === true) continue
    if (!isSame) return [...words]
    shown.push(run)
    at += run.text.length
  }
  return at === text.length ? shown : [...words]
}

function linkedPart(words: ProsePart, link: ProsePart | undefined): ProsePart {
  if (words.kind === 'drawn' && link?.kind === 'drawn') {
    return {
      ...words,
      line: { ...words.line, runs: linkedRuns(words.line.runs, link.line.runs) },
    }
  }
  if (words.kind === 'heading' && link?.kind === 'heading') {
    return { ...words, runs: linkedRuns(words.runs, link.runs) }
  }
  if (words.kind === 'quote' && link?.kind === 'quote') {
    const lines = words.lines.map((line, index) => ({
      ...line,
      runs: linkedRuns(line.runs, link.lines[index]?.runs ?? []),
    }))
    return { ...words, lines }
  }
  if (words.kind === 'alert' && link?.kind === 'alert') {
    const lines = words.lines.map((runs, index) => linkedRuns(runs, link.lines[index] ?? []))
    return { ...words, lines }
  }
  return words
}

function linkedParts(words: readonly ProsePart[], links: readonly ProsePart[] | null): ProsePart[] {
  return words.map((part, index) => linkedPart(part, links?.[index]))
}

function runsOfPart(part: ProsePart): Run[] {
  switch (part.kind) {
    case 'drawn':
      return part.line.runs
    case 'heading':
      return part.runs
    case 'quote':
      return part.lines.flatMap((line) => line.runs)
    case 'alert':
      return part.lines.flat()
    case 'engine':
    case 'blank':
    case 'tally':
      return []
  }
}

function noteLinks(linked: Set<string>, parts: readonly ProsePart[]): void {
  for (const { href } of parts.flatMap(runsOfPart)) if (href !== undefined) linked.add(href)
}

function sourceLine(line: string): ProsePart {
  const runs = [{ text: shownText(line.trim()), mark: PLAIN_MARK }]
  return { kind: 'drawn', line: { indent: 0, marker: '', mark: 'none', runs } }
}

function sourceLines(unit: Unit, linked: ReadonlySet<string>): ProsePart[] | null {
  if (unit.kind !== 'engine') return null
  const addresses = unit.lines.map(definedAddress)
  if (addresses.includes(null)) return null
  return unit.lines
    .filter((_, index) => !linked.has(addresses[index] ?? ''))
    .map((line) => sourceLine(line))
}

function linkedUnit(found: Unit, unit: Unit, doneGlyph: string, place: ProsePlace) {
  const words = partsOf(unit, doneGlyph)
  if (words === null) return null
  const own = linkedParts(words, partsOf(resolvedUnit(found, place, 'link'), doneGlyph))
  noteLinks(place.linked, own)
  return own
}

export function prosePartsOf(
  lines: readonly string[],
  doneGlyph: string,
  place: ProsePlace = { definitions: definitionsOf(lines), start: 0, linked: new Set() },
): ProsePart[] {
  const parts: ProsePart[] = []
  let isAfterEngine = false
  let isAfterHeading = false
  let blanks = 0
  for (const unread of unitsOf(lines)) {
    const found = { ...unread, blanksBefore: Math.max(blanks, unread.blanksBefore) }
    const sources = sourceLines(found, place.linked)
    blanks = sources?.length === 0 ? found.blanksBefore : 0
    if (sources?.length === 0) continue
    const unit = resolvedUnit(found, place, 'words')
    const follows = parts.length > 0 && unit.blanksBefore === 0
    const own: ProsePart[] | null =
      sources ?? (follows && isAfterEngine ? null : linkedUnit(found, unit, doneGlyph, place))
    const last = parts.at(-1)
    isAfterEngine = own === null
    if (own === null && last?.kind === 'engine') {
      last.text += `${'\n'.repeat(unit.blanksBefore + 1)}${unit.lines.join('\n')}`
      isAfterHeading = false
      continue
    }
    if (last !== undefined && (unit.blanksBefore > 0 || isAfterHeading)) {
      parts.push({ kind: 'blank' })
    }
    if (own === null) parts.push({ kind: 'engine', text: unit.lines.join('\n') })
    else parts.push(...own)
    isAfterHeading = own?.at(-1)?.kind === 'heading'
  }
  return parts
}
