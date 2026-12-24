import type {
  BoxProps,
  ButtonProps,
  ElementConstructor,
  InputProps,
  RenderElement,
  RenderSurface,
  TextProps,
  ThemeKey,
} from 'claude-code'
import type { BoardActivity, BoardChecks, BoardList, BoardTask, BoardToolSight } from '../types'
import { PLAN_REQUEST, callsText, elapsedText, planLag, runTime } from './activity'
import {
  type AgentsShown,
  NO_AGENTS,
  agentsShown,
  digitOf,
  drawAgents,
  shownNames,
} from './agent-rows'
import { type AgentRow, waitingCount } from './agents'
import type { PaneUi } from './board'
import type { ContextView } from './breakdown'
import { drawFamilies } from './checks'
import { type BoardLog, type LogFilter, drawLog } from './log'
import type { PaletteSetting } from './palette'
import { SESSION_DETAILS, drawSessionDetails, hasSessionDetails } from './details'
import {
  addItemsAsTasks,
  itemsAddedParts,
  type MoveDirection,
  STATUS_WORDS,
  type StatusWord,
  type TaskHost,
  personAdd,
  personClear,
  personMove,
  personRemove,
  personStatus,
  readList,
  statusOfWord,
  trackerView,
  type TrackerLine,
  type TrackerView,
} from './commands'
import { BAR_EMPTY, BAR_FILLED, barCells } from './bar'
import { PART_LEAD, fitParts } from './parts'
import { type PlanHost, addPlanAsTasks, dismissPlan, offeredPlan, tasksAfterPlan } from './plan'
import { drawPlanBlock } from './plan-view'
import {
  type ForYouReply,
  personAnswer,
  personDone,
  personPick,
  personReject,
  personReopen,
  personUndo,
  personUnneeded,
  approvalText,
  sendAnswer,
} from './for-you'
import { type ForYouView, drawForYou, freeHotkeys, freezeOwn, holdOwnRows } from './for-you-view'
import type { RemoteVerb } from './remote'
import type { SharedTask } from './shared'
import { type SharedPane, drawRunning, drawShared, otherOpenCount, ownInPlace } from './shared-view'
import type { ChatView } from './chat'
import { refusalText } from './machine'
import { closeWithPrompt } from './said'
import { type CopyMark, copyMarked, openMarked } from './marks'
import {
  type ShownFindings,
  dismissFinding,
  drawFindings,
  fileFinding,
  fixFinding,
} from './findings'
import {
  AGENTS_VIEW_FAILED,
  CHANGE_FAILED,
  COPY_FAILED,
  FILES_VIEW_FAILED,
  copiedTaskParts,
  copyParts,
  refusedParts,
} from './replies'
import { SIGNALS, type SignalLooks } from './signals'
import {
  doneCount,
  isAllDone,
  escaped,
  ownList,
  paneTaskText,
  taskMarkdown,
  priorityText,
  shownAuthor,
  statusLook,
  type WorkItem,
} from './tasks'
import type { ToastParts } from './toast'
import type { Vitals } from './vitals'
import type { Background } from './background'
import {
  TASKS_LOOK,
  SESSION_LOOK,
  type StyledPart,
  drawFrame,
  framedElements,
  isFramed,
  titlePart,
} from './frame'
import type { RequestFacts } from './request'
import {
  RESETS_FROM,
  type SessionView,
  drawSessionLines,
  backgroundLines,
  flatLines,
  framedLines,
  sessionIndent,
  sessionStateParts,
} from './session'
import { cutToWidth, displayWidth, fitted, padToWidth } from './width'
import { BOARD_PANE_KEYS, KEYS_HOTKEY, UNFOCUSED_KEYS } from './keys'
import type { TaskButtons } from './task-buttons'
import { type PaneFit, fitTree } from './fit'

const DONE_GROUP = 'group:done'
const OPEN_GROUP = 'group:open'
const OPEN_TASKS_SHOWN = 5
const ITEMS_GROUP = 'group:items'
const AUTHOR_COLOR: ThemeKey = 'suggestion'

export type KeyRow = {
  isFocused: boolean | undefined
  isShown: boolean
  toggle: () => void
}

export const BOARD_KEYS_KEY = 'board:keys'

export type PaneElements = {
  keyRow?: KeyRow
  Box: ElementConstructor<BoxProps>
  Text: ElementConstructor<TextProps>
  Button: ElementConstructor<ButtonProps>
  Input: ElementConstructor<InputProps> | undefined
  bodyColumns: number
  bodyRows?: number
  isInline: boolean
  canFrame: boolean
  surface: RenderSurface
  signals: SignalLooks
  palette: PaletteSetting
}

export type PaneWork = {
  now: number
  activity: BoardActivity
  agents: readonly AgentRow[]
  vitals: Vitals
  background: Background
  checks: BoardChecks
  request: RequestFacts
  hasTree: boolean
  context: ContextView
  log: BoardLog
  inView: string | undefined
}

export type TaskWork = PaneWork & { taskButtons: TaskButtons }

type Act = (work: () => Promise<ToastParts | undefined>) => void

function actor(ui: PaneUi): Act {
  return (work) => {
    work().then(
      (parts) => {
        if (parts !== undefined) ui.showToast(parts)
      },
      (error: unknown) => {
        ui.log(`handily-board: ${String(error)}`)
        ui.showToast(CHANGE_FAILED)
      },
    )
  }
}

export function agentsOpener(ui: PaneUi): () => void {
  return () => {
    ui.openAgents().then(
      () => undefined,
      (error: unknown) => {
        ui.log(`handily-board: the agents view did not open: ${String(error)}`)
        ui.showToast(AGENTS_VIEW_FAILED)
      },
    )
  }
}

function lineColor(tone: TrackerLine['tone']): 'error' | 'warning' | undefined {
  return tone === 'dim' ? undefined : tone
}

