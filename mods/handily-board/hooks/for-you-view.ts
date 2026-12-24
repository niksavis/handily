import type { RenderElement, RenderSurface, TextProps, ThemeKey } from 'claude-code'
import type { BoardList, BoardResult, BoardResultVerb, BoardTask } from '../types'
import { elapsedText } from './activity'
import { type ChatMark, type ChatView, openText, promptsSince, staleFor } from './chat'
import { maskedCredentials } from './credentials'
import { approvalText, isClosedByClaude } from './for-you'
import { approveText, taskMarkdown } from './tasks'
import { seenManyText } from './replies'
import { isElement, wrappedText } from './frame'
import { logTime } from './log'
import { MOVED_SIGN, type RowGuard } from './moved'
import type { PaneElements, RowLayout } from './pane'
import { SIGNALS, type SignalLooks } from './signals'
import { controlsEscaped, escaped, isForPerson, recommendedOption } from './tasks'
import { ranMark, shownCommand } from './ran'
import { type CopyMark, scriptLines } from './marks'
import { displayWidth, fitted } from './width'

export const FOR_YOU_GROUP = 'group:for-you'
export const ANSWERED_GROUP = 'group:answered'
const OPEN_SHOWN = 3
const UNDER_INDENT = 4
const KIND_WIDTH = 6
const WIDE_FROM = 36
const HINT_BOTH_FROM = 41
const HINT_JOIN = ' · '
const BUTTON_CHROME = 4
const BUTTON_GAP = 1
const PLACEHOLDER_WIDE = 'Your answer'
const PLACEHOLDER_NARROW = 'Answer'
const NOT_SENT = 'not sent:'
const SEE_BELOW = 'see below'
const RECOMMENDED_MARK = '\u2605'
const RECOMMENDED_WORD = 'recommended'
const APPROVES_LEAD = 'approves: '
const RECOMMENDED_LEAD = 'recommended: '
const RECOMMENDED_COLOR: ThemeKey = 'suggestion'
const ACCEPT_LABEL = 'accept'
const RECOMMENDED_HOTKEYS = ['6', '7', '8', '9'] as const
const HOTKEY_HELD_MS = 30_000
const COPY_LABEL = 'copy'
const COPIED_WORD = 'copied'
const COPY_SCRIPT_LABEL = 'copy script'
const TAB = /\t/gu
const TAB_SHOWN = '  '
const PROMPT_ROWS_AT_MOST = 12
const PROMPT_INDENT = 2
const SINCE_FROM = 41
const CLOSED_MARK = '\u25b8'
const OPENED_MARK = '\u25be'
const CLOSE_WITH_PROMPT = 'close with this prompt'
const CLOSE_AS_DONE = 'close as done'
const KEEP_OPEN = 'keep open'
const RAN_HEAD = 'ran in chat? you ran'
const WRITE_LABEL = 'write in prompt box'
const REJECT_LABEL = 'reject'

export type ForYouPress = {
  done: (id: number) => void
  answer: (id: number, text: string) => void
  accept: (id: number, text: string) => void
  typed: (id: number, text: string) => void
  write: (id: number) => void
  pick: (id: number, choice: number) => void
  reject: (id: number, reason: string) => void
  rejectNow: (id: number) => void
  undo: (id: number) => void
  reopen: (id: number) => void
  keepOpen: (id: number) => void
  keepRan: (id: number) => void
  unneeded: (id: number) => void
  said: (id: number) => void
  copy: (text: string, surface: RenderSurface, mark: CopyMark) => Promise<void>
  copyTask: (text: string, id: number, surface: RenderSurface) => Promise<void>
  opened: (id: number) => void
  clear: () => void
}

export type RowHold = { task: BoardTask; view: ForYouView; isBusy: boolean }

export type OwnFreeze = {
  ids: ReadonlySet<number>
  isExpanded: boolean
  hasFold: boolean
  hasBlock: boolean
  free: readonly string[]
}

export type ForYouView = {
  holds: ReadonlyMap<number, RowHold>
  hold: (id: number, hold: RowHold) => void
  guard: RowGuard
  own?: OwnFreeze | undefined
  list: BoardList
  now: number
  notes: ReadonlyMap<number, string>
  chat: ChatView
  isTurnRunning: boolean
  layout: RowLayout
  press: ForYouPress
  fields: Set<number>
  shownAtMost?: number
  otherOpen?: number
}

type TextStyle = Omit<TextProps, 'children'>

function rejectKey(id: number): string {
  return `reject:${String(id)}`
}

function saidKey(id: number): string {
  return `said:${String(id)}`
}

function openKey(id: number): string {
  return `for:${String(id)}`
}

function rowKey(id: number): string {
  return `task:for:${String(id)}`
}

function isSettled(task: BoardTask): boolean {
  return task.result !== undefined
}

function isOpen(task: BoardTask): boolean {
  return !isSettled(task) && task.isWithdrawn !== true
}

function markOf(
  task: BoardTask,
  signals: SignalLooks,
  isRefused: boolean,
): { mark: string; color: ThemeKey | undefined } {
  if (task.isWithdrawn === true) return { mark: signals.toDo.mark, color: undefined }
  if (!task.result) return signals.waitsForYou
  return isRefused || task.result.verb === 'rejected' ? signals.blocked : signals.done
}

function headParts(
  asked: readonly BoardTask[],
  signals: SignalLooks,
): { text: string; style: TextStyle }[] {
  const live = asked.filter((task) => task.isWithdrawn !== true)
  const open = live.filter((task) => !isSettled(task)).length
  const toSend = live.filter((task) => task.result?.isSent === false).length
  const sent = live.filter((task) => task.result?.isSent === true).length
  const parts: { text: string; style: TextStyle }[] = []
  if (open > 0) {
    parts.push({
      text: `${signals.waitsForYou.mark} ${String(open)} open`,
      style: { color: signals.waitsForYou.color },
    })
  }
  if (toSend > 0) {
    parts.push({
      text: `${parts.length > 0 ? ' · ' : ''}${String(toSend)} to send`,
      style: { dimColor: true },
    })
  }
  if (parts.length === 0 && sent > 0) {
    parts.push({
      text: `${signals.done.mark} all ${String(sent)} closed`,
      style: { color: signals.done.color },
    })
  }
  if (parts.length === 0) parts.push({ text: 'none open', style: { dimColor: true } })
  return parts
}

const HEAD_TITLE = 'For you'
const HEAD_GAP = '  '
const OTHER_WORDS = ['in other sessions', 'elsewhere', 'other'] as const

function fittedHead(
  parts: readonly { text: string; style: TextStyle }[],
  otherOpen: number,
  columns: number,
): { text: string; style: TextStyle }[] {
  let room = columns - displayWidth(`${HEAD_TITLE}${HEAD_GAP}`)
  const fits = parts.filter((part, index) => {
    const isShown = index === 0 || displayWidth(part.text) <= room
    if (isShown) room -= displayWidth(part.text)
    return isShown
  })
  if (otherOpen === 0 || fits.length < parts.length) return fits
  const other = OTHER_WORDS.map((words) => ` · ${String(otherOpen)} ${words}`).find(
    (text) => displayWidth(text) <= room,
  )
  return other === undefined ? fits : [...fits, { text: other, style: { dimColor: true } }]
}

