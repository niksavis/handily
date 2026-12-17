import type { RenderElement, RenderSurface } from 'claude-code'
import { elapsedText } from './activity'
import { type OwnFreeze, hotkeyLead, hotkeyProp, recommendedButton } from './for-you-view'
import { wrappedText } from './frame'
import { type Jump, isPressAgain, jumpText } from './jump'
import { MOVED_SIGN_SHORT, type RowGuard } from './moved'
import type { PaneElements } from './pane'
import type { RemoteVerb } from './remote'
import type { SharedBoard, SharedTask } from './shared'
import { escaped } from './tasks'
import { countText } from './band'
import { type RunningSession, type RunningState, lastListText } from './running'
import { type Attachable, type WaitingSession, attachCommand, waitingKey } from './waiting'
import type { Signal } from './signals'
import { displayWidth, fitted } from './width'

const TITLE = 'For you in other sessions'
const ROWS_AT_MOST = 160
const INDENT = '  '
const WAITS = 'waits'
const BUTTON_CHROME = 4

export type Row = { board: SharedBoard; task: SharedTask }

export const SENT_FOR_MS = 30_000
export const HELD_FOR_MS = 300_000
const NOT_SENT = 'not sent'

export type SharedHold = Row & {
  at: number
  own: OwnFreeze | undefined
  isPressed: boolean
  isSettled: boolean
  isFailed: boolean
}

export type Opened = { at: number; text: string }

export type WaitingPane = {
  sessions: readonly WaitingSession[]
  running: readonly RunningSession[]
  note: string | null
  claudeOldAt: number | undefined
  isInHerdr: boolean
  opened: ReadonlyMap<string, Opened>
  open: (session: Attachable, key: string, surface: RenderSurface) => void
}

export type SharedPane = {
  boards: readonly SharedBoard[]
  isCapped: boolean
  sentAt: ReadonlyMap<string, number>
  own: OwnFreeze | undefined
  holdOwn: () => void
  guard: RowGuard
  held: ReadonlyMap<string, SharedHold>
  hold: (holds: ReadonlyMap<string, SharedHold>) => void
  hotkeys: Map<string, string>
  waiting: WaitingPane
  send: (board: SharedBoard, task: SharedTask, verb: RemoteVerb, text: string | null) => void
  jumps: ReadonlyMap<string, Jump>
  jump: (board: SharedBoard, task: SharedTask) => void
}

export function sharedKey(board: SharedBoard, task: SharedTask): string {
  return `${board.id}:${String(task.id)}:${String(task.askedAt)}`
}

function hotkeyed(pane: SharedPane, rows: readonly Row[]): string[] {
  return [
    ...pane.waiting.sessions.filter((one) => one.isAttachable).map(waitingKey),
    ...rows
      .filter(({ task }) => !task.takesAnswer || task.recommended !== null)
      .map(({ board, task }) => sharedKey(board, task)),
  ]
}

export function keepHotkeys(
  keys: readonly string[],
  free: readonly string[],
  held: Map<string, string>,
): void {
  const kept = keys.flatMap((key) => {
    const hotkey = held.get(key)
    return hotkey !== undefined && free.includes(hotkey) ? [[key, hotkey] as const] : []
  })
  held.clear()
  for (const [key, hotkey] of kept) held.set(key, hotkey)
  const left = free.filter((hotkey) => !kept.some(([, taken]) => taken === hotkey))
  for (const key of keys.filter((one) => !held.has(one))) {
    const hotkey = left.shift()
    if (hotkey !== undefined) held.set(key, hotkey)
  }
}

function holdsOf(pane: SharedPane, now: number): ReadonlyMap<string, SharedHold> {
  return now - lastPress(pane) < HELD_FOR_MS ? pane.held : new Map()
}

function lastPress(pane: SharedPane): number {
  return Math.max(...[...pane.held.values()].map(({ at }) => at))
}

export function rowKey({ board, task }: Row): string {
  return `shared:${board.id}:${String(task.id)}`
}

type RowSign = { text: string; isInert: boolean }