type TextStyle = Omit<TextProps, 'children'>

type Cell = { text: string; style: TextStyle }

type RowAction = {
  key: string
  label: string
  onPress: (press: { surface: RenderSurface }) => void
}

type RowOpening =
  | { kind: 'none' }
  | { kind: 'cut' }
  | { kind: 'details'; lines: readonly Cell[]; actions: readonly (readonly RowAction[])[] }

type PaneRow = {
  key: string
  cells: readonly Cell[]
  title: string
  titleStyle: TextStyle
  detail?: Cell
  aside?: Cell
  action?: RowAction
  opening: RowOpening
  openIndent?: number
}

export type RowLayout = {
  expanded: ReadonlySet<string>
  toggle: (rowKey: string, focusKey?: string) => void
  toggleAmong: (rowKey: string, among: readonly string[]) => void
}

const MORE_LABEL = '\u2026'
const BUTTON_CHROME = 4
const BUTTON_GAP = 1
const DETAIL_SHARE_OF_ROOM = 0.5
const DETAIL_COLUMNS_AT_LEAST = 2
const TRACKER_BUTTON_GAP = 2
const TASK_NUMBER_CELLS = 2
const FRAMED_DETAIL_INDENT = 2

function actionWidth(action: RowAction | undefined): number {
  return action === undefined ? 0 : BUTTON_GAP + displayWidth(action.label) + BUTTON_CHROME
}

function asideWidth(aside: Cell | undefined): number {
  return aside === undefined ? 0 : BUTTON_GAP + displayWidth(aside.text)
}

function detailRoom(detail: Cell | undefined, free: number): number {
  if (detail === undefined) return 0
  const room = Math.min(displayWidth(detail.text), Math.floor(free * DETAIL_SHARE_OF_ROOM))
  return room < DETAIL_COLUMNS_AT_LEAST ? 0 : room
}

function column(texts: readonly string[]): number {
  return Math.max(0, ...texts.map(displayWidth)) + 1
}

function callText(sight: BoardToolSight): string {
  const tool = escaped(sight.tool)
  return sight.target === null ? tool : `${tool} ${escaped(sight.target)}`
}

function drawTitle(
  elements: PaneElements,
  row: PaneRow,
  shown: string,
  isCut: boolean,
  layout: RowLayout,
): RenderElement[] {
  const { Text, Button } = elements
  const title = Text({ ...row.titleStyle, wrap: 'truncate-end', children: shown })
  const toggle = () => {
    layout.toggle(row.key)
  }
  switch (row.opening.kind) {
    case 'none':
      return [isCut ? Text({ ...row.titleStyle, children: `${shown}${MORE_LABEL}` }) : title]
    case 'cut':
      return isCut
        ? [
            title,
            Button({ key: `more:${row.key}`, label: MORE_LABEL, plain: true, onPress: toggle }),
          ]
        : [title]
    case 'details':
      return [
        Button({
          key: `open:${row.key}`,
          plain: true,
          onPress: toggle,
          children: [title, isCut ? Text({ ...row.titleStyle, children: MORE_LABEL }) : null],
        }),
      ]
  }
}

function drawOpened(
  elements: PaneElements,
  row: PaneRow,
  isCut: boolean,
  leadWidth: number,
): RenderElement | null {
  const { Box, Text } = elements
  const { opening } = row
  if (opening.kind === 'none' || (opening.kind === 'cut' && !isCut)) return null
  const lines = opening.kind === 'details' ? opening.lines : []
  const actions = opening.kind === 'details' ? opening.actions : []
  return Box({
    key: `full:${row.key}`,
    flexDirection: 'column',
    paddingLeft: leadWidth,
    children: [
      isCut ? Text({ ...row.titleStyle, children: row.title }) : null,
      ...lines.map((line) => Text({ ...line.style, children: line.text })),
      ...actions
        .filter((line) => line.length > 0)
        .map((line, index) => drawActions(elements, `${String(index)}:${row.key}`, line)),
    ],
  })
}

function drawActions(
  elements: PaneElements,
  rowKey: string,
  actions: readonly RowAction[],
): RenderElement {
  const { Box, Button } = elements
  return Box({
    key: `actions:${rowKey}`,
    flexDirection: 'row',
    children: actions.map((action, index) =>
      Box({
        flexShrink: 0,
        marginLeft: index === 0 ? 0 : BUTTON_GAP,
        children: [Button({ key: action.key, label: action.label, onPress: action.onPress })],
      }),
    ),
  })
}

function drawRow(
  elements: PaneElements,
  row: PaneRow,
  layout: RowLayout,
  under: RenderElement | null = null,
): RenderElement {
  const { Box, Text, Button } = elements
  const leadWidth = cellsWidth(row.cells)
  const free = Math.max(
    elements.bodyColumns - leadWidth - asideWidth(row.aside) - actionWidth(row.action),
    0,
  )
  const detailColumns = detailRoom(row.detail, free)
  const room = detailColumns === 0 ? free : Math.max(free - detailColumns - BUTTON_GAP, 0)
  const isCut = displayWidth(row.title) > room
  const shown = isCut ? cutToWidth(row.title, room - displayWidth(MORE_LABEL)) : row.title
  const line = Box({
    key: `row:${row.key}`,
    flexDirection: 'row',
    children: [
      ...row.cells.map((cell) =>
        Box({
          width: displayWidth(cell.text),
          flexShrink: 0,
          children: [Text({ ...cell.style, children: cell.text })],
        }),
      ),
      Box({
        flexDirection: 'row',
        flexGrow: 1,
        flexShrink: 1,
        children: drawTitle(elements, row, shown, isCut, layout),
      }),
      row.detail && detailColumns > 0
        ? Box({
            flexShrink: 0,
            marginLeft: BUTTON_GAP,
            children: [
              Text({ ...row.detail.style, children: fitted(row.detail.text, detailColumns) }),
            ],
          })
        : null,
      row.aside
        ? Box({
            flexShrink: 0,
            marginLeft: BUTTON_GAP,
            children: [Text({ ...row.aside.style, children: row.aside.text })],
          })
        : null,
      row.action
        ? Box({
            flexShrink: 0,
            marginLeft: BUTTON_GAP,
            children: [
              Button({
                key: row.action.key,
                label: row.action.label,
                onPress: row.action.onPress,
              }),
            ],
          })
        : null,
    ],
  })
  const openIndent = row.openIndent ?? leadWidth
  const opened = layout.expanded.has(row.key) ? drawOpened(elements, row, isCut, openIndent) : null
  if (opened === null && under === null) return line
  return Box({ flexDirection: 'column', children: [line, under, opened] })
}