function drawHead(
  elements: PaneElements,
  asked: readonly BoardTask[],
  otherOpen: number,
): RenderElement {
  const { Box, Text } = elements
  const parts = fittedHead(headParts(asked, elements.signals), otherOpen, elements.bodyColumns)
  return Box({
    key: 'for-you-head',
    flexDirection: 'row',
    children: [
      Text({ bold: true, children: HEAD_TITLE }),
      Text({ children: HEAD_GAP }),
      ...parts.map((part) => Text({ ...part.style, children: part.text })),
    ],
  })
}

function wrappedLines(
  elements: PaneElements,
  text: string,
  room: number,
  style: TextStyle = {},
): RenderElement[] {
  return text
    .split('\n')
    .flatMap((line) => wrappedText(line, Math.max(room, 1)))
    .map((line) => elements.Text({ ...style, children: line }))
}

function hanging(
  elements: PaneElements,
  key: string,
  head: { parts: readonly RenderElement[]; width: number },
  lines: readonly RenderElement[],
): RenderElement {
  const { Box, Text } = elements
  const [first, ...rest] = lines
  return Box({
    key,
    flexDirection: 'column',
    children: [
      Box({ flexDirection: 'row', children: [...head.parts, ...(first ? [first] : [])] }),
      ...rest.map((line) =>
        Box({ flexDirection: 'row', children: [Text({ children: ' '.repeat(head.width) }), line] }),
      ),
    ],
  })
}

function rowLine(
  elements: PaneElements,
  task: BoardTask,
  idWidth: number,
  view: ForYouView,
  isRefused: boolean,
): RenderElement {
  const { Text, Button } = elements
  const isWide = elements.bodyColumns >= WIDE_FROM
  const { mark, color } = markOf(task, elements.signals, isRefused)
  const isDim = task.isWithdrawn === true || staleFor(task, view.now, view.chat.kept) !== undefined
  const isOpen = task.result === undefined && !isDim
  const lead = `${mark} ${String(task.id).padStart(idWidth)} `
  const kind = `${(task.kind ?? 'do').padEnd(KIND_WIDTH)}${isWide ? '  ' : ' '}`
  const room = Math.max(elements.bodyColumns - displayWidth(lead) - displayWidth(kind), 1)
  const [first = '', ...rest] = wrappedText(escaped(task.title), room)
  const head = [
    Text({ color, dimColor: task.isWithdrawn === true, children: `${mark} ` }),
    Text({ dimColor: isDim, children: `${String(task.id).padStart(idWidth)} ` }),
    Text({ dimColor: true, children: kind }),
  ]
  const button = Button({
    key: `open:${openKey(task.id)}`,
    plain: true,
    onPress: () => {
      if (!view.layout.expanded.has(openKey(task.id))) view.press.opened(task.id)
      view.layout.toggle(openKey(task.id))
    },
    children: [Text({ bold: isOpen, dimColor: isDim, children: first })],
  })
  return hanging(
    elements,
    `row:for:${String(task.id)}`,
    { parts: head, width: displayWidth(lead) + displayWidth(kind) },
    [button, ...rest.map((line) => Text({ bold: isOpen, dimColor: isDim, children: line }))],
  )
}

function buttonWidth(label: string): number {
  return displayWidth(label) + BUTTON_CHROME
}

function packed(widths: readonly number[], room: number): number[][] {
  const lines: number[][] = []
  let width = 0
  widths.forEach((cells, index) => {
    const current = lines.at(-1)
    if (current !== undefined && width + BUTTON_GAP + cells <= room) {
      current.push(index)
      width += BUTTON_GAP + cells
      return
    }
    lines.push([index])
    width = cells
  })
  return lines
}

function buttonRow(elements: PaneElements, key: string, buttons: readonly RenderElement[]) {
  const { Box } = elements
  return Box({
    key,
    flexDirection: 'row',
    children: buttons.map((button, index) =>
      Box({ flexShrink: 0, marginLeft: index === 0 ? 0 : BUTTON_GAP, children: [button] }),
    ),
  })
}

function noteLine(elements: PaneElements, id: number, note: string): RenderElement {
  const lead = `${elements.signals.blocked.mark} ${NOT_SENT} `
  const room = elements.bodyColumns - UNDER_INDENT - displayWidth(lead)
  return hanging(
    elements,
    `note:${String(id)}`,
    {
      parts: [elements.Text({ color: SIGNALS.blocked.color, children: lead })],
      width: displayWidth(lead),
    },
    wrappedLines(elements, note, room),
  )
}

function optionOrder(count: number, best: number | undefined): number[] {
  const numbers = Array.from({ length: count }, (_value, at) => at + 1)
  return best === undefined ? numbers : [best, ...numbers.filter((number) => number !== best)]
}

function recommendedAnswer(task: BoardTask): string | undefined {
  const { recommended } = task
  return task.kind === 'answer' && typeof recommended === 'string' ? recommended : undefined
}

function drawsRecommendedButton(task: BoardTask, view: ForYouView): boolean {
  if (task.approves !== undefined || task.approve !== undefined) return false
  if (view.layout.expanded.has(rejectKey(task.id))) return false
  return recommendedOption(task) !== undefined || recommendedAnswer(task) !== undefined
}

function heldRow(task: BoardTask, holds: ForYouView['holds']): RowHold | undefined {
  const held = holds.get(task.id)
  return held?.isBusy === true || !isOpen(task) ? held : undefined
}

function recommendedHotkeys(
  shown: readonly BoardTask[],
  view: ForYouView,
): ReadonlyMap<number, string> {
  const keyed = shown.filter((task) => {
    const held = heldRow(task, view.holds)
    return drawsRecommendedButton(held?.task ?? task, held?.view ?? view)
  })
  return new Map(
    keyed.flatMap((task, index) => {
      const hotkey = RECOMMENDED_HOTKEYS[index]
      return hotkey === undefined ? [] : [[task.id, hotkey] as const]
    }),
  )
}

export function frozenOwn({
  own,
  layout,
}: Pick<ForYouView, 'layout' | 'own'>): OwnFreeze | undefined {
  return own?.isExpanded === layout.expanded.has(FOR_YOU_GROUP) ? own : undefined
}

type ShownView = Pick<ForYouView, 'layout' | 'holds' | 'own'>

