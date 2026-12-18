import type { BoardList, BoardTask } from '../types'
import type { KeptCommand, PersonWords, RanView } from './chat'
import { maskedCredentials } from './credentials'
import { logTime } from './log'
import { askedTasks, quoted } from './tasks'

const BANG = '!'
const SLASH = '/'
const SLASH_WORD_PART = '[\\p{L}\\p{N}_:/-]'
const REGEX_SYNTAX = /[\\^$.*+?()[\]{}|/]/g
const BASH_INPUT = /^<bash-input>([\s\S]*)<\/bash-input>$/u
const SPACE = /\s/u

export function commandLine(text: string): string {
  const line = text.trim()
  return line.startsWith(BANG) ? line.slice(BANG.length).trimStart() : line
}

export function bashLine(text: string): string | undefined {
  const inner = BASH_INPUT.exec(text.trim())?.[1]?.trim()
  return inner === undefined || inner === '' ? undefined : `${BANG} ${inner}`
}

export function slashLine(command: string, args: string): string {
  const rest = args.trim()
  return rest === '' ? `${SLASH}${command}` : `${SLASH}${command} ${rest}`
}

function slashName(text: string): string | undefined {
  const line = text.trim()
  if (!line.startsWith(SLASH)) return undefined
  const [name = ''] = line.split(SPACE)
  return name.length > SLASH.length ? name : undefined
}

function holdsName(text: string, name: string): boolean {
  const literal = name.replace(REGEX_SYNTAX, '\\$&')
  return new RegExp(`(?<!${SLASH_WORD_PART})${literal}(?!${SLASH_WORD_PART})`, 'iu').test(text)
}

export function commandMatches(command: string, task: BoardTask): boolean {
  const line = commandLine(command)
  if ((task.commands ?? []).some((one) => commandLine(one) === line)) return true
  const name = slashName(command)
  if (name === undefined) return false
  return [task.title, task.fullTitle ?? '', task.why ?? ''].some((text) => holdsName(text, name))
}

function isOpenDo(task: BoardTask): boolean {
  return task.kind === 'do' && task.result === undefined && task.isWithdrawn !== true
}

export function ranMark(view: RanView, task: BoardTask): KeptCommand | undefined {
  if (!isOpenDo(task)) return undefined
  const since = view.ranOpen.get(task.id) ?? -1
  return view.commands.findLast(
    (one) => one.after >= task.id && one.seq > since && commandMatches(one.text, task),
  )
}

export function keepRanOpen(words: PersonWords, list: BoardList, id: number): void {
  const open = new Set(
    askedTasks(list)
      .filter(isOpenDo)
      .map((task) => task.id),
  )
  for (const held of words.ranOpen.keys()) {
    if (!open.has(held)) words.ranOpen.delete(held)
  }
  words.ranOpen.set(id, words.seq)
}

export function ranCommands(view: RanView, list: BoardList): KeptCommand[] {
  const marks = new Map<number, KeptCommand>()
  for (const task of askedTasks(list)) {
    const mark = ranMark(view, task)
    if (mark !== undefined) marks.set(mark.seq, mark)
  }
  return [...marks.values()].sort((one, other) => one.seq - other.seq)
}

export function shownCommand(command: KeptCommand): string {
  return maskedCredentials(command.text)
}

export function ranText(commands: readonly KeptCommand[]): string | undefined {
  const parts = commands.map((one) => `${quoted(shownCommand(one))} at ${logTime(one.at, false)}`)
  const last = parts.pop()
  if (last === undefined) return undefined
  const ran = parts.length === 0 ? last : `${parts.join(', ')} and ${last}`
  return `The person ran ${ran}. Close a task that the person did with such a command with task_close how person_did and ran set to the command. If a permission check refuses task_close, do not call it again: ask the person in one line to run /board done and the id of the task.`
}

export function heldCommand(
  commands: readonly KeptCommand[],
  id: number,
  ran: string,
): KeptCommand | undefined {
  const line = commandLine(ran)
  return commands.findLast(
    (one) =>
      one.after >= id &&
      (commandLine(one.text) === line || commandLine(shownCommand(one)) === line),
  )
}
