import type { PluginOptions } from 'claude-code'
import type { BoardList, BoardTask } from '../types'
import { type Assignment, assignTask, assignment } from './for-you'
import { canApprove } from './remote'
import { isRecord } from './store'
import { taskText } from './tasks'

const RECOMMENDED = /\s*\(recommended\)\s*$/iu

export type QuestionPlace = 'board' | 'dialog'

export function questionPlace(options: PluginOptions): QuestionPlace {
  const setting = options.questions ?? 'board'
  if (setting === 'board' || setting === 'dialog') return setting
  throw new Error(
    `handily-board: userConfig questions is ${JSON.stringify(setting)}; set it to board or dialog in /config.`,
  )
}

function questionTask(question: unknown): Assignment | undefined {
  if (!isRecord(question) || question.multiSelect === true) return undefined
  if (!Array.isArray(question.options)) return undefined
  const listed: readonly unknown[] = question.options
  const labels = listed.flatMap((one) =>
    isRecord(one) && typeof one.label === 'string' ? [one.label] : [],
  )
  if (labels.length !== listed.length) return undefined
  const at = labels.findIndex((label) => RECOMMENDED.test(label))
  const asked = assignment({
    kind: 'decide',
    title: question.question,
    options: labels.map((label) => label.replace(RECOMMENDED, '')),
    recommended: at < 0 ? undefined : at + 1,
    why: undefined,
    commands: undefined,
    script: undefined,
    approves: undefined,
    approve: undefined,
  })
  return 'deny' in asked ? undefined : asked
}

export function questionTasks(questions: unknown): readonly Assignment[] | undefined {
  if (!Array.isArray(questions) || questions.length === 0) return undefined
  if (canApprove(JSON.stringify(questions))) return undefined
  const asked = questions.map(questionTask)
  const whole = asked.flatMap((one) => one ?? [])
  return whole.length === asked.length ? whole : undefined
}

export function assignQuestions(
  list: BoardList,
  asked: readonly Assignment[],
  now: number,
): { list: BoardList; value: readonly BoardTask[] | undefined } {
  let current = list
  const tasks: BoardTask[] = []
  for (const one of asked) {
    const assigned = assignTask(current, one, now)
    if ('refusal' in assigned.value) return { list, value: undefined }
    current = assigned.list
    tasks.push(assigned.value.task)
  }
  return { list: current, value: tasks }
}

export function questionText(tasks: readonly BoardTask[]): string {
  const named = tasks.map((task) => `task ${String(task.id)}, ${taskText(task)}`).join('; ')
  return `No dialog opened, because the person is not in front of this session. The question is now on their board as ${named}. The answer comes later as a message of the board. Take it as the answer of the person. Do not ask again. Go on with work that does not need the answer, or end your turn. The person sees the question and the option names only.`
}
