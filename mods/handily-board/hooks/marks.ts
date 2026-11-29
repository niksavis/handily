import type { BoardList, BoardTask } from '../types'

export const SCRIPT_LINES_AT_MOST = 40
export const MAX_SCRIPT_LENGTH = 4000
const LINE_FEED = '\n'
const FINAL_LINE_FEED = /\n$/u
const CARRIAGE_RETURN = '\r'
const LINE_FEED_CODE = 0x0a
const TAB_CODE = 0x09
const SPACE_CODE = 0x20
const DELETE_CODE = 0x7f
const LAST_C1_CODE = 0x9f
const LINE_SEPARATOR_CODES: ReadonlySet<number> = new Set([0x2028, 0x2029])
const BIDI_CONTROL = /\p{Bidi_Control}/u
const SCRIPT_NEEDED =
  'task_assign needs script for the kind do as one string of 1 to 40 lines joined with a line feed, for example {"script": "set -e\\nnpm ci\\nnpm test"}.'

export type CopyMark = { id: number; line: number } | { id: number; isScript: true }

function isOtherControl(character: string): boolean {
  const code = character.codePointAt(0) ?? 0
  if (code === LINE_FEED_CODE || code === TAB_CODE) return false
  return (
    code < SPACE_CODE ||
    (code >= DELETE_CODE && code <= LAST_C1_CODE) ||
    LINE_SEPARATOR_CODES.has(code)
  )
}

export function scriptLines(script: string): string[] {
  return script.replace(FINAL_LINE_FEED, '').split(LINE_FEED)
}

function scriptFault(script: string): string | undefined {
  if (script.trim() === '') return 'script is empty'
  if (script.includes(CARRIAGE_RETURN)) {
    return 'script has a carriage return. End each line with a line feed only'
  }
  if (Array.from(script).some(isOtherControl)) {
    return 'script has a control character other than a line feed or a tab'
  }
  if (BIDI_CONTROL.test(script)) {
    return 'script has a bidi control character, which can reorder the text. Remove it'
  }
  const length = Array.from(script).length
  if (length > MAX_SCRIPT_LENGTH) {
    return `script has ${String(length)} characters. The limit is ${String(MAX_SCRIPT_LENGTH)}`
  }
  const lines = scriptLines(script).length
  if (lines > SCRIPT_LINES_AT_MOST) {
    return `script has ${String(lines)} lines. The limit is ${String(SCRIPT_LINES_AT_MOST)}`
  }
  return undefined
}

export type Script = { value: string | undefined } | { deny: string }

export function scriptOf(kind: string, script: unknown, commands: unknown): Script {
  if (script === undefined) return { value: undefined }
  if (kind !== 'do') return { deny: 'task_assign takes script only with the kind do.' }
  if (commands !== undefined) {
    return { deny: 'task_assign takes commands or script for one task, not both.' }
  }
  if (typeof script !== 'string') return { deny: SCRIPT_NEEDED }
  const fault = scriptFault(script)
  return fault === undefined ? { value: script } : { deny: `task_assign refused: ${fault}.` }
}

function isOpen(task: BoardTask): boolean {
  return task.result === undefined && task.isWithdrawn !== true
}

function withTask(
  list: BoardList,
  id: number,
  change: (task: BoardTask) => BoardTask | undefined,
): { list: BoardList; value: boolean } {
  const task = list.tasks.find((one) => one.id === id)
  const next = task === undefined || !isOpen(task) ? undefined : change(task)
  if (next === undefined) return { list, value: false }
  return {
    list: { ...list, tasks: list.tasks.map((one) => (one.id === id ? next : one)) },
    value: true,
  }
}

export function copyMarked(list: BoardList, mark: CopyMark): { list: BoardList; value: boolean } {
  return withTask(list, mark.id, (task) => {
    if ('isScript' in mark) {
      return task.script === undefined || task.isScriptCopied === true
        ? undefined
        : { ...task, isScriptCopied: true }
    }
    const copied = task.copied ?? []
    const isLine = mark.line >= 0 && mark.line < (task.commands?.length ?? 0)
    if (!isLine || copied.includes(mark.line)) return undefined
    return { ...task, copied: [...copied, mark.line].sort((one, other) => one - other) }
  })
}

export function openMarked(
  list: BoardList,
  id: number,
  now: number,
): { list: BoardList; value: boolean } {
  return withTask(list, id, (task) =>
    task.kind !== 'do' || task.openedAt !== undefined ? undefined : { ...task, openedAt: now },
  )
}

export function withoutCopied(task: BoardTask): BoardTask {
  if (task.copied === undefined && task.isScriptCopied === undefined) return task
  const kept = { ...task }
  delete kept.copied
  delete kept.isScriptCopied
  return kept
}