function toggled(keys: readonly string[], rowKey: string, among: readonly string[]): string[] {
  const others = keys.filter((key) => key === rowKey || !among.includes(key))
  return others.includes(rowKey) ? others.filter((key) => key !== rowKey) : [...others, rowKey]
}

function rowLayout(
  host: TaskHost,
  expanded: readonly string[],
  act: Act,
  focus: (key: string) => Promise<void>,
): RowLayout {
  const edit = (rowKey: string, among: readonly string[], focusKey?: string) => {
    act(async () => {
      await host.editExpanded((keys) => toggled(keys, rowKey, among))
      if (focusKey !== undefined) await focus(focusKey)
      return undefined
    })
  }
  return {
    expanded: new Set(expanded),
    toggle: (rowKey, focusKey) => {
      edit(rowKey, [], focusKey)
    },
    toggleAmong: (rowKey, among) => {
      edit(rowKey, among)
    },
  }
}

function toolsSince(activity: BoardActivity, task: BoardTask): number | undefined {
  const clock = activity.clocks[String(task.id)]
  if (clock === undefined) return undefined
  return (clock.endCalls ?? activity.calls) - clock.startCalls
}

function clockLine(task: BoardTask, work: PaneWork): string {
  const clock = work.activity.clocks[String(task.id)]
  if (clock === undefined) {
    if (task.status === 'pending') return 'not started yet'
    if (task.status === 'completed') return 'done; never seen in progress'
    return 'in progress; its start was not seen'
  }
  const tools = `${callsText(toolsSince(work.activity, task) ?? 0)} in all`
  if (clock.endedAt === null) {
    return `started ${elapsedText(work.now - clock.startedAt)} ago · ${tools}`
  }
  return `took ${elapsedText(clock.endedAt - clock.startedAt)} · ${tools}`
}

function runningAside(task: BoardTask, work: PaneWork): Cell | undefined {
  const clock = work.activity.clocks[String(task.id)]
  if (task.status !== 'in_progress' || clock === undefined) return undefined
  const { text, isStalled } = runTime(clock, work.now)
  const style: TextStyle = isStalled ? { color: 'warning' } : { dimColor: true }
  return { text, style }
}

function taskCells(task: BoardTask, numberWidth: number, signals: SignalLooks): Cell[] {
  const isDone = task.status === 'completed'
  const isActive = task.status === 'in_progress'
  const { mark, color } = statusLook(task.status, signals)
  const author = shownAuthor(task.by)
  return [
    { text: `${mark} `, style: { color } },
    { text: padToWidth(String(task.id), numberWidth), style: { dimColor: isDone, bold: isActive } },
    ...(author === undefined ? [] : [{ text: `${author} `, style: { color: AUTHOR_COLOR } }]),
  ]
}

function cellsWidth(cells: readonly Cell[]): number {
  return cells.reduce((sum, cell) => sum + displayWidth(cell.text), 0)
}

type TaskUi = Pick<PaneUi, 'focus' | 'openFiles' | 'log' | 'showToast' | 'copy'>

function moveKey(direction: MoveDirection, id: number, place: number): string {
  return `${direction}:${String(id)}:${String(place)}`
}

function taskRow(
  host: TaskHost,
  task: BoardTask,
  cells: Cell[],
  work: TaskWork,
  act: Act,
  taskUi: TaskUi,
  place: number,
  detail: Cell | undefined,
): PaneRow {
  const isDone = task.status === 'completed'
  const isActive = task.status === 'in_progress'
  const id = String(task.id)
  const isRowRemovable = work.taskButtons === 'row'
  const aside = runningAside(task, work)
  const removal: RowAction = {
    key: `rm:${id}`,
    label: 'rm',
    onPress: () => {
      act(async () => (await personRemove(host, id)).toastParts)
    },
  }
  const move = (direction: MoveDirection): RowAction => ({
    key: moveKey(direction, task.id, place),
    label: direction,
    onPress: () => {
      act(async () => {
        const reply = await personMove(host, task.id, direction)
        const moved = (await readList(host)).tasks.findIndex((one) => one.id === task.id)
        if (moved !== -1 && moved !== place) await taskUi.focus(moveKey(direction, task.id, moved))
        return reply.toastParts
      })
    },
  })
  const mark = (word: StatusWord): RowAction => ({
    key: `${word}:${id}`,
    label: word,
    onPress: () => {
      act(async () => (await personStatus(host, id, word)).toastParts)
    },
  })
  const marks = STATUS_WORDS.filter((word) => statusOfWord(word) !== task.status).map(mark)
  const files: RowAction = {
    key: `files:${id}`,
    label: 'files',
    onPress: () => {
      taskUi.openFiles(task.id).then(
        () => undefined,
        (error: unknown) => {
          taskUi.log(`handily-board: the files tab did not open: ${String(error)}`)
          taskUi.showToast(FILES_VIEW_FAILED)
        },
      )
    },
  }
  const copy: RowAction = {
    key: `copy:${id}`,
    label: 'copy',
    onPress: (press) => {
      taskUi.copy(taskMarkdown(task, clockLine(task, work)), press.surface).then(
        (copied) => {
          taskUi.showToast(copiedTaskParts(copied, task.id))
        },
        (error: unknown) => {
          taskUi.log(`handily-board: the task was not copied: ${String(error)}`)
          taskUi.showToast(COPY_FAILED)
        },
      )
    },
  }
  return {
    key: `task:${id}`,
    cells,
    openIndent: cellsWidth(cells.slice(0, TASK_NUMBER_CELLS)),
    title: paneTaskText(task),
    titleStyle: { dimColor: isDone, bold: isActive },
    ...(detail ? { detail } : {}),
    ...(aside ? { aside } : {}),
    ...(isRowRemovable ? { action: removal } : {}),
    opening: {
      kind: 'details',
      lines: [{ text: clockLine(task, work), style: { dimColor: true } }],
      actions: [
        marks,
        isActive ? [] : [move('up'), move('down')],
        [copy, ...(work.hasTree ? [files] : []), ...(isRowRemovable ? [] : [removal])],
      ],
    },
  }
}