function shownInPlace(
  asked: readonly BoardTask[],
  view: ShownView,
  atMost: number,
): readonly BoardTask[] {
  const { layout, holds } = view
  const frozen = frozenOwn(view)
  const isThere = ({ id }: BoardTask) => frozen === undefined || frozen.ids.has(id)
  const open = asked.filter(
    (task) => isOpen(task) && isThere(task) && heldRow(task, holds) === undefined,
  )
  const shown = new Set(layout.expanded.has(FOR_YOU_GROUP) ? open : open.slice(0, atMost))
  return asked.filter((task) => shown.has(task) || heldRow(task, holds) !== undefined)
}

function hasFoldDue(
  asked: readonly BoardTask[],
  shown: readonly BoardTask[],
  holds: ForYouView['holds'],
  atMost: number,
): boolean {
  const open = asked.filter((task) => isOpen(task) && heldRow(task, holds) === undefined)
  return open.length > atMost || open.some((task) => !shown.includes(task))
}

export function freezeOwn(view: ForYouView, free: readonly string[]): OwnFreeze {
  const asked = view.list.tasks.filter(isForPerson)
  const atMost = view.shownAtMost ?? OPEN_SHOWN
  const shown = shownInPlace(asked, view, atMost)
  return {
    ids: new Set(shown.map(({ id }) => id)),
    isExpanded: view.layout.expanded.has(FOR_YOU_GROUP),
    hasFold: hasFoldDue(asked, shown, view.holds, atMost),
    hasBlock: asked.length > 0,
    free,
  }
}

export function holdOwnRows(view: ForYouView, busyId?: number): void {
  const asked = view.list.tasks.filter(isForPerson)
  const kept = { ...view, notes: new Map(view.notes) }
  for (const task of shownInPlace(asked, view, view.shownAtMost ?? OPEN_SHOWN)) {
    if (isOpen(task) && view.holds.get(task.id)?.isBusy !== true) {
      view.hold(task.id, { task, view: kept, isBusy: task.id === busyId })
    }
  }
}

export function freeHotkeys({
  list,
  layout,
  now,
  holds,
  own,
}: Pick<ForYouView, 'list' | 'layout' | 'now' | 'holds' | 'own'>): readonly string[] {
  const frozen = frozenOwn({ layout, own })
  if (frozen !== undefined) return frozen.free
  const keyed = list.tasks
    .filter(isForPerson)
    .filter((task) => task.approves === undefined && task.approve === undefined)
    .filter((task) => (recommendedOption(task) ?? recommendedAnswer(task)) !== undefined)
  const shown = shownInPlace(list.tasks.filter(isForPerson), { layout, holds, own }, OPEN_SHOWN)
  const taken = keyed.filter(
    (task) =>
      shown.includes(task) || (task.result !== undefined && now - task.result.at < HOTKEY_HELD_MS),
  )
  return RECOMMENDED_HOTKEYS.slice(taken.length)
}

export function recommendedButton(
  elements: PaneElements,
  hotkey: string | undefined,
  text: string,
): { label: string; hotkey?: string; children: RenderElement[] } {
  const { Text } = elements
  const lead = hotkeyLead(hotkey)
  const starred = `${RECOMMENDED_MARK} ${text}`
  return {
    label: `${lead}${starred}`,
    ...hotkeyProp(hotkey),
    children: [
      ...(lead === '' ? [] : [Text({ children: lead })]),
      Text({ color: RECOMMENDED_COLOR, children: starred }),
    ],
  }
}

export function hotkeyLead(hotkey: string | undefined): string {
  return hotkey === undefined ? '' : `${hotkey}: `
}

export function hotkeyProp(hotkey: string | undefined): { hotkey?: string } {
  return hotkey === undefined ? {} : { hotkey }
}

function approvesLines(elements: PaneElements, task: BoardTask): RenderElement[] {
  const room = elements.bodyColumns - UNDER_INDENT
  const option = task.options?.[0]
  if (task.approve !== undefined && option !== undefined) {
    return wrappedLines(elements, `${option} fills: ${escaped(approveText(task.approve))}`, room)
  }
  if (task.approves === undefined) return []
  return wrappedLines(elements, `${APPROVES_LEAD}${escaped(task.approves)}`, room)
}

function optionRows(
  elements: PaneElements,
  task: BoardTask,
  view: ForYouView,
  hotkey: string | undefined,
): RenderElement[] {
  const { Box, Button, Text } = elements
  const id = String(task.id)
  const labels = (task.options ?? []).map((option) => escaped(option))
  const best = recommendedOption(task)
  const order = optionOrder(labels.length, best)
  const room = elements.bodyColumns - UNDER_INDENT
  const lead = hotkeyLead(hotkey)
  const starred = (label: string) => `${RECOMMENDED_MARK} ${label}`
  const shown = (number: number, label: string) =>
    number === best ? `${lead}${starred(label)}` : label
  const pick = (number: number, label: string) =>
    Button({
      key: `for-pick:${id}:${String(number)}`,
      label: shown(number, label),
      ...(number === best ? recommendedButton(elements, hotkey, label) : {}),
      onPress: () => {
        view.press.pick(task.id, number)
      },
    })
  const word = () => Text({ dimColor: true, children: RECOMMENDED_WORD })
  const labelOf = (number: number) => labels[number - 1] ?? ''
  const widths = order.map(
    (number) =>
      buttonWidth(shown(number, labelOf(number))) +
      (number === best ? BUTTON_GAP + displayWidth(RECOMMENDED_WORD) : 0),
  )
  if (widths.every((width) => width <= room)) {
    return packed(widths, room).map((line, index) =>
      buttonRow(
        elements,
        `options:${id}:${String(index)}`,
        line.flatMap((at) => {
          const number = order[at] ?? 0
          const button = pick(number, labelOf(number))
          return number === best ? [button, word()] : [button]
        }),
      ),
    )
  }
  return order.map((number) => {
    const width = buttonWidth(shown(number, String(number))) + BUTTON_GAP
    const lines = wrappedLines(elements, labelOf(number), room - width)
    const words =
      number === best
        ? wrappedLines(elements, RECOMMENDED_WORD, room - width, { dimColor: true })
        : []
    return hanging(
      elements,
      `options:${id}:${String(number - 1)}`,
      {
        parts: [
          Box({ flexShrink: 0, children: [pick(number, String(number))] }),
          elements.Text({ children: ' '.repeat(BUTTON_GAP) }),
        ],
        width,
      },
      [...lines, ...words],
    )
  })
}

