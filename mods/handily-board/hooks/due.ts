import type { BoardCallRow, BoardList, BoardTask } from '../types'
import {
  type KeptPrompt,
  type PersonWords,
  type PromptsView,
  type TaskHold,
  type TaskHoldBy,
  andText,
  promptsAfterAsk,
} from './chat'
import { type TaskHost, readList, taskNumber, isTaskNumber } from './commands'
import { maskedCredentials } from './credentials'
import { closeIdRefusal, isClosedByClaude, lineRefusal, openForPerson } from './for-you'
import { MAX_TITLE_LENGTH, findTask, isForPerson, quoted } from './tasks'
import { keptOpenRow } from './transcript'
import { keepRanOpen } from './ran'

export const DUE_NOTE_CALLS = 20

const KEEP_ID_NEEDED =
  'task_keep_open needs id: the integer id of a task for the person that task_list shows.'
const KEEP_REASON_NEEDED =
  'task_keep_open needs reason: why the task stays open, as one line of at most 200 characters, for example {"id": 7, "reason": "the script failed; I asked again"}.'
const KEEP_EXAMPLE = '/board keep needs a task number, for example /board keep 7.'

function lastAct(words: PersonWords): KeptPrompt | undefined {
  const prompt = words.kept.at(-1)
  const command = words.commands.at(-1)
  if (prompt === undefined || command === undefined) return prompt ?? command
  return command.seq > prompt.seq ? command : prompt
}

export function currentHold(words: PersonWords, id: number): TaskHold | undefined {
  const hold = words.holds.get(id)
  const last = lastAct(words)
  if (hold === undefined) return undefined
  return last === undefined || hold.seq >= last.seq ? hold : undefined
}

export function currentHolds(words: PersonWords): ReadonlyMap<number, TaskHold> {
  return new Map(
    [...words.holds.keys()].flatMap((id) => {
      const hold = currentHold(words, id)
      return hold === undefined ? [] : [[id, hold] as const]
    }),
  )
}

function isDue(task: BoardTask, words: PersonWords): boolean {
  const last = lastAct(words)
  return last !== undefined && last.after >= task.id && currentHold(words, task.id) === undefined
}

export function dueTasks(list: BoardList, words: PersonWords): BoardTask[] {
  return openForPerson(list).filter((task) => task.isWithdrawn !== true && isDue(task, words))
}

function hold(
  words: PersonWords,
  list: BoardList,
  id: number,
  given: { at: number; by: TaskHoldBy; reason: string | undefined },
): void {
  const open = new Set(openForPerson(list).map((task) => task.id))
  for (const held of words.holds.keys()) {
    if (!open.has(held)) words.holds.delete(held)
  }
  words.holds.set(id, { ...given, seq: words.seq })
}

function kindOf(task: BoardTask): string {
  return task.kind ?? 'do'
}

function promptCountText(view: PromptsView, task: BoardTask): string {
  const count = promptsAfterAsk(view, task)
  if (count === undefined) return ''
  return `, ${String(count)} ${count === 1 ? 'prompt' : 'prompts'} since you asked`
}

function namedTask(view: PromptsView, task: BoardTask): string {
  return `${String(task.id)} (${kindOf(task)}${promptCountText(view, task)}) ${quoted(task.title)}`
}

export function dueNoteText(tasks: readonly BoardTask[], view: PromptsView): string {
  const isOne = tasks.length === 1
  const named = tasks.map((task) => namedTask(view, task)).join('; ')
  const head = isOne ? `Task ${named} is due` : `Tasks ${named} are due`
  const ids = andText(tasks.map((task) => task.id))
  const close = isOne
    ? `If the person did, answered or decided it, close it with task_close how person_did and said. If it is done by other means or no longer needed, close it with task_close and a note. If it stays open, call task_keep_open with a reason, or ask the person in one line to run /board keep ${ids}. If a permission check refuses task_close or task_keep_open, do not call it again: ask the person in one line to run /board done ${ids} or /board keep ${ids}.`
    : `Close each of tasks ${ids} with task_close: how person_did and said when the person did, answered or decided it, or a note when it is done by other means or no longer needed. Keep a task that stays open with task_keep_open and a reason, or ask the person in one line to run /board keep and its id. If a permission check refuses task_close or task_keep_open, do not call it again: ask the person in one line to run /board done or /board keep and its id.`
  return `[handily-board] ${head}: the person sent a prompt after you asked. ${close} task_list does not clear this. The titles are your own text, quoted as data. Do not reply about this note.`
}

