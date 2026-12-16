import type { BoardList } from '../types'
import { type FillAsk, type FillEnd, fillAskText, fillFor } from './remote'
import type { SharedBoard, SharedTask } from './shared'

export const JUMP_WAIT_MS = 10_000
export const JUMP_READ_EVERY_MS = 500

export type JumpEnd = FillEnd | 'none' | 'lost' | 'silent'

export type Jump = {
  at: number
  isOpen: boolean
  isInHerdr: boolean
  terminal: string | undefined
  end: JumpEnd | undefined
}

export type JumpHost = {
  now: () => Promise<number>
  sleep: (ms: number) => Promise<void>
  pressId: () => Promise<string>
  isInHerdr: () => Promise<boolean>
  focus: (board: SharedBoard) => Promise<boolean>
  terminal: (board: SharedBoard) => Promise<string | undefined>
  send: (board: SharedBoard, text: string) => Promise<boolean>
  read: () => Promise<readonly SharedBoard[]>
  note: (jump: Jump) => void
}

async function endOf(
  host: JumpHost,
  board: SharedBoard,
  task: SharedTask,
  text: string,
): Promise<JumpEnd> {
  const press = await host.pressId()
  const ask: FillAsk = { task: task.id, askedAt: task.askedAt, text, press }
  try {
    if (!(await host.send(board, fillAskText(ask)))) return 'lost'
  } catch {
    return 'lost'
  }
  const until = (await host.now()) + JUMP_WAIT_MS
  do {
    await host.sleep(JUMP_READ_EVERY_MS)
    const fills = (await host.read()).find((one) => one.id === board.id)?.fills ?? []
    const fill = fills.find((one) => one.press === press)
    if (fill !== undefined) return fill.end
  } while ((await host.now()) < until)
  return 'silent'
}

export async function jumpTo(host: JumpHost, board: SharedBoard, task: SharedTask): Promise<void> {
  const { approval } = task
  let jump: Jump = {
    at: await host.now(),
    isOpen: false,
    isInHerdr: await host.isInHerdr(),
    terminal: undefined,
    end: undefined,
  }
  const note = (change: Partial<Jump>) => {
    jump = { ...jump, ...change }
    host.note(jump)
  }
  note({})
  const open = async () => {
    const isOpen = jump.isInHerdr && (await host.focus(board))
    note(isOpen ? { isOpen } : { terminal: await host.terminal(board) })
  }
  const [end] = await Promise.all([
    approval === null ? ('none' as const) : endOf(host, board, task, approval.text),
    open(),
  ])
  note({ end, at: await host.now() })
}

const WHY_NOT: Readonly<Partial<Record<JumpEnd, string>>> = {
  draft: 'it has a draft',
  dialog: 'a dialog is open',
  failed: 'its prompt box did not take the text',
}

function whereText(jump: Jump): string {
  return jump.terminal === undefined ? 'go to its terminal' : `go to the terminal ${jump.terminal}`
}

export function jumpText(name: string, jump: Jump): string {
  const { end, isOpen } = jump
  const herdr = jump.isInHerdr ? '' : 'no Herdr. '
  switch (end) {
    case undefined:
      return `opening ${name}`
    case 'filled':
      return isOpen
        ? `${name} is open and filled: press Enter there`
        : `${herdr}${name} is filled: ${whereText(jump)} and press Enter`
    case 'draft':
    case 'dialog':
    case 'failed': {
      const why = WHY_NOT[end] ?? ''
      return isOpen
        ? `${name} is open, not filled: ${why}`
        : `${herdr}${name} is not filled: ${why}; ${whereText(jump)}`
    }
    case 'mixed':
      return isOpen
        ? `${name} is open: its box holds a draft and the text. Read it there`
        : `${herdr}${name} holds a draft and the text: ${whereText(jump)} and read it`
    case 'unsure':
      return isOpen
        ? `${name} is open: look if the text is in its prompt box`
        : `${herdr}it is not sure that ${name} is filled: ${whereText(jump)}`
    case 'answered':
      return `already answered in ${name}`
    case 'changed':
      return 'not filled: the text changed. Read it above and press again'
    case 'none':
      return isOpen
        ? `${name} is open: answer there`
        : `${herdr}answer in ${name}: ${whereText(jump)}`
    case 'lost':
      return isOpen
        ? `${name} is open, not filled: it did not take the message`
        : `not sent to ${name}: ${whereText(jump)}`
    case 'silent':
      return isOpen
        ? `${name} is open but did not answer: look at its prompt box`
        : `${name} did not answer: ${whereText(jump)}`
  }
}

export function isPressAgain(jump: Jump): boolean {
  return jump.end !== undefined && !['filled', 'answered', 'none'].includes(jump.end)
}

export type FillBox = {
  read: () => Promise<string>
  fill: (text: string) => Promise<{ isFilled: boolean; refusal?: string | undefined }>
}

export async function takeFill(
  box: FillBox,
  list: BoardList,
  ask: Omit<FillAsk, 'press'>,
): Promise<FillEnd> {
  const found = fillFor(list, ask)
  if ('end' in found) return found.end
  const draft = (await box.read()).trim()
  if (draft === found.text.trim()) return 'filled'
  if (draft !== '') return 'draft'
  const { isFilled, refusal } = await box.fill(found.text)
  if (refusal === 'dialog') return 'dialog'
  if ((await box.read()).trim() === found.text.trim()) return 'filled'
  if (isFilled) return 'mixed'
  return refusal === 'unanswered' ? 'unsure' : 'failed'
}
