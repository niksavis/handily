import type {
  EngineInterface,
  Register,
  RenderElement,
  RenderSurface,
  RenderViewport,
} from 'claude-code'
import type { ReplyViewFold, ReplyViewHeld, ReplyViewMode } from '../types'
import { BUTTON_GONE, COPY_FAILED, copiedParts, copyRefusalParts } from './copy-toast'
import {
  blockCopyOf,
  copyMarkKey,
  COPY_WORD,
  DEFAULT_COLUMNS,
  DRAWN_CHARACTERS_AT_MOST,
  drawsAsDiagram,
  plural,
  REPLY_COPY_LABEL,
  replyCopy,
  replyTree,
  replyWidth,
  type BlockCopy,
  type BlockKind,
  type CopyLayout,
  type KeptReply,
  type ButtonAction,
  type ReplyActions,
  type ReplyMarks,
} from './draw'
import { writeCapability, type CapabilityHost, type CapabilityVariable } from './capability'
import { DEFAULT_REPLY_STYLE, isReplyStyle, REPLY_STYLES, type ReplyStyle } from './frame'
import { foldId, pressFold, type FoldPort } from './fold-press'
import {
  LESS_ARGUMENT,
  MORE_ARGUMENT,
  newLongReplies,
  noteLong,
  runFoldKey,
  type FoldKeysPort,
} from './fold-keys'
import {
  clearDrafts,
  closeDraft,
  draftIdOf,
  draftOf,
  hasLeftPlace,
  keptReplyOf,
  leavePlace,
  newDrafts,
  showDraft,
  type Draft,
  type Drafts,
} from './draft'
import { diagramHint } from './hint'
import {
  DEFAULT_STREAMING,
  heldStep,
  isStreaming,
  progressText,
  STREAMINGS,
  type HoldPort,
  type PartsPort,
  type Streaming,
} from './holdback'
import { jumpTo, PROMPTS_PANE, railCommandOf, runRailCommand, type RailPort } from './jump'
import { DEFAULT_HEADING_STYLE, HEADING_STYLES, isHeadingStyle, type HeadingStyle } from './blocks'
import {
  endTimeOf,
  isEngineTurnLine,
  isTurnLineRow,
  isWorkRunning,
  keepChangedTurnDurationSetting,
  keepTurnDurationSetting,
  keepTurnEnd,
  noteWorkChange,
  showsTurnDuration,
  turnLine,
} from './footer'
import { blocksOf, type Block } from './markdown'
import { DRAWN_DIAGRAM_KINDS, DRAWN_HEADER_WORDS } from './mermaid'
import { newPartReader } from './parts'
import {
  answerPresses,
  newPressSite,
  offer,
  rowPresses,
  type DrawnRow as PressedRow,
  type PressPort,
  type PressSite,
} from './press'
import { isAsk, structuredMarkdown } from './plain-text'
import {
  DEFAULT_PROMPT_STYLE,
  drawnPrompt,
  framedPrompt,
  isPromptStyle,
  PROMPT_STYLES,
  type PromptLook,
  type PromptStyle,
} from './prompt'
import { DEFAULT_SIDE_BY_SIDE, isSideBySide, SIDE_BY_SIDE, type SideBySide } from './side'
import { codeFoldKeysOf } from './syntax'
import {
  addPrompt,
  clearRail,
  endTurn,
  isTurnRunning,
  newRail,
  noteCompaction,
  noteTool,
  promptNumberOf,
  promptsOf,
  promptTextOf,
  type Rail,
} from './rail'
import { keepChangedPaletteSetting, keepPaletteSetting, shownPalette } from './palette-setting'
import { drawRail, railSeatOf } from './rail-pane'
import {
  MESSAGE_FOLD_KEY,
  MESSAGE_PANE,
  drawMessagePane,
  newMessageSite,
  peerMessage,
  peerRow,
  pressMessage,
  keepMessage,
  pickedMessage,
  showMessage,
  widestAfter,
  type MessagePort,
  type MessageSeat,
  type MessageSite,
  type PeerMessage,
} from './peer'
import { DEFAULT_TABLE_STYLE, isTableStyle, TABLE_STYLES, type TableStyle } from './table'
import { timeFormatOf } from './turn-time'
import type { GlyphSet } from './glyphs'
import { keepChangedGlyphSetting, keepGlyphSetting, paneGlyphs, showGlyphToast } from './toasting'

const COMMAND = 'replies'
const MODE = { plugin: 'handily-reply-view', key: 'mode' } as const
const RAIL_VERSION = { plugin: 'handily-reply-view', key: 'railVersion' } as const
const HINTS = { plugin: 'handily-reply-view', key: 'hints' } as const
const COPIED = { plugin: 'handily-reply-view', key: 'copied' } as const
const PLACE_LEFT_WITHIN_MS = 100

const HELD = { plugin: 'handily-reply-view', key: 'held' } as const
const DRAWN_PARTS = { plugin: 'handily-reply-view', key: 'drawnParts' } as const
const VIEWED_MESSAGE = { plugin: 'handily-reply-view', key: 'viewedMessage' } as const
const HINTS_ARGUMENT = 'hints'
const MESSAGE_ARGUMENT = 'message'
const COPY_ARGUMENT = 'copy'
const REPLY_WORD = 'reply'
const COPY_REPLY_COMMAND = `/replies ${COPY_ARGUMENT} ${REPLY_WORD}`
const MARKETPLACE_SUFFIX = /@.*$/
const HIGHLIGHTS = ['on', 'off'] as const

type Highlight = (typeof HIGHLIGHTS)[number]

type NoHintCause = { reason: string; remedy: string }

type HintRule = { defaultMode: ReplyViewMode; drawsDiagrams: boolean }

const DEFAULT_HIGHLIGHT: Highlight = 'on'

type CheckedSetting = {
  key: string
  options: readonly string[]
  fallback: string
  isOption: (value: unknown) => boolean
}