function signOf(pane: SharedPane, row: Row, now: number): RowSign | undefined {
  const inert = (text: string) => ({ text, isInert: true })
  const key = sharedKey(row.board, row.task)
  const sent = pane.sentAt.get(key)
  if (sent !== undefined && now - sent < SENT_FOR_MS) return inert('sent')
  const held = holdsOf(pane, now).get(key)
  const isThere = openRows(pane.boards).some((one) => sharedKey(one.board, one.task) === key)
  if (held !== undefined && !isThere) {
    if (held.isFailed) return inert(NOT_SENT)
    return inert(held.isPressed ? 'answered' : 'closed')
  }
  if (held?.isPressed === true && !held.isSettled) return inert('received')
  if (pane.guard.isRefused(rowKey(row))) return { text: MOVED_SIGN_SHORT, isInert: false }
  return held?.isFailed === true ? { text: NOT_SENT, isInert: false } : undefined
}

export function ownInPlace(pane: SharedPane, now: number): OwnFreeze | undefined {
  if (now - lastPress(pane) >= SENT_FOR_MS) return undefined
  return [...pane.held.values()][0]?.own
}

function openRows(boards: readonly SharedBoard[]): Row[] {
  return boards.flatMap((board) => board.tasks.map((task) => ({ board, task })))
}

function rowsInPlace(pane: SharedPane, now: number): Row[] {
  const open = openRows(pane.boards)
  const holds = holdsOf(pane, now)
  const isNew = ({ board, task }: Row) => (holds.has(sharedKey(board, task)) ? 0 : 1)
  const keys = new Set(open.map(({ board, task }) => sharedKey(board, task)))
  const gone = [...holds].flatMap(([key, held]) => (keys.has(key) ? [] : [held]))
  return [...open, ...gone].sort(
    (a, b) =>
      isNew(a) - isNew(b) ||
      (b.task.askedAt ?? 0) - (a.task.askedAt ?? 0) ||
      a.board.id.localeCompare(b.board.id) ||
      a.task.id - b.task.id,
  )
}

export const OWN_BOARD_ID = 'this-session'

function sessionName(board: SharedBoard): string {
  return board.id === OWN_BOARD_ID ? 'this session' : escaped(board.name)
}

type Pressed = Pick<SharedHold, 'isPressed' | 'isSettled' | 'isFailed'>

const UNPRESSED: Pressed = { isPressed: false, isSettled: false, isFailed: false }

function holdRows(pane: SharedPane, now: number, pressed: ReadonlyMap<string, Pressed>): void {
  const own = ownInPlace(pane, now) ?? pane.own
  const before = holdsOf(pane, now)
  const rows = rowsInPlace(pane, now).map((row) => {
    const at = sharedKey(row.board, row.task)
    const kept = before.get(at) ?? UNPRESSED
    return [at, { ...kept, ...row, at: now, own, ...pressed.get(at) }] as const
  })
  pane.holdOwn()
  pane.hold(new Map(rows))
}

function jumpRows(
  elements: PaneElements,
  row: Row,
  pane: SharedPane,
  now: number,
): RenderElement[] {
  const { Box, Button, Text } = elements
  const { board, task } = row
  const name = sessionName(board)
  const key = sharedKey(board, task)
  const room = Math.max(elements.bodyColumns - INDENT.length, 1)
  const isOpen = openRows(pane.boards).some((one) => sharedKey(one.board, one.task) === key)
  const isAskedAgain = !isOpen && openRows(pane.boards).some((one) => rowKey(one) === rowKey(row))
  const jump = isAskedAgain ? undefined : pane.jumps.get(rowKey(row))
  const isShown = jump !== undefined && now - jump.at < SENT_FOR_MS
  const result = isShown
    ? wrappedText(jumpText(name, jump), room).map((line) => Text({ children: `${INDENT}${line}` }))
    : []
  if (!isOpen || (isShown && !isPressAgain(jump))) return result
  const hotkey = pane.hotkeys.get(key)
  const [word = ''] = (task.approval?.option ?? '').split(':')
  const fills = task.approval === null ? '' : `, fill ${escaped(word.trim())}`
  const label = `${hotkeyLead(hotkey)}open ${name}${fills}`
  return [
    ...result,
    Box({
      flexDirection: 'row',
      children: [
        Text({ children: INDENT }),
        Button({
          key: `shared-jump:${key}`,
          label: fitted(label, Math.max(room - BUTTON_CHROME, 1)),
          ...hotkeyProp(hotkey),
          onPress: () => {
            if (!pane.guard.take(rowKey(row))) return
            holdRows(pane, now, new Map())
            pane.jump(board, task)
          },
        }),
      ],
    }),
  ]
}

