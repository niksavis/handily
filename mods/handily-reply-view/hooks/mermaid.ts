import { blockBuilder, type BlockBuilder, type BlockDiagram } from './block'
import {
  architectureBuilder,
  type ArchitectureBuilder,
  type ArchitectureDiagram,
} from './architecture'
import { c4Builder, type C4Builder, type C4Diagram } from './c4'
import { chartBuilderOf, isChartKind, type Chart, type ChartBuilder } from './charts'
import { ClassBuilder, type ClassDiagram } from './classes'
import { EntityBuilder, type EntityDiagram } from './er'
import { GanttBuilder, type GanttDiagram } from './gantt'
import { gitGraphBuilder, type GitGraph, type GitGraphBuilder } from './gitgraph'
import { journeyBuilder, type Journey, type JourneyBuilder } from './journey'
import { kanbanBuilder, type Kanban, type KanbanBuilder } from './kanban'
import { mindmapBuilder, type Mindmap, type MindmapBuilder } from './mindmap'
import { packetBuilder, type Packet, type PacketBuilder } from './packet'
import { quadrantBuilder, type QuadrantBuilder, type QuadrantChart } from './quadrant'
import { radarBuilder, type Radar, type RadarBuilder } from './radar'
import { sankeyBuilder, type Sankey, type SankeyBuilder } from './sankey'
import { requirementBuilder, type RequirementBuilder, type RequirementDiagram } from './requirement'
import { StateBuilder, type StateDiagram } from './state'
import { timelineBuilder, type Timeline, type TimelineBuilder } from './timeline'
import { treemapBuilder, type Treemap, type TreemapBuilder } from './treemap'

export type LimitName = 'lines' | 'characters' | 'boxes' | 'edges' | 'participants' | 'events'

export const DIAGRAM_LIMITS: Readonly<Record<LimitName, number>> = {
  lines: 80,
  characters: 8000,
  boxes: 40,
  edges: 60,
  participants: 12,
  events: 60,
}

export const MERMAID_KINDS: readonly string[] = [
  'flowchart',
  'sequenceDiagram',
  'classDiagram',
  'stateDiagram-v2',
  'erDiagram',
  'journey',
  'gantt',
  'pie',
  'quadrantChart',
  'requirementDiagram',
  'gitGraph',
  'C4Context',
  'C4Container',
  'C4Component',
  'C4Dynamic',
  'C4Deployment',
  'mindmap',
  'timeline',
  'zenuml',
  'sankey',
  'xychart',
  'block',
  'packet',
  'kanban',
  'architecture-beta',
  'radar-beta',
  'treemap-beta',
  'cynefin-beta',
  'eventmodeling',
  'ishikawa-beta',
  'swimlane-beta',
  'treeView-beta',
  'usecase-beta',
  'venn-beta',
  'wardley-beta',
]

export const DRAWN_DIAGRAM_KINDS: readonly string[] = [
  'flowchart',
  'sequenceDiagram',
  'stateDiagram-v2',
  'classDiagram',
  'erDiagram',
  'pie',
  'xychart',
  'gantt',
  'gitGraph',
  'mindmap',
  'timeline',
  'journey',
  'quadrantChart',
  'kanban',
  'packet',
  'sankey',
  'radar-beta',
  'treemap-beta',
  'block',
  'requirementDiagram',
  'C4Context',
  'C4Container',
  'C4Component',
  'C4Dynamic',
  'C4Deployment',
  'architecture-beta',
]

export const DRAWN_HEADER_ALIASES: readonly string[] = [
  'graph',
  'stateDiagram',
  'classDiagram-v2',
  'xychart-beta',
  'packet-beta',
  'sankey-beta',
  'treemap',
  'block-beta',
]

export const DRAWN_HEADER_WORDS: readonly string[] = [
  ...DRAWN_DIAGRAM_KINDS,
  ...DRAWN_HEADER_ALIASES,
]

export const DIAGRAM_NAMES: Readonly<Record<Exclude<MermaidDiagram['kind'], 'chart'>, string>> = {
  flowchart: 'flowchart',
  sequence: 'sequence diagram',
  state: 'state diagram',
  class: 'class diagram',
  er: 'ER diagram',
  gantt: 'gantt chart',
  gitgraph: 'git graph',
  mindmap: 'mind map',
  timeline: 'timeline',
  journey: 'user journey',
  quadrant: 'quadrant chart',
  kanban: 'kanban board',
  packet: 'packet diagram',
  sankey: 'sankey diagram',
  radar: 'radar diagram',
  treemap: 'treemap',
  block: 'block diagram',
  requirement: 'requirement diagram',
  c4: 'C4 diagram',
  architecture: 'architecture diagram',
}

const LIMIT_NOUNS: Readonly<Record<LimitName, string>> = {
  lines: 'lines',
  characters: 'characters',
  boxes: 'boxes',
  edges: 'edges',
  participants: 'participants',
  events: 'messages and notes',
}

export type Refusal = {
  kind: 'refused'
  reason: string
  line: number | null
  limit: { name: LimitName; count: number; most: number } | null
}

