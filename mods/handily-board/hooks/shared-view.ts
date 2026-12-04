import type { RenderElement } from 'claude-code'
import { elapsedText } from './activity'
import { recommendedButton } from './for-you-view'
import { wrappedText } from './frame'
import type { PaneElements } from './pane'
import type { RemoteVerb } from './remote'
import type { SharedBoard, SharedTask } from './shared'
import { escaped } from './tasks'
import { fitted } from './width'

const TITLE = 'For you in other sessions'
const ROWS_AT_MOST = 160
const INDENT = '  '

type Row = { board: SharedBoard; task: SharedTask }

export const SENT_FOR_MS = 30_000

export type SharedPane = {
  boards: readonly SharedBoard[]
  sentAt: ReadonlyMap<string, number>
  hotkeys: Map<string, string>
  send: (board: SharedBoard, task: SharedTask, verb: RemoteVerb, text: string | null) => void
}

export function sharedKey(board: SharedBoard, task: SharedTask): string {
  return `${board.id}:${String(task.id)}:${String(task.askedAt)}`
}

function keepHotkeys(rows: readonly Row[], free: readonly string[], held: Map<string, string>) {
  const keys = rows
    .filter(({ task }) => task.takesAnswer && task.recommended !== null)
    .map(({ board, task }) => sharedKey(board, task))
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

export function drawShared(
  elements: PaneElements,
  pane: SharedPane,
  now: number,
  free: readonly string[],
): RenderElement[] {
  const { Box, Text } = elements
  const rows = pane.boards.flatMap((board) => board.tasks.map((task) => ({ board, task })))
  if (rows.length === 0) return []
  const { mark, color } = elements.signals.waitsForYou
  const hidden = rows.length - ROWS_AT_MOST
  const shown = rows.slice(0, ROWS_AT_MOST)
  keepHotkeys(shown, free, pane.hotkeys)
  return [
    Box({
      key: 'shared-head',
      flexDirection: 'row',
      children: [
        Text({ bold: true, children: TITLE }),
        Text({ children: INDENT }),
        Text({ color, children: `${mark} ${String(rows.length)} open` }),
      ],
    }),
    ...shown.map((row) => drawRow(elements, row, pane, now)),
    ...(hidden > 0
      ? [Text({ dimColor: true, children: `+${String(hidden)} more in other sessions` })]
      : []),
    Text({ dimColor: true, children: '─'.repeat(elements.bodyColumns) }),
  ]
}
