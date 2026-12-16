import type { BoardList, BoardPersonLine, BoardPersonWords, BoardTask } from '../types'
import { askedTasks, quoted } from './tasks'

const MINUTE_MS = 60_000
const MINUTES_PER_HOUR = 60
const HOURS_PER_DAY = 24
export const STALE_AFTER_MS = 2 * MINUTES_PER_HOUR * MINUTE_MS
const TITLE_WORD_AT_LEAST = 4
const WORD_PART = '[\\p{L}\\p{N}_]'
const REGEX_SYNTAX = /[\\^$.*+?()[\]{}|/]/g
const LETTERS = /\p{L}+/gu
const ACCEPT_WORDS: ReadonlySet<string> = new Set(['go', 'yes', 'ok'])
const OPTION_NUMBER = /^[1-9][0-9]*$/u
const END_MARK = /[.!]$/u
const SHORT_WORD_END = ':'

export type KeptPrompt = BoardPersonLine

export type KeptCommand = KeptPrompt

export type ChatMark = { said: string; option: number; at: number; seq: number }

export type TaskHoldBy = 'person' | 'claude'

export type TaskHold = { at: number; by: TaskHoldBy; reason: string | undefined; seq: number }

export type PersonWords = {
  kept: KeptPrompt[]
  seq: number
  prompts: number
  asks: Map<number, number>
  marks: Map<number, ChatMark>
  keptOpen: Map<number, number>
  holds: Map<number, TaskHold>
  commands: KeptCommand[]
  ranOpen: Map<number, number>
}

export type PromptsView = {
  kept: readonly KeptPrompt[]
  prompts: number
  asks: ReadonlyMap<number, number>
}

export type RanView = {
  commands: readonly KeptCommand[]
  ranOpen: ReadonlyMap<number, number>
}

export type ChatView = PromptsView &
  RanView & {
    marks: ReadonlyMap<number, ChatMark>
    holds: ReadonlyMap<number, TaskHold>
  }

export type PromptsSince = { count: number; last: KeptPrompt }

export function newPersonWords(): PersonWords {
  return {
    kept: [],
    seq: 0,
    prompts: 0,
    asks: new Map(),
    marks: new Map(),
    keptOpen: new Map(),
    holds: new Map(),
    commands: [],
    ranOpen: new Map(),
  }
}

export function storedWords(words: PersonWords): BoardPersonWords {
  return {
    kept: words.kept,
    commands: words.commands,
    seq: words.seq,
    prompts: words.prompts,
    asks: [...words.asks],
    keptOpen: [...words.keptOpen],
    ranOpen: [...words.ranOpen],
  }
}

export function restoreWords(words: PersonWords, stored: BoardPersonWords): void {
  words.kept = [...stored.kept]
  words.commands = [...stored.commands]
  words.seq = stored.seq
  words.prompts = stored.prompts
  words.asks = new Map(stored.asks)
  words.keptOpen = new Map(stored.keptOpen)
  words.ranOpen = new Map(stored.ranOpen)
}

type Span = { start: number; end: number }

function wordPattern(word: string): RegExp {
  const literal = word.replace(REGEX_SYNTAX, '\\$&')
  return new RegExp(`(?<!${WORD_PART})${literal}(?!${WORD_PART})`, 'giu')
}

function spansOf(text: string, word: string): Span[] {
  return [...text.matchAll(wordPattern(word))].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }))
}

export function holdsWord(text: string, word: string): boolean {
  return word !== '' && spansOf(text, word).length > 0
}

function isInside(span: Span, other: Span): boolean {
  const isLonger = other.end - other.start > span.end - span.start
  return isLonger && other.start <= span.start && span.end <= other.end
}

export function heldOptions(text: string, options: readonly string[]): number[] {
  const spans = options.map((option) => (option === '' ? [] : spansOf(text, option)))
  return options.flatMap((_option, index) => {
    const others = spans.filter((_spans, at) => at !== index).flat()
    const own = spans[index] ?? []
    return own.some((span) => !others.some((other) => isInside(span, other))) ? [index] : []
  })
}