function lastCallText(work: PaneWork): string {
  const { last } = work.activity
  return last === null ? '\u25b8 no tool call yet' : `\u25b8 ${callText(last)}`
}

function inlineCallDetail(task: BoardTask, work: PaneWork): Cell {
  const since = toolsSince(work.activity, task)
  const calls = since === undefined ? '' : ` · ${callsText(since)}`
  return { text: `${lastCallText(work)}${calls}`, style: { dimColor: true } }
}

function lastCallRow(task: BoardTask, indent: number, work: PaneWork): PaneRow {
  const { activity } = work
  const since = toolsSince(activity, task)
  const title = lastCallText(work)
  return {
    key: `work:${String(task.id)}`,
    cells: [{ text: ' '.repeat(indent), style: {} }],
    title,
    titleStyle: { dimColor: true },
    ...(since === undefined
      ? {}
      : { aside: { text: callsText(since), style: { dimColor: true } } }),
    opening: { kind: 'none' },
  }
}

function warningText(lag: number, hasList: boolean): string {
  const calls = `${String(lag)} tool calls`
  return hasList ? `No plan update for ${calls}.` : `No plan from Claude for ${calls}.`
}

function drawPlanWarning(
  elements: PaneElements,
  ui: PaneUi,
  work: PaneWork,
  hasList: boolean,
  act: Act,
): RenderElement[] {
  const { Box, Text, Button } = elements
  const lag = planLag(work.activity)
  if (lag === undefined) return []
  const ask = () => {
    act(async () => {
      const filled = await ui.fillPrompt(PLAN_REQUEST)
      if (filled.isFilled) return undefined
      return refusedParts(
        'Plan request not sent',
        filled.refusal ?? 'the prompt box did not take it',
        'ask Claude for a plan in your prompt',
      )
    })
  }
  return [
    Box({
      key: 'plan-warning',
      children: [
        Text({
          color: 'warning',
          children: fitted(warningText(lag, hasList), elements.bodyColumns),
        }),
      ],
    }),
    Button({ key: 'ask-plan', label: 'Ask Claude for a plan', onPress: ask }),
  ]
}

function openTasksShown(
  pending: readonly BoardTask[],
  layout: RowLayout,
): { shown: readonly BoardTask[]; rest: number } {
  const rest = pending.length - OPEN_TASKS_SHOWN
  if (rest <= 1) return { shown: pending, rest: 0 }
  if (layout.expanded.has(OPEN_GROUP)) return { shown: pending, rest }
  const shown = pending.filter(
    (task, index) => index < OPEN_TASKS_SHOWN || layout.expanded.has(`task:${String(task.id)}`),
  )
  return { shown, rest: pending.length - shown.length }
}

function drawTasks(
  elements: PaneElements,
  host: TaskHost,
  list: BoardList,
  work: TaskWork,
  act: Act,
  layout: RowLayout,
  taskUi: TaskUi,
): RenderElement[] {
  const { Button } = elements
  const running = list.tasks.filter((task) => task.status === 'in_progress')
  const pending = list.tasks.filter((task) => task.status === 'pending')
  const done = list.tasks.filter((task) => task.status === 'completed')
  const isDoneShown = layout.expanded.has(DONE_GROUP)
  const numberWidth = column(list.tasks.map((task) => String(task.id)))
  const rowOf = (task: BoardTask, detail?: Cell) =>
    taskRow(
      host,
      task,
      taskCells(task, numberWidth, elements.signals),
      work,
      act,
      taskUi,
      list.tasks.indexOf(task),
      detail,
    )
  const draw = (task: BoardTask) => drawRow(elements, rowOf(task), layout)
  const first = running[0]
  const doneCountText = String(done.length)
  const open = openTasksShown(pending, layout)
  const isAllOpen = layout.expanded.has(OPEN_GROUP)
  const drawFirst = (task: BoardTask) => {
    if (elements.isInline)
      return drawRow(elements, rowOf(task, inlineCallDetail(task, work)), layout)
    const indent = cellsWidth(taskCells(task, numberWidth, elements.signals))
    const lastCall = drawRow(elements, lastCallRow(task, indent, work), layout)
    return drawRow(elements, rowOf(task), layout, lastCall)
  }
  return [
    running.length === 0 ? nowRow(elements, work, layout) : null,
    ...running.map((task) => (task === first ? drawFirst(task) : draw(task))),
    ...open.shown.map(draw),
    open.rest > 0
      ? Button({
          key: isAllOpen ? 'fewer-open' : 'more-open',
          label: isAllOpen
            ? `show first ${String(OPEN_TASKS_SHOWN)}`
            : `+${String(open.rest)} more`,
          onPress: () => {
            layout.toggle(OPEN_GROUP, isAllOpen ? 'more-open' : 'fewer-open')
          },
        })
      : null,
    done.length > 0
      ? Button({
          key: 'done',
          label: isDoneShown ? `hide ${doneCountText} done` : `+${doneCountText} done`,
          onPress: () => {
            layout.toggle(DONE_GROUP)
          },
        })
      : null,
    ...(isDoneShown ? done.map(draw) : []),
    isDoneShown && done.length > 0
      ? Button({
          key: 'clear-done',
          label: 'clear done',
          onPress: () => {
            act(async () => (await personClear(host)).toastParts)
          },
        })
      : null,
  ].filter((element) => element !== null)
}

