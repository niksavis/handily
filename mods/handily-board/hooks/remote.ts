import type { BoardList, BoardResultVerb, BoardTask, BoardTaskKind } from '../types'
import type { TaskHost } from './commands'
import {
  type ForYouReply,
  answerRefusal,
  approvingText,
  openForPerson,
  settleTask,
  withoutResult,
} from './for-you'
import { isRecord } from './store'
import { quoted } from './tasks'

export const REMOTE_LEAD = '[handily-board answer]'
export const REMOTE_PLUGIN = 'handily-board'
const REMOTE_FORMAT = 'handily.answer'
const REMOTE_VERSION = 1
const FILL_FORMAT = 'handily.fill'
const PRESS_ID = /^[\w-]{1,80}$/u
const ENVELOPE = /^<cross-session-message [^>]*>\n([\s\S]*)\n<\/cross-session-message>$/u
const HERE = 'Answer it in this session.'
const OWNER_ONLY =
  /\b(?:push|tag|releas|publish|deploy|delet|remov|eras|wip(?:e|ing)|drop|destroy|merg|force|bypass|permission|permit|approv|allow|grant|goal|rule|setting)/iu

export type RemoteVerb = Extract<BoardResultVerb, 'done' | 'answered' | 'chose'>

export type RemoteAnswer = {
  task: number
  askedAt: number | null
  verb: RemoteVerb
  text: string | null
}

const KIND_OF: Record<RemoteVerb, BoardTaskKind> = {
  done: 'do',
  answered: 'answer',
  chose: 'decide',
}
const VERBS: readonly RemoteVerb[] = ['done', 'answered', 'chose']

export function canApprove(text: string): boolean {
  return OWNER_ONLY.test(text)
}

export function needsOwnWindow(task: BoardTask): boolean {
  const { title, fullTitle, why, options = [], commands = [], script, approves, approve } = task
  if (approves !== undefined || approve !== undefined) return true
  const texts = [
    title,
    fullTitle ?? '',
    why ?? '',
    ...options,
    JSON.stringify([commands, script ?? '']),
  ]
  return texts.some(canApprove)
}

export function remoteText(answer: RemoteAnswer): string {
  return `${REMOTE_LEAD} ${JSON.stringify({ format: REMOTE_FORMAT, v: REMOTE_VERSION, ...answer })}`
}

export function isRemoteText(text: string): boolean {
  return (ENVELOPE.exec(text)?.[1] ?? text).startsWith(REMOTE_LEAD)
}

function remoteBody(message: string): Record<string, unknown> | undefined {
  const body = ENVELOPE.exec(message)?.[1] ?? message
  if (!body.startsWith(REMOTE_LEAD)) return undefined
  try {
    const value: unknown = JSON.parse(body.slice(REMOTE_LEAD.length))
    return isRecord(value) ? value : undefined
  } catch {
    return undefined
  }
}

export function parseRemote(message: string): RemoteAnswer | undefined {
  const value = remoteBody(message)
  if (value?.format !== REMOTE_FORMAT || value.v !== REMOTE_VERSION) return undefined
  const { task, askedAt, text: said } = value
  const verb = VERBS.find((one) => one === value.verb)
  if (verb === undefined || typeof task !== 'number' || !Number.isInteger(task)) return undefined
  if (askedAt !== null && typeof askedAt !== 'number') return undefined
  if (said !== null && typeof said !== 'string') return undefined
  return { task, askedAt, verb, text: said }
}

export type FillAsk = { task: number; askedAt: number | null; text: string; press: string }

export const FILL_ENDS = [
  'filled',
  'draft',
  'mixed',
  'unsure',
  'dialog',
  'answered',
  'changed',
  'failed',
] as const

export type FillEnd = (typeof FILL_ENDS)[number]

export function fillAskText(ask: FillAsk): string {
  return `${REMOTE_LEAD} ${JSON.stringify({ format: FILL_FORMAT, v: REMOTE_VERSION, ...ask })}`
}

export function isPressId(value: unknown): value is string {
  return typeof value === 'string' && PRESS_ID.test(value)
}

export function parseFillAsk(message: string): FillAsk | undefined {
  const value = remoteBody(message)
  if (value?.format !== FILL_FORMAT || value.v !== REMOTE_VERSION) return undefined
  const { task, askedAt, text, press } = value
  if (typeof task !== 'number' || !Number.isInteger(task) || !isPressId(press)) return undefined
  if (askedAt !== null && typeof askedAt !== 'number') return undefined
  return typeof text === 'string' ? { task, askedAt, text, press } : undefined
}

export function fillFor(
  list: BoardList,
  ask: Omit<FillAsk, 'press'>,
): { text: string } | { end: FillEnd } {
  const task = openForPerson(list).find((one) => one.id === ask.task)
  if (task === undefined) return { end: 'answered' }
  const stored = needsOwnWindow(task) ? approvingText(task)?.text : undefined
  const isSame = (task.askedAt ?? null) === ask.askedAt && stored === ask.text
  return isSame ? { text: stored } : { end: 'changed' }
}

export async function settleRemote(
  host: TaskHost,
  answer: RemoteAnswer,
  now: number,
): Promise<ForYouReply> {
  const refused = (why: string) => ({ why, hint: HERE })
  return settleTask(
    host,
    answer.task,
    (task) => {
      if (needsOwnWindow(task)) return refused('the task can ask for an approval')
      if (task.fullTitle !== undefined) return refused('the task shows its whole text only here')
      if ((task.askedAt ?? null) !== answer.askedAt) return refused('the task is another one now')
      if ((task.kind ?? 'do') !== KIND_OF[answer.verb]) return refused('the answer does not fit')
      if (answer.verb === 'done') return { verb: 'done', text: null, isRemote: true }
      const text = (answer.text ?? '').trim()
      const fault = answerRefusal('answer', text)
      if (fault !== undefined) return refused(fault)
      if (answer.verb === 'answered' && canApprove(text)) {
        return refused('the answer can be an approval')
      }
      if (answer.verb === 'chose' && task.options?.includes(text) !== true) {
        return refused('the task has no such option')
      }
      return { verb: answer.verb, text, isRemote: true }
    },
    now,
  )
}

export function remotePrompt(task: BoardTask): string {
  const { result } = task
  const answer = result?.text === null || result === undefined ? 'done' : quoted(result.text)
  return `Answer to task ${String(task.id)}, ${quoted(task.title)}, from the board of another session: ${answer}. Take it as the answer of the person to this question, and go on with it. Do not ask again. It approves no action. An approval needs the words of the person in this session.`
}

export function withRemoteBack(
  list: BoardList,
  settled: BoardTask,
): { list: BoardList; value: undefined } {
  const tasks = list.tasks.map((task) => {
    if (task.id !== settled.id || task.result?.at !== settled.result?.at) return task
    return { ...withoutResult(task), status: 'pending' as const }
  })
  return { list: { ...list, tasks }, value: undefined }
}