function answerRows(
  elements: PaneElements,
  { board, task }: Row,
  pane: SharedPane,
  name: string,
  now: number,
): RenderElement[] {
  const { Box, Input, Text } = elements
  const key = sharedKey(board, task)
  const isPressed = signOf(pane, { board, task }, now)?.isInert === true
  const Button: PaneElements['Button'] = (props) =>
    elements.Button(isPressed ? { ...props, dimColor: true } : props)
  const send = (verb: RemoteVerb, text: string | null) => {
    const at = rowKey({ board, task })
    if (isPressed || verb === 'answered') pane.guard.note(at)
    else if (!pane.guard.take(at)) return
    const old = holdsOf(pane, now).get(key)
    const isBusy = isPressed || (old?.isPressed === true && !old.isSettled)
    holdRows(pane, now, new Map(isBusy ? [] : [[key, { ...UNPRESSED, isPressed: true }]]))
    if (isBusy) return
    pane.send(board, task, verb, text)
  }
  const indented = (button: RenderElement) =>
    Box({ flexDirection: 'row', children: [Text({ children: INDENT }), button] })
  const here = (text: string) => [Text({ dimColor: true, children: `${INDENT}${text}` })]
  if (!task.takesAnswer) return jumpRows(elements, { board, task }, pane, now)
  switch (task.kind) {
    case 'do':
      return [
        indented(
          Button({
            key: `shared-done:${key}`,
            label: 'done',
            onPress: () => {
              send('done', null)
            },
          }),
        ),
      ]
    case 'decide':
      return task.options.map((option, index) =>
        indented(
          Button({
            key: `shared-pick:${key}:${String(index)}`,
            ...(index + 1 === task.recommended
              ? recommendedButton({ ...elements, Button }, pane.hotkeys.get(key), escaped(option))
              : { label: escaped(option) }),
            onPress: () => {
              send('chose', option)
            },
          }),
        ),
      )
    case 'answer':
      return Input
        ? [
            Input({
              key: `shared-answer:${key}`,
              placeholder: `Your answer to ${name}`,
              submitLabel: 'Send',
              onSubmit: (value) => {
                send('answered', value)
              },
            }),
          ]
        : here(`answer in the session ${name}`)
  }
}

function drawRow(elements: PaneElements, row: Row, pane: SharedPane, now: number): RenderElement {
  const { board, task } = row
  const { Box, Text } = elements
  const { mark, color } = elements.signals.waitsForYou
  const room = Math.max(elements.bodyColumns - INDENT.length, 1)
  const name = escaped(board.name)
  const age = task.askedAt === null ? '' : `  ${elapsedText(Math.max(now - task.askedAt, 0))}`
  const sign = signOf(pane, row, now)
  const tail = sign?.text ?? `${task.kind}${age}`
  const under = (text: string, isDim: boolean) =>
    wrappedText(text, room).map((line) => Text({ dimColor: isDim, children: `${INDENT}${line}` }))
  const isOwn = board.id === OWN_BOARD_ID
  const head = wrappedText(`${isOwn ? '' : 'session '}${sessionName(board)} asks`, room)
  const isTailBeside = displayWidth(`${head.at(-1) ?? ''}  ${tail}`) <= room
  return Box({
    key: rowKey(row),
    flexDirection: 'column',
    children: [
      ...head.map((line, index) =>
        Box({
          flexDirection: 'row',
          children: [
            Text({ color, children: index === 0 ? `${mark} ` : INDENT }),
            Text({ bold: true, children: line }),
            ...(isTailBeside && index === head.length - 1
              ? [Text({ dimColor: true, children: `  ${tail}` })]
              : []),
          ],
        }),
      ),
      ...(isTailBeside ? [] : under(tail, true)),
      ...under(escaped(task.title), false),
      ...(task.options.length === 0 || task.takesAnswer
        ? []
        : under(`options: ${task.options.map(escaped).join(' | ')}`, true)),
      ...(task.takesAnswer || task.approval === null
        ? []
        : under(`fills: ${escaped(task.approval.text)}`, true)),
      ...answerRows(elements, row, pane, name, now),
    ],
  })
}