function nowRow(elements: PaneElements, work: PaneWork, layout: RowLayout): RenderElement | null {
  const { activity } = work
  if (activity.last === null || activity.firstAt === null) return null
  const spent = elapsedText(work.now - activity.firstAt)
  return drawRow(
    elements,
    {
      key: 'now',
      cells: [
        { text: `${elements.signals.doing.mark} `, style: { color: elements.signals.doing.color } },
        { text: 'Now  ', style: { bold: true } },
      ],
      title: callText(activity.last),
      titleStyle: { dimColor: true },
      aside: { text: `${callsText(activity.calls)} · ${spent}`, style: { dimColor: true } },
      opening: { kind: 'none' },
    },
    layout,
  )
}

function drawNow(elements: PaneElements, work: PaneWork, layout: RowLayout): RenderElement[] {
  const { Box, Text } = elements
  const { activity } = work
  const now = nowRow(elements, work, layout)
  if (now === null) return []
  const counts = activity.perTool
    .map((count) => `${escaped(count.tool)} ${String(count.calls)}`)
    .join(' · ')
  const indent = displayWidth(`${elements.signals.doing.mark} `)
  return [
    now,
    Box({
      key: 'tool-counts',
      paddingLeft: indent,
      children: [Text({ dimColor: true, children: fitted(counts, elements.bodyColumns - indent) })],
    }),
  ]
}

function drawTracker(
  elements: PaneElements,
  host: TaskHost,
  view: TrackerView,
  act: Act,
  layout: RowLayout,
  shownAtMost: number,
): RenderElement[] {
  const { Box, Text, Button } = elements
  if (view.kind === 'lines') {
    return view.lines.map((line) =>
      Text({ color: lineColor(line.tone), dimColor: line.tone === 'dim', children: line.text }),
    )
  }
  if (view.items.length === 0) {
    return [Text({ dimColor: true, children: `Open in tracker: ${view.label} · no open items` })]
  }
  const addItems = (items: readonly WorkItem[]) => {
    act(async () => itemsAddedParts(await addItemsAsTasks(host, items)))
  }
  const openCount = String(view.items.length)
  const isAllShown = layout.expanded.has(ITEMS_GROUP)
  const items = isAllShown ? view.items : view.items.slice(0, shownAtMost)
  const count = String(items.length)
  const priorityWidth = column(items.map(priorityText))
  const idWidth = column(items.map((item) => escaped(item.id)))
  const rows = items.map((item) =>
    drawRow(
      elements,
      {
        key: `item:${item.id}`,
        cells: [
          { text: padToWidth(priorityText(item), priorityWidth), style: { dimColor: true } },
          { text: padToWidth(escaped(item.id), idWidth), style: {} },
        ],
        title: escaped(item.title),
        titleStyle: {},
        action: {
          key: `add:${item.id}`,
          label: 'add',
          onPress: () => {
            addItems([item])
          },
        },
        opening: { kind: 'cut' },
      },
      layout,
    ),
  )
  const isFolding = view.items.length > shownAtMost
  const foldLabel = isAllShown ? `first ${String(shownAtMost)}` : `all ${openCount} open`
  const addLabel = items.length === 1 ? 'Add 1 as a task' : `Add ${count} as tasks`
  const labels = isFolding ? [foldLabel, addLabel] : [addLabel]
  const buttonsWidth =
    labels.reduce((sum, label) => sum + displayWidth(label) + BUTTON_CHROME, 0) +
    (labels.length - 1) * TRACKER_BUTTON_GAP
  const isOneRow = buttonsWidth <= elements.bodyColumns
  const buttons = [
    isFolding
      ? Button({
          key: isAllShown ? 'first-items' : 'all-items',
          label: foldLabel,
          onPress: () => {
            layout.toggle(ITEMS_GROUP, isAllShown ? 'all-items' : 'first-items')
          },
        })
      : null,
    Button({
      key: 'add-all',
      label: addLabel,
      onPress: () => {
        addItems(items)
      },
    }),
  ].filter((button) => button !== null)
  return [
    Text({ dimColor: true, children: `Open in tracker: ${view.label} · ${openCount} open` }),
    ...rows,
    Box({
      key: 'item-actions',
      flexDirection: isOneRow ? 'row' : 'column',
      children: buttons.map((button, index) =>
        Box({
          flexShrink: 0,
          marginLeft: isOneRow && index > 0 ? TRACKER_BUTTON_GAP : 0,
          children: [button],
        }),
      ),
    }),
  ]
}

function drawKeyRow(elements: PaneElements): RenderElement[] {
  const { keyRow, Text, Button, bodyColumns } = elements
  if (keyRow === undefined) return []
  if (keyRow.isFocused === false) {
    return [Text({ dimColor: true, children: fitted(UNFOCUSED_KEYS, bodyColumns) })]
  }
  const list = keyRow.isShown
    ? [
        Text({ bold: true, children: fitted('Keys', bodyColumns) }),
        ...BOARD_PANE_KEYS.map(([key, effect]) =>
          Text({ dimColor: true, children: fitted(`${key}: ${effect}`, bodyColumns) }),
        ),
      ]
    : []
  return [
    ...list,
    Button({
      key: BOARD_KEYS_KEY,
      label: 'keys',
      hotkey: KEYS_HOTKEY,
      plain: true,
      dimColor: true,
      onPress: keyRow.toggle,
    }),
  ]
}