export type Stroke = 'solid' | 'dashed'

export type FlowDirection = 'TD' | 'LR'

export type FlowShape = 'box' | 'rounded' | 'decision' | 'point'

export type FlowNode = { id: string; shape: FlowShape; label: string[] }

export type FlowEdge = { from: string; to: string; stroke: Stroke; arrow: boolean; label: string[] }

export type FlowGroup = { id: string; label: string[]; nodes: string[] }

export type Flowchart = {
  kind: 'flowchart'
  direction: FlowDirection
  nodes: FlowNode[]
  edges: FlowEdge[]
  groups?: FlowGroup[]
}

export type Participant = { id: string; kind: 'participant' | 'actor'; label: string[] }

export type MessageHead = 'none' | 'arrow' | 'cross' | 'open'

export type Message = {
  kind: 'message'
  from: string
  to: string
  stroke: Stroke
  head: MessageHead
  text: string[]
  number: number | null
}

export type NotePlacement = 'left of' | 'right of' | 'over'

export type Note = {
  kind: 'note'
  placement: NotePlacement
  participants: string[]
  text: string[]
}

export type SequenceEvent = Message | Note

export type BlockKind = 'loop' | 'alt' | 'opt' | 'par' | 'critical' | 'break' | 'rect'

export type BlockSection = { label: string[]; from: number; to: number }

export type SequenceBlock = {
  kind: BlockKind
  depth: number
  section: number
  sections: BlockSection[]
}

export type SequenceDiagram = {
  kind: 'sequence'
  participants: Participant[]
  events: SequenceEvent[]
  blocks: SequenceBlock[]
}

export type MermaidDiagram =
  | Flowchart
  | SequenceDiagram
  | StateDiagram
  | ClassDiagram
  | EntityDiagram
  | Chart
  | GanttDiagram
  | GitGraph
  | Mindmap
  | Timeline
  | Journey
  | QuadrantChart
  | Kanban
  | Packet
  | Sankey
  | Radar
  | Treemap
  | BlockDiagram
  | RequirementDiagram
  | C4Diagram
  | ArchitectureDiagram

export type Statement = { line: number; text: string; indent: number }

const ACCESSIBILITY_LINE = /^acc(?:Title|Descr)\s*:/i
const ACCESSIBILITY_BLOCK = /^accDescr\s*\{/i
const BLOCK_CLOSING = '}'

export class AccessibilityLines {
  private isInBlock = false

  skips(text: string): boolean {
    if (this.isInBlock) {
      this.isInBlock = !text.includes(BLOCK_CLOSING)
      return true
    }
    if (ACCESSIBILITY_LINE.test(text)) return true
    if (!ACCESSIBILITY_BLOCK.test(text)) return false
    this.isInBlock = !text.includes(BLOCK_CLOSING)
    return true
  }
}

export class DiagramFault extends Error {
  constructor(readonly refusal: Refusal) {
    super(refusal.reason)
  }
}

const LINE_ENDING = /\r\n?/g
const COMMENT = /^%%/
const DIRECTIVE = /^\s*%%\{\s*([A-Za-z]+)/
const TRAILING_SEMICOLON = /;$/
const STATEMENT_END = ';'
const FLOW_HEADER_WITH_STATEMENTS = /^(?:flowchart|graph)\b[^;"[\]|]*;/
const LABEL_OPENERS: ReadonlySet<string> = new Set(['[', '(', '{'])
const LABEL_CLOSERS: ReadonlySet<string> = new Set([']', ')', '}'])
const QUOTE = '"'
const TEXT_LINK = /--(?![->.])/y
const DOTTED_TEXT_LINK = /-\.(?![-.])/y
const ENTITY = /#(quot|amp|lt|gt|apos|nbsp|\d+);/g
const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  quot: '"',
  amp: '&',
  lt: '<',
  gt: '>',
  apos: "'",
  nbsp: ' ',
}
const LINE_BREAK = /<br\s*\/?>/i
const FLOW_HEADER = /^(flowchart|graph)(?:\s+(\S+))?$/
const SEQUENCE_HEADER = 'sequenceDiagram'
const STATE_HEADER = /^stateDiagram(?:-v2)?$/
const CLASS_HEADER = /^classDiagram(?:-v2)?$/
const ENTITY_HEADER = 'erDiagram'
const GANTT_HEADER = 'gantt'
const DIAGRAM_KIND = /^([A-Za-z][\w-]*)(?:\s[^-[\](){}|<>&]*)?$/
const DRAWN_DIRECTIONS: Readonly<Record<string, FlowDirection>> = { TD: 'TD', TB: 'TD', LR: 'LR' }
const REFUSED_DIRECTIONS: ReadonlySet<string> = new Set(['RL', 'BT'])
const IGNORED_FLOW_STATEMENT = /^(?:classDef|class|style|linkStyle|click)\s+(?=[^\s=&-])/
const SUBGRAPH_OPENING = /^subgraph(?:\s+(.*))?$/
const SUBGRAPH_TITLED = /^([^\s[\]"]+)\s*\[(.*)\]$/
const SUBGRAPH_END = 'end'
const SUBGRAPH_ID_PREFIX = 'subGraph'
const WHITESPACE = /\s/
const DIRECTION_STATEMENT = /^direction(?:\s+(.*))?$/
const GROUP_DIRECTIONS: Readonly<Record<string, FlowDirection | null>> = {
  TB: 'TD',
  TD: 'TD',
  LR: 'LR',
  RL: null,
  BT: null,
}
const REFUSED_SEQUENCE_STATEMENT = /^(box|create|destroy)(?:\s|$)/
const NODE_ID = /[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*/uy
const RESERVED_NODE_ID = 'end'
const NODE_PROPERTIES = /@\{[^}]*\}/y
const IMAGE_PROPERTY = /\b(?:icon|img)\s*:/
const NODE_CLASS = /:::[\p{L}\p{N}_-]+/uy
const FAN_OUT = /\s*&\s*/y
const SPACES = /\s*/y
const TEXT_LINK_OPENING = /\s*--(?![->.])/y
const TEXT_LINK_CLOSING = '-->'
const DOTTED_TEXT_LINK_OPENING = /\s*-\.(?![-.])/y
const DOTTED_TEXT_LINK_CLOSING = '.->'
const PLAIN_LINK = /\s*(-\.->|-\.-|-->|---|==>)\s*/y
const PIPE = '|'
const QUOTED_TEXT = /"[^"]*"/y
const EDGE_LABEL = /^(?:"[^"]*"|[^"|]+)$/
const QUOTED = /^"([^"]*)"$/
const MARKDOWN_STRING = /^`[\s\S]*`$/
const ICON = /\bfa[bklrs]?:fa-/
const PARTICIPANT = /^(participant|actor)\s/
const ALIAS = /\sas\s/
const PARTICIPANT_ID = /^[^\s<>=:,;+"{}@-](?:[^<>=:,;"{}@]*[^\s<>=:,;"{}@-])?$/
const AUTONUMBER = 'autonumber'
const NOTE = /^note\s+(left\s+of|right\s+of|over)\s/i
const MESSAGE_ARROW = /-->>|->>|-->|--x|--\)|->|-x|-\)/
const ACTIVATION = /^\s*[+-]?/
const BLOCK_OPENING = /^(loop|alt|opt|par|critical|break|rect)(?:\s(.*))?$/
const BLOCK_SECTION = /^(else|and)(?:\s(.*))?$/
const BLOCK_END = 'end'
const SECTION_BLOCK: Readonly<Record<string, BlockKind>> = { else: 'alt', and: 'par' }

