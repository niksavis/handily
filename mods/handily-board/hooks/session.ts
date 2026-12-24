import type { RenderElement, SessionRateLimit, ThemeKey } from 'claude-code'
import type { BoardChecks } from '../types'
import { elapsedText } from './activity'
import {
  type Background,
  type BackgroundItem,
  NO_TURN_WORD,
  WAITING_COLOR,
  WAITING_WORD,
  ageText,
  isStale,
  isWaiting,
  notSeenText,
  turnState,
  waitingAge,
  waitingLook,
} from './background'
import { gateAtoms, verdictAtoms } from './checks'
import { counted, limitName, resetsInMs } from './details'
import { SESSION_LOOK, type StyledPart, drawStyledParts, titlePart } from './frame'
import { CONTEXT_CELLS, LIMIT_CELLS, gaugeForms } from './gauge'
import { fullText, paceOf } from './pace'
import type { PaletteSetting } from './palette'
import type { PaneElements } from './pane'
import { type Atom, type FlowAtom, type Part, fitAtoms, flowLines, spansWidth } from './parts'
import { type RequestFacts, cacheColdAtoms, requestAtoms } from './request'
import { SIGNALS, type SignalLooks } from './signals'
import { tokensText } from './tokens'
import { type Vitals, addedCents, cents, dollars, hasReading, lastCents } from './vitals'
import { displayWidth, fitted, padToWidth } from './width'
import { escaped } from './tasks'

export type SessionView = {
  vitals: Vitals
  background: Background
  waits: number
  checks: BoardChecks
  request: RequestFacts
  now: number
  signals: SignalLooks
  palette: PaletteSetting
  hasResets: boolean
}

export const RESETS_FROM = 56

export type SessionLine = { key: string; parts: readonly Part[] }

export type SessionLines = { head: readonly SessionLine[]; rest: readonly SessionLine[] }

const TITLE_GAP = '  '
const INLINE_INDENT = 4
const GATE_LEAD = ' '
const NO_USAGE = 'no context or cost on this host'
const NO_REPLY_YET = 'until the first reply'
const NO_READING = '\u2014'
const ERROR_COLOR: ThemeKey = 'error'
const WAITS_COLOR: ThemeKey = SIGNALS.waitsForYou.color
const ERRORS_RANK = 1
const SPAWNED_RANK = 3
const WORKING_WORD = 'working'
const IDLE_WORD = 'idle'
const MILLION = 1_000_000

function single(parts: readonly Part[]): FlowAtom {
  return { forms: [parts] }
}

function isBeforeReply(vitals: Vitals): boolean {
  return vitals.percent === undefined && (vitals.usd ?? 0) === 0
}

function waitsText(waits: number, signals: SignalLooks): string {
  const verb = waits === 1 ? 'waits' : 'wait'
  return `${signals.waitsForYou.mark} ${String(waits)} ${verb}`
}

function waitsAtom(waits: number, signals: SignalLooks): FlowAtom {
  return single([{ text: waitsText(waits, signals), color: WAITS_COLOR }])
}

function statePart(view: SessionView, isShort = false): StyledPart {
  const { doing, toDo } = view.signals
  const { background, now } = view
  switch (turnState(view.vitals.isTurnRunning, background)) {
    case 'working':
      return { text: `${doing.mark} ${WORKING_WORD}`, color: doing.color }
    case 'waiting': {
      const mark = waitingLook(view.signals).mark
      const age = isWaiting(background) ? waitingAge(background, now) : ''
      const text = isShort ? `${mark} ${age}` : `${mark} ${WAITING_WORD} ${age}`
      return { text, color: WAITING_COLOR }
    }
    case 'idle':
      return { text: `${toDo.mark} ${IDLE_WORD}`, dimColor: true }
    case 'noTurn':
      return { text: `${toDo.mark} ${NO_TURN_WORD}`, dimColor: true }
  }
}

export function sessionStateParts(view: SessionView): StyledPart[] {
  if (view.waits === 0) return [statePart(view)]
  return [
    { text: waitsText(view.waits, view.signals), color: WAITS_COLOR },
    { text: ' · ', dimColor: true },
    statePart(view, true),
  ]
}

function staleAtoms(view: SessionView): FlowAtom[] {
  const { background, now } = view
  if (!isWaiting(background) || !isStale(background, now)) return []
  return [single([{ text: notSeenText(background.at, now) }])]
}

