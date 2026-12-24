import { keepNewest } from './bounded'
import { newKeptReply, type KeptReply } from './draw'

export const KEPT_REPLIES = 4
export const KEPT_ADOPTED = 500

export type Draft = {
  id: string
  text: string
  isPressed: boolean
  isPlaced: boolean | null
  hasLeft: boolean
  onLeft: (() => void) | null
  requestId: string | null
  kept: KeptReply | undefined
}

export type Drafts = {
  count: number
  isFullscreen: boolean
  open: Draft | null
  last: Draft | null
  adopted: Map<string, Draft>
  kept: Map<string, KeptReply>
}

export function newDrafts(): Drafts {
  return {
    count: 0,
    isFullscreen: false,
    open: null,
    last: null,
    adopted: new Map(),
    kept: new Map(),
  }
}

export function showDraft(drafts: Drafts, text: string, now: number): Draft {
  if (drafts.open === null) {
    drafts.count += 1
    drafts.open = {
      id: `draft-${now.toString(36)}-${String(drafts.count)}`,
      text,
      isPressed: false,
      isPlaced: null,
      hasLeft: false,
      onLeft: null,
      requestId: null,
      kept: newKeptReply(),
    }
  }
  drafts.open.text = text
  return drafts.open
}

export function closeDraft(drafts: Drafts, text: string): void {
  if (drafts.open === null) return
  drafts.last = drafts.open
  drafts.last.text = text.trim()
  drafts.open = null
}

export function leavePlace({ last }: Drafts, id: string): void {
  if (last?.id !== id || last.hasLeft) return
  last.hasLeft = true
  last.onLeft?.()
}

export function hasLeftPlace(draft: Draft): Promise<void> {
  if (draft.isPlaced !== true || draft.hasLeft) return Promise.resolve()
  return new Promise((resolve) => {
    draft.onLeft = resolve
  })
}

export function draftOf(drafts: Drafts, requestId: string, text: string): Draft | null {
  const { last } = drafts
  if (last !== null && last.requestId === null && last.text === text.trim()) {
    last.requestId = requestId
    if (last.isPressed) {
      const adopted = { ...last, text: '', kept: undefined }
      keepNewest(drafts.adopted, requestId, adopted, KEPT_ADOPTED)
    }
  }
  if (last?.requestId === requestId && last.text === text.trim()) return last
  return drafts.adopted.get(requestId) ?? null
}

export function keptReplyOf(
  { kept }: Drafts,
  requestId: string,
  draft: Pick<Draft, 'kept'> | null,
): KeptReply {
  const known = draft?.kept ?? kept.get(requestId) ?? newKeptReply()
  keepNewest(kept, requestId, known, KEPT_REPLIES)
  return known
}

export function draftIdOf({ last, adopted }: Drafts, requestId: string): string | undefined {
  return last?.requestId === requestId ? last.id : adopted.get(requestId)?.id
}

export function clearDrafts(drafts: Drafts): void {
  drafts.open = null
  drafts.last = null
  drafts.adopted.clear()
  drafts.kept.clear()
}