function openAsked(list: BoardList): BoardTask[] {
  return askedTasks(list).filter((task) => task.result === undefined)
}

function isSince(prompt: KeptPrompt, task: BoardTask): boolean {
  return prompt.after >= task.id
}

export function countPrompt(words: PersonWords, list: BoardList): void {
  const asked = askedTasks(list)
  const known = new Set(asked.map((task) => task.id))
  for (const id of words.asks.keys()) {
    if (!known.has(id)) words.asks.delete(id)
  }
  for (const task of openAsked(list)) {
    if (!words.asks.has(task.id)) words.asks.set(task.id, words.prompts)
  }
  words.prompts += 1
}

export function promptsAfterAsk(view: PromptsView, task: BoardTask): number | undefined {
  const asked = view.asks.get(task.id)
  if (asked === undefined || view.prompts <= asked) return undefined
  return view.prompts - asked
}

export function promptsSince(view: PromptsView, task: BoardTask): PromptsSince | undefined {
  if (task.kind === 'decide') return undefined
  const count = promptsAfterAsk(view, task)
  const last = view.kept.findLast((one) => isSince(one, task))
  if (count === undefined || last === undefined) return undefined
  return { count, last }
}

function mentionsOption(text: string, options: readonly string[]): boolean {
  return options.some(
    (option) => holdsWord(text, option) || holdsWord(text, shortWord(option) ?? ''),
  )
}

function replyChoice(task: BoardTask, text: string): number | undefined {
  const reply = shortReply(text, [task])
  const choice = reply === undefined ? undefined : choiceOf(task, reply, text)
  return choice !== undefined && 'option' in choice ? choice.option : undefined
}

function chatMarkOf(task: BoardTask, words: PersonWords): ChatMark | undefined {
  const since = words.keptOpen.get(task.id) ?? -1
  const prompt = words.kept.findLast(
    (one) =>
      isSince(one, task) &&
      isAfterClose(one, task) &&
      one.seq > since &&
      (replyChoice(task, one.text) !== undefined || mentionsOption(one.text, task.options ?? [])),
  )
  if (prompt === undefined) {
    const mark = words.marks.get(task.id)
    return mark !== undefined && isAfterClose(mark, task) ? mark : undefined
  }
  const option = replyChoice(task, prompt.text)
  if (option === undefined) return undefined
  return { said: prompt.text.trim(), option, at: prompt.at, seq: prompt.seq }
}

export function noteChatMarks(words: PersonWords, list: BoardList): void {
  const open = openAsked(list).filter((task) => task.kind === 'decide')
  const marks = new Map<number, ChatMark>()
  for (const task of open) {
    const mark = chatMarkOf(task, words)
    if (mark !== undefined) marks.set(task.id, mark)
  }
  const openIds = new Set(open.map((task) => task.id))
  for (const id of words.keptOpen.keys()) {
    if (!openIds.has(id)) words.keptOpen.delete(id)
  }
  words.marks = marks
}

export function keepChatOpen(words: PersonWords, id: number): void {
  const mark = words.marks.get(id)
  words.keptOpen.set(id, mark?.seq ?? words.seq)
  words.marks.delete(id)
}

export function forgetPersonWords(words: PersonWords): void {
  words.kept = []
  words.prompts = 0
  words.asks.clear()
  words.marks.clear()
  words.keptOpen.clear()
  words.holds.clear()
  words.commands = []
  words.ranOpen.clear()
}

function titleWords(title: string): string[] {
  return (title.match(LETTERS) ?? []).filter(
    (word) => Array.from(word).length >= TITLE_WORD_AT_LEAST,
  )
}

export function namesTask(text: string, task: BoardTask): boolean {
  if (holdsWord(text, String(task.id))) return true
  return titleWords(task.title).some((word) => holdsWord(text, word))
}

