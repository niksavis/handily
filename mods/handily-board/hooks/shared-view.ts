import type { RenderElement, RenderSurface } from 'claude-code'
import { elapsedText } from './activity'
import { hotkeyLead, hotkeyProp, recommendedButton } from './for-you-view'
import { wrappedText } from './frame'
import type { PaneElements } from './pane'
import type { RemoteVerb } from './remote'
import type { SharedBoard, SharedTask } from './shared'
import type { NeedsSession } from './steerly'
import { escaped } from './tasks'
import { attachCommand, canAttach, waitingKey } from './waiting'
import { fitted } from './width'

const TITLE = 'For you in other sessions'
const ROWS_AT_MOST = 160
const INDENT = '  '
const WAITS = 'waits'
const BUTTON_CHROME = 4

type Row = { board: SharedBoard; task: SharedTask }

export const SENT_FOR_MS = 30_000

export type Opened = { at: number; text: string }

export type WaitingPane = {
  sessions: readonly NeedsSession[]
  note: string | null
  isInHerdr: boolean
  opened: ReadonlyMap<string, Opened>
  open: (session: NeedsSession, surface: RenderSurface) => void
}

export type SharedPane = {
  boards: readonly SharedBoard[]
  sentAt: ReadonlyMap<string, number>
  hotkeys: Map<string, string>
  waiting: WaitingPane
  send: (board: SharedBoard, task: SharedTask, verb: RemoteVerb, text: string | null) => void
}

export function sharedKey(board: SharedBoard, task: SharedTask): string {
  return `${board.id}:${String(task.id)}:${String(task.askedAt)}`
}

function hotkeyed(pane: SharedPane, rows: readonly Row[]): string[] {
  return [
    ...pane.waiting.sessions.filter(canAttach).map(waitingKey),
    ...rows
      .filter(({ task }) => task.takesAnswer && task.recommended !== null)
      .map(({ board, task }) => sharedKey(board, task)),
  ]
}

function keepHotkeys(keys: readonly string[], free: readonly string[], held: Map<string, string>) {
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

function answerRows(
  elements: PaneElements,
  { board, task }: Row,
  pane: SharedPane,
  name: string,
  now: number,
): RenderElement[] {
  const { Box, Button, Input, Text } = elements
  const key = sharedKey(board, task)
  const sent = pane.sentAt.get(key)
  const indented = (button: RenderElement) =>
    Box({ flexDirection: 'row', children: [Text({ children: INDENT }), button] })
  const here = (text: string) => [Text({ dimColor: true, children: `${INDENT}${text}` })]
  if (sent !== undefined && now - sent < SENT_FOR_MS) return here(`sent, ${name} takes it now`)
  if (!task.takesAnswer) return here(`answer in the session ${name}`)
  switch (task.kind) {
    case 'do':
      return [
        indented(
          Button({
            key: `shared-done:${key}`,
            label: 'done',
            onPress: () => {
              pane.send(board, task, 'done', null)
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
              ? recommendedButton(elements, pane.hotkeys.get(key), escaped(option))
              : { label: escaped(option) }),
            onPress: () => {
              pane.send(board, task, 'chose', option)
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
                pane.send(board, task, 'answered', value)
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
  const under = (text: string, isDim: boolean) =>
    wrappedText(text, room).map((line) => Text({ dimColor: isDim, children: `${INDENT}${line}` }))
  return Box({
    key: `shared:${board.id}:${String(task.id)}`,
    flexDirection: 'column',
    children: [
      Box({
        flexDirection: 'row',
        children: [
          Text({ color, children: `${mark} ` }),
          Text({
            bold: true,
            children: fitted(name, Math.max(room - task.kind.length - age.length - 2, 1)),
          }),
          Text({ dimColor: true, children: `  ${task.kind}${age}` }),
        ],
      }),
      ...under(escaped(task.title), false),
      ...(task.options.length === 0 || task.takesAnswer
        ? []
        : under(`options: ${task.options.map(escaped).join(' | ')}`, true)),
      ...answerRows(elements, row, pane, name, now),
    ],
  })
}

function drawWaiting(
  elements: PaneElements,
  session: NeedsSession,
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
  const label = pane.waiting.isInHerdr ? `open ${name}` : `copy ${attachCommand(session)}`
  const dim = (text: string) => Text({ dimColor: true, children: `${INDENT}${text}` })
  const action = () => {
    if (!canAttach(session)) return dim(`answer in the session ${name}`)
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
            pane.waiting.open(session, elements.surface)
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

export function drawShared(
  elements: PaneElements,
  pane: SharedPane,
  now: number,
  free: readonly string[],
): RenderElement[] {
  const { Box, Text } = elements
  const rows = pane.boards.flatMap((board) => board.tasks.map((task) => ({ board, task })))
  const note =
    pane.waiting.note === null ? [] : [Text({ dimColor: true, children: pane.waiting.note })]
  const count = rows.length + pane.waiting.sessions.length
  if (count === 0) return note
  const { mark, color } = elements.signals.waitsForYou
  const hidden = rows.length - ROWS_AT_MOST
  const shown = rows.slice(0, ROWS_AT_MOST)
  keepHotkeys(hotkeyed(pane, shown), free, pane.hotkeys)
  return [
    Box({
      key: 'shared-head',
      flexDirection: 'row',
      children: [
        Text({ bold: true, children: TITLE }),
        Text({ children: INDENT }),
        Text({ color, children: `${mark} ${String(count)} open` }),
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
