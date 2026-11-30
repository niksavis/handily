import type { BoardActivity, BoardList, BoardTask, BoardTaskSpend } from '../types'

export type StepTokens = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens: number
  cache_creation_input_tokens: number
}

export const NO_SPEND: BoardTaskSpend = {
  usd: 0,
  isUsdSplit: false,
  hasUnknownPrice: false,
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  isTokensSplit: false,
}

function runningIds(list: BoardList): string[] {
  return list.tasks
    .filter((task: BoardTask) => task.for !== 'person' && task.status === 'in_progress')
    .map((task) => String(task.id))
}

function withEach(
  activity: BoardActivity,
  ids: readonly string[],
  change: (spend: BoardTaskSpend) => BoardTaskSpend,
): BoardActivity {
  const spend = { ...activity.spend }
  for (const id of ids) spend[id] = change(spend[id] ?? NO_SPEND)
  return { ...activity, spend }
}

export function withCost(
  activity: BoardActivity,
  list: BoardList,
  usd: number,
  hasUnknownPrice: boolean,
): BoardActivity {
  const last = activity.spendUsd
  const rise = last === undefined || last === null ? 0 : usd - last
  const based = { ...activity, spendUsd: usd }
  const ids = runningIds(list)
  if (rise <= 0 || ids.length === 0) return based
  const share = rise / ids.length
  return withEach(based, ids, (spend) => ({
    ...spend,
    usd: spend.usd + share,
    isUsdSplit: spend.isUsdSplit || ids.length > 1,
    hasUnknownPrice: spend.hasUnknownPrice || hasUnknownPrice,
  }))
}

export function withTokens(
  activity: BoardActivity,
  list: BoardList,
  usage: StepTokens,
): BoardActivity {
  const ids = runningIds(list)
  if (ids.length === 0) return activity
  const part = (count: number) => count / ids.length
  return withEach(activity, ids, (spend) => ({
    ...spend,
    input: spend.input + part(usage.input_tokens),
    output: spend.output + part(usage.output_tokens),
    cacheRead: spend.cacheRead + part(usage.cache_read_input_tokens),
    cacheWrite: spend.cacheWrite + part(usage.cache_creation_input_tokens),
    isTokensSplit: spend.isTokensSplit || ids.length > 1,
  }))
}