function isHighlight(value: unknown): value is Highlight {
  return HIGHLIGHTS.some((option) => option === value)
}

const CHECKED_SETTINGS: readonly CheckedSetting[] = [
  {
    key: 'tableStyle',
    options: TABLE_STYLES,
    fallback: `Drawing ${DEFAULT_TABLE_STYLE}.`,
    isOption: isTableStyle,
  },
  {
    key: 'highlight',
    options: HIGHLIGHTS,
    fallback: `Highlight stays ${DEFAULT_HIGHLIGHT}.`,
    isOption: isHighlight,
  },
  {
    key: 'headingStyle',
    options: HEADING_STYLES,
    fallback: `Drawing ${DEFAULT_HEADING_STYLE}.`,
    isOption: isHeadingStyle,
  },
  {
    key: 'promptStyle',
    options: PROMPT_STYLES,
    fallback: `Drawing ${DEFAULT_PROMPT_STYLE}.`,
    isOption: isPromptStyle,
  },
  {
    key: 'replyStyle',
    options: REPLY_STYLES,
    fallback: `Reply style stays ${DEFAULT_REPLY_STYLE}.`,
    isOption: isReplyStyle,
  },
  {
    key: 'sideBySide',
    options: SIDE_BY_SIDE,
    fallback: `Side by side stays ${DEFAULT_SIDE_BY_SIDE}.`,
    isOption: isSideBySide,
  },
  {
    key: 'streaming',
    options: STREAMINGS,
    fallback: `Streaming stays ${DEFAULT_STREAMING}.`,
    isOption: isStreaming,
  },
]

const ON_TEXT =
  'on for this session. A reply longer than 30 lines folds to its first lines. Tables draw in a full box, or with rules between their columns when the Table style setting is rules. Numbers, durations, versions and paths in replies draw in their own colours unless the Highlight setting is off. Tables and code blocks get copy buttons.'
const PROMPT_TEXTS: Readonly<Record<PromptStyle, string>> = {
  rule: 'Each prompt that you type opens under a rule labelled you.',
  bar: 'Each prompt that you type draws with a bar at its left and the label you under it.',
  bubble: 'Each prompt that you type draws in a frame at the right under the label you.',
}
const OFF_TEXT = 'off for this session. Replies and prompts draw as Claude Code draws them.'
const HINTS_ON_STATE = 'diagram hints on for this session.'
const HINTS_ON_TEXT = `${HINTS_ON_STATE} Each prompt that you type carries one hint about mermaid diagrams, about 240 tokens.`
const VIEW_OFF_CAUSE: NoHintCause = {
  reason: 'the reply view is off',
  remedy: '/replies turns the reply view on.',
}
const DIAGRAMS_OFF_CAUSE: NoHintCause = {
  reason: 'the diagrams setting is off',
  remedy: 'Set the diagrams setting to on in /config.',
}
const HINTS_OFF_TEXT = 'diagram hints off for this session. A prompt that you type carries no hint.'
const USAGE_TEXT =
  '/replies turns the reply view off or on for this session. /replies hints turns the diagram hints off or on. /replies copy diagram, chart, table, code or reply copies that block of the last reply. /replies more opens the last long reply, and /replies less folds the last opened reply. /replies prompts opens or closes the prompts tab, /replies next and /replies prev move to the next or the previous prompt, and /replies prompt and a number moves to that prompt. /replies message opens the last message from another session in the message tab, and /replies message and a number an earlier one. Set the defaults with the plugin\'s "mode" and "diagramHints" settings.'
const NO_REPLY_TEXT = 'No reply to copy yet. /replies copy reads the last reply of this session.'

const BLOCK_NAMES: Readonly<Record<BlockKind, string>> = {
  diagram: 'diagram',
  chart: 'chart',
  table: 'table',
  code: 'code block',
}

function isBlockKind(word: string): word is BlockKind {
  return Object.hasOwn(BLOCK_NAMES, word)
}

function hasBulletOn(surface: RenderSurface): boolean {
  return surface === 'terminal'
}

function lastCopyOf(reply: string, kind: BlockKind, layout: CopyLayout): BlockCopy | null {
  const copies = blocksOf(reply).map((block) => blockCopyOf(block, layout))
  return copies.findLast((copy) => copy?.kind === kind)?.copy ?? null
}

function noBlockText(kind: BlockKind): string {
  return `The last reply has no ${BLOCK_NAMES[kind]}. ${COPY_REPLY_COMMAND} copies the whole reply.`
}

function lineCount(text: string): number {
  const kept = text.replace(/\r?\n$/, '')
  return kept === '' ? 0 : kept.split(/\r?\n/).length
}

function logFailure($: EngineInterface, what: string, error: unknown): void {
  $.ui.log(`reply-view: ${what}: ${String(error)}`)
}

function fieldOf(value: unknown, field: string): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  return Object.hasOwn(value, field) ? (value as Record<string, unknown>)[field] : undefined
}

function refusedValues(pluginConfigs: unknown, plugin: string, setting: CheckedSetting): unknown[] {
  if (typeof pluginConfigs !== 'object' || pluginConfigs === null) return []
  return Object.keys(pluginConfigs)
    .filter((id) => id.replace(MARKETPLACE_SUFFIX, '') === plugin)
    .map((id) => fieldOf(fieldOf(fieldOf(pluginConfigs, id), 'options'), setting.key))
    .filter((stored) => stored !== undefined && !setting.isOption(stored))
}

function settingRefusal(plugin: string, setting: CheckedSetting, stored: unknown): string {
  return `${plugin}: userConfig ${setting.key} is ${JSON.stringify(stored)}; set it to ${setting.options.join(' or ')} in /config. ${setting.fallback}`
}

