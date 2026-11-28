import type { BoardTask } from '../types'
import { type PromptsView, promptsSince } from './chat'
import { type TaskHost, isTaskNumber, taskNumber } from './commands'
import { maskedCredentials } from './credentials'
import {
  type ForYouReply,
  MAX_ANSWER_LENGTH,
  type Settle,
  type SettleRefusal,
  settleTask,
} from './for-you'
import { textFault, textLength } from './tasks'

const SAID_EXAMPLE = '/board said needs a task number, for example /board said 10.'
const SPACES = /\s+/gu

export function promptAnswer(text: string): string {
  return maskedCredentials(text).replace(SPACES, ' ').trim()
}

function promptFault(text: string): string | undefined {
  switch (textFault(text, MAX_ANSWER_LENGTH)) {
    case 'control':
      return 'your last prompt has a control character'
    case 'bidi':
      return 'your last prompt has a bidi control character'
    case 'length':
      return `your last prompt has ${String(textLength(text))} characters; the limit is ${String(MAX_ANSWER_LENGTH)}`
    case undefined:
      return undefined
  }
}

function otherWay(task: BoardTask): string {
  const number = String(task.id)
  return task.kind === 'answer'
    ? `/board answer ${number} your words answers it.`
    : `/board done ${number} closes it.`
}

function promptSettle(task: BoardTask, chat: PromptsView): Settle | SettleRefusal {
  const number = String(task.id)
  if (task.kind === 'decide') {
    return {
      why: `task ${number} asks you to decide`,
      hint: `/board pick ${number} and the number of an option decides it.`,
    }
  }
  const since = promptsSince(chat, task)
  if (since === undefined) {
    return { why: `you sent no prompt since task ${number} was asked`, hint: otherWay(task) }
  }
  const text = promptAnswer(since.last.text)
  const fault = text === '' ? 'your last prompt is empty' : promptFault(text)
  if (fault !== undefined) return { why: fault, hint: otherWay(task) }
  return task.kind === 'answer'
    ? { verb: 'answered', text }
    : { verb: 'done', text: null, said: text }
}

export async function closeWithPrompt(
  host: TaskHost,
  id: number,
  chat: PromptsView,
  now: number,
): Promise<ForYouReply> {
  return settleTask(host, id, (task) => promptSettle(task, chat), now)
}

export async function personSaid(
  host: TaskHost,
  chat: PromptsView,
  text: string,
  now: number,
): Promise<string> {
  const typed = taskNumber('said', text)
  if ('refusal' in typed) return isTaskNumber(text) ? typed.refusal : SAID_EXAMPLE
  return (await closeWithPrompt(host, typed.id, chat, now)).text
}
