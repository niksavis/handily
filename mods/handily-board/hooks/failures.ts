import { elapsedText } from './activity'

export type FailureKind = 'commit' | 'push' | 'ci' | 'tests'

const SEGMENT_SPLIT = /&&|\|\||;|\n/
const ENV_ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/
const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace'])
const TEST_SCRIPTS = new Set(['test', 'check', 'lint', 'typecheck'])
const TEST_PROGRAMS = new Set(['pytest', 'vitest', 'jest'])

function words(segment: string): string[] {
  const head = segment.split('|')[0] ?? ''
  const all = head
    .trim()
    .split(/\s+/)
    .filter((word) => word !== '')
  let start = 0
  while (start < all.length && ENV_ASSIGNMENT.test(all[start] ?? '')) start += 1
  return all.slice(start)
}

function gitVerb(args: readonly string[]): string | undefined {
  let index = 0
  while (index < args.length) {
    const arg = args[index] ?? ''
    if (GIT_OPTIONS_WITH_VALUE.has(arg)) index += 2
    else if (arg.startsWith('-')) index += 1
    else return arg
  }
  return undefined
}

function runner(program: string, args: readonly string[]): string[] {
  if (program === 'npx' || program === 'bunx' || program === 'pnpx') return args.slice(0)
  if (program === 'uv' && args[0] === 'run') return args.slice(1)
  if ((program === 'python' || program === 'python3') && args[0] === '-m') return args.slice(1)
  return []
}

function kindOfWords(all: readonly string[]): FailureKind | null {
  const [program, ...args] = all
  if (program === undefined) return null
  if (program === 'git') {
    const verb = gitVerb(args)
    if (verb === 'commit') return 'commit'
    if (verb === 'push') return 'push'
    return null
  }
  if (program === 'gh') {
    if (args[0] === 'run' && args[1] === 'watch' && args.includes('--exit-status')) return 'ci'
    if (args[0] === 'pr' && args[1] === 'checks') return 'ci'
    return null
  }
  if (program === 'npm' || program === 'pnpm' || program === 'yarn' || program === 'bun') {
    if (args[0] === 'test' || args[0] === 't') return 'tests'
    if (args[0] === 'run' && TEST_SCRIPTS.has(args[1] ?? '')) return 'tests'
    return null
  }
  if (TEST_PROGRAMS.has(program)) return 'tests'
  if ((program === 'cargo' || program === 'go') && args[0] === 'test') return 'tests'
  const inner = runner(program, args)
  return inner.length > 0 ? kindOfWords(inner) : null
}

export type FailureEntry = { kind: FailureKind; at: number; passedAt: number | null }

export const FAILURES_KEPT = 10
export const FAILURE_KEPT_MS = 24 * 60 * 60 * 1000
export const PASSED_SHOWN_MS = 60 * 60 * 1000

function fresh(entries: readonly FailureEntry[], now: number): FailureEntry[] {
  return entries.filter((entry) => now - entry.at < FAILURE_KEPT_MS)
}

export function withOutcome(
  entries: readonly FailureEntry[],
  kind: FailureKind,
  isError: boolean,
  now: number,
): FailureEntry[] {
  const kept = fresh(entries, now)
  if (isError) return [{ kind, at: now, passedAt: null }, ...kept].slice(0, FAILURES_KEPT)
  return kept.map((entry) =>
    entry.kind === kind && entry.passedAt === null ? { ...entry, passedAt: now } : entry,
  )
}

export function shownFailures(entries: readonly FailureEntry[], now: number): FailureEntry[] {
  return fresh(entries, now).filter(
    (entry) => entry.passedAt === null || now - entry.passedAt < PASSED_SHOWN_MS,
  )
}

export function failureKind(command: string): FailureKind | null {
  for (const segment of command.split(SEGMENT_SPLIT)) {
    const kind = kindOfWords(words(segment))
    if (kind !== null) return kind
  }
  return null
}

export type FixLine = { isPassed: boolean; text: string; age: string }

export type FixMarks = { failed: string; passed: string }

const KIND_WORDS: Readonly<Record<FailureKind, string>> = {
  commit: 'commit',
  push: 'push',
  ci: 'CI watch',
  tests: 'tests',
}

export function fixHead(entries: readonly FailureEntry[], marks: FixMarks): string {
  const failed = entries.filter((entry) => entry.passedAt === null).length
  const passed = entries.length - failed
  const parts = [
    ...(failed > 0 ? [`${marks.failed} ${String(failed)} failed`] : []),
    ...(passed > 0 ? [`${marks.passed} ${String(passed)} passed again`] : []),
  ]
  return parts.length === 0 ? `${marks.passed} nothing failed` : parts.join(' · ')
}

export function fixLines(
  entries: readonly FailureEntry[],
  now: number,
  marks: FixMarks,
  name = 'this',
): FixLine[] {
  return entries.map((entry) => {
    const isPassed = entry.passedAt !== null
    const word = KIND_WORDS[entry.kind]
    return {
      isPassed,
      text: `${isPassed ? marks.passed : marks.failed} ${name}  ${word} ${isPassed ? 'passed' : 'failed'}`,
      age: elapsedText(now - (entry.passedAt ?? entry.at)),
    }
  })
}
