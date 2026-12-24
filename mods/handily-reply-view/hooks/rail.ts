import type { ApiContentBlock } from 'claude-code'

export const KEPT_ENTRIES = 1000

export type RailPrompt = {
  requestId: string
  text: string
  at: number
  tools: Map<string, number>
  endedAt: number | undefined
}

export type RailEntry = { kind: 'prompt'; prompt: RailPrompt } | { kind: 'compaction'; at: number }

export type JumpFailure = { number: number; words: string }

export type Rail = {
  entries: RailEntry[]
  dropped: number
  since: number | undefined
  at: number | undefined
  failure: JumpFailure | undefined
  showsEarlier: boolean
  hasEarlier: boolean
}

const IMAGE_WORD = '[image]'
const LINE_BREAKS = /\r\n|\r|\n/
const CONTROLS = /\p{Cc}/gu
const BIDI_CONTROLS = /[\u{061C}\u{200E}\u{200F}\u{202A}-\u{202E}\u{2066}-\u{2069}]/gu

export function newRail(): Rail {
  return {
    entries: [],
    dropped: 0,
    since: undefined,
    at: undefined,
    failure: undefined,
    showsEarlier: false,
    hasEarlier: false,
  }
}

export function clearRail(rail: Rail): void {
  rail.entries = []
  rail.dropped = 0
  rail.since = undefined
  rail.at = undefined
  rail.failure = undefined
  rail.showsEarlier = false
  rail.hasEarlier = false
}

export function promptsOf(rail: Rail): RailPrompt[] {
  return rail.entries.flatMap((entry) => (entry.kind === 'prompt' ? [entry.prompt] : []))
}

export function promptCount(rail: Rail): number {
  return rail.dropped + promptsOf(rail).length
}

export function promptAt(rail: Rail, number: number): RailPrompt | undefined {
  return number > rail.dropped ? promptsOf(rail)[number - 1 - rail.dropped] : undefined
}

export function promptNumberOf(rail: Rail, requestId: string): number | undefined {
  const index = promptsOf(rail).findIndex((prompt) => prompt.requestId === requestId)
  return index === -1 ? undefined : rail.dropped + index + 1
}

export function atNumber(rail: Rail): number {
  return rail.at ?? promptCount(rail)
}

function blockText(block: ApiContentBlock): string {
  if (block.type === 'image') return IMAGE_WORD
  return block.type === 'text' && typeof block.text === 'string' ? block.text : ''
}

export function promptTextOf(content: readonly ApiContentBlock[]): string {
  return content
    .map(blockText)
    .filter((text) => text.trim() !== '')
    .join(' ')
}

export function shownLinesOf(text: string): string[] {
  return text
    .trim()
    .split(LINE_BREAKS)
    .map((line) => line.replace(BIDI_CONTROLS, '').replace(CONTROLS, ' ').trimEnd())
}

function addEntry(rail: Rail, entry: RailEntry): void {
  rail.entries.push(entry)
  while (rail.entries.length > KEPT_ENTRIES) {
    const hasLaterPrompt = rail.entries.some(({ kind }, index) => index > 0 && kind === 'prompt')
    const [gone] = rail.entries.splice(hasLaterPrompt ? 0 : 1, 1)
    if (gone?.kind === 'prompt') rail.dropped += 1
  }
  if (rail.at !== undefined && rail.at <= rail.dropped) rail.at = undefined
}

export function addPrompt(rail: Rail, requestId: string, text: string, at: number): boolean {
  if (text.trim() === '') return false
  endTurn(rail, at)
  rail.since ??= at
  const prompt: RailPrompt = { requestId, text, at, tools: new Map(), endedAt: undefined }
  addEntry(rail, { kind: 'prompt', prompt })
  rail.at = undefined
  rail.failure = undefined
  return true
}

function runningPrompt(rail: Rail): RailPrompt | undefined {
  const newest = rail.entries.findLast((entry) => entry.kind === 'prompt')
  return newest?.prompt.endedAt === undefined ? newest?.prompt : undefined
}

export function isTurnRunning(rail: Rail): boolean {
  return runningPrompt(rail) !== undefined
}

export function noteTool(rail: Rail, tool: string): boolean {
  const prompt = runningPrompt(rail)
  if (prompt === undefined) return false
  prompt.tools.set(tool, (prompt.tools.get(tool) ?? 0) + 1)
  return true
}

export function endTurn(rail: Rail, at: number): void {
  const prompt = runningPrompt(rail)
  if (prompt !== undefined) prompt.endedAt = at
}

export function noteCompaction(rail: Rail, at: number): void {
  addEntry(rail, { kind: 'compaction', at })
}

export function toolCount(prompt: RailPrompt): number {
  let count = 0
  for (const calls of prompt.tools.values()) count += calls
  return count
}

export function toolsByCount(prompt: RailPrompt): [string, number][] {
  return [...prompt.tools].sort(([, left], [, right]) => right - left)
}