export function staleFor(
  task: BoardTask,
  now: number,
  kept: readonly KeptPrompt[],
): number | undefined {
  if (task.result !== undefined || task.isWithdrawn === true || task.askedAt === undefined) {
    return undefined
  }
  const open = now - task.askedAt
  if (open < STALE_AFTER_MS) return undefined
  const isNamed = kept.some((one) => isSince(one, task) && namesTask(one.text, task))
  return isNamed ? undefined : open
}

export function openText(ms: number): string {
  const minutes = Math.floor(Math.max(ms, 0) / MINUTE_MS)
  const hours = Math.floor(minutes / MINUTES_PER_HOUR)
  if (hours < HOURS_PER_DAY) return `${String(hours)}h ${String(minutes % MINUTES_PER_HOUR)}m`
  return `${String(Math.floor(hours / HOURS_PER_DAY))}d ${String(hours % HOURS_PER_DAY)}h`
}

export function andText(ids: readonly number[]): string {
  const words = ids.map(String)
  const last = words.pop() ?? ''
  return words.length === 0 ? last : `${words.join(', ')} and ${last}`
}

type ShortReply = { kind: 'accept' } | { kind: 'number'; option: number } | { kind: 'label' }

export type ShortChoice = { option: number } | { answer: string }

function bareText(text: string): string {
  return text.trim().replace(END_MARK, '').trim().toLocaleLowerCase()
}

function shortWord(option: string): string | undefined {
  const end = option.indexOf(SHORT_WORD_END)
  return end < 1 ? undefined : bareText(option.slice(0, end))
}

export function optionsNamed(bare: string, options: readonly string[]): number[] {
  if (bare === '') return []
  const at = (name: (option: string) => string | undefined) =>
    options.flatMap((option, index) => (name(option) === bare ? [index + 1] : []))
  const full = at(bareText)
  return full.length > 0 ? full : at(shortWord)
}

function shortReply(text: string, tasks: readonly BoardTask[]): ShortReply | undefined {
  const bare = bareText(text)
  if (OPTION_NUMBER.test(bare)) return { kind: 'number', option: Number(bare) }
  if (tasks.some((task) => optionsNamed(bare, task.options ?? []).length > 0)) {
    return { kind: 'label' }
  }
  if (ACCEPT_WORDS.has(bare)) return { kind: 'accept' }
  return undefined
}

function decideChoice(task: BoardTask, reply: ShortReply, text: string): ShortChoice | undefined {
  const options = task.options ?? []
  const named = optionsNamed(bareText(text), options)
  const isNumber = reply.kind === 'number' && reply.option <= options.length
  const [option, ...others] = new Set(isNumber ? [...named, reply.option] : named)
  if (option !== undefined) return others.length === 0 ? { option } : undefined
  if (reply.kind === 'number') return undefined
  const { recommended } = task
  return typeof recommended === 'number' ? { option: recommended } : undefined
}

function choiceOf(task: BoardTask, reply: ShortReply, text: string): ShortChoice | undefined {
  if (task.kind === 'decide') return decideChoice(task, reply, text)
  const { recommended } = task
  const isAnswer = task.kind === 'answer' && reply.kind === 'accept'
  return isAnswer && typeof recommended === 'string' ? { answer: recommended } : undefined
}

function isDecision(task: BoardTask): boolean {
  return task.kind === 'decide' || task.kind === 'answer'
}

function openDecisions(list: BoardList): BoardTask[] {
  return openAsked(list).filter(isDecision)
}

export function openDecisionIds(list: BoardList): number[] {
  return openDecisions(list).map((task) => task.id)
}

function isAfterClose({ at }: { at: number }, task: BoardTask): boolean {
  return task.closedAt === undefined || at > task.closedAt
}

function isOnlyDecision(prompt: KeptPrompt, task: BoardTask): boolean {
  const [first, ...others] = prompt.decisions ?? []
  return isAfterClose(prompt, task) && first === task.id && others.length === 0
}