type ShapeSyntax = { opening: string; closing: string; shape: FlowShape }

const SHAPE_SYNTAX: readonly ShapeSyntax[] = [
  { opening: '(((', closing: ')))', shape: 'box' },
  { opening: '((', closing: '))', shape: 'rounded' },
  { opening: '([', closing: '])', shape: 'rounded' },
  { opening: '[[', closing: ']]', shape: 'box' },
  { opening: '[(', closing: ')]', shape: 'box' },
  { opening: '[/', closing: '/]', shape: 'box' },
  { opening: '[/', closing: '\\]', shape: 'box' },
  { opening: '[\\', closing: '\\]', shape: 'box' },
  { opening: '[\\', closing: '/]', shape: 'box' },
  { opening: '{{', closing: '}}', shape: 'box' },
  { opening: '[', closing: ']', shape: 'box' },
  { opening: '(', closing: ')', shape: 'rounded' },
  { opening: '{', closing: '}', shape: 'decision' },
  { opening: '>', closing: ']', shape: 'box' },
]

type ShapePattern = { pattern: RegExp; shape: FlowShape }

function literal(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
}

const SHAPE_PATTERNS: readonly ShapePattern[] = SHAPE_SYNTAX.map(({ opening, closing, shape }) => ({
  pattern: new RegExp(
    `${literal(opening)}(?:\\s*("[^"]*")\\s*|([^[\\](){}"]+?))${literal(closing)}`,
    'y',
  ),
  shape,
}))

const SHAPE_OPENINGS = new Set(SHAPE_SYNTAX.map(({ opening }) => opening.charAt(0)))

export type LinkSyntax = { stroke: Stroke; arrow: boolean }

const LINKS: Readonly<Record<string, LinkSyntax>> = {
  '-->': { stroke: 'solid', arrow: true },
  '---': { stroke: 'solid', arrow: false },
  '-.->': { stroke: 'dashed', arrow: true },
  '-.-': { stroke: 'dashed', arrow: false },
  '==>': { stroke: 'solid', arrow: true },
}

type ArrowSyntax = { stroke: Stroke; head: MessageHead }

const MESSAGE_ARROWS: Readonly<Record<string, ArrowSyntax>> = {
  '->': { stroke: 'solid', head: 'none' },
  '-->': { stroke: 'dashed', head: 'none' },
  '->>': { stroke: 'solid', head: 'arrow' },
  '-->>': { stroke: 'dashed', head: 'arrow' },
  '-x': { stroke: 'solid', head: 'cross' },
  '--x': { stroke: 'dashed', head: 'cross' },
  '-)': { stroke: 'solid', head: 'open' },
  '--)': { stroke: 'dashed', head: 'open' },
}