function stateAtoms(view: SessionView): FlowAtom[] {
  const state = statePart(view)
  const color = state.dimColor === true ? undefined : state.color
  const waits = view.waits === 0 ? [] : [waitsAtom(view.waits, view.signals)]
  return [
    ...waits,
    single([color === undefined ? { text: state.text } : { text: state.text, color }]),
    ...staleAtoms(view),
  ]
}

function windowText(window: number): string {
  return window >= MILLION ? `${(window / MILLION).toFixed(1)}M` : tokensText(window)
}

function readingWithTokens(view: SessionView): FlowAtom[] {
  const reading = readingAtoms(view, true)
  const { tokens, window } = view.vitals
  const [atom, ...rest] = reading
  if (atom === undefined || !hasReading(view.vitals)) return reading
  if (tokens === undefined || window === undefined) return reading
  return [atom, single([{ text: `${tokensText(tokens)}/${windowText(window)}` }]), ...rest]
}

export function tokensOverWindow(vitals: Vitals): string | undefined {
  const { tokens, window } = vitals
  if (!hasReading(vitals) || tokens === undefined || window === undefined) return undefined
  return `${tokensText(tokens)} of ${windowText(window)}`
}

function untilReply(label: string): FlowAtom {
  return {
    forms: [
      [{ text: `${label} ${NO_READING} ${NO_REPLY_YET}` }],
      [{ text: `${label} ${NO_READING}` }],
    ],
  }
}

function readingAtoms(view: SessionView, hasGauge: boolean): FlowAtom[] {
  const { vitals } = view
  if (vitals.hasNoUsage) return [single([{ text: NO_USAGE }])]
  if (isBeforeReply(vitals)) return [untilReply('ctx')]
  const { percent } = vitals
  if (percent === undefined) return [single([{ text: `ctx ${NO_READING}` }])]
  const gauge = { label: 'ctx', percent, cells: CONTEXT_CELLS }
  const [full = [], words = []] = gaugeForms(gauge, view.palette)
  return [single(hasGauge ? full : words)]
}

function contextAtoms(view: SessionView, hasGauge = true): FlowAtom[] {
  const waits = view.waits === 0 ? [] : [waitsAtom(view.waits, view.signals)]
  return [...waits, ...readingAtoms(view, hasGauge)]
}

function resetsText(limit: SessionRateLimit, now: number): string | undefined {
  const inMs = resetsInMs(limit, now)
  if (inMs === undefined) return undefined
  return inMs <= 0 ? 'resets now' : `resets ${elapsedText(inMs)}`
}

function costAtoms(vitals: Vitals): FlowAtom[] {
  const { usd } = vitals
  return usd === undefined ? [] : [single([{ text: dollars(cents(usd)) }])]
}

function moneyAtoms(view: SessionView, hasPlaceholders: boolean): FlowAtom[] {
  const { vitals } = view
  if (vitals.hasNoUsage) return []
  if (isBeforeReply(vitals)) return hasPlaceholders ? [untilReply('limits')] : []
  return [
    ...costAtoms(vitals),
    ...vitals.limits.map((limit) => {
      const tail = view.hasResets ? resetsText(limit, view.now) : undefined
      const pace = fullText(paceOf(vitals.readings, limit, view.now))
      const gauge = {
        label: limitName(limit),
        percent: limit.percentUsed,
        cells: LIMIT_CELLS,
        pace,
      }
      if (tail === undefined) return { forms: gaugeForms(gauge, view.palette) }
      return { forms: gaugeForms({ ...gauge, tail }, view.palette), isWhole: true }
    }),
  ]
}

type TurnFacts = {
  label: string
  edits: number
  errors: number
  spawned: number
  cost: number | undefined
}

function turnFacts(vitals: Vitals, now: number): TurnFacts | undefined {
  if (vitals.isTurnRunning) {
    const since = now - (vitals.turnStartedAt ?? now)
    const cost = vitals.isTurnMeasured ? addedCents(vitals) : undefined
    return { label: `turn ${elapsedText(since)}`, ...vitals.turn, cost }
  }
  const { lastTurn } = vitals
  if (lastTurn === undefined) return undefined
  const label = `last ${elapsedText(lastTurn.durationMs)}`
  return { label, ...lastTurn, cost: lastCents(vitals) }
}

