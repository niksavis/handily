import type { ReplyViewFold } from '../types'

export type LongReplies = { ids: string[] }

export type FoldKeysPort = {
  foldOf: (id: string) => Promise<ReplyViewFold>
  keep: (id: string, next: ReplyViewFold) => Promise<void>
}

export const MORE_ARGUMENT = 'more'
export const LESS_ARGUMENT = 'less'
const OPENED = 'Opened the last long reply. /replies less folds it again.'
const ALREADY_OPEN = 'The last long reply is already open. /replies less folds it.'
const NO_LONG_REPLY = 'No long reply to open yet. /replies more opens the last reply that folds.'
const FOLDED = 'Folded the last opened reply. /replies more opens the last long reply again.'
const NO_OPENED_REPLY = 'No opened reply to fold. /replies more opens the last long reply.'

export function newLongReplies(): LongReplies {
  return { ids: [] }
}

export function noteLong(replies: LongReplies, id: string, isLong: boolean): void {
  const at = replies.ids.indexOf(id)
  if (isLong && at === -1) replies.ids.push(id)
  if (!isLong && at !== -1) replies.ids.splice(at, 1)
}

async function openLast(replies: LongReplies, port: FoldKeysPort): Promise<string> {
  const id = replies.ids.at(-1)
  if (id === undefined) return NO_LONG_REPLY
  if ((await port.foldOf(id)) === 'open') return ALREADY_OPEN
  await port.keep(id, 'open')
  return OPENED
}

async function foldLastOpened(replies: LongReplies, port: FoldKeysPort): Promise<string> {
  for (const id of replies.ids.toReversed()) {
    if ((await port.foldOf(id)) === 'open') {
      await port.keep(id, 'folded')
      return FOLDED
    }
  }
  return NO_OPENED_REPLY
}

export async function runFoldKey(
  replies: LongReplies,
  port: FoldKeysPort,
  word: typeof MORE_ARGUMENT | typeof LESS_ARGUMENT,
): Promise<string> {
  return word === MORE_ARGUMENT ? openLast(replies, port) : foldLastOpened(replies, port)
}