export function lineFault(line: number, reason: string): DiagramFault {
  return new DiagramFault({ kind: 'refused', reason, line, limit: null })
}

export function doesNotParse(line: number): DiagramFault {
  return lineFault(line, `line ${String(line)} does not parse`)
}

export function notDrawnYet(line: number, name: string): DiagramFault {
  return lineFault(line, `${name} does not draw yet`)
}

function sourceLines(source: string): string[] {
  const lines = source.replace(LINE_ENDING, '\n').split('\n')
  if (lines.at(-1) === '') lines.pop()
  return lines
}

function statementsOf(lines: readonly string[]): Statement[] {
  return lines
    .map((text, index) => ({
      line: index + 1,
      text: text.trim().replace(TRAILING_SEMICOLON, '').trimEnd(),
      indent: text.length - text.trimStart().length,
    }))
    .filter(({ text }) => text !== '' && !COMMENT.test(text))
}

function decodedEntity(whole: string, name: string): string {
  const named = NAMED_ENTITIES[name]
  if (named !== undefined) return named
  const code = Number(name)
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
}

export function textLines(text: string): string[] {
  return text.split(LINE_BREAK).map((line) => line.replace(ENTITY, decodedEntity).trim())
}

function labelLines(raw: string, line: number): string[] {
  const quoted = QUOTED.exec(raw)
  const text = quoted === null ? raw : (quoted[1] ?? '')
  if (quoted !== null && MARKDOWN_STRING.test(text.trim())) {
    throw notDrawnYet(line, 'markdown strings')
  }
  if (ICON.test(text)) throw notDrawnYet(line, 'icons')
  return textLines(text)
}

function limitRefusal(name: LimitName, count: number): Refusal | null {
  const most = DIAGRAM_LIMITS[name]
  if (count <= most) return null
  return {
    kind: 'refused',
    reason: `${String(count)} ${LIMIT_NOUNS[name]}, at most ${String(most)} draw`,
    line: null,
    limit: { name, count, most },
  }
}

export function refuseOverLimits(counts: readonly (readonly [LimitName, number])[]): void {
  for (const [name, count] of counts) {
    const refusal = limitRefusal(name, count)
    if (refusal !== null) throw new DiagramFault(refusal)
  }
}

export class Cursor {
  private at = 0

  constructor(
    private readonly text: string,
    readonly line: number,
  ) {}

  take(pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = this.at
    const found = pattern.exec(this.text)
    if (found !== null) this.at = pattern.lastIndex
    return found
  }

  skip(text: string): boolean {
    if (!this.text.startsWith(text, this.at)) return false
    this.at += text.length
    return true
  }

  takeThrough(closing: string): string | null {
    const end = this.text.indexOf(closing, this.at)
    if (end < 0) return null
    const taken = this.text.slice(this.at, end)
    this.at = end + closing.length
    return taken
  }

  get next(): string {
    return this.text.charAt(this.at)
  }

  get done(): boolean {
    return this.at >= this.text.length
  }
}

type SubgraphDirection = { written: string; line: number }

type Subgraph = {
  id: string
  label: string[]
  line: number
  mentioned: string[]
  direction: SubgraphDirection | null
}

class Subgraphs {
  private readonly closed: Subgraph[] = []
  private open: Subgraph | null = null
  private readonly edgeLines = new Map<string, number>()
  private readonly mentionLines = new Map<string, number>()

  begin(line: number, written: string | undefined): void {
    if (this.open !== null) {
      throw lineFault(line, 'a subgraph inside a subgraph does not draw yet')
    }
    const title = written?.trim() ?? ''
    const automatic = `${SUBGRAPH_ID_PREFIX}${String(this.closed.length)}`
    const titled = SUBGRAPH_TITLED.exec(title)
    if (titled !== null) {
      const id = titled[1] ?? automatic
      this.open = this.opened(id, labelLines((titled[2] ?? '').trim(), line), line)
      return
    }
    const label = title === '' ? [] : labelLines(title, line)
    const named = label.join(' ')
    const id = named === '' || WHITESPACE.test(named) ? automatic : named
    this.open = this.opened(id, label, line)
  }

  close(line: number): void {
    if (this.open === null) throw doesNotParse(line)
    this.closed.push(this.open)
    this.open = null
  }

  direct(line: number, written: string | undefined): void {
    if (this.open === null) throw notDrawnYet(line, 'direction')
    const named = written?.trim() ?? ''
    if (!Object.hasOwn(GROUP_DIRECTIONS, named)) throw doesNotParse(line)
    this.open.direction ??= { written: named, line }
  }

  mention(ids: readonly string[], line: number, linked: boolean): void {
    for (const id of ids) {
      if (!this.mentionLines.has(id)) this.mentionLines.set(id, line)
      if (linked && !this.edgeLines.has(id)) this.edgeLines.set(id, line)
    }
    this.open?.mentioned.push(...ids)
  }

