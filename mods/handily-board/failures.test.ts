import { describe, expect, test } from 'claude-code/testing'
import { failureKind } from './hooks/failures'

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
