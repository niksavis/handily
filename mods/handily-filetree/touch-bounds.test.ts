import { describe, expect, test } from 'claude-code/testing'
import {
  AGENTS_PER_FILE_KEPT,
  FILES_KEPT,
  SIGHTS_KEPT,
  TASK_RUNS_KEPT,
  beginTouch,
  endTouch,
  markShell,
  newTouches,
  noteClocks,
  touchView,
  touchesOf,
  type Touches,
} from './hooks/touches'

function touched(touches: Touches, path: string, agent: string, at: number): void {
  beginTouch(touches, 'call', { kind: 'read', agent, at, path })
  endTouch(touches, 'call', true)
}

function readFiles(count: number): Touches {
  const touches = newTouches()
  for (let number = 1; number <= count; number += 1) {
    touched(touches, `src/file-${String(number)}.ts`, 'scout', number)
  }
  return touches
}

describe('When a session touches many files, the file tree keeps a bounded number of marks', () => {
  test('3000 touched files draw the marks of the newest 500 files', () => {
    const drawn = [100, 3000].map((count) => touchView(readFiles(count), undefined).files)
    expect(drawn.map((files) => files.size)).toEqual([100, FILES_KEPT])
    expect(drawn[1]?.has('src/file-3000.ts')).toBe(true)
    expect(drawn[1]?.has('src/file-2500.ts')).toBe(false)
  })

  test('a file that an agent touches again keeps its mark', () => {
    const touches = readFiles(FILES_KEPT)
    touched(touches, 'src/file-1.ts', 'scout', FILES_KEPT + 1)
    touched(touches, 'src/new.ts', 'scout', FILES_KEPT + 2)
    const { files } = touchView(touches, undefined)
    expect(files.has('src/file-1.ts')).toBe(true)
    expect(files.has('src/file-2.ts')).toBe(false)
  })

  test('a shell call that changes 3000 files keeps 500 marks', () => {
    const touches = newTouches()
    const paths = Array.from({ length: 3000 }, (_, index) => `out/${String(index)}.js`)
    markShell(touches, { paths, folders: new Set(), agents: [''], at: 1 })
    expect(touchView(touches, undefined).files.size).toBe(FILES_KEPT)
  })

  test('3000 agents on one file keep the newest 100 touches of the file', () => {
    const touches = newTouches()
    for (let number = 1; number <= 3000; number += 1) {
      touched(touches, 'README.md', `agent-${String(number)}`, number)
    }
    const agents = touchesOf(touches, 'README.md').map((touch) => touch.agent)
    expect(agents).toHaveLength(AGENTS_PER_FILE_KEPT)
    expect(agents[0]).toBe('agent-3000')
  })

  test('Now keeps main and the agents that touched a file last, each in its old place', () => {
    const touches = newTouches()
    touched(touches, 'a.ts', '', 1)
    for (let number = 1; number <= 300; number += 1) {
      touched(touches, 'a.ts', `agent-${String(number)}`, number + 1)
    }
    const before = touchView(touches, undefined).agents
    expect(before).toHaveLength(SIGHTS_KEPT)
    expect([before[0], before.at(-1)]).toEqual(['', 'agent-300'])
    touched(touches, 'b.ts', 'agent-250', 400)
    expect(touchView(touches, undefined).agents).toEqual(before)
  })

  test('300 task runs keep the files of the newest 100 runs', () => {
    const touches = newTouches()
    for (let number = 1; number <= 300; number += 1) {
      noteClocks(touches, { [String(number)]: { startedAt: number, endedAt: null } })
      touched(touches, 'a.ts', '', number)
    }
    expect(touches.tasks.size).toBe(TASK_RUNS_KEPT)
    expect(touches.tasks.has('300@300')).toBe(true)
  })
})