  resolved(direction: FlowDirection, edges: readonly FlowEdge[]): FlowGroup[] {
    if (this.open !== null) {
      const line = this.open.line
      throw lineFault(line, `line ${String(line)} opens a subgraph with no end`)
    }
    this.refuseGroupLinks()
    const owner = new Map<string, FlowGroup>()
    const groups = new Map<string, FlowGroup>()
    for (const subgraph of this.closed) {
      const group = groups.get(subgraph.id) ?? { id: subgraph.id, label: subgraph.label, nodes: [] }
      groups.set(subgraph.id, group)
      for (const id of subgraph.mentioned) {
        if (this.isGroup(id)) {
          if (id === subgraph.id) continue
          const line = this.mentionLines.get(id) ?? subgraph.line
          throw lineFault(line, 'a subgraph inside a subgraph does not draw yet')
        }
        if (owner.has(id)) continue
        owner.set(id, group)
        group.nodes.push(id)
      }
    }
    for (const subgraph of this.closed) {
      const group = groups.get(subgraph.id)
      if (group === undefined || group.nodes.length === 0) {
        throw lineFault(subgraph.line, 'an empty subgraph does not draw yet')
      }
      this.refuseOwnDirection(subgraph, group, direction, edges)
    }
    return [...groups.values()]
  }

  isGroup(id: string): boolean {
    return this.closed.some((subgraph) => subgraph.id === id)
  }

  private opened(id: string, label: string[], line: number): Subgraph {
    return { id, label, line, mentioned: [], direction: null }
  }

  private refuseGroupLinks(): void {
    const linked = this.closed
      .map((subgraph) => ({ id: subgraph.id, line: this.edgeLines.get(subgraph.id) }))
      .filter((found): found is { id: string; line: number } => found.line !== undefined)
      .sort((one, other) => one.line - other.line)[0]
    if (linked !== undefined) {
      throw lineFault(linked.line, `an edge to the subgraph ${linked.id} does not draw yet`)
    }
  }

  private refuseOwnDirection(
    subgraph: Subgraph,
    group: FlowGroup,
    direction: FlowDirection,
    edges: readonly FlowEdge[],
  ): void {
    const own = subgraph.direction
    if (own === null || GROUP_DIRECTIONS[own.written] === direction) return
    const members = new Set(group.nodes)
    if (edges.some((edge) => members.has(edge.from) !== members.has(edge.to))) return
    throw notDrawnYet(own.line, `direction ${own.written} inside a subgraph`)
  }
}

class FlowchartBuilder {
  private readonly nodes = new Map<string, FlowNode>()
  private readonly edges: FlowEdge[] = []
  private readonly subgraphs = new Subgraphs()
  private edgeCount = 0

  constructor(private readonly direction: FlowDirection) {}

  add(statement: Statement): void {
    const texts = flowStatementTexts(statement.text)
    if (texts.length === 1) {
      this.addOne(statement)
      return
    }
    for (const text of texts) this.addOne({ ...statement, text })
  }

  private addOne(statement: Statement): void {
    const { line, text } = statement
    if (IGNORED_FLOW_STATEMENT.test(text)) return
    if (this.structure(statement)) return
    const cursor = new Cursor(text, line)
    let sources = this.group(cursor)
    const mentioned = [...sources]
    let linked = false
    while (!cursor.done) {
      linked = true
      const link = takeLink(cursor)
      if (link === null) throw doesNotParse(cursor.line)
      const targets = this.group(cursor)
      this.edgeCount += sources.length * targets.length
      if (this.edgeCount <= DIAGRAM_LIMITS.edges) {
        for (const from of sources) {
          for (const to of targets) this.edges.push({ from, to, ...link, label: [...link.label] })
        }
      }
      mentioned.push(...targets)
      sources = targets
    }
    this.subgraphs.mention(mentioned, line, linked)
  }

  build(): Flowchart {
    const groups = this.subgraphs.resolved(this.direction, this.edges)
    for (const id of [...this.nodes.keys()]) {
      if (this.subgraphs.isGroup(id)) this.nodes.delete(id)
    }
    refuseOverLimits([
      ['boxes', this.nodes.size],
      ['edges', this.edgeCount],
    ])
    return {
      kind: 'flowchart',
      direction: this.direction,
      nodes: [...this.nodes.values()],
      edges: this.edges,
      ...(groups.length === 0 ? {} : { groups }),
    }
  }

  private structure({ line, text }: Statement): boolean {
    const opening = SUBGRAPH_OPENING.exec(text)
    if (opening !== null) {
      this.subgraphs.begin(line, opening[1])
      return true
    }
    if (text === SUBGRAPH_END) {
      this.subgraphs.close(line)
      return true
    }
    const direction = DIRECTION_STATEMENT.exec(text)
    if (direction === null) return false
    this.subgraphs.direct(line, direction[1])
    return true
  }

  private group(cursor: Cursor): string[] {
    const ids = [this.node(cursor)]
    while (cursor.take(FAN_OUT) !== null) ids.push(this.node(cursor))
    return ids
  }

