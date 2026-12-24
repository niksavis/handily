import type {
  BoardActivity,
  BoardList,
  BoardTaskClock,
  BoardToolCount,
  BoardToolSight,
} from '../types'
import { maskedCredentials } from './credentials'
import { isAllDone, ownList } from './tasks'

export const PLAN_WARNING_CALLS = 20

export const STALLED_AFTER_MS = 15 * 60_000

const TASK_TOOL_PREFIX = 'mcp__handily-board__'
const TARGET_CHARS_AT_MOST = 200
const PATH_SEPARATORS = new Set(['/', '\\'])

const TARGET_KEYS = [
  'file_path',
  'notebook_path',
  'pattern',
  'path',
  'url',
  'query',
  'description',
  'command',
  'skill',
] as const

export const EMPTY_ACTIVITY: BoardActivity = {
  calls: 0,
  firstAt: null,
  last: null,
  perTool: [],
  sincePlan: 0,
  noteAt: null,
  clocks: {},
}

export function isTaskTool(tool: string): boolean {
  return tool.startsWith(TASK_TOOL_PREFIX)
}

function firstLine(text: string): string {
  return text.split(/\r?\n/, 1)[0]?.trim() ?? ''
}

function underCwd(target: string, cwd: string): string {
  if (cwd === '' || !target.startsWith(cwd)) return target
  const rest = target.slice(cwd.length)
  if (!PATH_SEPARATORS.has(rest.charAt(0)) || rest.length === 1) return target
  return rest.slice(1)
}

function targetLine(input: Readonly<Record<string, unknown>>, cwd: string): string | null {
  for (const key of TARGET_KEYS) {
    const value = input[key]
    if (typeof value !== 'string') continue
    const line = firstLine(value)
    if (line !== '') return underCwd(line, cwd)
  }
  return null
}

export function toolTarget(input: Readonly<Record<string, unknown>>, cwd: string): string | null {
  const line = targetLine(input, cwd)
  return line === null ? null : maskedCredentials(line).slice(0, TARGET_CHARS_AT_MOST)
}

function counted(perTool: readonly BoardToolCount[], tool: string): BoardToolCount[] {
  if (!perTool.some((count) => count.tool === tool)) return [...perTool, { tool, calls: 1 }]
  return perTool.map((count) => (count.tool === tool ? { tool, calls: count.calls + 1 } : count))
}

const SCRIPT_CALL_PREFIX = 'repl_'

export function isScriptCall(callId: string): boolean {
  return callId.startsWith(SCRIPT_CALL_PREFIX)
}

export function withMainCall(
  activity: BoardActivity,
  sight: BoardToolSight,
  now: number,
  isStep: boolean,
): BoardActivity {
  return {
    ...activity,
    calls: activity.calls + 1,
    firstAt: activity.firstAt ?? now,
    last: sight,
    perTool: counted(activity.perTool, sight.tool),
    sincePlan: activity.sincePlan + (isStep ? 1 : 0),
  }
}

export function withScriptSteps(activity: BoardActivity, steps: number): BoardActivity {
  return steps === 0 ? activity : { ...activity, sincePlan: activity.sincePlan + steps }
}

function clockOf(
  clock: BoardTaskClock | undefined,
  isRunning: boolean,
  now: number,
  calls: number,
): BoardTaskClock | undefined {
  if (clock === undefined) {
    return isRunning
      ? { startedAt: now, startCalls: calls, endedAt: null, endCalls: null, runAt: now }
      : undefined
  }
  if (isRunning) {
    return clock.endedAt === null ? clock : { ...clock, endedAt: null, endCalls: null, runAt: now }
  }
  return clock.endedAt === null ? { ...clock, endedAt: now, endCalls: calls } : clock
}

export function runStart(clock: BoardTaskClock): number {
  return clock.runAt ?? clock.startedAt
}

export function withClocks(activity: BoardActivity, list: BoardList, now: number): BoardActivity {
  const clocks: Record<string, BoardTaskClock> = {}
  for (const task of list.tasks) {
    const key = String(task.id)
    const isRunning = task.status === 'in_progress'
    const clock = clockOf(activity.clocks[key], isRunning, now, activity.calls)
    if (clock !== undefined) clocks[key] = clock
  }
  const doneAt = isAllDone(ownList(list)) ? (activity.doneAt ?? now) : null
  return { ...activity, clocks, doneAt }
}