function drawFooter(
  elements: PaneElements,
  host: TaskHost,
  act: Act,
  shown: { taskButtons: TaskButtons; hasList: boolean },
): RenderElement[] {
  const { Text, Input } = elements
  if (shown.taskButtons === 'opened') {
    if (shown.hasList) return []
    return [
      Text({ children: ' ' }),
      Text({ dimColor: true, children: 'New task: ask in the chat' }),
    ]
  }
  const field = Input
    ? Input({
        key: 'add',
        placeholder: 'Add a task',
        submitLabel: 'Add',
        onSubmit: (value) => {
          act(async () => (await personAdd(host, value.trim())).toastParts)
        },
      })
    : Text({ dimColor: true, children: 'Add tasks with /board add <text>.' })
  return [Text({ children: ' ' }), field]
}

function drawSession(
  elements: PaneElements,
  work: PaneWork,
  layout: RowLayout,
  count: () => void,
  openTasks: () => void,
): RenderElement[] {
  const isFramedHere = isFramed(elements)
  const inner = isFramedHere ? framedElements(elements) : elements
  const details = {
    vitals: work.vitals,
    checks: work.checks,
    names: shownNames(work.agents),
    now: work.now,
    context: work.context,
    count,
  }
  const isOpenable = hasSessionDetails(details)
  const isOpen = layout.expanded.has(SESSION_DETAILS)
  const view: SessionView = {
    vitals: work.vitals,
    background: work.background,
    waits: waitingCount(work.agents),
    checks: work.checks,
    request: work.request,
    now: work.now,
    signals: elements.signals,
    palette: elements.palette,
    hasResets: elements.bodyColumns >= RESETS_FROM,
  }
  const lines = isFramedHere
    ? framedLines(view, inner.bodyColumns)
    : flatLines(view, elements.bodyColumns, elements.isInline)
  const drawn = drawSessionLines(inner, {
    lines,
    hasTitle: !isFramedHere,
    indent: isFramedHere ? 0 : sessionIndent(elements.isInline),
    open: isOpenable
      ? () => {
          layout.toggle(SESSION_DETAILS)
          if (!isOpen) count()
        }
      : undefined,
    details:
      isOpenable && isOpen
        ? drawSessionDetails(
            inner,
            details,
            layout,
            isFramedHere ? FRAMED_DETAIL_INDENT : undefined,
          )
        : null,
    after: drawFamilies(inner, work.checks, details.names, layout, lineRoom(inner, isFramedHere)),
    background: backgroundLines(inner, view, {
      isFramed: isFramedHere,
      room: inner.bodyColumns,
      indent: isFramedHere ? 0 : sessionIndent(elements.isInline),
      open: openTasks,
    }),
  })
  if (!isFramedHere) return drawn
  const title = [titlePart(SESSION_LOOK, elements.palette)]
  return [drawFrame(elements, 'session', SESSION_LOOK, title, drawn, sessionStateParts(view))]
}

function lineRoom(elements: PaneElements, isFramedHere: boolean): number {
  return elements.bodyColumns - (isFramedHere ? 0 : sessionIndent(elements.isInline))
}

type HeaderPart = StyledPart

function dimPart(text: string): HeaderPart {
  return { text, dimColor: true }
}

function finishTime(activity: BoardActivity): string | undefined {
  const { doneAt } = activity
  const starts = Object.values(activity.clocks).flatMap((clock) =>
    clock === undefined ? [] : [clock.startedAt],
  )
  const start = activity.firstAt ?? (starts.length === 0 ? undefined : Math.min(...starts))
  if (start === undefined || doneAt === undefined || doneAt === null) return undefined
  return elapsedText(doneAt - start)
}

function finishParts(total: number, activity: BoardActivity, signals: SignalLooks): HeaderPart[] {
  const { mark, color } = signals.done
  const spent = finishTime(activity)
  return [
    { text: `${mark} all ${String(total)} done`, color },
    ...(spent === undefined ? [] : [dimPart(`${PART_LEAD}${spent}`)]),
  ]
}

function countParts(doing: number, toDo: number, signals: SignalLooks): HeaderPart[] {
  const counts = [
    { text: `${signals.doing.mark}${String(doing)}`, color: signals.doing.color, count: doing },
    { text: `${signals.toDo.mark}${String(toDo)}`, color: signals.toDo.color, count: toDo },
  ].filter((part) => part.count > 0)
  return counts.flatMap(({ text, color }, index) => [
    dimPart(index === 0 ? PART_LEAD : ' '),
    { text, color },
  ])
}

function summaryParts(list: BoardList, work: PaneWork, signals: SignalLooks): HeaderPart[] {
  const { activity } = work
  const total = list.tasks.length
  if (total === 0) {
    return [dimPart(activity.calls > 0 ? 'none kept by Claude' : 'none in this session yet')]
  }
  const done = doneCount(list)
  if (isAllDone(list)) return finishParts(total, activity, signals)
  const doing = list.tasks.filter((task) => task.status === 'in_progress').length
  const cells = barCells(done, doing, total)
  return [
    { text: BAR_FILLED.repeat(cells.done), color: SIGNALS.done.color },
    { text: BAR_FILLED.repeat(cells.doing), color: SIGNALS.doing.color },
    dimPart(BAR_EMPTY.repeat(cells.toDo)),
    dimPart(` ${String(done)}/${String(total)}`),
    ...countParts(doing, total - done - doing, signals),
    ...(activity.firstAt === null
      ? []
      : [dimPart(`${PART_LEAD}${elapsedText(work.now - activity.firstAt)}`)]),
  ].filter((part) => part.text !== '')
}

