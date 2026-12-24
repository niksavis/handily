export const PRESSES_KEPT = 100
export const AGENTS_KEPT = 500
export const ENDED_AGENTS_KEPT = 100

export function keepNewest<Value>(
  kept: Map<string, Value>,
  key: string,
  value: Value,
  atMost: number,
): void {
  kept.delete(key)
  kept.set(key, value)
  for (const [oldest] of kept) {
    if (kept.size <= atMost) return
    kept.delete(oldest)
  }
}