export function drawMachineForYou(
  elements: PaneElements,
  shared: SharedPane,
  boards: readonly SharedBoard[],
  now: number,
  free: readonly string[],
  asks: readonly RenderElement[] = [],
): RenderElement[] {
  const { Box, Text } = elements
  const pane = { ...shared, boards }
  const rows = rowsInPlace(pane, now)
  const shown = rows.slice(0, ROWS_AT_MOST)
  keepHotkeys(hotkeyed(pane, shown), free, pane.hotkeys)
  const count = openRows(boards).length + asks.length
  if (rows.length + asks.length === 0) return []
  const { mark, color } = elements.signals.waitsForYou
  return [
    Box({
      key: 'for-you-head',
      flexDirection: 'row',
      children: [
        Text({ bold: true, children: 'For you' }),
        Text({ children: INDENT }),
        Text({ color, children: `${mark} ${String(count)} open` }),
      ],
    }),
    ...shown.map((row) => drawRow(elements, row, pane, now)),
    ...asks,
  ]
}

export type WaitingElements = Pick<
  PaneElements,
  'Box' | 'Button' | 'Text' | 'bodyColumns' | 'surface' | 'signals'
>

export function drawWaiting(
  elements: WaitingElements,
  session: WaitingSession,
  pane: SharedPane,
  now: number,
): RenderElement {
  const { Box, Button, Text } = elements
  const { mark, color } = elements.signals.waitsForYou
  const room = Math.max(elements.bodyColumns - INDENT.length, 1)
  const key = waitingKey(session)
  const name = session.name.trim() === '' ? session.tool : escaped(session.name)
  const age = session.since === null ? '?' : elapsedText(Math.max(now - session.since, 0))
  const opened = pane.waiting.opened.get(key)
  const hotkey = pane.hotkeys.get(key)
  const isHere = session.attachId !== undefined && elements.surface === 'terminal'
  const isOpened = isHere || pane.waiting.isInHerdr
  const label = isOpened ? `open ${name}` : `copy ${attachCommand(session)}`
  const dim = (text: string) => Text({ dimColor: true, children: `${INDENT}${text}` })
  const action = () => {
    if (!session.isAttachable)
      return dim(escaped(session.place ?? `answer in the session ${session.name || session.tool}`))
    if (opened !== undefined && now - opened.at < SENT_FOR_MS) return dim(opened.text)
    return Box({
      flexDirection: 'row',
      children: [
        Text({ children: INDENT }),
        Button({
          key,
          label: fitted(`${hotkeyLead(hotkey)}${label}`, Math.max(room - BUTTON_CHROME, 1)),
          ...hotkeyProp(hotkey),
          onPress: () => {
            pane.guard.note(`waiting:${key}`)
            pane.waiting.open(session, key, elements.surface)
          },
        }),
      ],
    })
  }
  const text = session.text === '' ? [] : wrappedText(escaped(session.text), room)
  return Box({
    key: `waiting:${key}`,
    flexDirection: 'column',
    children: [
      Box({
        flexDirection: 'row',
        children: [
          Text({ color, children: `${mark} ` }),
          Text({
            bold: true,
            children: fitted(name, Math.max(room - WAITS.length - age.length - 4, 1)),
          }),
          Text({ dimColor: true, children: `  ${WAITS}  ${age}` }),
        ],
      }),
      ...text.map((line) => Text({ children: `${INDENT}${line}` })),
      action(),
    ],
  })
}

export function otherOpenCount(pane: SharedPane): number {
  return pane.boards.reduce((sum, board) => sum + board.tasks.length, 0)
}