export type OneWordSaid =
  | { kind: 'sentence' }
  | { kind: 'open'; ids: readonly number[] | undefined }
  | { kind: 'whole'; choice: ShortChoice | undefined }

export function oneWordSaid(
  task: BoardTask,
  kept: readonly KeptPrompt[],
  said: string,
): OneWordSaid {
  const reply = isDecision(task) ? shortReply(said, [task]) : undefined
  const whole = kept.filter((one) => isSince(one, task) && one.text.trim() === said.trim())
  if (reply === undefined || whole.length === 0) return { kind: 'sentence' }
  if (whole.some((one) => isOnlyDecision(one, task))) {
    return { kind: 'whole', choice: choiceOf(task, reply, said) }
  }
  return { kind: 'open', ids: whole.at(-1)?.decisions }
}

export type FreeWords = { kind: 'fragment' } | OneWordSaid

export function freeWords(
  list: BoardList,
  task: BoardTask,
  kept: readonly KeptPrompt[],
  said: string,
): FreeWords {
  const bare = bareText(said)
  const since = kept.filter((one) => isSince(one, task))
  const whole =
    since.find((one) => one.text.trim() === said.trim()) ??
    since.find((one) => bareText(one.text) === bare)
  const reply = whole === undefined ? undefined : oneWordSaid(task, kept, whole.text)
  if (reply !== undefined && reply.kind !== 'sentence') return reply
  if (/\s/u.test(said.trim())) return { kind: 'sentence' }
  const sent =
    whole ?? since.find((one) => one.text.split('\n').some((line) => bareText(line) === bare))
  if (sent === undefined) return { kind: 'fragment' }
  return openDecisions(list).length >= 2 && !isOnlyDecision(sent, task)
    ? { kind: 'open', ids: sent.decisions }
    : { kind: 'sentence' }
}

function choiceText(choice: ShortChoice): string {
  return 'option' in choice ? `option ${String(choice.option)}` : `answer ${quoted(choice.answer)}`
}

export function asksForAction(task: BoardTask): boolean {
  return task.approve !== undefined || task.approves !== undefined
}

export function askAgainText(tasks: readonly BoardTask[]): string {
  const plain = tasks.find((task) => !asksForAction(task))
  return plain === undefined
    ? 'Ask the person which option they mean, and to press it on the board.'
    : `Ask the person which task they mean: they press the answer on the board, or type task ${String(plain.id)} and the answer in one prompt.`
}

export function acceptText(list: BoardList, text: string): string | undefined {
  const open = openDecisions(list)
  const reply = shortReply(text, open)
  if (reply === undefined) return undefined
  if (open.length >= 2) {
    return `This prompt could accept tasks ${andText(open.map((one) => one.id))}: close none, now or later. ${askAgainText(open)}`
  }
  const [task] = open
  const choice = task === undefined ? undefined : choiceOf(task, reply, text)
  if (task === undefined || choice === undefined) return undefined
  return `This prompt accepts task ${String(task.id)}: close it with task_close how person_did, ${choiceText(choice)}, and said ${quoted(text.trim())}.`
}

type SharedOption = { label: string; ids: number[] }

export function sharedOptionsText(list: BoardList, text: string): string | undefined {
  const shared = new Map<string, SharedOption>()
  for (const task of openAsked(list).filter((one) => one.kind === 'decide')) {
    const options = task.options ?? []
    for (const index of heldOptions(text, options)) {
      const label = options[index] ?? ''
      const key = label.toLocaleLowerCase()
      const known = shared.get(key)
      if (known === undefined) shared.set(key, { label, ids: [task.id] })
      else if (!known.ids.includes(task.id)) known.ids.push(task.id)
    }
  }
  const sentences = [...shared.values()]
    .filter((one) => one.ids.length >= 2)
    .map(
      (one) =>
        `This prompt holds ${quoted(one.label)}, an option of tasks ${andText(one.ids)}: ask which one; close none.`,
    )
  return sentences.length === 0 ? undefined : sentences.join(' ')
}
