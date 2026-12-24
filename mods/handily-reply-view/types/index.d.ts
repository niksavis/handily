export type ReplyViewMode = 'on' | 'off'

export type ReplyViewGlyphs = 'plain' | 'nerd'

export type ReplyViewFold = 'folded' | 'open'

export type ReplyViewPalette = 'theme' | 'catppuccin-mocha'

export type ReplyViewCopyMark = { key: string; isCopied: boolean }

export type ReplyViewHeld = { lines: number; tables: number; parts?: number }

export type ReplyViewMessageFold = 'folded' | 'hinted'

export type ReplyViewViewedMessage = { requestId: string; version: number }

declare module 'claude-code' {
  interface PluginState {
    'handily-reply-view': {
      mode: ReplyViewMode
      railVersion: number
      hints: ReplyViewMode
      openedFolds: StateFamily<ReplyViewFold>
      presses: StateFamily<number>
      submittedAt: StateFamily<number>
      endedAt: StateFamily<number>
      showsTurnDuration: boolean
      workVersion: number
      ready: { root: string }
      glyphs: ReplyViewGlyphs
      palette: ReplyViewPalette
      copied: ReplyViewCopyMark
      held: ReplyViewHeld | null
      drawnParts: number
      messageFolds: StateFamily<ReplyViewMessageFold>
      viewedMessage: ReplyViewViewedMessage
    }
  }
}