export function drawShared(
  elements: PaneElements,
  pane: SharedPane,
  now: number,
  free: readonly string[],
): RenderElement[] {
  const { Box, Text } = elements
  const rows = rowsInPlace(pane, now)
  const note =
    pane.waiting.note === null ? [] : [Text({ dimColor: true, children: pane.waiting.note })]
  const count = otherOpenCount(pane) + pane.waiting.sessions.length
  const shown = rows.slice(0, ROWS_AT_MOST)
  keepHotkeys(hotkeyed(pane, shown), free, pane.hotkeys)
  if (rows.length + pane.waiting.sessions.length === 0) return note
  const { mark, color } = elements.signals.waitsForYou
  const hidden = rows.length - shown.length
  return [
    Box({
      key: 'shared-head',
      flexDirection: 'row',
      children: [
        Text({ bold: true, children: TITLE }),
        Text({ children: INDENT }),
        Text({ color, children: `${mark} ${countText(count, pane.isCapped)} open` }),
      ],
    }),
    ...pane.waiting.sessions.map((session) => drawWaiting(elements, session, pane, now)),
    ...shown.map((row) => drawRow(elements, row, pane, now)),
    ...(hidden > 0
      ? [Text({ dimColor: true, children: `+${String(hidden)} more in other sessions` })]
      : []),
    ...note,
    Text({ dimColor: true, children: '─'.repeat(elements.bodyColumns) }),
  ]
}

const RUNNING_AT_MOST = 12
const RUNNING_LOOKS: Readonly<Record<RunningState, { signal: Signal; word: string }>> = {
  waiting: { signal: 'waitsForYou', word: 'needs you' },
  working: { signal: 'doing', word: 'working' },
  unknown: { signal: 'toDo', word: 'may wait' },
  idle: { signal: 'toDo', word: 'idle' },
}

function drawRunningRow(
  elements: PaneElements,
  session: RunningSession,
  pane: SharedPane,
  now: number,
): RenderElement {
  const { Box, Button, Text } = elements
  const { signal, word } = RUNNING_LOOKS[session.state]
  const { mark, color } = elements.signals[signal]
  const name = session.name.trim() === '' ? session.tool : escaped(session.name)
  const room = Math.max(elements.bodyColumns - INDENT.length, 1)
  const chrome = session.isAttachable ? BUTTON_CHROME : 0
  const label = fitted(name, Math.max(room - chrome - word.length - 2, 1))
  const opened = pane.waiting.opened.get(session.key)
  const isOpened = opened !== undefined && now - opened.at < SENT_FOR_MS
  const text = isOpened ? opened.text : escaped(session.text)
  const rest = text === '' ? `  ${word}` : `  ${word}  ${text}`
  return Box({
    key: `running:${session.key}`,
    flexDirection: 'row',
    children: [
      Text({ color, children: `${mark} ` }),
      session.isAttachable
        ? Button({
            key: session.key,
            label,
            onPress: () => {
              pane.waiting.open(session, session.key, elements.surface)
            },
          })
        : Text({ bold: true, children: label }),
      Text({
        dimColor: true,
        children: fitted(rest, Math.max(room - displayWidth(label) - chrome, 1)),
      }),
    ],
  })
}

export function drawRunning(
  elements: PaneElements,
  pane: SharedPane,
  now: number,
): RenderElement[] {
  const { Box, Text } = elements
  const { running, claudeOldAt } = pane.waiting
  const oldList =
    claudeOldAt === undefined
      ? []
      : [Text({ dimColor: true, children: lastListText(claudeOldAt, now) })]
  if (running.length === 0) return oldList
  const hidden = running.length - RUNNING_AT_MOST
  return [
    Box({
      key: 'running-head',
      flexDirection: 'row',
      children: [
        Text({ bold: true, children: 'Other sessions' }),
        Text({ dimColor: true, children: `${INDENT}${String(running.length)} open` }),
      ],
    }),
    ...running
      .slice(0, RUNNING_AT_MOST)
      .map((session) => drawRunningRow(elements, session, pane, now)),
    ...(hidden > 0 ? [Text({ dimColor: true, children: `+${String(hidden)} more sessions` })] : []),
    ...oldList,
  ]
}