function headerParts(list: BoardList, work: PaneWork, elements: PaneElements): HeaderPart[] {
  const { signals, palette } = elements
  return [titlePart(TASKS_LOOK, palette), dimPart('  '), ...summaryParts(list, work, signals)]
}

function drawHeader(elements: PaneElements, list: BoardList, work: PaneWork): RenderElement {
  const { Box, Text } = elements
  const parts = headerParts(list, work, elements)
  return Box({
    key: 'tasks-header',
    flexDirection: 'row',
    children: fitParts(parts, elements.bodyColumns).map(({ text, ...style }) =>
      Text({ ...style, children: text }),
    ),
  })
}

async function drawPlan(
  elements: PaneElements,
  host: TaskHost,
  plans: PlanHost,
  list: BoardList,
  act: Act,
): Promise<RenderElement[]> {
  const plan = await offeredPlan(plans)
  if (plan === undefined) return []
  return drawPlanBlock(elements, plan, tasksAfterPlan(plan, list), {
    add: () => {
      act(async () => (await addPlanAsTasks(plans, host, plan.id)).toastParts)
    },
    dismiss: () => {
      act(async () => {
        await dismissPlan(plans, plan.id)
        return undefined
      })
    },
  })
}

export function ownAnswer(
  host: TaskHost,
  ui: PaneUi,
  list: BoardList,
): (task: SharedTask, verb: RemoteVerb, text: string | null) => void {
  const press = forYouPress(host, ui, actor(ui), { chat: ui.chat(), list })
  return (task, verb, text) => {
    switch (verb) {
      case 'done':
        press.done(task.id)
        return
      case 'answered':
        press.answer(task.id, text ?? '')
        return
      case 'chose':
        press.pick(task.id, task.options.indexOf(text ?? '') + 1)
    }
  }
}

function forYouPress(
  host: TaskHost,
  ui: PaneUi,
  act: Act,
  { chat, list }: { chat: ChatView; list: BoardList },
) {
  const sender = { submit: ui.submitPrompt, fill: ui.fillPrompt }
  const settle = (
    id: number,
    run: (pressedAt: number) => Promise<ForYouReply>,
    isSentNow = false,
  ) => {
    act(async () => {
      let isFailed = true
      try {
        const pressedAt = await ui.now()
        if (isSentNow) await ui.drawn()
        const reply = await run(pressedAt)
        ui.noteRow(id, reply.rowNote)
        isFailed = reply.rowNote !== undefined
        if (reply.rowNote === undefined) {
          await host.editExpanded((keys) => keys.filter((key) => key !== `reject:${String(id)}`))
        }
        if (isSentNow && reply.settled !== undefined) {
          isFailed = true
          const note = await sendAnswer(host, sender, reply.settled)
          ui.noteRow(id, note)
          isFailed = note !== undefined
        }
        return reply.toastParts
      } finally {
        ui.delivered(id, isFailed)
      }
    })
  }
  const fillBox = (id: number, text: () => string) => {
    act(async () => {
      const filled = await ui.fillCommand(text())
      ui.noteRow(
        id,
        filled.isFilled
          ? undefined
          : refusalText(filled.refusal ?? 'the prompt box did not take it'),
      )
      return undefined
    })
  }
  const answer = (id: number, text: string) => {
    settle(id, (pressedAt) => personAnswer(host, id, text, pressedAt), true)
  }
  return {
    done: (id: number) => {
      settle(id, (pressedAt) => personDone(host, id, pressedAt))
    },
    answer,
    accept: answer,
    typed: (id: number, text: string) => {
      ui.drafts().set(id, text)
    },
    write: (id: number) => {
      fillBox(id, () => `/board answer ${String(id)} ${ui.drafts().get(id) ?? ''}`)
    },
    pick: (id: number, choice: number) => {
      const task = list.tasks.find((one) => one.id === id)
      const approval = task === undefined ? undefined : approvalText(task, choice)
      if (approval === undefined) {
        settle(id, (pressedAt) => personPick(host, id, choice, pressedAt), true)
      } else fillBox(id, () => approval)
    },
    reject: (id: number, reason: string) => {
      settle(id, (pressedAt) => personReject(host, id, reason, pressedAt))
    },
    rejectNow: (id: number) => {
      settle(id, (pressedAt) => personReject(host, id, '', pressedAt))
    },
    undo: (id: number) => {
      settle(id, () => personUndo(host, id))
    },
    reopen: (id: number) => {
      settle(id, () => personReopen(host, id))
    },
    keepOpen: (id: number) => {
      act(async () => {
        await ui.keepChatOpen(id, await ui.now())
        return undefined
      })
    },
    keepRan: (id: number) => {
      act(async () => {
        await ui.keepRanOpen(id, await ui.now())
        return undefined
      })
    },
    unneeded: (id: number) => {
      settle(id, (pressedAt) => personUnneeded(host, id, pressedAt))
    },
    said: (id: number) => {
      settle(id, (pressedAt) => closeWithPrompt(host, id, chat, pressedAt))
    },
    opened: (id: number) => {
      act(async () => {
        const pressedAt = await ui.now()
        await host.edit((list) => openMarked(list, id, pressedAt))
        return undefined
      })
    },
    copy: async (text: string, surface: RenderSurface, mark: CopyMark) => {
      try {
        const copied = await ui.copy(text, surface)
        ui.showToast(copyParts(copied))
        if (copied.isCopied) await host.edit((list) => copyMarked(list, mark))
      } catch (error) {
        ui.log(`handily-board: the command was not copied: ${String(error)}`)
        ui.showToast(COPY_FAILED)
      }
    },
    copyTask: async (text: string, id: number, surface: RenderSurface) => {
      try {
        ui.showToast(copiedTaskParts(await ui.copy(text, surface), id))
      } catch (error) {
        ui.log(`handily-board: the task was not copied: ${String(error)}`)
        ui.showToast(COPY_FAILED)
      }
    },
    clear: () => {
      act(async () => (await personClear(host)).toastParts)
    },
  }
}

