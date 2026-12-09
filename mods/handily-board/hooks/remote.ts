import type { BoardList, BoardResultVerb, BoardTask, BoardTaskKind } from '../types'
import type { TaskHost } from './commands'
import { type ForYouReply, answerRefusal, settleTask } from './for-you'
import { isRecord } from './store'
import { quoted } from './tasks'

export const REMOTE_LEAD = '[handily-board answer]'
export const REMOTE_PLUGIN = 'handily-board'
const REMOTE_FORMAT = 'handily.answer'
const REMOTE_VERSION = 1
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
  const { title, why, options = [], commands = [], script, approves, approve } = task
  if (approves !== undefined || approve !== undefined) return true
  const texts = [title, why ?? '', ...options, JSON.stringify([commands, script ?? ''])]
  return texts.some(canApprove)
}

export function remoteText(answer: RemoteAnswer): string {
  return `${REMOTE_LEAD} ${JSON.stringify({ format: REMOTE_FORMAT, v: REMOTE_VERSION, ...answer })}`
}

export function isRemoteText(text: string): boolean {
  return (ENVELOPE.exec(text)?.[1] ?? text).startsWith(REMOTE_LEAD)
}

export function parseRemote(text: string): RemoteAnswer | undefined {
  const body = ENVELOPE.exec(text)?.[1] ?? text
  if (!body.startsWith(REMOTE_LEAD)) return undefined
  let value: unknown
  try {
    value = JSON.parse(body.slice(REMOTE_LEAD.length))
  } catch {
    return undefined
  }
  if (!isRecord(value) || value.format !== REMOTE_FORMAT || value.v !== REMOTE_VERSION) {
    return undefined
  }
  const { task, askedAt, text: said } = value
  const verb = VERBS.find((one) => one === value.verb)
  if (verb === undefined || typeof task !== 'number' || !Number.isInteger(task)) return undefined
  if (askedAt !== null && typeof askedAt !== 'number') return undefined
  if (said !== null && typeof said !== 'string') return undefined
  return { task, askedAt, verb, text: said }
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
    const open = { ...task, status: 'pending' as const }
    delete open.result
    return open
  })
  return { list: { ...list, tasks }, value: undefined }
}