async function logRefusedSettings($: EngineInterface): Promise<void> {
  try {
    const pluginConfigs = await $.settings.read({ key: 'pluginConfigs' })
    for (const setting of CHECKED_SETTINGS) {
      for (const stored of refusedValues(pluginConfigs, $.plugin.name, setting)) {
        $.ui.log(settingRefusal($.plugin.name, setting, stored), { to: 'debug' })
      }
    }
  } catch (error) {
    logFailure($, 'the settings were not read', error)
  }
}

async function toggle(
  $: EngineInterface,
  defaultMode: ReplyViewMode,
  promptStyle: PromptStyle,
): Promise<string> {
  const { value: current = defaultMode } = await $.state.get(MODE)
  const mode: ReplyViewMode = current === 'on' ? 'off' : 'on'
  await $.state.set(MODE, mode)
  return mode === 'on' ? `${ON_TEXT} ${PROMPT_TEXTS[promptStyle]}` : OFF_TEXT
}

async function noHintCauses($: EngineInterface, rule: HintRule): Promise<NoHintCause[]> {
  const { value: mode = rule.defaultMode } = await $.state.get(MODE)
  const causes: NoHintCause[] = []
  if (mode === 'off') causes.push(VIEW_OFF_CAUSE)
  if (!rule.drawsDiagrams) causes.push(DIAGRAMS_OFF_CAUSE)
  return causes
}

function hintsOnText(causes: readonly NoHintCause[]): string {
  if (causes.length === 0) return HINTS_ON_TEXT
  const reasons = causes.map((cause) => cause.reason).join(' and ')
  const remedies = causes.map((cause) => cause.remedy).join(' ')
  return `${HINTS_ON_STATE} No hint goes out while ${reasons}. ${remedies}`
}

async function toggleHints(
  $: EngineInterface,
  defaultHints: ReplyViewMode,
  rule: HintRule,
): Promise<string> {
  const { value: current = defaultHints } = await $.state.get(HINTS)
  const hints: ReplyViewMode = current === 'on' ? 'off' : 'on'
  await $.state.set(HINTS, hints)
  return hints === 'on' ? hintsOnText(await noHintCauses($, rule)) : HINTS_OFF_TEXT
}

async function keepCopyMark(
  $: EngineInterface,
  mark: string | undefined,
  isCopied: boolean,
): Promise<void> {
  if (mark === undefined) return
  try {
    await $.state.set(COPIED, { key: mark, isCopied })
  } catch (error) {
    logFailure($, 'the copy button keeps its old label', error)
  }
}

async function copyText(
  $: EngineInterface,
  text: string,
  what: string,
  surface: RenderSurface,
  mark?: string,
): Promise<void> {
  try {
    const result = await $.ui.copy({ text, surface })
    await keepCopyMark($, mark, result.isCopied)
    showGlyphToast(
      $,
      result.isCopied
        ? copiedParts(what, plural(lineCount(text), 'line'))
        : copyRefusalParts(result.reason),
    )
  } catch (error) {
    logFailure($, `${what} was not copied`, error)
    await keepCopyMark($, mark, false)
    showGlyphToast($, COPY_FAILED)
  }
}

function replyMarks(glyphs: GlyphSet): ReplyMarks {
  return {
    done: glyphs.done,
    blocked: glyphs.blocked,
    folded: glyphs.folderClosed,
    opened: glyphs.folderOpen,
  }
}

function foldPortOf($: EngineInterface, messageId: string): FoldPort {
  return {
    keep: async (id, next) => {
      await $.state.set({ plugin: 'handily-reply-view', key: 'openedFolds', id }, next)
      await notePress($, messageId)
    },
    log: (text) => {
      $.ui.log(text, { to: 'debug' })
    },
    fail: (what, error) => {
      logFailure($, what, error)
    },
  }
}

function foldKeysPortOf($: EngineInterface, drafts: Drafts): FoldKeysPort {
  return {
    foldOf: (id) => foldOf($, id, draftIdOf(drafts, id)),
    keep: (id, next) => foldPortOf($, id).keep(id, next),
  }
}

async function notePress($: EngineInterface, id: string): Promise<void> {
  const presses = { plugin: 'handily-reply-view', key: 'presses', id } as const
  const { value: count = 0 } = await $.state.get(presses)
  await $.state.set(presses, count + 1)
}

function pressPortOf<Action>($: EngineInterface, act: PressPort<Action>['act']): PressPort<Action> {
  return {
    ask: ({ requestId }) => notePress($, requestId),
    sleep: (ms) => $.clock.sleep(ms),
    act,
    gone: () => {
      showGlyphToast($, BUTTON_GONE)
    },
    fail: (error) => {
      logFailure($, 'the button did nothing', error)
    },
  }
}

type ReplyPresses = PressSite<ButtonAction>

function replyPort($: EngineInterface): PressPort<ButtonAction> {
  return pressPortOf($, async (action, id, surface) => {
    if ('next' in action) await pressFold(foldPortOf($, id), id, action.next, action.block)
    else {
      await copyText($, action.text, action.what, surface, copyMarkKey(action.label, action.text))
    }
  })
}

function rowActions($: EngineInterface, site: ReplyPresses, row: PressedRow): ReplyActions {
  site.port ??= replyPort($)
  return rowPresses(site, row)
}

type DrawnRow = {
  elements: Parameters<typeof replyTree>[0]
  surface: RenderSurface
  viewport: RenderViewport | undefined
  id: string
  draftId?: string | undefined
  text: string
  isFirstOfReply: boolean
  kept: KeptReply | undefined
}

async function hasPlacedRow($: EngineInterface, draft: Draft): Promise<boolean> {
  try {
    return (await $.ui.place({ id: draft.id })).isPlaced
  } catch (error) {
    logFailure($, 'the finished parts stand at the spinner', error)
    return false
  }
}

function partsPortOf($: EngineInterface, drafts: Drafts, reader: PartsPort['reader']): PartsPort {
  return {
    reader,
    draw: async (text, now) => {
      const draft = showDraft(drafts, text, now)
      if (drafts.isFullscreen) draft.isPlaced ??= await hasPlacedRow($, draft)
    },
    close: (text) => {
      closeDraft(drafts, text)
    },
  }
}

