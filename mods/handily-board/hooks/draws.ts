import type { OpenPane } from './board'

export const DRAWN_WITHIN_MS = 10_000
export const SHOWN_CHECK_MS = 250

export type DrawWait = {
  drawn: Promise<void>
  sleep: (ms: number) => Promise<void>
  isShown: () => Promise<boolean>
}

export function isPaneShown(panes: readonly OpenPane[], id: string): boolean {
  return panes.some((pane) => pane.id === id && pane.isShown)
}

export async function drawnOrGone({ drawn, sleep, isShown }: DrawWait): Promise<void> {
  const wait = { isOver: false }
  const gone = async (): Promise<void> => {
    while (!wait.isOver) {
      await sleep(SHOWN_CHECK_MS)
      if (!(await isShown())) return
    }
  }
  await Promise.race([drawn, gone(), sleep(DRAWN_WITHIN_MS)])
  wait.isOver = true
}