export async function drawGlance(
  elements: PaneElements,
  host: TaskHost,
  work: PaneWork,
): Promise<RenderElement> {
  const list = ownList(await readList(host))
  return elements.Box({ flexDirection: 'column', children: [drawHeader(elements, list, work)] })
}

export async function drawPane(
  elements: PaneElements,
  host: TaskHost,
  plans: PlanHost,
  ui: PaneUi,
  work: TaskWork,
  findingsHost: ShownFindings,
  shared: SharedPane,
): Promise<RenderElement> {
  const { Box, Text } = elements
  const act = actor(ui)
  const all = await readList(host)
  const findings = drawFindings(elements, findingsHost.shown, {
    file: (id) => {
      act(() => fileFinding(findingsHost, id))
    },
    fix: (id) => {
      act(() => fixFinding(findingsHost, id))
    },
    dismiss: (id) => {
      act(() => dismissFinding(findingsHost, id))
    },
  })
  const list = ownList(all)
  const plan = await drawPlan(elements, host, plans, all, act)
  const hasList = list.tasks.length > 0
  const layout = rowLayout(host, await host.expanded(), act, (key) => ui.focus(key))
  const chat = ui.chat()
  const fields = new Set<number>()
  const own = ownInPlace(shared, work.now)
  const forYouView: ForYouView = {
    list: all,
    now: work.now,
    notes: ui.notes(),
    holds: ui.holds(),
    hold: ui.hold,
    guard: shared.guard,
    own,
    chat,
    isTurnRunning: all.tasks.some((task) => task.result?.isSent === false)
      ? await host.isTurnRunning()
      : false,
    layout,
    press: forYouPress(host, ui, act, { chat, list: all }),
    fields,
    otherOpen: otherOpenCount(shared),
  }
  const free = freeHotkeys({
    list: all,
    layout,
    now: work.now,
    holds: ui.holds(),
    own,
  })
  const sharedWith = (view: ForYouView): SharedPane => ({
    ...shared,
    own: freezeOwn(view, free),
    holdOwn: () => {
      holdOwnRows(view)
    },
  })
  const isFramedHere = isFramed(elements)
  const inner = isFramedHere ? framedElements(elements) : elements
  const warning = drawPlanWarning(inner, ui, work, hasList, act)
  const tracker = hasList ? undefined : await trackerView(host)
  const head = hasList
    ? drawTasks(inner, host, list, work, act, layout, ui)
    : drawNow(inner, work, layout)
  const tasksOf = (fit: PaneFit) => {
    const body = [
      ...head,
      ...warning,
      ...(tracker === undefined
        ? []
        : drawTracker(inner, host, tracker, act, layout, fit.itemsShown)),
    ]
    return isFramedHere
      ? [drawFrame(elements, 'tasks', TASKS_LOOK, headerParts(list, work, elements), body)]
      : [drawHeader(elements, list, work), ...body]
  }
  const countParts = () => {
    act(async () => {
      await ui.countParts()
      return undefined
    })
  }
  if (layout.expanded.has(SESSION_DETAILS) && work.context.isPartsDue) countParts()
  const shown = agentsShown(elements, work.agents, layout.expanded)
  ui.keepClock(elements.surface, shown.isCards && shown.drawn.some((row) => row.isAging))
  const log = {
    log: work.log,
    names: shownNames(work.agents),
    filter: logFilter(work, shown, layout),
    layout,
  }
  const session = drawSession(elements, work, layout, countParts, agentsOpener(ui))
  const agents = drawAgents(elements, work.agents, layout, work.now, agentsOpener(ui))
  const footer = drawFooter(elements, host, act, { taskButtons: work.taskButtons, hasList })
  const keyRow = drawKeyRow(elements)
  const children = fitTree(elements, (fit) => [
    ...session,
    ...plan,
    ...drawForYou(elements, { ...forYouView, shownAtMost: fit.forYouShown }),
    ...drawShared(
      elements,
      sharedWith({ ...forYouView, shownAtMost: fit.forYouShown }),
      work.now,
      free,
    ),
    ...findings,
    ...tasksOf(fit),
    work.agents.length === 0 && !hasList ? Text({ dimColor: true, children: NO_AGENTS }) : null,
    ...agents,
    ...drawRunning(elements, shared, work.now),
    ...drawLog(elements, { ...log, rowsAtMost: fit.logRows }),
    ...footer,
    ...keyRow,
  ])
  for (const id of ui.drafts().keys()) if (!fields.has(id)) ui.drafts().delete(id)
  return Box({ flexDirection: 'column', children })
}

function logFilter(work: PaneWork, shown: AgentsShown, layout: RowLayout): LogFilter | undefined {
  const names = shownNames(work.agents)
  const index = shown.drawn.findIndex((row) => layout.expanded.has(`agent:${row.id}`))
  const open = shown.drawn[index]
  if (open !== undefined) {
    const name = names.get(open.id) ?? open.shownName
    const where = shown.isCards ? 'card' : 'row'
    const digit = digitOf(index)
    const which = digit === undefined ? `its ${where}` : `${where} ${digit}`
    return { agentId: open.id, name, why: `only ${name}, while ${which} is open` }
  }
  const inView = work.agents.find((row) => row.id === work.inView)
  if (inView === undefined) return undefined
  return {
    agentId: inView.id,
    name: inView.shownName,
    why: `only ${inView.shownName}: its transcript is in view`,
  }
}