type ReplyLook = Pick<
  Parameters<typeof replyTree>[3],
  | 'drawsDiagrams'
  | 'tableStyle'
  | 'headingStyle'
  | 'highlight'
  | 'replyStyle'
  | 'sideBySide'
  | 'linksAhead'
>

async function drawReply(
  $: EngineInterface,
  look: ReplyLook,
  row: DrawnRow,
  actions: ReplyActions,
): Promise<RenderElement | null> {
  const blocks = blocksOf(row.text)
  const glyphs = await paneGlyphs($, row.surface)
  const hasFolds = await wasPressed($, row.id, row.draftId)
  return replyTree(
    row.elements,
    row.text,
    blocks,
    {
      ...look,
      columns: row.viewport?.columns ?? DEFAULT_COLUMNS,
      hasBullet: hasBulletOn(row.surface),
      isFirstOfReply: row.isFirstOfReply,
      surface: row.surface,
      doneGlyph: glyphs.done,
      marks: replyMarks(glyphs),
      copyMark: (await $.state.get(COPIED)).value ?? null,
      palette: await shownPalette($, row.surface),
      codeFolds: hasFolds ? await codeFoldsOf($, row.id, blocks, row.draftId) : new Map(),
      kept: row.kept,
    },
    hasFolds ? await foldOf($, row.id, row.draftId) : 'folded',
    actions,
  )
}

type DraftSite = Pick<DrawnRow, 'elements' | 'viewport'> & {
  draft: Draft
  presses: ReplyPresses
  row: PressedRow
}

async function drawDraft(
  $: EngineInterface,
  look: ReplyLook,
  { elements, viewport, draft, presses, row }: DraftSite,
): Promise<RenderElement | null> {
  try {
    await wasPressed($, row.requestId)
    const actions = rowActions($, presses, row)
    const drawn = await drawReply(
      $,
      look,
      {
        elements,
        surface: 'terminal',
        viewport,
        id: draft.id,
        text: draft.text,
        isFirstOfReply: true,
        kept: draft.kept,
      },
      actions,
    )
    const taken = answerPresses(presses, row, draft.id, actions)
    if (taken.some((action) => 'next' in action)) draft.isPressed = true
    return drawn
  } catch (error) {
    logFailure($, 'the finished parts of the reply wait for its end', error)
    return null
  }
}

type CopyRequest = {
  reply: string | undefined
  word: string
  columns: number
  drawsDiagrams: boolean
  replyStyle: ReplyStyle
}

async function copied(
  $: EngineInterface,
  copy: BlockCopy,
  surface: RenderSurface,
  label: string,
): Promise<undefined> {
  await copyText($, copy.text, copy.what, surface, copyMarkKey(label, copy.text))
  return undefined
}

async function copyFromReply(
  $: EngineInterface,
  request: CopyRequest,
): Promise<string | undefined> {
  const { reply, word } = request
  if (word !== REPLY_WORD && !isBlockKind(word)) return USAGE_TEXT
  if (reply === undefined) return NO_REPLY_TEXT
  const [surface = 'terminal'] = await $.session.surfaces()
  if (!isBlockKind(word)) {
    return copied($, replyCopy(reply), surface, REPLY_COPY_LABEL)
  }
  const copy = lastCopyOf(reply, word, {
    width: replyWidth(request.columns, hasBulletOn(surface), request.replyStyle),
    surface,
    drawsDiagrams: request.drawsDiagrams,
  })
  return copy === null ? noBlockText(word) : copied($, copy, surface, COPY_WORD)
}

type RailSite = { rail: Rail; version: number }

async function hasEarlierPrompts($: EngineInterface, current?: string): Promise<boolean> {
  try {
    const messages = await $.session.messages()
    return messages.some(
      (message) =>
        message.role === 'user' && message.text.trim() !== '' && message.text !== current,
    )
  } catch (error) {
    logFailure($, 'the transcript was not read for earlier prompts', error)
    return false
  }
}

async function redrawRail($: EngineInterface, site: RailSite): Promise<void> {
  site.version += 1
  try {
    await $.state.set(RAIL_VERSION, site.version)
  } catch (error) {
    logFailure($, 'the prompts tab did not draw again', error)
  }
}

function railPortOf($: EngineInterface, site: RailSite): RailPort {
  return {
    scroll: (requestId) => $.ui.scroll({ to: { requestId }, block: 'start' }),
    pane: async () => (await $.ui.panes()).find((pane) => pane.id === PROMPTS_PANE.id),
    open: () => $.ui.open({ ...PROMPTS_PANE, focus: true }),
    close: () => $.ui.close({ id: PROMPTS_PANE.id }),
    hasEarlierPrompts: () => hasEarlierPrompts($),
    showToast: (parts) => {
      showGlyphToast($, parts)
    },
    log: (text) => {
      $.ui.log(text, { to: 'debug' })
    },
    redraw: () => redrawRail($, site),
  }
}

type KeptPrompt = { requestId: string; text: string; at: number }

async function keepPrompt($: EngineInterface, site: RailSite, kept: KeptPrompt): Promise<void> {
  const isFirst = promptsOf(site.rail).length === 0
  if (!addPrompt(site.rail, kept.requestId, kept.text, kept.at)) return
  if (isFirst) site.rail.hasEarlier = await hasEarlierPrompts($, kept.text)
  await redrawRail($, site)
}

async function recheckWork($: EngineInterface): Promise<void> {
  try {
    await noteWorkChange($)
  } catch (error) {
    logFailure($, 'the turn lines did not check the running work again', error)
  }
}

async function wasPressed($: EngineInterface, id: string, draftId?: string): Promise<boolean> {
  const { value } = await $.state.get({ plugin: 'handily-reply-view', key: 'presses', id })
  return value !== undefined || (draftId !== undefined && (await wasPressed($, draftId)))
}

