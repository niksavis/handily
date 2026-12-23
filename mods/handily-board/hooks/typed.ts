import type { BoardList, BoardResult, BoardTask } from '../types'
import { MAX_ANSWER_LENGTH, openForPerson } from './for-you'
import { asksForAction, optionsNamed } from './chat'
import { promptAnswer } from './said'
import { quoted } from './tasks'

export type TypedAnswer = Pick<BoardResult, 'verb' | 'text'> & {
  task: BoardTask
  prompt: string
}

export type TypedClose = { before: BoardTask; at: number }

const TASK_WORD = 'task'
const OTHER_WORDS: ReadonlySet<string> = new Set([
  'tasks',
  'ask',
  'bask',
  'cask',
  'mask',
  'tack',
  'talk',
  'tank',
  'tusk',
])
const TYPED_ANSWER =
  /^\s*(\p{L}{3,5})\s*#?(\d{1,6})(?:\s*[-:;,!?\u2026=>\u2192)\]\u2013\u2014]+\s*|\s*\.+(?!\d)\s*|\s+)(\S[\s\S]*)$/u
const UNSAFE = /[\p{Cc}\p{Bidi_Control}]/gu
const RECOMMENDED = /\s*\(recommended\)$/iu
const EDGE_MARKS =
  /^["'\u201c\u201d\u2018\u2019`]+|["'\u201c\u201d\u2018\u2019`]*[.!]?["'\u201c\u201d\u2018\u2019`]*$/gu
const DONE = 'done'

function isOneLetterMore(long: string, short: string): boolean {
  return Array.from(long).some((_, at) => long.slice(0, at) + long.slice(at + 1) === short)
}

function isTaskWord(typed: string): boolean {
  const word = typed.toLowerCase()
  if (OTHER_WORDS.has(word)) return false
  if (word.length > TASK_WORD.length) return isOneLetterMore(word, TASK_WORD)
  if (word.length < TASK_WORD.length) return isOneLetterMore(TASK_WORD, word)
  const wrong = Array.from(word).flatMap((letter, at) => (letter === TASK_WORD[at] ? [] : [at]))
  if (wrong.length <= 1) return true
  const [first = 0, second = 0] = wrong
  return (
    wrong.length === 2 &&
    second === first + 1 &&
    word[first] === TASK_WORD[second] &&
    word[second] === TASK_WORD[first]
  )
}

function safeText(text: string): string {
  const kept = promptAnswer(text).replace(UNSAFE, '').trim()
  return Array.from(kept).slice(0, MAX_ANSWER_LENGTH).join('')
}

function label(text: string): string {
  return text.trim().replace(EDGE_MARKS, '').replace(RECOMMENDED, '').trim().toLowerCase()
}

function settleOf(task: BoardTask, said: string): Pick<BoardResult, 'verb' | 'text'> {
  const options = task.options ?? []
  const full = options.filter((option) => label(option) === label(said))
  const short = asksForAction(task) ? [] : optionsNamed(label(said), options)
  const named = full.length > 0 ? full : short.flatMap((at) => options.slice(at - 1, at))
  const [option] = named
  if (task.kind === 'decide' && option !== undefined && named.length === 1) {
    return { verb: 'chose', text: option }
  }
  if (task.kind === 'do' && label(said) === DONE) return { verb: 'done', text: null }
  return { verb: 'answered', text: said }
}

export function typedAnswerIn(list: BoardList, typed: string): TypedAnswer | undefined {
  const [, word = '', number = '', rest = ''] = TYPED_ANSWER.exec(typed) ?? []
  if (!isTaskWord(word)) return undefined
  const task = openForPerson(list).find((one) => one.id === Number(number))
  const said = safeText(rest)
  if (task === undefined || said === '') return undefined
  return { task, ...settleOf(task, said), prompt: safeText(typed) }
}

export function withTypedClose(
  list: BoardList,
  { task, verb, text, prompt }: TypedAnswer,
  at: number,
): { list: BoardList; value: TypedClose | undefined } {
  const before = openForPerson(list).find((one) => one.id === task.id)
  if (before === undefined) return { list, value: undefined }
  const result: BoardResult = {
    verb,
    text,
    at,
    isSent: true,
    isFresh: true,
    by: 'person',
    prompt,
    isTyped: true,
    isHeld: true,
  }
  const next: BoardTask = { ...before, status: 'completed', result }
  return {
    list: { ...list, tasks: list.tasks.map((one) => (one.id === before.id ? next : one)) },
    value: { before, at },
  }
}

export function withTypedEntered(
  list: BoardList,
  { before, at }: TypedClose,
): { list: BoardList; value: undefined } {
  const tasks = list.tasks.map((one) => {
    if (one.id !== before.id || one.result?.isHeld !== true || one.result.at !== at) return one
    const result = { ...one.result }
    delete result.isHeld
    return { ...one, result }
  })
  return { list: { ...list, tasks }, value: undefined }
}

export function withTypedBack(
  list: BoardList,
  { before, at }: TypedClose,
): { list: BoardList; value: undefined } {
  const tasks = list.tasks.map((one) =>
    one.id === before.id && one.result?.isTyped === true && one.result.at === at ? before : one,
  )
  return { list: { ...list, tasks }, value: undefined }
}

function gaveText({ task, verb, text }: TypedAnswer): string {
  if (verb === 'done') return 'the person did it.'
  if (verb === 'chose') return `the person chose ${quoted(text ?? '')}.`
  return task.kind === 'decide'
    ? 'the text names no option, so it is the instruction of the person.'
    : 'the text is the answer of the person.'
}

export function typedNote(answer: TypedAnswer): string {
  const { id, kind, title } = answer.task
  return `[handily-board] This prompt closed task ${String(id)} (${kind ?? 'do'}), ${quoted(title)}, on the board: ${gaveText(answer)} Do not call task_close for it.`
}
