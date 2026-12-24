import type { PluginOptions } from 'claude-code'

export type TaskButtons = 'opened' | 'row'

export function taskButtonsSetting(options: PluginOptions): TaskButtons {
  const setting = options.taskButtons ?? 'opened'
  if (setting === 'opened' || setting === 'row') return setting
  throw new Error(
    `handily-board: userConfig taskButtons is ${JSON.stringify(setting)}; set it to opened or row in /config.`,
  )
}