export function withPlanUpdate(
  activity: BoardActivity,
  list: BoardList,
  now: number,
): BoardActivity {
  return { ...withClocks(activity, list, now), sincePlan: 0, noteAt: null }
}

export function planLag(activity: BoardActivity): number | undefined {
  return activity.sincePlan >= PLAN_WARNING_CALLS ? activity.sincePlan : undefined
}

export function isNoteDue(activity: BoardActivity): boolean {
  if (planLag(activity) === undefined) return false
  return activity.noteAt === null || activity.sincePlan - activity.noteAt >= PLAN_WARNING_CALLS
}

export function isResultNoteDue(activity: BoardActivity): boolean {
  if (activity.sincePlan <= PLAN_WARNING_CALLS) return false
  return activity.noteAt === null || activity.sincePlan - activity.noteAt > PLAN_WARNING_CALLS
}

export const RESUME_NOTE =
  '[handily-board] This session was resumed, and the board starts a resumed session with an empty task list. Task ids from before the resume are gone: add your plan again with task_add before you call task_update or task_move.'

export type NoteReader = 'person' | 'session'

const SESSION_LEAD = '[handily-board] For this session itself, not for the sender of this message:'
const NO_REPLY = 'Do not reply about this note.'

function sessionPlanNote(calls: string, hasList: boolean): string {
  if (!hasList) {
    return `${SESSION_LEAD} the board shows an empty task list after ${calls} of yours. Update your own board plan with task_add, one task for each step, and task_update as you go. ${NO_REPLY}`
  }
  return `${SESSION_LEAD} your task list did not change in ${calls}. Keep your plan current with task_update: in_progress when you start a task, completed when it is done. Add new steps with task_add. ${NO_REPLY}`
}

export function planNote(lag: number, hasList: boolean, reader: NoteReader): string {
  const calls = `${String(lag)} tool calls`
  if (reader === 'session') return sessionPlanNote(calls, hasList)
  if (!hasList) {
    return `[handily-board] The person sees an empty task list on the board, after ${calls} of yours. Add your plan with task_add, one task for each step, and keep it current with task_update: in_progress when you start a task, completed when it is done.`
  }
  return `[handily-board] The person sees an old plan on the board: your task list did not change in ${calls}. Keep your plan current with task_update: in_progress when you start a task, completed when it is done. Add new steps with task_add.`
}

export const PLAN_REQUEST =
  'Keep your plan for this work in the task list: add each step with task_add, and set each task to in_progress and completed with task_update as you go.'

const SECOND_MS = 1_000
const SECONDS_PER_MINUTE = 60
const MINUTES_PER_HOUR = 60
const HOURS_PER_DAY = 24

export function elapsedText(ms: number): string {
  const seconds = Math.floor(Math.max(ms, 0) / SECOND_MS)
  if (seconds < SECONDS_PER_MINUTE) return `${String(seconds)}s`
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE)
  if (minutes < MINUTES_PER_HOUR) return `${String(minutes)}m`
  const hours = Math.floor(minutes / MINUTES_PER_HOUR)
  if (hours < HOURS_PER_DAY) return `${String(hours)}h`
  return `${String(Math.floor(hours / HOURS_PER_DAY))}d`
}

const STALLED_WORD = 'stalled'

export type RunTime = { text: string; isStalled: boolean }

export function runTime(clock: BoardTaskClock, now: number): RunTime {
  const text = elapsedText(now - clock.startedAt)
  const isStalled = now - runStart(clock) > STALLED_AFTER_MS
  return isStalled ? { text: `${STALLED_WORD} ${text}`, isStalled } : { text, isStalled }
}

export function isRunTimeOld(activity: BoardActivity, drawnAt: number, now: number): boolean {
  return Object.values(activity.clocks).some(
    (clock) => clock?.endedAt === null && runTime(clock, drawnAt).text !== runTime(clock, now).text,
  )
}

export function callsText(calls: number): string {
  return calls === 1 ? '1 tool' : `${String(calls)} tools`
}