function recommendedAnswerLines(
  elements: PaneElements,
  task: BoardTask,
  view: ForYouView,
  hotkey: string | undefined,
): RenderElement[] {
  const recommended = recommendedAnswer(task)
  if (recommended === undefined) return []
  const { Box, Button, Text } = elements
  const id = String(task.id)
  const text = `"${escaped(recommended)}"`
  const acceptLabel = `${hotkeyLead(hotkey)}${ACCEPT_LABEL}`
  const accept = Button({
    key: `for-accept:${id}`,
    label: acceptLabel,
    ...hotkeyProp(hotkey),
    onPress: () => {
      view.press.accept(task.id, recommended)
    },
  })
  const room = elements.bodyColumns - UNDER_INDENT
  const lead = Text({ dimColor: true, children: RECOMMENDED_LEAD })
  const leadWidth = displayWidth(RECOMMENDED_LEAD)
  const fits = leadWidth + displayWidth(text) + BUTTON_GAP + buttonWidth(acceptLabel) <= room
  if (fits) {
    return [
      Box({
        key: `recommended:${id}`,
        flexDirection: 'row',
        children: [
          lead,
          Text({ color: RECOMMENDED_COLOR, children: text }),
          Box({ flexShrink: 0, marginLeft: BUTTON_GAP, children: [accept] }),
        ],
      }),
    ]
  }
  return [
    hanging(
      elements,
      `recommended:${id}`,
      { parts: [lead], width: leadWidth },
      wrappedLines(elements, text, room - leadWidth, { color: RECOMMENDED_COLOR }),
    ),
    buttonRow(elements, `accept:${id}`, [accept]),
  ]
}