  private node(cursor: Cursor): string {
    const id = takeNodeId(cursor)
    const properties = cursor.take(NODE_PROPERTIES)?.[0]
    if (properties !== undefined) {
      throw IMAGE_PROPERTY.test(properties)
        ? notDrawnYet(cursor.line, 'icons')
        : doesNotParse(cursor.line)
    }
    const shaped = takeShape(cursor)
    if (shaped !== null) this.nodes.set(id, { id, ...shaped })
    else if (!this.nodes.has(id)) this.nodes.set(id, { id, shape: 'box', label: [id] })
    cursor.take(NODE_CLASS)
    return id
  }
}

export function takeNodeId(cursor: Cursor): string {
  const id = cursor.take(NODE_ID)?.[0]
  if (id === undefined || id === RESERVED_NODE_ID) throw doesNotParse(cursor.line)
  return id
}

export function takeShape(cursor: Cursor): { shape: FlowShape; label: string[] } | null {
  if (!SHAPE_OPENINGS.has(cursor.next)) return null
  for (const { pattern, shape } of SHAPE_PATTERNS) {
    const found = cursor.take(pattern)
    if (found !== null) {
      return { shape, label: labelLines(found[1] ?? found[2] ?? '', cursor.line) }
    }
  }
  return null
}

function quotedEdgeLabel(cursor: Cursor, closing: string): string | undefined {
  const quoted = cursor.take(QUOTED_TEXT)?.[0]
  if (quoted === undefined) return undefined
  cursor.take(SPACES)
  if (!cursor.skip(closing)) throw doesNotParse(cursor.line)
  return quoted
}

function edgeLabel(cursor: Cursor, closing: string): string[] {
  cursor.take(SPACES)
  const text = quotedEdgeLabel(cursor, closing) ?? cursor.takeThrough(closing)?.trim()
  if (text === undefined || !EDGE_LABEL.test(text)) throw doesNotParse(cursor.line)
  cursor.take(SPACES)
  return labelLines(text, cursor.line)
}

export function takeLink(cursor: Cursor): (LinkSyntax & { label: string[] }) | null {
  if (cursor.take(TEXT_LINK_OPENING) !== null) {
    return { stroke: 'solid', arrow: true, label: edgeLabel(cursor, TEXT_LINK_CLOSING) }
  }
  if (cursor.take(DOTTED_TEXT_LINK_OPENING) !== null) {
    return { stroke: 'dashed', arrow: true, label: edgeLabel(cursor, DOTTED_TEXT_LINK_CLOSING) }
  }
  const found = cursor.take(PLAIN_LINK)
  if (found === null) return null
  const syntax = LINKS[found[1] ?? '']
  if (syntax === undefined) throw doesNotParse(cursor.line)
  if (!cursor.skip(PIPE)) return { ...syntax, label: [] }
  return { ...syntax, label: edgeLabel(cursor, PIPE) }
}

type OpenBlock = { block: SequenceBlock; line: number }

class SequenceBuilder {
  private readonly participants = new Map<string, Participant>()
  private readonly events: SequenceEvent[] = []
  private readonly blocks: SequenceBlock[] = []
  private readonly open: OpenBlock[] = []
  private numbered: number | null = null

  add(statement: Statement): void {
    const { line, text } = statement
    const refused = REFUSED_SEQUENCE_STATEMENT.exec(text)?.[1]
    if (refused !== undefined) throw notDrawnYet(line, refused)
    if (text === AUTONUMBER) {
      this.numbered ??= 0
      return
    }
    if (text === BLOCK_END) {
      this.closeBlock(line)
      return
    }
    const handled =
      this.declare(statement) ||
      this.note(statement) ||
      this.openBlock(statement) ||
      this.section(statement) ||
      this.message(statement)
    if (!handled) throw doesNotParse(line)
  }

  build(): SequenceDiagram {
    const unclosed = this.open.at(0)
    if (unclosed !== undefined) {
      throw lineFault(unclosed.line, `line ${String(unclosed.line)} opens a block with no end`)
    }
    refuseOverLimits([
      ['participants', this.participants.size],
      ['events', this.events.length],
    ])
    return {
      kind: 'sequence',
      participants: [...this.participants.values()],
      events: this.events,
      blocks: this.blocks,
    }
  }

  private participant(id: string, line: number): string {
    if (!PARTICIPANT_ID.test(id)) throw doesNotParse(line)
    if (!this.participants.has(id)) {
      this.participants.set(id, { id, kind: 'participant', label: textLines(id) })
    }
    return id
  }

  private declare({ line, text }: Statement): boolean {
    const found = PARTICIPANT.exec(text)
    if (found === null) return false
    const named = text.slice(found[0].length).trim()
    const alias = ALIAS.exec(named)
    const id = this.participant(named.slice(0, alias?.index).trim(), line)
    const label = alias === null ? id : named.slice(alias.index + alias[0].length).trim()
    const kind = found[1] === 'actor' ? 'actor' : 'participant'
    this.participants.set(id, { id, kind, label: textLines(label) })
    return true
  }

