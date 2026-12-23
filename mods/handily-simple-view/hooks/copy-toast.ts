import type { UiCopyResult } from 'claude-code'
import { marked, type ToastLine, type ToastParts } from './toast'

type CopyRefusal = Extract<UiCopyResult, { isCopied: false }>['reason']

const NOT_COPIED: ToastLine = marked('blocked', 'Not copied')

const COPY_REFUSALS: Readonly<Record<CopyRefusal, readonly [string] | readonly [string, string]>> =
  {
    'no-surface': ['no screen is attached to this session'],
    'no-clipboard': ['the clipboard took nothing', 'a long text may not fit this terminal'],
    unanswered: ['no app answered the copy', 'the text may still have been copied'],
    refused: ['another plugin refused the copy'],
  }

export const COPY_FAILED: ToastParts = [NOT_COPIED, 'the transcript shows why']

export const BUTTON_GONE: ToastParts = [
  marked('blocked', 'Nothing done'),
  'the text of this button is gone',
]

export function copiedParts(what: string, lines: string): ToastParts {
  return [marked('done', `Copied ${what}`), lines]
}

export function copyRefusalParts(reason: CopyRefusal): ToastParts {
  return [NOT_COPIED, ...COPY_REFUSALS[reason]]
}