function errorsAtom(errors: number): Atom {
  const text = counted(errors, 'error', 'errors')
  return errors === 0
    ? { parts: [{ text }], dropRank: ERRORS_RANK }
    : { parts: [{ text, color: ERROR_COLOR }] }
}

function receiptAtoms(vitals: Vitals, now: number): Atom[] {
  const facts = turnFacts(vitals, now)
  if (facts === undefined) return []
  const spawned = counted(facts.spawned, 'agent spawned', 'agents spawned')
  return [
    { parts: [{ text: facts.label }] },
    { parts: [{ text: counted(facts.edits, 'edit', 'edits') }] },
    errorsAtom(facts.errors),
    ...(facts.cost === undefined ? [] : [{ parts: [{ text: `+${dollars(facts.cost)}` }] }]),
    ...(facts.spawned === 0 ? [] : [{ parts: [{ text: spawned }], dropRank: SPAWNED_RANK }]),
  ]
}

function atomsWidth(atoms: readonly Atom[]): number {
  return spansWidth(fitAtoms(atoms, Number.POSITIVE_INFINITY))
}

type RestLook = { isJoined: boolean; hasPlaceholders: boolean }

function restLines(view: SessionView, room: number, look: RestLook): SessionLine[] {
  const request = requestAtoms(view.request)
  const receipt = receiptAtoms(view.vitals, view.now)
  const both = [...request, ...receipt]
  const kept = both.filter((atom) => atom.dropRank === undefined)
  const isOneLine =
    look.isJoined && request.length > 0 && receipt.length > 0 && atomsWidth(kept) <= room
  const lines = isOneLine
    ? [{ key: 'session-request', parts: fitAtoms(both, room) }]
    : [
        { key: 'session-request', parts: fitAtoms(request, room) },
        { key: 'session-receipt', parts: fitAtoms(receipt, room) },
      ]
  return [...lines, ...cacheLines(view, room), ...gateLines(view, room, look)].filter(
    (line) => line.parts.length > 0,
  )
}

function cacheLines(view: SessionView, room: number): SessionLine[] {
  const atoms = cacheColdAtoms(view.request, view.now, view.vitals.tokens)
  const lines = flowLines(
    atoms.map((atom) => single(atom.parts)),
    room,
    room,
  )
  return keyed(lines, 'session-cache')
}

function gateLines(view: SessionView, room: number, look: RestLook): SessionLine[] {
  const hasGate = look.hasPlaceholders || view.checks.last.length > 0
  const gate = hasGate ? fitAtoms(gateAtoms(view.checks, room), room, GATE_LEAD) : []
  const verdicts = flowLines(verdictAtoms(view.checks, room).map(single), room, room)
  const [counts = [], ...rest] = verdicts
  const isShared =
    rest.length === 0 &&
    counts.length > 0 &&
    spansWidth(gate) + displayWidth(GATE_LEAD) + spansWidth(counts) <= room
  if (isShared) return [{ key: 'session-gate', parts: [...gate, { text: GATE_LEAD }, ...counts] }]
  return [{ key: 'session-gate', parts: gate }, ...keyed(verdicts, 'session-verdicts')]
}

function keyed(lines: readonly (readonly Part[])[], key: string): SessionLine[] {
  return lines
    .filter((parts) => parts.length > 0)
    .map((parts, index) => ({ key: index === 0 ? key : `${key}:${String(index)}`, parts }))
}

export function framedLines(view: SessionView, room: number): SessionLines {
  return {
    head: keyed(flowLines(readingWithTokens(view), room, room), 'session'),
    rest: [
      ...keyed(flowLines(moneyAtoms(view, true), room, room), 'session-money'),
      ...restLines(view, room, { isJoined: false, hasPlaceholders: true }),
    ],
  }
}

function titleWidth(): number {
  return displayWidth(`${SESSION_LOOK.title}${TITLE_GAP}`)
}

function flatIndent(isInline: boolean): number {
  return isInline ? INLINE_INDENT : 0
}

