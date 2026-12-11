import { isRecord, shownPath } from './output'
import { isJsonText, isMarkdownPath, type KindSource } from './kinds'
import { shownText } from './shown'

export const READING_TOOLS: ReadonlySet<string> = new Set(['Read', 'Grep', 'Glob'])

type Noun = { one: string; many: string }

const LINES: Noun = { one: 'line', many: 'lines' }
const FILES: Noun = { one: 'file', many: 'files' }
const MATCHES: Noun = { one: 'match', many: 'matches' }

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function counted(count: number, noun: Noun): string {
  return `${String(count)} ${count === 1 ? noun.one : noun.many}`
}

function shownOfTotal(shown: number, total: unknown, noun: Noun): string {
  if (!isCount(total) || total <= shown) return counted(shown, noun)
  return `${String(shown)} of ${counted(total, noun)}`
}

function readCount(output: unknown): string | null {
  if (!isRecord(output) || output.type !== 'text' || !isRecord(output.file)) return null
  const { numLines, startLine, totalLines } = output.file
  if (!isCount(numLines) || !isCount(startLine) || !isCount(totalLines)) return null
  const isWholeFile = startLine <= 1 && numLines >= totalLines
  if (isWholeFile || numLines === 0) return counted(numLines, LINES)
  const lastLine = startLine + numLines - 1
  return `lines ${String(startLine)}-${String(lastLine)} of ${String(totalLines)}`
}

function grepCount(output: unknown): string | null {
  if (!isRecord(output)) return null
  switch (output.mode) {
    case 'content':
      return isCount(output.numLines)
        ? shownOfTotal(output.numLines, output.totalLines, LINES)
        : null
    case 'count':
      return isCount(output.numMatches) ? counted(output.numMatches, MATCHES) : null
    case 'files_with_matches':
      return isCount(output.numFiles)
        ? shownOfTotal(output.numFiles, output.totalFiles, FILES)
        : null
    default:
      return null
  }
}

function globCount(output: unknown): string | null {
  if (!isRecord(output) || !isCount(output.numFiles) || typeof output.truncated !== 'boolean') {
    return null
  }
  const total = isCount(output.totalMatches) ? output.totalMatches : output.numFiles
  const isFloor =
    output.countIsComplete === false || (output.truncated && output.totalMatches === undefined)
  return isFloor ? `${String(total)}+ ${FILES.many}` : counted(total, FILES)
}

export function readingCount(tool: string, output: unknown): string | null {
  switch (tool) {
    case 'Read':
      return readCount(output)
    case 'Grep':
      return grepCount(output)
    case 'Glob':
      return globCount(output)
    default:
      return null
  }
}

function searchTarget(pattern: string, input: Record<string, unknown>, root: string): string[] {
  if (typeof input.path !== 'string') return [pattern]
  return [pattern, `in ${shownPath(input.path, root)}`]
}

export function filePathTarget(input: unknown, root: string): string[] | null {
  if (!isRecord(input)) return null
  const path = input.file_path
  if (path === undefined) return []
  return typeof path === 'string' ? [shownPath(path, root)] : null
}

export function streamingTarget(tool: string, input: unknown, root: string): string[] | null {
  if (tool === 'Read') return filePathTarget(input, root)
  if (!isRecord(input)) return null
  const named = input.pattern
  if (named !== undefined && typeof named !== 'string') return null
  if (input.path !== undefined && typeof input.path !== 'string') return null
  if (named === undefined) return []
  const pattern = shownText(named)
  return searchTarget(tool === 'Grep' ? `"${pattern}"` : pattern, input, root)
}

export function readingTarget(
  tool: string,
  input: unknown,
  output: unknown,
  root: string,
): string[] | null {
  if (tool === 'Read') {
    if (!isRecord(output) || !isRecord(output.file)) return null
    const { filePath } = output.file
    return typeof filePath === 'string' ? [shownPath(filePath, root)] : null
  }
  const target = streamingTarget(tool, input, root)
  return target === null || target.length === 0 ? null : target
}

export type ReadingView = { lines: string[]; text: string; source: KindSource }

function numberedLines(lines: readonly string[], startLine: number): string[] {
  const width = String(startLine + lines.length - 1).length
  return lines.map((line, index) => `${String(startLine + index).padStart(width)}  ${line}`)
}

function linesOf(text: string): string[] {
  const trimmed = text.replace(/\n+$/u, '')
  return trimmed === '' ? [] : trimmed.split(/\r?\n/u)
}

function readView(output: unknown): ReadingView | null {
  if (!isRecord(output) || output.type !== 'text' || !isRecord(output.file)) return null
  const { filePath, content, startLine } = output.file
  if (typeof filePath !== 'string' || typeof content !== 'string') return null
  const lines = linesOf(content)
  if (lines.length === 0) return null
  const first =
    typeof startLine === 'number' && Number.isInteger(startLine) && startLine > 0 ? startLine : 1
  const isFormatted = isMarkdownPath(filePath) || isJsonText(content)
  return {
    lines: isFormatted ? lines : numberedLines(lines, first),
    text: content,
    source: { tool: 'Read', path: filePath },
  }
}

function pathsView(names: unknown, root: string): ReadingView | null {
  if (!Array.isArray(names)) return null
  const lines = names.flatMap((name) => (typeof name === 'string' ? [shownPath(name, root)] : []))
  return lines.length === 0 ? null : { lines, text: lines.join('\n'), source: { tool: 'list' } }
}

function grepView(input: unknown, output: unknown, root: string): ReadingView | null {
  if (!isRecord(output)) return null
  if (output.mode === 'files_with_matches') return pathsView(output.filenames, root)
  if (typeof output.content !== 'string') return null
  const lines = linesOf(output.content)
  if (lines.length === 0) return null
  const record = isRecord(input) ? input : {}
  const pattern = typeof record.pattern === 'string' ? record.pattern : ''
  return {
    lines,
    text: output.content,
    source:
      output.mode === 'content'
        ? { tool: 'Grep', pattern, isIgnoringCase: record['-i'] === true }
        : { tool: 'list' },
  }
}

export function readingView(
  tool: string,
  input: unknown,
  output: unknown,
  root: string,
): ReadingView | null {
  switch (tool) {
    case 'Read':
      return readView(output)
    case 'Grep':
      return grepView(input, output, root)
    case 'Glob':
      return isRecord(output) ? pathsView(output.filenames, root) : null
    default:
      return null
  }
}