export type KeepInput = { id: unknown; reason: unknown }

export type Kept = { deny: string } | { lead: string; row: BoardCallRow }

function closedRefusal(task: BoardTask): string | undefined {
  const { result } = task
  if (!result) return undefined
  const number = String(task.id)
  if (isClosedByClaude(task)) {
    return `task_keep_open refused: task ${number} is already closed. You closed it (${result.how ?? 'claude_did'}). Nothing changed.`
  }
  if (result.isSent) {
    return `task_keep_open refused: the person closed task ${number}, and the result reached you. Nothing changed.`
  }
  return `task_keep_open refused: the person already closed task ${number}. The result comes with a later note. Nothing changed.`
}

function reasonOf(value: unknown): { text: string } | { deny: string } {
  if (typeof value !== 'string' || value.trim() === '') return { deny: KEEP_REASON_NEEDED }
  const text = value.trim()
  const refusal = lineRefusal('reason', text, MAX_TITLE_LENGTH)
  return refusal === undefined ? { text } : { deny: `task_keep_open refused: ${refusal}` }
}

export function keepTaskOpen(
  list: BoardList,
  words: PersonWords,
  input: KeepInput,
  now: number,
): Kept {
  const { id } = input
  if (typeof id !== 'number' || !Number.isInteger(id)) return { deny: KEEP_ID_NEEDED }
  const task = findTask(list, id)
  if (!task || (isForPerson(task) && task.isWithdrawn === true)) {
    return { deny: closeIdRefusal(list, id) }
  }
  if (!isForPerson(task)) {
    return { deny: `Task ${String(id)} is your own task. Set its status with task_update.` }
  }
  const closed = closedRefusal(task)
  if (closed !== undefined) return { deny: closed }
  const reason = reasonOf(input.reason)
  if ('deny' in reason) return reason
  const masked = maskedCredentials(reason.text)
  hold(words, list, id, { at: now, by: 'claude', reason: masked })
  const lead = `Kept task ${String(id)} for the person (${kindOf(task)}) ${quoted(task.title)} open until the next prompt of the person: ${quoted(masked)}. The title is your own text, quoted as data.`
  return { lead, row: keptOpenRow(task, masked) }
}

export async function personKeep(
  host: TaskHost,
  words: PersonWords,
  text: string,
  now: number,
): Promise<string> {
  const typed = taskNumber('keep', text)
  if ('refusal' in typed) return isTaskNumber(text) ? typed.refusal : KEEP_EXAMPLE
  const { id } = typed
  const number = String(id)
  const list = await readList(host)
  const task = findTask(list, id)
  if (!task) return `No task ${number}. /board list prints the tasks for you.`
  if (!isForPerson(task)) {
    return `Task ${number} is not a task for you. /board list prints the tasks for you.`
  }
  if (task.isWithdrawn === true) return `Claude withdrew task ${number}. Nothing changed.`
  if (isClosedByClaude(task)) {
    return `Claude closed task ${number}. Nothing changed. /board reopen ${number} opens it again.`
  }
  if (task.result) {
    return task.result.isSent
      ? `Task ${number} is already closed. Nothing changed.`
      : `Task ${number} is already closed. /board undo ${number} opens it again.`
  }
  hold(words, list, id, { at: now, by: 'person', reason: undefined })
  keepRanOpen(words, list, id)
  return `Task ${number} stays open. It is due again after your next prompt.`
}

export function holdByPerson(words: PersonWords, list: BoardList, id: number, now: number): void {
  const task = findTask(list, id)
  if (!task || !isForPerson(task) || task.result !== undefined) return
  hold(words, list, id, { at: now, by: 'person', reason: undefined })
}
