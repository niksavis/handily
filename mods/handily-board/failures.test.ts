import { describe, expect, test } from 'claude-code/testing'
import {
  FAILURE_KEPT_MS,
  FAILURES_KEPT,
  type FailureEntry,
  PASSED_SHOWN_MS,
  failureKind,
  fixHead,
  fixLines,
  shownFailures,
  withOutcome,
} from './hooks/failures'
import { GLYPH_SETS } from './hooks/glyphs'

const MARKS = { failed: GLYPH_SETS.plain.blocked, passed: GLYPH_SETS.plain.done }

describe('failureKind', () => {
  test('names a commit and a push, with git options before the verb', () => {
    expect(failureKind('git commit -m "feat(web): add the login form"')).toBe('commit')
    expect(failureKind('git -C ../lane commit -m x')).toBe('commit')
    expect(failureKind('git -c user.name=x --no-pager push -u origin lane')).toBe('push')
  })

  test('names a CI watch only when it fails on a red run', () => {
    expect(failureKind('gh run watch 18842 --exit-status')).toBe('ci')
    expect(failureKind('gh pr checks 204 --watch')).toBe('ci')
    expect(failureKind('gh run watch 18842')).toBeNull()
  })

  test('names a test run of each listed runner', () => {
    expect(failureKind('npm test -- --file mods/x/a.test.ts')).toBe('tests')
    expect(failureKind('npm run typecheck')).toBe('tests')
    expect(failureKind('npx vitest run')).toBe('tests')
    expect(failureKind('uv run pytest -q')).toBe('tests')
    expect(failureKind('python3 -m pytest')).toBe('tests')
    expect(failureKind('cargo test')).toBe('tests')
    expect(failureKind('go test ./...')).toBe('tests')
  })

  test('reads past a cd, an env assignment and a pipe', () => {
    expect(failureKind('cd lane && CI=1 npm test | tail -5')).toBe('tests')
    expect(failureKind('git add -A; git commit -m x')).toBe('commit')
  })

  test('names nothing for other commands', () => {
    expect(failureKind('git status')).toBeNull()
    expect(failureKind('npm run build')).toBeNull()
    expect(failureKind('ls /nonexistent')).toBeNull()
    expect(failureKind('')).toBeNull()
  })
})

describe('withOutcome', () => {
  const HOUR = 60 * 60 * 1000

  test('keeps a failure, newest first, at most 10', () => {
    let entries: FailureEntry[] = []
    for (let at = 1; at <= 12; at += 1) entries = withOutcome(entries, 'tests', true, at)
    expect(entries.length).toBe(FAILURES_KEPT)
    expect(entries[0]).toEqual({ kind: 'tests', at: 12, passedAt: null })
  })

  test('marks open failures of the same kind as passed, and no other kind', () => {
    const failed = withOutcome(withOutcome([], 'commit', true, 1), 'push', true, 2)
    const after = withOutcome(failed, 'commit', false, 3)
    expect(after).toEqual([
      { kind: 'push', at: 2, passedAt: null },
      { kind: 'commit', at: 1, passedAt: 3 },
    ])
  })

  test('drops a failure after 24 hours', () => {
    const entries = withOutcome([], 'ci', true, 0)
    expect(withOutcome(entries, 'tests', false, FAILURE_KEPT_MS)).toEqual([])
  })

  test('shows a passed failure for 1 hour, and an open one until it ages out', () => {
    const entries: FailureEntry[] = [
      { kind: 'push', at: 0, passedAt: HOUR / 2 },
      { kind: 'tests', at: 0, passedAt: null },
    ]
    expect(shownFailures(entries, HOUR).map((entry) => entry.kind)).toEqual(['push', 'tests'])
    expect(shownFailures(entries, HOUR + HOUR / 2).map((entry) => entry.kind)).toEqual(['tests'])
    expect(shownFailures(entries, PASSED_SHOWN_MS * 30)).toEqual([])
  })
})

describe('fixHead and fixLines', () => {
  const MINUTE = 60 * 1000

  test('counts open and passed failures', () => {
    expect(fixHead([], MARKS)).toBe('✓ nothing failed')
    const entries: FailureEntry[] = [
      { kind: 'commit', at: 0, passedAt: null },
      { kind: 'ci', at: 0, passedAt: null },
      { kind: 'push', at: 0, passedAt: MINUTE },
    ]
    expect(fixHead(entries, MARKS)).toBe('■ 2 failed · ✓ 1 passed again')
  })

  test('names the kind, the outcome and the age of each row', () => {
    const entries: FailureEntry[] = [
      { kind: 'ci', at: 0, passedAt: null },
      { kind: 'push', at: 0, passedAt: 10 * MINUTE },
    ]
    expect(fixLines(entries, 12 * MINUTE, MARKS)).toEqual([
      { isPassed: false, text: '■ this  CI watch failed', age: '12m' },
      { isPassed: true, text: '✓ this  push passed', age: '2m' },
    ])
  })
})