export function flatLines(view: SessionView, room: number, isInline: boolean): SessionLines {
  const lineRoom = room - flatIndent(isInline)
  const firstRoom = room - titleWidth()
  const reading = [...readingWithTokens(view), ...moneyAtoms(view, false)]
  const [first = [], ...more] = isInline
    ? flowLines([...stateAtoms(view), ...reading], firstRoom, lineRoom)
    : [
        ...flowLines(stateAtoms(view), firstRoom, lineRoom),
        ...flowLines(reading, lineRoom, lineRoom),
      ]
  return {
    head: [{ key: 'session', parts: first }, ...keyed(more, 'session-more')],
    rest: restLines(view, lineRoom, { isJoined: isInline, hasPlaceholders: false }),
  }
}

function linesText(lines: readonly SessionLine[]): string[] {
  return lines.map((line) => line.parts.map((part) => part.text).join(''))
}

export function sessionBlockText(view: SessionView): string {
  const { head, rest } = flatLines(view, Number.POSITIVE_INFINITY, false)
  const [first = '', ...more] = linesText([...head, ...rest])
  return [`${SESSION_LOOK.title}${TITLE_GAP}${first}`.trimEnd(), ...more].join('\n')
}

export function sessionHeadWords(view: SessionView): string {
  const { vitals } = view
  const hasCost = !vitals.hasNoUsage && !isBeforeReply(vitals)
  const atoms = [...contextAtoms(view, false), ...(hasCost ? costAtoms(vitals) : [])]
  const [line = []] = flowLines(atoms, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)
  return `${SESSION_LOOK.title}${TITLE_GAP}${line.map((part) => part.text).join('')}`
}

export function receiptWords(view: SessionView): string | undefined {
  const atoms = receiptAtoms(view.vitals, view.now)
  if (atoms.length === 0) return undefined
  return fitAtoms(atoms, Number.POSITIVE_INFINITY)
    .map((part) => part.text)
    .join('')
}

function partTexts(elements: PaneElements, parts: readonly Part[]): RenderElement[] {
  return parts.map((part) =>
    part.color === undefined
      ? elements.Text({ dimColor: true, children: part.text })
      : elements.Text({ color: part.color, children: part.text }),
  )
}

export type SessionDraw = {
  lines: SessionLines
  hasTitle: boolean
  indent: number
  open: (() => void) | undefined
  details: RenderElement | null
  after: readonly RenderElement[]
  background?: readonly RenderElement[]
}

function drawHead(elements: PaneElements, draw: SessionDraw, line: SessionLine): RenderElement {
  const { Box, Button, Text } = elements
  const title = titlePart(SESSION_LOOK, elements.palette)
  const children = [
    ...(draw.hasTitle
      ? [
          ...drawStyledParts(elements, [title]),
          Text({ children: line.parts.length === 0 ? '' : TITLE_GAP }),
        ]
      : []),
    ...partTexts(elements, line.parts),
  ]
  if (draw.open === undefined) return Box({ key: line.key, flexDirection: 'row', children })
  return Button({ key: line.key, plain: true, onPress: draw.open, children })
}

function drawLine(elements: PaneElements, line: SessionLine, indent: number): RenderElement {
  return elements.Box({
    key: line.key,
    flexDirection: 'row',
    paddingLeft: indent,
    children: partTexts(elements, line.parts),
  })
}

export function drawSessionLines(elements: PaneElements, draw: SessionDraw): RenderElement[] {
  const [first, ...more] = draw.lines.head
  const background = draw.background ?? []
  const isBefore = !draw.hasTitle
  return [
    ...(isBefore ? background : []),
    first === undefined ? null : drawHead(elements, draw, first),
    ...(isBefore ? [] : background),
    ...more.map((line) => drawLine(elements, line, draw.indent)),
    draw.details,
    ...draw.lines.rest.map((line) => drawLine(elements, line, draw.indent)),
    ...draw.after.map((element) =>
      draw.indent === 0
        ? element
        : elements.Box({ flexDirection: 'column', paddingLeft: draw.indent, children: [element] }),
    ),
  ].filter((element) => element !== null)
}

export function sessionIndent(isInline: boolean): number {
  return flatIndent(isInline)
}

const BACKGROUND_LEAD = 'on '
const KIND_COLUMNS = 7
const AGE_COLUMNS = 4
const ROWS_IN_FRAME = 2
const TASKS_LABEL = 'tasks'
const OPEN_LABEL = 'open'
const NOT_REPORTED = 'background: not reported'

export type BackgroundLook = { isFramed: boolean; room: number; indent: number; open: () => void }