async function foldOf($: EngineInterface, id: string, draftId?: string): Promise<ReplyViewFold> {
  const { value } = await $.state.get({ plugin: 'handily-reply-view', key: 'openedFolds', id })
  if (value !== undefined) return value
  return draftId === undefined ? 'folded' : foldOf($, draftId)
}

async function codeFoldsOf(
  $: EngineInterface,
  id: string,
  blocks: readonly Block[],
  draftId?: string,
): Promise<ReadonlyMap<string, ReplyViewFold>> {
  const folds = await Promise.all(
    codeFoldKeysOf(blocks).map(
      async (block) =>
        [
          block,
          await foldOf(
            $,
            foldId(id, block),
            draftId === undefined ? undefined : foldId(draftId, block),
          ),
        ] as const,
    ),
  )
  return new Map(folds)
}

type HoldRule = { streaming: Streaming; defaultMode: ReplyViewMode }

async function holdsStep(
  $: EngineInterface,
  agentId: string | undefined,
  rule: HoldRule,
): Promise<boolean> {
  if (rule.streaming === 'live' || agentId !== undefined) return false
  const { value: mode = rule.defaultMode } = await $.state.get(MODE)
  if (mode === 'off') return false
  const surfaces = await $.session.surfaces()
  return surfaces.length > 0 && surfaces.every((surface) => surface === 'terminal')
}

function holdPort($: EngineInterface): HoldPort {
  let shown: ReplyViewHeld | null = null
  let drawnParts = 0
  return {
    now: () => $.clock.now(),
    show: async (held) => {
      if (held === shown) return
      shown = held
      const parts = held?.parts ?? 0
      try {
        if (parts !== drawnParts) {
          drawnParts = parts
          await $.state.set(DRAWN_PARTS, parts)
        }
        await $.state.set(HELD, held)
      } catch (error) {
        logFailure($, 'the spinner line keeps its own words', error)
      }
    },
    note: (text) => {
      $.ui.log(text, { to: 'debug' })
      return Promise.resolve()
    },
  }
}

function messagePortOf($: EngineInterface): MessagePort {
  return {
    panes: () => $.ui.panes(),
    open: () => $.ui.open({ ...MESSAGE_PANE }),
    show: async (requestId) => {
      const { value } = await $.state.get(VIEWED_MESSAGE)
      await $.state.set(VIEWED_MESSAGE, { requestId, version: (value?.version ?? 0) + 1 })
    },
    hint: async (requestId, isHinted) => {
      await $.state.set(
        { plugin: 'handily-reply-view', key: 'messageFolds', id: requestId },
        isHinted ? 'hinted' : 'folded',
      )
    },
    isHinted: async (requestId) => {
      const { value } = await $.state.get({
        plugin: 'handily-reply-view',
        key: 'messageFolds',
        id: requestId,
      })
      return value === 'hinted'
    },
  }
}

type PeerProps = {
  text: string
  isExpanded: boolean
  origin: { kind: string }
  from?: { name: string }
}

function peerName(props: PeerProps): string | null {
  if (props.origin.kind !== 'peer' || props.isExpanded) return null
  return props.from?.name ?? null
}

type OpenMessage = { message: PeerMessage; seat: MessageSeat | undefined }

type MessagePresses = PressSite<OpenMessage>

function messagePressPort($: EngineInterface, site: MessageSite): PressPort<OpenMessage> {
  return pressPortOf($, async ({ message, seat }) => {
    await pressMessage(messagePortOf($), site, message, seat)
  })
}

async function peerDrawing(
  $: EngineInterface,
  e: PressedRow & { viewport?: RenderViewport; props: PeerProps },
  site: MessageSite,
  presses: MessagePresses,
  elements: Parameters<typeof peerRow>[0],
): Promise<RenderElement | null> {
  const name = peerName(e.props)
  if (name === null) return null
  const message = peerMessage(e.requestId, name, e.props.text)
  if (message.lines.length === 0) return null
  keepMessage(site, message)
  const { value: viewed } = await $.state.get(VIEWED_MESSAGE)
  const { value: fold = 'folded' } = await $.state.get({
    plugin: 'handily-reply-view',
    key: 'messageFolds',
    id: e.requestId,
  })
  await wasPressed($, e.requestId)
  presses.port ??= messagePressPort($, site)
  const { viewport } = e
  const seat =
    viewport === undefined
      ? undefined
      : {
          columns: viewport.columns,
          rows: viewport.rows,
          isFullscreen: viewport.isFullscreen,
          widest: site.widest,
        }
  const row = rowPresses(presses, e)
  offer(row, MESSAGE_FOLD_KEY, { message, seat })
  answerPresses(presses, e, e.requestId, row)
  return peerRow(
    elements,
    message,
    {
      columns: viewport?.columns ?? DEFAULT_COLUMNS,
      isShown: viewed?.requestId === e.requestId,
      isHinted: fold === 'hinted',
    },
    row.press,
  )
}

function capabilityVariable(
  $: EngineInterface,
  name: CapabilityVariable,
): Promise<string | undefined> {
  switch (name) {
    case 'BASICLY_CAPABILITIES_DIR':
      return $.env.get('BASICLY_CAPABILITIES_DIR')
    case 'LOCALAPPDATA':
      return $.env.get('LOCALAPPDATA')
    case 'XDG_STATE_HOME':
      return $.env.get('XDG_STATE_HOME')
    case 'HOME':
      return $.env.get('HOME')
  }
}

