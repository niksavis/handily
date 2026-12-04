import type { RenderElement } from 'claude-code'
import { elapsedText } from './activity'
import { wrappedText } from './frame'
import type { PaneElements } from './pane'
import type { SharedBoard, SharedTask } from './shared'
import { escaped } from './tasks'
import { fitted } from './width'

const TITLE = 'For you in other sessions'
const ROWS_AT_MOST = 10
const INDENT = '  '

type Row = { board: SharedBoard; task: SharedTask }

function drawRow(elements: PaneElements, { board, task }: Row, now: number): RenderElement {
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
      ...(task.options.length === 0
        ? []
        : under(`options: ${task.options.map(escaped).join(' | ')}`, true)),
      ...under(`answer in the session ${name}`, true),
    ],
  })
}

export function drawShared(
  elements: PaneElements,
  boards: readonly SharedBoard[],
  now: number,
): RenderElement[] {
  const { Box, Text } = elements
  const rows = boards.flatMap((board) => board.tasks.map((task) => ({ board, task })))
  if (rows.length === 0) return []
  const { mark, color } = elements.signals.waitsForYou
  const hidden = rows.length - ROWS_AT_MOST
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
    ...rows.slice(0, ROWS_AT_MOST).map((row) => drawRow(elements, row, now)),
    ...(hidden > 0
      ? [Text({ dimColor: true, children: `+${String(hidden)} more in other sessions` })]
      : []),
    Text({ dimColor: true, children: '─'.repeat(elements.bodyColumns) }),
  ]
}