function rejectButton(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement {
  return elements.Button({
    key: `for-reject:${String(task.id)}`,
    label: REJECT_LABEL,
    onPress: () => {
      view.layout.toggle(rejectKey(task.id))
    },
  })
}

function writeRows(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const id = String(task.id)
  const write = elements.Button({
    key: `for-write:${id}`,
    label: WRITE_LABEL,
    onPress: () => {
      view.press.write(task.id)
    },
  })
  const buttons = [write, rejectButton(elements, task, view)]
  const widths = [buttonWidth(WRITE_LABEL), buttonWidth(REJECT_LABEL)]
  return packed(widths, elements.bodyColumns - UNDER_INDENT).map((line, index) =>
    buttonRow(
      elements,
      `write:${id}:${String(index)}`,
      line.flatMap((at) => buttons[at] ?? []),
    ),
  )
}

function rejectingLines(
  elements: PaneElements,
  task: BoardTask,
  view: ForYouView,
): RenderElement[] {
  const { Button, Input } = elements
  const id = String(task.id)
  const cancel = Button({
    key: `for-cancel:${id}`,
    label: 'cancel',
    onPress: () => {
      view.layout.toggle(rejectKey(task.id))
    },
  })
  const confirm = Input
    ? Input({
        key: `reason:${id}`,
        placeholder: 'Why? optional',
        submitLabel: 'Reject',
        onSubmit: (value) => {
          view.press.reject(task.id, value)
        },
      })
    : Button({
        key: `for-reject-now:${id}`,
        label: 'Reject',
        onPress: () => {
          view.press.rejectNow(task.id)
        },
      })
  return [confirm, cancel]
}

function openActions(
  elements: PaneElements,
  task: BoardTask,
  view: ForYouView,
  hotkey: string | undefined,
): RenderElement[] {
  const { Button, Input, Text } = elements
  const id = String(task.id)
  const note = view.notes.get(task.id)
  const notes = note === undefined ? [] : [noteLine(elements, task.id, note)]
  if (view.layout.expanded.has(rejectKey(task.id))) {
    return [...rejectingLines(elements, task, view), ...notes]
  }
  const reject = rejectButton(elements, task, view)
  switch (task.kind) {
    case 'answer': {
      const placeholder = elements.bodyColumns >= WIDE_FROM ? PLACEHOLDER_WIDE : PLACEHOLDER_NARROW
      const field = Input
        ? Input({
            key: `answer:${id}`,
            placeholder,
            submitLabel: 'Send',
            onInput: (value) => {
              view.press.typed(task.id, value)
            },
            onSubmit: (value) => {
              view.press.answer(task.id, value)
            },
          })
        : Text({ dimColor: true, children: `answer: /board answer ${id} <text>` })
      if (Input) view.fields.add(task.id)
      const last = Input ? writeRows(elements, task, view) : [reject]
      return [...recommendedAnswerLines(elements, task, view, hotkey), field, ...notes, ...last]
    }
    case 'decide':
      return [
        ...approvesLines(elements, task),
        ...optionRows(elements, task, view, hotkey),
        ...notes,
        reject,
      ]
    case 'do':
    case undefined: {
      const done = Button({
        key: `for-done:${id}`,
        label: 'done',
        onPress: () => {
          view.press.done(task.id)
        },
      })
      return [buttonRow(elements, `actions:${id}`, [done, reject]), ...notes]
    }
  }
}

const TO_SEND = ' · to send'

const PERSON_PHRASES: Record<BoardResultVerb, string> = {
  done: 'you: done',
  answered: 'you answered',
  chose: 'you chose',
  rejected: 'you rejected',
  dropped: 'you: not needed',
}

function claudePhrase(result: BoardResult): string {
  switch (result.how) {
    case 'not_needed':
      return 'Claude: not needed'
    case 'person_rejected':
      return 'Claude: you rejected'
    case 'person_did':
      if (result.verb === 'answered') return 'Claude: you answered'
      if (result.verb === 'chose') return 'Claude: you chose'
      return result.said === undefined && result.ran !== undefined
        ? 'Claude: you ran it'
        : 'Claude: you did it'
    case 'claude_did':
    case undefined:
      return 'Claude did it'
  }
}

function whoPhrase(result: BoardResult): string {
  if (result.by === 'claude') return claudePhrase(result)
  const phrase = PERSON_PHRASES[result.verb]
  return result.isSent ? phrase : `${phrase}${TO_SEND}`
}

function valueText(result: BoardResult): string | undefined {
  if (result.text === null || result.verb === 'done') return undefined
  return `"${result.text.split('\n').map(escaped).join('\n')}"`
}

function heardTexts(result: BoardResult): string[] {
  const { said, ran } = result
  return [
    ...(said === undefined ? [] : [`you said: "${escaped(said)}"`]),
    ...(ran === undefined ? [] : [`you ran: ${escaped(ran.text)} at ${logTime(ran.at, false)}`]),
  ]
}

function remarkTexts(result: BoardResult): string[] {
  if (result.by !== 'claude') return heardTexts(result)
  if (result.how === 'person_did' || result.how === 'person_rejected') return heardTexts(result)
  return result.note === undefined ? [] : [escaped(result.note)]
}

function actionButton(
  elements: PaneElements,
  task: BoardTask,
  view: ForYouView,
): { button: RenderElement; label: string } | undefined {
  const id = String(task.id)
  if (isClosedByClaude(task)) {
    const label = 'reopen'
    const button = elements.Button({
      key: `for-reopen:${id}`,
      label,
      onPress: () => {
        view.press.reopen(task.id)
      },
    })
    return { button, label }
  }
  if (task.result?.isSent !== false) return undefined
  const label = 'undo'
  const button = elements.Button({
    key: `for-undo:${id}`,
    label,
    onPress: () => {
      view.press.undo(task.id)
    },
  })
  return { button, label }
}

function whoLine(
  elements: PaneElements,
  task: BoardTask,
  result: BoardResult,
  view: ForYouView,
): RenderElement {
  const { Box, Text } = elements
  const key = `result:${String(task.id)}`
  const phrase = whoPhrase(result)
  const style: TextStyle = result.verb === 'rejected' ? { color: SIGNALS.blocked.color } : {}
  const room = elements.bodyColumns - UNDER_INDENT
  const action = actionButton(elements, task, view)
  const buttonWidth = action === undefined ? 0 : action.label.length + BUTTON_CHROME + BUTTON_GAP
  if (action !== undefined && displayWidth(phrase) + buttonWidth <= room) {
    return Box({
      key,
      flexDirection: 'row',
      children: [
        Box({
          flexDirection: 'row',
          flexGrow: 1,
          flexShrink: 1,
          children: [Text({ ...style, children: phrase })],
        }),
        Box({ flexShrink: 0, marginLeft: BUTTON_GAP, children: [action.button] }),
      ],
    })
  }
  return Box({
    key,
    flexDirection: 'column',
    children: [
      ...wrappedLines(elements, phrase, room, style),
      ...(action === undefined ? [] : [Box({ flexDirection: 'row', children: [action.button] })]),
    ],
  })
}

function closedLines(
  elements: PaneElements,
  task: BoardTask,
  result: BoardResult,
  view: ForYouView,
): RenderElement[] {
  const room = elements.bodyColumns - UNDER_INDENT
  const value = valueText(result)
  const valueStyle: TextStyle = result.verb === 'rejected' ? {} : { bold: true }
  return [
    whoLine(elements, task, result, view),
    ...(value === undefined ? [] : wrappedLines(elements, value, room, valueStyle)),
    ...remarkTexts(result).flatMap((remark) =>
      wrappedLines(elements, remark, room, { dimColor: true }),
    ),
  ]
}

const SENT_LEAD = 'sent '
const FILLED_LEAD = 'in your prompt box: '

function sentLine(elements: PaneElements, task: BoardTask, prompt: string): RenderElement {
  const width = displayWidth(SENT_LEAD)
  return hanging(
    elements,
    `sent:${String(task.id)}`,
    { parts: [elements.Text({ color: elements.signals.done.color, children: SENT_LEAD })], width },
    wrappedLines(elements, prompt, elements.bodyColumns - UNDER_INDENT - width),
  )
}

function settledLines(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const { result } = task
  if (!result) return []
  const note = result.isSent ? undefined : view.notes.get(task.id)
  const notes = note === undefined ? [] : [noteLine(elements, task.id, note)]
  const { prompt } = result
  if (prompt !== undefined && result.isFresh === true) {
    return [sentLine(elements, task, prompt), ...notes]
  }
  const room = elements.bodyColumns - UNDER_INDENT
  const filled =
    prompt !== undefined && !result.isSent
      ? wrappedLines(elements, `${FILLED_LEAD}${prompt}`, room, { dimColor: true })
      : []
  return [...notes, ...filled, ...closedLines(elements, task, result, view)]
}

function openedLines(elements: PaneElements, task: BoardTask, view: ForYouView) {
  if (!view.layout.expanded.has(openKey(task.id))) return []
  const asked =
    task.askedAt === undefined ? 'asked' : `asked ${elapsedText(view.now - task.askedAt)} ago`
  const by = task.kind === 'decide' ? ' · options by Claude' : ''
  const room = elements.bodyColumns - UNDER_INDENT
  return [
    ...askedRows(elements, task, view, { text: `${asked}${by}`, clock: asked }, room),
    ...(task.why === undefined
      ? []
      : wrappedLines(elements, escaped(task.why), room, { dimColor: true })),
    ...commandRows(elements, task, view),
    ...scriptRows(elements, task, view),
  ]
}

function askedRows(
  elements: PaneElements,
  task: BoardTask,
  view: ForYouView,
  { text, clock }: { text: string; clock: string },
  room: number,
): RenderElement[] {
  if (!isOpen(task)) return wrappedLines(elements, text, room, { dimColor: true })
  const button = elements.Button({
    key: `copy-task:${String(task.id)}`,
    label: COPY_LABEL,
    onPress: (press) => view.press.copyTask(taskMarkdown(task, clock), task.id, press.surface),
  })
  return besideButtons(elements, `asked:${String(task.id)}`, text, [{ button, label: COPY_LABEL }])
}

function copiedLabel(elements: PaneElements): string {
  return `${elements.signals.done.mark} ${COPIED_WORD}`
}

function copyLabel(elements: PaneElements, label: string, isCopied: boolean) {
  if (!isCopied) return { label }
  const copied = copiedLabel(elements)
  return {
    label: copied,
    children: [elements.Text({ color: elements.signals.done.color, children: copied })],
  }
}

function fullTitleLines(elements: PaneElements, task: BoardTask): RenderElement[] {
  if (task.fullTitle === undefined) return []
  const room = Math.max(elements.bodyColumns - UNDER_INDENT, 1)
  return wrappedLines(elements, escaped(task.fullTitle), room)
}

function openedRow(elements: PaneElements, task: BoardTask): RenderElement[] {
  if (task.kind !== 'do' || task.openedAt === undefined || !isOpen(task)) return []
  const room = elements.bodyColumns - UNDER_INDENT
  const text = `opened by you at ${logTime(task.openedAt, false)}`
  return wrappedLines(elements, text, room, { dimColor: true })
}

function scriptRows(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const { script } = task
  if (task.kind !== 'do' || script === undefined || !isOpen(task)) return []
  const { Button, Text } = elements
  const lines = scriptLines(script)
  const noun = lines.length === 1 ? 'line' : 'lines'
  const look = copyLabel(elements, COPY_SCRIPT_LABEL, task.isScriptCopied === true)
  const button = Button({
    key: `copy-script:${String(task.id)}`,
    ...look,
    onPress: (press) => view.press.copy(script, press.surface, { id: task.id, isScript: true }),
  })
  const room = Math.max(elements.bodyColumns - UNDER_INDENT, 1)
  return [
    ...besideButtons(
      elements,
      `script:${String(task.id)}`,
      `script · ${String(lines.length)} ${noun}`,
      [{ button, label: look.label }],
    ),
    ...lines.map((line) =>
      Text({
        dimColor: true,
        mono: true,
        children: fitted(controlsEscaped(line.replace(TAB, TAB_SHOWN)), room),
      }),
    ),
  ]
}

function commandRows(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  if (task.kind !== 'do' || task.commands === undefined || !isOpen(task)) return []
  const { Box, Button, Text } = elements
  const id = String(task.id)
  const copied = new Set(task.copied ?? [])
  return task.commands.map((line, index) => {
    const look = copyLabel(elements, COPY_LABEL, copied.has(index))
    const room = elements.bodyColumns - UNDER_INDENT - BUTTON_GAP - displayWidth(look.label)
    return Box({
      key: `command:${id}:${String(index)}`,
      flexDirection: 'row',
      children: [
        Box({
          flexDirection: 'row',
          flexGrow: 1,
          flexShrink: 1,
          children: [
            Text({
              dimColor: true,
              mono: true,
              children: fitted(controlsEscaped(line), Math.max(room, 1)),
            }),
          ],
        }),
        Box({
          flexShrink: 0,
          marginLeft: BUTTON_GAP,
          children: [
            Button({
              key: `copy:${id}:${String(index)}`,
              ...look,
              plain: true,
              onPress: (press) =>
                view.press.copy(line, press.surface, { id: task.id, line: index }),
            }),
          ],
        }),
      ],
    })
  })
}

type Labelled = { button: RenderElement; label: string }

function besideButtons(
  elements: PaneElements,
  key: string,
  text: string,
  buttons: readonly Labelled[],
): RenderElement[] {
  const { Box, Text } = elements
  const room = elements.bodyColumns - UNDER_INDENT
  const style: TextStyle = { dimColor: true }
  const width = buttons.reduce(
    (sum, one) => sum + BUTTON_GAP + displayWidth(one.label) + BUTTON_CHROME,
    0,
  )
  if (displayWidth(text) + width <= room) {
    return [
      Box({
        key,
        flexDirection: 'row',
        children: [
          Box({
            flexDirection: 'row',
            flexGrow: 1,
            flexShrink: 1,
            children: [Text({ ...style, children: text })],
          }),
          ...buttons.map((one) =>
            Box({ flexShrink: 0, marginLeft: BUTTON_GAP, children: [one.button] }),
          ),
        ],
      }),
    ]
  }
  const lines = packed(
    buttons.map((one) => buttonWidth(one.label)),
    room,
  )
  return [
    ...wrappedLines(elements, text, room, style),
    ...lines.map((line, index) =>
      buttonRow(
        elements,
        `${key}:${String(index)}`,
        line.flatMap((at) => buttons[at]?.button ?? []),
      ),
    ),
  ]
}

function closeLabel(elements: PaneElements, task: BoardTask, mark: ChatMark): string {
  const option = escaped(task.options?.[mark.option - 1] ?? String(mark.option))
  const label = `close as ${option}`
  const room = elements.bodyColumns - UNDER_INDENT
  return displayWidth(label) + BUTTON_CHROME <= room ? label : `close as ${String(mark.option)}`
}

function chatLines(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const mark = view.chat.marks.get(task.id)
  if (mark === undefined || task.kind !== 'decide') return []
  const id = String(task.id)
  const closeAs = closeLabel(elements, task, mark)
  const close = elements.Button({
    key: `for-chat-close:${id}`,
    label: closeAs,
    onPress: () => {
      view.press.pick(task.id, mark.option)
    },
  })
  const keepLabel = 'still open'
  const keep = elements.Button({
    key: `for-chat-open:${id}`,
    label: keepLabel,
    onPress: () => {
      view.press.keepOpen(task.id)
    },
  })
  const text = `answered in chat? you said "${escaped(mark.said)}" · ${logTime(mark.at, false)}`
  return besideButtons(elements, `chat:${id}`, text, [
    { button: close, label: closeAs },
    { button: keep, label: keepLabel },
  ])
}

function ranLines(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const ran = ranMark(view.chat, task)
  if (ran === undefined || view.layout.expanded.has(rejectKey(task.id))) return []
  const id = String(task.id)
  const close = elements.Button({
    key: `for-ran-close:${id}`,
    label: CLOSE_AS_DONE,
    onPress: () => {
      view.press.done(task.id)
    },
  })
  const keep = elements.Button({
    key: `for-ran-open:${id}`,
    label: KEEP_OPEN,
    onPress: () => {
      view.press.keepRan(task.id)
    },
  })
  const room = elements.bodyColumns - UNDER_INDENT
  const note = view.notes.get(task.id)
  const text = `"${escaped(shownCommand(ran))}" at ${logTime(ran.at, false)}`
  return [
    ...wrappedLines(elements, RAN_HEAD, room, { dimColor: true }),
    ...besideButtons(elements, `ran:${id}`, text, [
      { button: close, label: CLOSE_AS_DONE },
      { button: keep, label: KEEP_OPEN },
    ]),
    ...(note === undefined ? [] : [noteLine(elements, task.id, note)]),
  ]
}

function staleLines(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const open = staleFor(task, view.now, view.chat.kept)
  if (open === undefined) return []
  const id = String(task.id)
  const label = 'not needed'
  const button = elements.Button({
    key: `for-unneeded:${id}`,
    label,
    onPress: () => {
      view.press.unneeded(task.id)
    },
  })
  const text = `open ${openText(open)} · still needed?`
  return besideButtons(elements, `stale:${id}`, text, [{ button, label }])
}

function hintCommands(task: BoardTask, view: ForYouView): readonly [string, string] {
  const id = String(task.id)
  const hasPrompt = promptsSince(view.chat, task) !== undefined
  if (ranMark(view.chat, task) !== undefined) return [`/board done ${id}`, `/board keep ${id}`]
  const reject = `/board reject ${id}`
  const said = `/board said ${id}`
  switch (task.kind) {
    case 'answer':
      return hasPrompt ? [said, reject] : [`/board answer ${id} your words`, reject]
    case 'decide':
      return [`/board pick ${id} ${String(recommendedOption(task) ?? 1)}`, reject]
    case 'do':
    case undefined:
      return hasPrompt ? [said, `/board done ${id}`] : [`/board done ${id}`, reject]
  }
}

function promptRows(elements: PaneElements, text: string): RenderElement[] {
  const room = Math.max(elements.bodyColumns - UNDER_INDENT - PROMPT_INDENT, 1)
  const lines = maskedCredentials(text)
    .split('\n')
    .map((line) => escaped(line))
  const rows = `"${lines.join('\n')}"`.split('\n').flatMap((line) => wrappedText(line, room))
  const shown = rows.slice(0, PROMPT_ROWS_AT_MOST)
  const isCut = rows.length > PROMPT_ROWS_AT_MOST
  const lastShown = shown.length - 1
  const cutRow = (row: string, index: number) =>
    isCut && index === lastShown ? fitted(`${row}\u2026`, room) : row
  return shown.map((row, index) =>
    elements.Text({ children: `${' '.repeat(PROMPT_INDENT)}${cutRow(row, index)}` }),
  )
}

function promptLines(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const since = promptsSince(view.chat, task)
  if (since === undefined) return []
  const { Button, Text } = elements
  const id = String(task.id)
  const isOpened = view.layout.expanded.has(saidKey(task.id))
  const noun = since.count === 1 ? 'prompt' : 'prompts'
  const asked = elements.bodyColumns >= SINCE_FROM ? ' since asked' : ''
  const mark = isOpened ? OPENED_MARK : CLOSED_MARK
  const text = `${mark} ${String(since.count)} ${noun}${asked} · last ${logTime(since.last.at, false)}`
  const count = Button({
    key: `for-said-open:${id}`,
    plain: true,
    onPress: () => {
      view.layout.toggle(saidKey(task.id))
    },
    children: [Text({ dimColor: true, children: text })],
  })
  const close = Button({
    key: `for-said:${id}`,
    label: CLOSE_WITH_PROMPT,
    onPress: () => {
      view.press.said(task.id)
    },
  })
  return [
    buttonRow(elements, `said-count:${id}`, [count]),
    ...(isOpened ? promptRows(elements, since.last.text) : []),
    buttonRow(elements, `said-close:${id}`, [close]),
  ]
}

function hintLines(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const [first, second] = hintCommands(task, view)
  const room = elements.bodyColumns - UNDER_INDENT
  const style: TextStyle = { dimColor: true }
  if (elements.bodyColumns < HINT_BOTH_FROM) return wrappedLines(elements, first, room, style)
  const joined = `${first}${HINT_JOIN}${second}`
  if (displayWidth(joined) <= room) return wrappedLines(elements, joined, room, style)
  return [
    ...wrappedLines(elements, first, room, style),
    ...wrappedLines(elements, second, room, style),
  ]
}

function holdLines(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const hold = view.chat.holds.get(task.id)
  if (hold === undefined) return []
  const room = elements.bodyColumns - UNDER_INDENT
  const style: TextStyle = { dimColor: true }
  const time = logTime(hold.at, false)
  if (hold.by === 'person') {
    return wrappedLines(elements, `kept open by you at ${time}`, room, style)
  }
  return [
    ...wrappedLines(elements, `kept open by Claude at ${time}:`, room, style),
    ...wrappedLines(elements, `"${escaped(hold.reason ?? '')}"`, room, style),
  ]
}

function withdrawnText(task: BoardTask): string {
  return task.result ? 'withdrawn by Claude · answer sent' : 'withdrawn by Claude'
}

function drawTask(
  elements: PaneElements,
  task: BoardTask,
  idWidth: number,
  view: ForYouView,
  hotkey: string | undefined,
): RenderElement {
  const { Box, Text } = elements
  const held = heldRow(task, view.holds)
  const asked = held?.task ?? task
  const shown = pressableView(task, view)
  const line = rowLine(elements, task, idWidth, shown, hasNote(task, view))
  const inner = held === undefined ? elements : dimButtons(elements)
  const ran = asked.result === undefined ? ranLines(inner, asked, shown) : []
  const hints = () => hintLines(elements, asked, shown)
  const under =
    asked.isWithdrawn === true
      ? [Text({ dimColor: true, children: withdrawnText(asked) })]
      : asked.result
        ? settledLines(elements, asked, shown)
        : [
            ...holdLines(elements, asked, shown),
            ...promptLines(inner, asked, shown),
            ...chatLines(inner, asked, shown),
            ...staleLines(inner, asked, shown),
            ...(ran.length > 0 ? ran : openActions(inner, asked, shown, hotkey)),
            ...(held === undefined
              ? hintsOrMoved(elements, task, view, hints())
              : heldSign(elements, task, settledView(view, noteOf(task, view)), {
                  isBusy: held.isBusy,
                  most: hints().length,
                })),
          ]
  return Box({
    key: rowKey(task.id),
    flexDirection: 'column',
    children: [
      line,
      Box({
        flexDirection: 'column',
        paddingLeft: UNDER_INDENT,
        children: [
          ...fullTitleLines(inner, asked),
          ...openedRow(inner, asked),
          ...openedLines(inner, asked, shown),
          ...under,
        ],
      }),
    ],
  })
}

function hintsOrMoved(
  elements: PaneElements,
  task: BoardTask,
  view: ForYouView,
  hints: readonly RenderElement[],
): readonly RenderElement[] {
  if (!view.guard.isRefused(rowKey(task.id))) return hints
  const { color } = elements.signals.blocked
  const room = Math.max(elements.bodyColumns - UNDER_INDENT, 1)
  const sign = elements.Text({ color, children: fitted(MOVED_SIGN, room) })
  return filled(elements, [sign], hints.length)
}

const RECEIVED = 'received'

function ignoredPress(note: () => void): ForYouPress {
  const copy = () => {
    note()
    return Promise.resolve()
  }
  return {
    done: note,
    answer: note,
    accept: note,
    typed: () => undefined,
    write: note,
    pick: note,
    reject: note,
    rejectNow: note,
    undo: note,
    reopen: note,
    keepOpen: note,
    keepRan: note,
    unneeded: note,
    said: note,
    copy,
    copyTask: copy,
    opened: note,
    clear: () => undefined,
  }
}

function dimButtons(elements: PaneElements): PaneElements {
  return { ...elements, Button: (props) => elements.Button({ ...props, dimColor: true }) }
}

function inertView(view: ForYouView, note: () => void): ForYouView {
  const { expanded } = view.layout
  return {
    ...view,
    press: ignoredPress(note),
    layout: { expanded, toggle: note, toggleAmong: note },
  }
}

function settledView(view: ForYouView, note: () => void): ForYouView {
  const { press, layout } = view
  return {
    ...view,
    press: {
      ...press,
      undo: (id) => {
        note()
        press.undo(id)
      },
      reopen: (id) => {
        note()
        press.reopen(id)
      },
    },
    layout: {
      ...layout,
      toggle: (key, focus) => {
        note()
        layout.toggle(key, focus)
      },
    },
  }
}

function noteOf(task: BoardTask, view: ForYouView, at = rowKey(task.id)): () => void {
  return () => {
    view.guard.note(rowKey(task.id), at)
  }
}

function pressableView(task: BoardTask, view: ForYouView): ForYouView {
  const held = heldRow(task, view.holds)
  const note = noteOf(task, view)
  if (held !== undefined) return inertView(held.view, note)
  return isOpen(task) ? view : settledView(view, note)
}

function signLines(
  elements: PaneElements,
  lead: string,
  result: BoardResult | undefined,
  most: number,
): RenderElement[] {
  const room = elements.bodyColumns - UNDER_INDENT
  const value = result === undefined ? undefined : valueText(result)
  const style: TextStyle = { color: elements.signals.done.color }
  const whole = wrappedLines(elements, value === undefined ? lead : `${lead} ${value}`, room, style)
  const sign = whole.length <= most ? whole : wrappedLines(elements, lead, room, style)
  return filled(elements, sign, most)
}

function filled(
  elements: PaneElements,
  lines: readonly RenderElement[],
  most: number,
): RenderElement[] {
  const empty = Array.from({ length: Math.max(most - lines.length, 0) }, () =>
    elements.Text({ children: ' ' }),
  )
  return [...lines, ...empty]
}

function heldSign(
  elements: PaneElements,
  task: BoardTask,
  view: ForYouView,
  { isBusy, most }: { isBusy: boolean; most: number },
): RenderElement[] {
  const { result } = task
  if (isBusy) return signLines(elements, RECEIVED, result, most)
  if (task.isWithdrawn === true) return signLines(elements, withdrawnText(task), undefined, most)
  if (result?.isSent === true && !isClosedByClaude(task)) {
    return signLines(elements, SENT_LEAD.trim(), result, most)
  }
  const lines = settledRows(elements, task, view)
  if (lines.length > most && hasNote(task, view)) {
    const room = Math.max(elements.bodyColumns - UNDER_INDENT, 1)
    const text = fitted(`${elements.signals.blocked.mark} ${NOT_SENT} ${SEE_BELOW}`, room)
    return filled(elements, [elements.Text({ color: SIGNALS.blocked.color, children: text })], most)
  }
  return filled(elements, lines.slice(0, most), most)
}

function hasNote(task: BoardTask, view: ForYouView): boolean {
  return task.result?.isSent === false && view.notes.has(task.id)
}

function singleRows(element: RenderElement): RenderElement[] {
  if (element.type !== 'Box' || element.props?.flexDirection !== 'column') return [element]
  return (element.children ?? []).filter(isElement).flatMap(singleRows)
}

function settledRows(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  return settledLines(elements, task, view).flatMap(singleRows)
}

function overflowLines(elements: PaneElements, task: BoardTask, view: ForYouView): RenderElement[] {
  const { Box, Text } = elements
  const held = heldRow(task, view.holds)
  if (held === undefined || held.isBusy || task.isWithdrawn === true) return []
  if (task.result?.isSent === true && !isClosedByClaude(task)) return []
  const most = hintLines(elements, held.task, held.view).length
  const key = `${rowKey(task.id)}:more`
  const lines = settledRows(elements, task, settledView(view, noteOf(task, view, key)))
  const rest = lines.length > most && hasNote(task, view) ? lines : lines.slice(most)
  if (rest.length === 0) return []
  return [
    Text({ dimColor: true, children: `More of task ${String(task.id)}:` }),
    Box({ key, flexDirection: 'column', paddingLeft: UNDER_INDENT, children: rest }),
  ]
}

function holdingPress(view: ForYouView, shown: readonly BoardTask[]): ForYouPress {
  const { press, holds, guard } = view
  const typed = (id: number, run: () => void) => {
    if (holds.get(id)?.isBusy === true) return
    guard.note(rowKey(id))
    holdOwnRows(view, id)
    run()
  }
  const still = (id: number, run: () => void) => {
    if (guard.take(rowKey(id))) run()
  }
  const held = (id: number, run: () => void) => {
    still(id, () => {
      typed(id, run)
    })
  }
  return {
    ...press,
    done: (id) => {
      held(id, () => {
        press.done(id)
      })
    },
    answer: (id, text) => {
      typed(id, () => {
        press.answer(id, text)
      })
    },
    accept: (id, text) => {
      held(id, () => {
        press.accept(id, text)
      })
    },
    pick: (id, choice) => {
      const task = shown.find((one) => one.id === id)
      const isFill = task !== undefined && approvalText(task, choice) !== undefined
      const run = () => {
        press.pick(id, choice)
      }
      if (isFill) still(id, run)
      else held(id, run)
    },
    reject: (id, reason) => {
      typed(id, () => {
        press.reject(id, reason)
      })
    },
    rejectNow: (id) => {
      held(id, () => {
        press.rejectNow(id)
      })
    },
    unneeded: (id) => {
      held(id, () => {
        press.unneeded(id)
      })
    },
    said: (id) => {
      held(id, () => {
        press.said(id)
      })
    },
  }
}

export function drawForYou(elements: PaneElements, drawn: ForYouView): RenderElement[] {
  const { Text, Button } = elements
  const asked = drawn.list.tasks.filter(isForPerson)
  const frozen = frozenOwn(drawn)
  if (asked.length === 0 || frozen?.hasBlock === false) return []
  const atMost = drawn.shownAtMost ?? OPEN_SHOWN
  const shown = shownInPlace(asked, drawn, atMost)
  const view = { ...drawn, press: holdingPress(drawn, shown) }
  const idWidth = Math.max(...asked.map((task) => String(task.id).length))
  const isHeld = (task: BoardTask) => heldRow(task, view.holds) !== undefined
  const open = asked.filter((task) => isOpen(task) && !isHeld(task))
  const toSend = asked.filter((task) => task.result?.isSent === false)
  const withdrawn = asked.filter((task) => task.isWithdrawn === true && !isHeld(task))
  const isFresh = (task: BoardTask) => task.result?.isFresh === true && task.isWithdrawn !== true
  const fresh = asked.filter((task) => isFresh(task) && !isHeld(task))
  const sent = asked.filter(
    (task) =>
      task.result?.isSent === true && task.isWithdrawn !== true && !isFresh(task) && !isHeld(task),
  )
  const isAllOpenShown = open.every((task) => shown.includes(task))
  const isUnfolded = view.layout.expanded.has(FOR_YOU_GROUP)
  const isSentShown = view.layout.expanded.has(ANSWERED_GROUP)
  const hotkeys = recommendedHotkeys(shown, view)
  const isFoldDue = hasFoldDue(asked, shown, view.holds, atMost)
  const noFold = frozen?.hasFold === true ? Text({ children: ' ' }) : null
  const draw = (task: BoardTask) => drawTask(elements, task, idWidth, view, hotkeys.get(task.id))
  const sentCount = String(sent.length)
  return [
    drawHead(elements, asked, view.otherOpen ?? 0),
    ...shown.map(draw),
    isFoldDue && frozen?.hasFold !== false
      ? Button({
          key: isUnfolded ? 'for-fewer' : 'for-more',
          label: isAllOpenShown
            ? `first ${String(atMost)} for you`
            : `+${String(open.filter((task) => !shown.includes(task)).length)} more for you`,
          onPress: () => {
            view.layout.toggle(FOR_YOU_GROUP, isUnfolded ? 'for-more' : 'for-fewer')
          },
        })
      : noFold,
    ...shown
      .filter((task) => frozen === undefined || hasNote(task, view))
      .flatMap((task) => overflowLines(elements, task, view)),
    ...fresh.map(draw),
    ...toSend.filter((task) => !isHeld(task)).map(draw),
    ...withdrawn.map(draw),
    ...(toSend.length > 0
      ? wrappedLines(elements, seenManyText(view.isTurnRunning), elements.bodyColumns, {
          dimColor: true,
        })
      : []),
    sent.length > 0
      ? Button({
          key: 'for-answered',
          label: isSentShown ? `hide ${sentCount} closed` : `+${sentCount} closed`,
          onPress: () => {
            view.layout.toggle(ANSWERED_GROUP)
          },
        })
      : null,
    ...(isSentShown ? sent.map(draw) : []),
    isSentShown && sent.length > 0
      ? Button({ key: 'for-clear', label: 'clear done', onPress: view.press.clear })
      : null,
    Text({ dimColor: true, children: '\u2500'.repeat(elements.bodyColumns) }),
  ].filter((element) => element !== null)
}
