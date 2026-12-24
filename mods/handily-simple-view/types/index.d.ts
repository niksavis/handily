export type SimpleViewMode = 'on' | 'off'

export type SimpleViewGlyphs = 'plain' | 'nerd'

export type SimpleViewTiming = {
  startedAt: number
  elapsedMs: number
  isRunning: boolean
}

export type SimpleViewDiffGap = 'unreported' | 'untracked'

export type SimpleViewFold = 'folded' | 'hinted'

export type SimpleViewViewing = { tool_use_id: string; version: number }

export type SimpleViewCall = {
  generation: number
  seq: number
  tool_use_id: string
  tool: string
  input: string
  output: string
  diff: string
  diffGap: SimpleViewDiffGap | null
  isErrored: boolean
  elapsedMs: number
  end?: string
}

declare module 'claude-code' {
  interface PluginState {
    'handily-simple-view': {
      mode: SimpleViewMode
      generation: number
      timing: StateFamily<SimpleViewTiming>
      resultLines: StateFamily<number>
      count: number
      calls: StateFamily<SimpleViewCall>
      folds: StateFamily<SimpleViewFold>
      viewing: SimpleViewViewing
      shown: StateFamily<boolean>
      presses: StateFamily<number>
      ready: { root: string }
      glyphs: SimpleViewGlyphs
    }
  }
}