function itemAge(item: BackgroundItem, view: SessionView): string {
  return ageText(item.firstSeenAt, view.now, isStale(view.background, view.now))
}

function framedRow(
  elements: PaneElements,
  item: BackgroundItem,
  index: number,
  view: SessionView,
  room: number,
): RenderElement {
  const { Box, Text } = elements
  const lead = index === 0 ? BACKGROUND_LEAD : ' '.repeat(BACKGROUND_LEAD.length)
  const kind = padToWidth(escaped(item.kind), KIND_COLUMNS)
  const age = itemAge(item, view).padStart(AGE_COLUMNS)
  const titleRoom = Math.max(room - displayWidth(lead) - displayWidth(kind) - 1 - AGE_COLUMNS, 0)
  return Box({
    key: `session-background:${String(index)}`,
    flexDirection: 'row',
    children: [
      Text({ dimColor: true, children: lead }),
      Text({ color: WAITING_COLOR, children: `${kind} ` }),
      Text({ children: padToWidth(fitted(escaped(item.title), titleRoom), titleRoom) }),
      Text({ dimColor: true, children: age }),
    ],
  })
}

function moreParts(count: number): string {
  return count > 0 ? ` +${String(count)} more` : ''
}

function framedBackground(
  elements: PaneElements,
  items: readonly BackgroundItem[],
  view: SessionView,
  look: BackgroundLook,
): RenderElement[] {
  const { Box, Text, Button } = elements
  const shown = items.slice(0, ROWS_IN_FRAME)
  const hidden = items.length - shown.length
  const hasButton = items.some((item) => item.hasButton)
  const tail =
    hasButton || hidden > 0
      ? [
          Box({
            key: 'session-background-more',
            flexDirection: 'row',
            paddingLeft: BACKGROUND_LEAD.length,
            children: [
              ...(hasButton
                ? [
                    Button({
                      key: 'session-background-tasks',
                      label: TASKS_LABEL,
                      onPress: look.open,
                    }),
                  ]
                : []),
              Text({ dimColor: true, children: moreParts(hidden) }),
            ],
          }),
        ]
      : []
  return [...shown.map((item, index) => framedRow(elements, item, index, view, look.room)), ...tail]
}

function flatBackground(
  elements: PaneElements,
  items: readonly BackgroundItem[],
  look: BackgroundLook,
): RenderElement[] {
  const { Box, Text, Button } = elements
  const [first] = items
  if (first === undefined) return []
  const more = moreParts(items.length - 1)
  const hasButton = items.some((item) => item.hasButton)
  const buttonWidth = hasButton ? 1 + displayWidth(OPEN_LABEL) : 0
  const kind = escaped(first.kind)
  const lead = `${BACKGROUND_LEAD}${kind} `
  const room = Math.max(
    look.room - look.indent - displayWidth(lead) - displayWidth(more) - buttonWidth,
    0,
  )
  return [
    Box({
      key: 'session-background:0',
      flexDirection: 'row',
      paddingLeft: look.indent,
      children: [
        Text({ dimColor: true, children: BACKGROUND_LEAD }),
        Text({ color: WAITING_COLOR, children: `${kind} ` }),
        Text({ children: fitted(escaped(first.title), room) }),
        Text({ dimColor: true, children: more }),
        ...(hasButton
          ? [
              Box({
                marginLeft: 1,
                flexShrink: 0,
                children: [
                  Button({
                    key: 'session-background-open',
                    label: OPEN_LABEL,
                    plain: true,
                    dimColor: true,
                    onPress: look.open,
                  }),
                ],
              }),
            ]
          : []),
      ],
    }),
  ]
}

export function backgroundLines(
  elements: PaneElements,
  view: SessionView,
  look: BackgroundLook,
): RenderElement[] {
  const { background } = view
  if (view.vitals.isTurnRunning) return []
  if (background.kind === 'noTurn') {
    return look.isFramed && background.isUnreported
      ? [
          elements.Box({
            key: 'session-background-none',
            children: [elements.Text({ dimColor: true, children: NOT_REPORTED })],
          }),
        ]
      : []
  }
  if (!isWaiting(background)) return []
  return look.isFramed
    ? framedBackground(elements, background.items, view, look)
    : flatBackground(elements, background.items, look)
}