function capabilityHost($: EngineInterface): CapabilityHost {
  return {
    now: () => $.clock.now(),
    variable: (name) => capabilityVariable($, name),
    isWindows: async () => (await $.session.info()).platform === 'windows',
    manifest: () => $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`),
    read: (path) => $.fs.read(path),
    write: (path, text) => $.fs.write(path, text),
    log: (reason) => {
      $.ui.log(`reply-view: the capability file was not written: ${reason}`, { to: 'debug' })
    },
  }
}

type PromptSite = { rail: Rail; style: PromptStyle; defaultMode: ReplyViewMode }

async function promptLookOf(
  $: EngineInterface,
  e: { requestId: string; viewport?: RenderViewport },
  site: PromptSite,
): Promise<PromptLook | undefined> {
  const { value: mode = site.defaultMode } = await $.state.get(MODE)
  if (mode === 'off') return undefined
  const { value: submittedAt } = await $.state.get({
    plugin: 'handily-reply-view',
    key: 'submittedAt',
    id: e.requestId,
  })
  return {
    style: site.style,
    columns: e.viewport?.columns ?? DEFAULT_COLUMNS,
    mark: { number: promptNumberOf(site.rail, e.requestId), submittedAt },
  }
}

export const register: Register = (on, options) => {
  const defaultMode: ReplyViewMode = options.mode === 'off' ? 'off' : 'on'
  const drawsDiagrams = options.diagrams !== 'off'
  const defaultHints: ReplyViewMode = options.diagramHints === 'on' ? 'on' : 'off'
  const hintRule: HintRule = { defaultMode, drawsDiagrams }
  const tableStyle: TableStyle = isTableStyle(options.tableStyle)
    ? options.tableStyle
    : DEFAULT_TABLE_STYLE
  const headingStyle: HeadingStyle = isHeadingStyle(options.headingStyle)
    ? options.headingStyle
    : DEFAULT_HEADING_STYLE
  const highlight =
    (isHighlight(options.highlight) ? options.highlight : DEFAULT_HIGHLIGHT) === 'on'
  const promptStyle: PromptStyle = isPromptStyle(options.promptStyle)
    ? options.promptStyle
    : DEFAULT_PROMPT_STYLE
  const replyStyle: ReplyStyle = isReplyStyle(options.replyStyle)
    ? options.replyStyle
    : DEFAULT_REPLY_STYLE
  const sideBySide: SideBySide = isSideBySide(options.sideBySide)
    ? options.sideBySide
    : DEFAULT_SIDE_BY_SIDE
  const holdRule: HoldRule = {
    streaming: isStreaming(options.streaming) ? options.streaming : DEFAULT_STREAMING,
    defaultMode,
  }
  let lastReply: string | undefined
  let replyBodyWidth: number | undefined
  const railSite: RailSite = { rail: newRail(), version: 0 }
  const messageSite = newMessageSite()
  const longReplies = newLongReplies()
  const drafts = newDrafts()
  const presses: ReplyPresses = newPressSite()
  const messagePresses: MessagePresses = newPressSite()
  const newReader = () =>
    newPartReader({
      sharesRow: sideBySide === 'on',
      drawsAsDiagram: (fence) => drawsAsDiagram(drawsDiagrams, fence),
    })
  const replyLook: ReplyLook = {
    drawsDiagrams,
    tableStyle,
    headingStyle,
    highlight,
    replyStyle,
    sideBySide,
    linksAhead: holdRule.streaming !== 'parts',
  }
  const drawnKinds = drawsDiagrams && defaultMode === 'on' ? DRAWN_HEADER_WORDS : []
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: COMMAND,
      description:
        'handily · Turn the folded view of long replies, tables, code blocks and prompt rules off or on, and move between your prompts',
    })
    await $.state.set({ plugin: 'handily-reply-view', key: 'ready' }, { root: $.plugin.root })
    const { value: mode, version } = await $.state.get(MODE)
    if (mode === undefined) await $.state.set(MODE, defaultMode, { ifVersion: version })
    await logRefusedSettings($)
    await keepGlyphSetting($)
    await keepPaletteSetting($)
    await keepTurnDurationSetting($)
    await writeCapability(capabilityHost($), drawnKinds)
    return next(e)
  })

  on('config.set', async ($, e, next) => {
    const result = await next(e)
    if (result.deny !== undefined) return result
    await keepChangedGlyphSetting($, e)
    await keepChangedPaletteSetting($, e)
    await keepChangedTurnDurationSetting($, e.key)
    return result
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const words = e.args
      .trim()
      .split(/\s+/)
      .filter((word) => word !== '')
    const railCommand = railCommandOf(words)
    if (railCommand !== undefined) {
      return {
        text: await runRailCommand(
          railSite.rail,
          railPortOf($, railSite),
          railCommand,
          e.presentation.isFullscreen,
        ),
      }
    }
    const [first, second, ...rest] = words
    if (first === undefined) return { text: await toggle($, defaultMode, promptStyle) }
    if ((first === MORE_ARGUMENT || first === LESS_ARGUMENT) && second === undefined) {
      return { text: await runFoldKey(longReplies, foldKeysPortOf($, drafts), first) }
    }
    if (first === MESSAGE_ARGUMENT && rest.length === 0) {
      const picked = pickedMessage(messageSite, second)
      if ('text' in picked) return { text: picked.text }
      return { text: await showMessage(messagePortOf($), messageSite, picked) }
    }
    if (first === HINTS_ARGUMENT && second === undefined) {
      return { text: await toggleHints($, defaultHints, hintRule) }
    }
    if (first === COPY_ARGUMENT && second !== undefined && rest.length === 0) {
      return {
        text: await copyFromReply($, {
          reply: lastReply,
          word: second,
          columns: e.presentation.columns,
          drawsDiagrams,
          replyStyle,
        }),
      }
    }
    return { text: USAGE_TEXT }
  })

  on('session.end', async ($, e, next) => {
    lastReply = undefined
    longReplies.ids.clear()
    clearDrafts(drafts)
    messageSite.message = null
    messageSite.kept = []
    try {
      const { value } = await $.state.get(VIEWED_MESSAGE)
      if (value !== undefined && value.requestId !== '') {
        await $.state.set(VIEWED_MESSAGE, { requestId: '', version: value.version + 1 })
      }
    } catch (error) {
      logFailure($, 'the message tab keeps the message of the ended session', error)
    }
    clearRail(railSite.rail)
    await redrawRail($, railSite)
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined && e.answer !== '') lastReply = e.answer
    if (e.agentId === undefined && isTurnRunning(railSite.rail)) {
      endTurn(railSite.rail, await $.clock.now())
      await redrawRail($, railSite)
    }
    if (e.agentId !== undefined) await recheckWork($)
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (!(await holdsStep($, e.agentId, holdRule))) return yield* next(e)
    const port = holdPort($)
    try {
      return yield* heldStep(
        next(e),
        port,
        holdRule.streaming === 'parts' ? partsPortOf($, drafts, newReader) : null,
      )
    } finally {
      await port.show(null)
    }
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    messageSite.widest = widestAfter(messageSite.widest, e.viewport)
    if (e.surface !== 'terminal') return next(e)
    drafts.isFullscreen = e.viewport?.isFullscreen === true
    const { value: held = null } = await $.state.get(HELD)
    if (held === null) return next(e)
    const engineRow = await next({ ...e, props: { ...e.props, message: progressText(held) } })
    const draft = drafts.open
    if (draft === null || draft.isPlaced === true) return engineRow
    const elements = $.ui.resolve(e)
    const drawn = await drawDraft($, replyLook, {
      elements,
      viewport: e.viewport,
      draft,
      presses,
      row: e,
    })
    if (drawn === null) return engineRow
    const { Box } = elements
    return Box({
      flexDirection: 'column',
      children: [drawn, engineRow],
    })
  })

  on('ui.render', { component: 'Placed' }, async ($, e, next) => {
    const draft = drafts.open
    if (e.surface !== 'terminal' || draft?.id !== e.props.id) {
      leavePlace(drafts, e.props.id)
      return next(e)
    }
    await $.state.get(DRAWN_PARTS)
    const elements = $.ui.resolve(e)
    const drawn = await drawDraft($, replyLook, {
      elements,
      viewport: e.viewport,
      draft,
      presses,
      row: e,
    })
    if (drawn === null) return next(e)
    const { Box } = elements
    return Box({ flexDirection: 'column', width: '100%', children: drawn })
  })

  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    const hasRun = e.agentId === undefined && result.deny === undefined
    if (hasRun && noteTool(railSite.rail, e.tool)) await redrawRail($, railSite)
    return result
  })

  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined && e.trigger !== 'precompute' && result.skip === undefined) {
      noteCompaction(railSite.rail, await $.clock.now())
      await redrawRail($, railSite)
    }
    return result
  })

  on('ui.render', { component: 'Pane', requestId: PROMPTS_PANE.id }, async ($, e) => {
    messageSite.widest = widestAfter(messageSite.widest, e.viewport)
    await $.state.get(RAIL_VERSION)
    const { Box, Text, Button } = $.ui.resolve(e)
    const glyphs = await paneGlyphs($, e.surface)
    const port = railPortOf($, railSite)
    const isFullscreen = e.viewport?.isFullscreen
    return drawRail(
      { Box, Text, Button },
      railSite.rail,
      {
        bodyColumns: e.props.bodyColumns,
        placement: railSeatOf(e.props.placement),
        now: await $.clock.now(),
        doing: glyphs.doing,
        blocked: glyphs.blocked,
      },
      {
        jump: (number, requestId) => {
          void jumpTo(railSite.rail, port, number, isFullscreen, requestId)
        },
        showEarlier: () => {
          railSite.rail.showsEarlier = true
          void port.redraw()
        },
        copy: (prompt) => {
          void copyText($, prompt.text, 'the prompt', e.surface)
        },
      },
    )
  })

  on('prompt.submit', async ($, e, next) => {
    const isTypedProse = e.origin.kind === 'composer' && e.command === undefined
    if (!isTypedProse) return next(e)
    const { value: hints = defaultHints } = await $.state.get(HINTS)
    if (hints === 'off' || (await noHintCauses($, hintRule)).length > 0) return next(e)
    const hint = diagramHint(DRAWN_DIAGRAM_KINDS, replyBodyWidth)
    return next({ ...e, context: [...(e.context ?? []), hint] })
  })

  on('session.append', { door: ['prompt', 'delivery'] }, async ($, e, next) => {
    const isTyped = e.origin.kind === 'composer' && e.agentId === undefined
    const appendedAt = await $.clock.now()
    const stored = await next(e)
    if (e.origin.kind === 'task-notification') await recheckWork($)
    if (isTyped && stored.uuid !== undefined) {
      if (stored.message.isMeta !== true) {
        const text = promptTextOf(stored.message.content)
        await keepPrompt($, railSite, { requestId: stored.uuid, text, at: appendedAt })
      }
      try {
        await $.state.set(
          { plugin: 'handily-reply-view', key: 'submittedAt', id: stored.uuid },
          appendedAt,
        )
      } catch (error) {
        logFailure($, `the time of prompt ${stored.uuid} was not kept`, error)
      }
    }
    return stored
  })

  on('session.append', { door: 'notice' }, async ($, e, next) => {
    const appendedAt = await $.clock.now()
    const stored = await next(e)
    if (stored.uuid !== undefined && isTurnLineRow(stored.message)) {
      try {
        await keepTurnEnd($, stored.uuid, appendedAt)
      } catch (error) {
        logFailure($, `the end time of turn line ${stored.uuid} was not kept`, error)
      }
    }
    return stored
  })

  on('ui.render', { component: 'TurnDuration' }, async ($, e, next) => {
    messageSite.widest = widestAfter(messageSite.widest, e.viewport)
    if (isEngineTurnLine(e)) return next(e)
    let drawn: RenderElement | null = null
    try {
      const { value: mode = defaultMode } = await $.state.get(MODE)
      const isOwn = mode === 'on' && (await showsTurnDuration($)) && !(await isWorkRunning($))
      const format = isOwn ? await timeFormatOf($) : undefined
      if (format !== undefined) {
        drawn = turnLine(
          $.ui.resolve(e),
          {
            word: e.props.word,
            durationMs: e.props.durationMs,
            endTime: await endTimeOf($, e.requestId, format),
          },
          e.viewport?.columns ?? DEFAULT_COLUMNS,
          await shownPalette($, e.surface),
        )
      }
    } catch (error) {
      logFailure($, `the engine draws turn line ${e.requestId}`, error)
    }
    return drawn ?? next(e)
  })

  on('ui.close', { id: MESSAGE_PANE.id }, async ($, e, next) => {
    const result = await next(e)
    messageSite.message = null
    try {
      const { value } = await $.state.get(VIEWED_MESSAGE)
      await $.state.set(VIEWED_MESSAGE, { requestId: '', version: (value?.version ?? 0) + 1 })
    } catch (error) {
      logFailure($, 'the message rows keep the shown label', error)
    }
    return result
  })

  on('ui.render', { component: 'Pane', requestId: MESSAGE_PANE.id }, async ($, e) => {
    messageSite.widest = widestAfter(messageSite.widest, e.viewport)
    await $.state.get(VIEWED_MESSAGE)
    await wasPressed($, e.requestId)
    const elements = $.ui.resolve(e)
    const { Box, Text, Button } = elements
    const message = messageSite.message
    let body: RenderElement | null = null
    const actions = rowActions($, presses, e)
    try {
      const markdown = message === null ? null : structuredMarkdown(message.lines)
      if (message !== null && markdown !== null) {
        body = replyTree(
          elements,
          markdown,
          blocksOf(markdown),
          {
            columns: e.props.bodyColumns,
            hasBullet: false,
            isFirstOfReply: false,
            surface: e.surface,
            drawsDiagrams,
            tableStyle,
            headingStyle,
            doneGlyph: (await paneGlyphs($, e.surface)).done,
            marks: replyMarks(await paneGlyphs($, e.surface)),
            highlight,
            palette: await shownPalette($, e.surface),
            replyStyle: 'off',
            sideBySide,
            isWhole: true,
          },
          'open',
          actions,
        )
        answerPresses(presses, e, message.requestId, actions)
      }
    } catch (error) {
      logFailure($, 'the message tab draws the message as sent', error)
    }
    const copy = (surface: RenderSurface) => {
      const lines = messageSite.message?.lines ?? []
      void copyText($, lines.join('\n'), 'the message', surface)
    }
    const asks = message !== null && isAsk(message.lines)
    return drawMessagePane(
      { Box, Text, Button },
      messageSite,
      e.props.bodyColumns,
      copy,
      body,
      asks,
    )
  })

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    messageSite.widest = widestAfter(messageSite.widest, e.viewport)
    if (e.props.origin.kind === 'peer') {
      let peer: RenderElement | null = null
      try {
        const { value: mode = defaultMode } = await $.state.get(MODE)
        if (mode === 'on') {
          const { Box, Text, Button } = $.ui.resolve(e)
          peer = await peerDrawing($, e, messageSite, messagePresses, { Box, Text, Button })
        }
      } catch (error) {
        logFailure($, `the engine draws message ${e.requestId}`, error)
      }
      return peer ?? next(e)
    }
    const isFramed =
      e.surface === 'terminal' &&
      e.props.origin.kind === 'composer' &&
      e.props.from === undefined &&
      e.props.task === undefined &&
      !e.props.isExpanded
    if (!isFramed) return next(e)
    let look: PromptLook | undefined
    let drawn: RenderElement | null = null
    try {
      look = await promptLookOf($, e, { rail: railSite.rail, style: promptStyle, defaultMode })
      if (look !== undefined) drawn = drawnPrompt($.ui.resolve(e), e.props.text, look)
    } catch (error) {
      look = undefined
      logFailure($, `the engine draws prompt ${e.requestId} as it draws it`, error)
    }
    if (drawn !== null) return drawn
    const engineRow = await next(e)
    if (look === undefined) return engineRow
    try {
      return framedPrompt($.ui.resolve(e), engineRow, look)
    } catch (error) {
      logFailure($, `the engine draws prompt ${e.requestId} without its rule`, error)
      return engineRow
    }
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    messageSite.widest = widestAfter(messageSite.widest, e.viewport)
    if (e.viewport !== undefined) {
      replyBodyWidth = replyWidth(e.viewport.columns, hasBulletOn(e.surface), replyStyle)
    }
    if (e.props.isSummary === true || e.props.text.length > DRAWN_CHARACTERS_AT_MOST) return next(e)
    let drawn: RenderElement | null = null
    try {
      const { value: mode = defaultMode } = await $.state.get(MODE)
      if (mode === 'on') {
        const draft = draftOf(drafts, e.requestId, e.props.text)
        const actions = rowActions($, presses, e)
        drawn = await drawReply(
          $,
          replyLook,
          {
            elements: $.ui.resolve(e),
            surface: e.surface,
            viewport: e.viewport,
            id: e.requestId,
            draftId: draft?.id,
            text: e.props.text,
            isFirstOfReply: e.props.isFirstOfReply,
            kept: keptReplyOf(drafts, e.requestId, draft),
          },
          {
            ...actions,
            long: (isLong) => {
              noteLong(longReplies, e.requestId, isLong)
            },
          },
        )
        answerPresses(presses, e, e.requestId, actions)
        if (draft?.isPlaced === true && !draft.hasLeft) {
          await Promise.race([hasLeftPlace(draft), $.clock.sleep(PLACE_LEFT_WITHIN_MS)])
        }
      }
    } catch (error) {
      logFailure($, `the engine draws reply ${e.requestId}`, error)
    }
    return drawn ?? next(e)
  })
}
