import type { PluginOptions, RenderSurface, UiCopyResult } from 'claude-code'
import type { ChatView } from './chat'
import type { PromptSend } from './for-you'
import type { RowHold } from './for-you-view'
import { marked, type ToastParts } from './toast'

export const TASKS_PANE = { id: 'tasks', title: 'this session' } as const

export const SESSIONS_PANE = { id: 'sessions', title: 'this machine' } as const

export const HISTORY_PANE = { id: 'history', title: 'history' } as const

export type BoardPane = typeof TASKS_PANE | typeof SESSIONS_PANE | typeof HISTORY_PANE

export const BOARD_PANES: readonly BoardPane[] = [TASKS_PANE, SESSIONS_PANE, HISTORY_PANE]

export const WAITS_FOR_WIDER_TERMINAL: ToastParts = [
  marked('waitsForYou', 'Board waits for a wider terminal'),
  'run /board to open it here',
]

export type BoardMode = 'off' | 'toggle' | 'always'

const BOARD_MODES: readonly BoardMode[] = ['off', 'toggle', 'always']

export function boardMode(options: PluginOptions): BoardMode {
  const mode = options.mode ?? 'toggle'
  const known = BOARD_MODES.find((candidate) => candidate === mode)
  if (!known) {
    throw new Error(
      `handily-board: userConfig mode is ${JSON.stringify(mode)}; set it to off, toggle or always in /config.`,
    )
  }
  return known
}

export type PromptFill = { isFilled: boolean; refusal?: string }

export type PaneOpened = { isPlaced: true } | { isPlaced: false; reason: string }

export type OpenPane = { id: string; isShown: boolean; isPlaced: boolean }

export type PaneUi = {
  now: () => Promise<number>
  open: (pane: BoardPane, focus: boolean) => Promise<PaneOpened>
  close: (id: string) => Promise<void>
  panes: () => Promise<readonly OpenPane[]>
  fillPrompt: (text: string) => Promise<PromptFill>
  fillCommand: (text: string) => Promise<PromptFill>
  copy: (text: string, surface: RenderSurface) => Promise<UiCopyResult>
  submitPrompt: (text: string, isApproval: boolean) => Promise<PromptSend>
  openAgents: () => Promise<void>
  openFiles: (taskId: number) => Promise<void>
  focus: (key: string) => Promise<void>
  showToast: (parts: ToastParts) => void
  log: (text: string) => void
  notes: () => ReadonlyMap<number, string>
  drafts: () => Map<number, string>
  noteRow: (id: number, note: string | undefined) => void
  holds: () => ReadonlyMap<number, RowHold>
  hold: (id: number, hold: RowHold) => void
  drawn: () => Promise<void>
  delivered: (id: number, isFailed: boolean) => void
  chat: () => ChatView
  keepChatOpen: (id: number, now: number) => Promise<void>
  keepRanOpen: (id: number, now: number) => Promise<void>
  countParts: () => Promise<void>
  keepClock: (surface: RenderSurface, isTicking: boolean) => void
}

function isBoardPane(pane: OpenPane): boolean {
  return BOARD_PANES.some((board) => board.id === pane.id)
}

export function isTasksSeen(panes: readonly OpenPane[]): boolean {
  return panes.some((open) => open.id === TASKS_PANE.id && open.isShown && open.isPlaced)
}

async function closeOthers(
  ui: PaneUi,
  asked: BoardPane,
  before: readonly OpenPane[],
): Promise<void> {
  for (const open of before.filter((one) => isBoardPane(one) && one.id !== asked.id)) {
    try {
      await ui.close(open.id)
    } catch (error) {
      ui.log(`handily-board: the other board pane stayed open: ${String(error)}`)
    }
  }
}

export async function showPane(ui: PaneUi, asked: BoardPane): Promise<PaneOpened> {
  const before = await ui.panes()
  const isShown = before.some((open) => open.id === asked.id && open.isShown)
  const opened = await ui.open(asked, !isShown)
  await closeOthers(ui, asked, before)
  return opened
}

export async function openBoard(
  ui: PaneUi,
  asked: BoardPane,
  fallback = '/board list prints the tasks.',
): Promise<string> {
  const opened = await showPane(ui, asked)
  if (opened.isPlaced) return `Board opened: ${asked.title}.`
  return `Board opened, but this session does not show it yet: ${opened.reason} ${fallback}`
}

export async function closeBoard(ui: PaneUi): Promise<string> {
  const open = (await ui.panes()).filter(isBoardPane)
  if (open.length === 0) return 'The board is not open. Run /board to open it.'
  for (const pane of open) await ui.close(pane.id)
  return 'Board closed.'
}

export async function sessionCommand(ui: PaneUi, mode: BoardMode): Promise<string> {
  if (mode === 'toggle' && isTasksSeen(await ui.panes())) return closeBoard(ui)
  return openBoard(ui, TASKS_PANE)
}

export async function openUnasked(ui: PaneUi): Promise<void> {
  const before = await ui.panes()
  const opened = await ui.open(TASKS_PANE, false)
  await closeOthers(ui, TASKS_PANE, before)
  if (opened.isPlaced) return
  ui.log(`handily-board: the board waits undrawn: ${opened.reason}`)
  ui.showToast(WAITS_FOR_WIDER_TERMINAL)
}