  private note({ line, text }: Statement): boolean {
    const found = NOTE.exec(text)
    if (found === null) return false
    const rest = text.slice(found[0].length)
    const colon = rest.indexOf(':')
    if (colon < 0) throw doesNotParse(line)
    const placement = (found[1] ?? '').toLowerCase().replace(/\s+/, ' ') as NotePlacement
    const named = rest
      .slice(0, colon)
      .split(',')
      .map((id) => id.trim())
    const most = placement === 'over' ? 2 : 1
    if (named.length > most) throw doesNotParse(line)
    const participants = named.map((id) => this.participant(id, line))
    this.events.push({
      kind: 'note',
      placement,
      participants,
      text: textLines(rest.slice(colon + 1)),
    })
    return true
  }

  private openBlock({ line, text }: Statement): boolean {
    const found = BLOCK_OPENING.exec(text)
    if (found === null) return false
    const enclosing = this.open.at(-1)?.block
    const block: SequenceBlock = {
      kind: found[1] as BlockKind,
      depth: this.open.length,
      section: enclosing === undefined ? 0 : enclosing.sections.length - 1,
      sections: [this.newSection(found[2])],
    }
    this.blocks.push(block)
    this.open.push({ block, line })
    return true
  }

  private section({ line, text }: Statement): boolean {
    const found = BLOCK_SECTION.exec(text)
    if (found === null) return false
    const innermost = this.open.at(-1)?.block
    if (innermost === undefined || innermost.kind !== SECTION_BLOCK[found[1] ?? '']) {
      throw doesNotParse(line)
    }
    this.endSection(innermost)
    innermost.sections.push(this.newSection(found[2]))
    return true
  }

  private closeBlock(line: number): void {
    const innermost = this.open.pop()
    if (innermost === undefined) throw doesNotParse(line)
    this.endSection(innermost.block)
  }

  private newSection(label: string | undefined): BlockSection {
    const at = this.events.length
    return { label: label === undefined ? [] : textLines(label), from: at, to: at }
  }

  private endSection(block: SequenceBlock): void {
    const last = block.sections.at(-1)
    if (last !== undefined) last.to = this.events.length
  }

  private message({ line, text }: Statement): boolean {
    const arrow = MESSAGE_ARROW.exec(text)
    if (arrow === null) return false
    const syntax = MESSAGE_ARROWS[arrow[0]]
    const rest = text.slice(arrow.index + arrow[0].length).replace(ACTIVATION, '')
    const colon = rest.indexOf(':')
    if (syntax === undefined || colon < 0) throw doesNotParse(line)
    const from = this.participant(text.slice(0, arrow.index).trim(), line)
    const to = this.participant(rest.slice(0, colon).trim(), line)
    if (this.numbered !== null) this.numbered += 1
    this.events.push({
      kind: 'message',
      from,
      to,
      ...syntax,
      text: textLines(rest.slice(colon + 1)),
      number: this.numbered,
    })
    return true
  }
}

function flowDirection(
  header: Statement,
  keyword: string,
  written: string | undefined,
): FlowDirection {
  if (written === undefined) return 'TD'
  const direction = DRAWN_DIRECTIONS[written]
  if (direction !== undefined) return direction
  if (REFUSED_DIRECTIONS.has(written)) throw notDrawnYet(header.line, `${keyword} ${written}`)
  throw doesNotParse(header.line)
}

function isDrawnKind(kind: string): boolean {
  return (
    kind === SEQUENCE_HEADER ||
    kind === ENTITY_HEADER ||
    kind === GANTT_HEADER ||
    STATE_HEADER.test(kind) ||
    CLASS_HEADER.test(kind) ||
    isChartKind(kind)
  )
}

function unknownHeader(header: Statement): DiagramFault {
  const kind = DIAGRAM_KIND.exec(header.text)?.[1]
  if (kind === undefined || isDrawnKind(kind)) return doesNotParse(header.line)
  return notDrawnYet(header.line, kind)
}

type Builder =
  | FlowchartBuilder
  | SequenceBuilder
  | StateBuilder
  | ClassBuilder
  | EntityBuilder
  | ChartBuilder
  | GanttBuilder
  | GitGraphBuilder
  | MindmapBuilder
  | TimelineBuilder
  | JourneyBuilder
  | QuadrantBuilder
  | KanbanBuilder
  | PacketBuilder
  | SankeyBuilder
  | RadarBuilder
  | TreemapBuilder
  | BlockBuilder
  | RequirementBuilder
  | C4Builder
  | ArchitectureBuilder

function builderOf(header: Statement): Builder {
  const flow = FLOW_HEADER.exec(header.text)
  if (flow !== null) {
    return new FlowchartBuilder(flowDirection(header, flow[1] ?? '', flow[2]))
  }
  if (header.text === SEQUENCE_HEADER) return new SequenceBuilder()
  if (STATE_HEADER.test(header.text)) return new StateBuilder()
  if (CLASS_HEADER.test(header.text)) return new ClassBuilder()
  if (header.text === ENTITY_HEADER) return new EntityBuilder()
  if (header.text === GANTT_HEADER) return new GanttBuilder()
  const chart = chartBuilderOf(header.text)
  if (chart !== null) return chart
  const gitGraph = gitGraphBuilder(header)
  if (gitGraph !== null) return gitGraph
  const mindmap = mindmapBuilder(header)
  if (mindmap !== null) return mindmap
  const timeline = timelineBuilder(header)
  if (timeline !== null) return timeline
  const journey = journeyBuilder(header)
  if (journey !== null) return journey
  const quadrant = quadrantBuilder(header)
  if (quadrant !== null) return quadrant
  const kanban = kanbanBuilder(header)
  if (kanban !== null) return kanban
  const packet = packetBuilder(header)
  if (packet !== null) return packet
  const sankey = sankeyBuilder(header)
  if (sankey !== null) return sankey
  const radar = radarBuilder(header)
  if (radar !== null) return radar
  const treemap = treemapBuilder(header)
  if (treemap !== null) return treemap
  const block = blockBuilder(header)
  if (block !== null) return block
  const requirement = requirementBuilder(header)
  if (requirement !== null) return requirement
  const c4 = c4Builder(header)
  if (c4 !== null) return c4
  const architecture = architectureBuilder(header)
  if (architecture !== null) return architecture
  throw unknownHeader(header)
}

function closedAt(text: string, closing: string, from: number): number {
  const end = text.indexOf(closing, from)
  return end < 0 ? text.length : end + closing.length
}

function bracketEnd(text: string, from: number): number {
  let depth = 0
  for (let at = from; at < text.length; at += 1) {
    const char = text.charAt(at)
    if (char === QUOTE) at = closedAt(text, QUOTE, at + 1) - 1
    else if (LABEL_OPENERS.has(char)) depth += 1
    else if (LABEL_CLOSERS.has(char)) {
      depth -= 1
      if (depth === 0) return at + 1
    }
  }
  return text.length
}

function linkAt(text: string, at: number): string | undefined {
  return Object.keys(LINKS).find((link) => text.startsWith(link, at))
}

function isTextLinkAt(text: string, at: number): boolean {
  TEXT_LINK.lastIndex = at
  return TEXT_LINK.test(text)
}

function isDottedTextLinkAt(text: string, at: number): boolean {
  DOTTED_TEXT_LINK.lastIndex = at
  return DOTTED_TEXT_LINK.test(text)
}

function labelEnd(text: string, at: number): number | null {
  const char = text.charAt(at)
  if (char === QUOTE) return closedAt(text, QUOTE, at + 1)
  if (char === PIPE) return closedAt(text, PIPE, at + 1)
  if (LABEL_OPENERS.has(char)) return bracketEnd(text, at)
  const link = linkAt(text, at)
  if (link !== undefined) return at + link.length
  if (isTextLinkAt(text, at)) return closedAt(text, TEXT_LINK_CLOSING, at + 2)
  if (isDottedTextLinkAt(text, at)) return closedAt(text, DOTTED_TEXT_LINK_CLOSING, at + 2)
  return null
}

export function flowStatementTexts(text: string): string[] {
  if (!text.includes(STATEMENT_END)) return [text.trim()].filter((one) => one !== '')
  const texts: string[] = []
  let start = 0
  let at = 0
  while (at < text.length) {
    const end = labelEnd(text, at)
    if (end !== null) {
      at = end
      continue
    }
    if (text.charAt(at) === STATEMENT_END) {
      texts.push(text.slice(start, at))
      start = at + 1
    }
    at += 1
  }
  texts.push(text.slice(start))
  return texts.map((one) => one.trim()).filter((one) => one !== '')
}

function withFlowHeaderApart(statements: readonly Statement[]): readonly Statement[] {
  const [header, ...body] = statements
  if (header === undefined || !FLOW_HEADER_WITH_STATEMENTS.test(header.text)) return statements
  const end = header.text.indexOf(STATEMENT_END)
  return [
    { ...header, text: header.text.slice(0, end).trimEnd() },
    { ...header, text: header.text.slice(end + 1).trim() },
    ...body,
  ]
}

function parsed(statements: readonly Statement[]): MermaidDiagram | Refusal {
  const [header, ...body] = withFlowHeaderApart(statements)
  if (header === undefined) {
    return { kind: 'refused', reason: 'the block is empty', line: null, limit: null }
  }
  try {
    const builder = builderOf(header)
    for (const statement of body) builder.add(statement)
    return builder.build()
  } catch (error) {
    if (!(error instanceof DiagramFault)) throw error
    return error.refusal
  }
}

function directiveRefusal(lines: readonly string[]): Refusal | null {
  for (const [index, text] of lines.entries()) {
    const name = DIRECTIVE.exec(text)?.[1]
    if (name !== undefined) return notDrawnYet(index + 1, `%%{${name}}%%`).refusal
  }
  return null
}

export function parseMermaid(source: string): MermaidDiagram | Refusal {
  const lines = sourceLines(source)
  const statements = statementsOf(lines)
  if (statements.length === 0) return directiveRefusal(lines) ?? parsed(statements)
  return (
    limitRefusal('lines', lines.length) ??
    limitRefusal('characters', Array.from(lines.join('\n')).length) ??
    directiveRefusal(lines) ??
    parsed(statements)
  )
}
