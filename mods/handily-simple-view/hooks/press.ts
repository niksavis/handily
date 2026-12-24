import type { RenderSurface } from 'claude-code'

const DRAWN_WITHIN_MS = 2000

export type DrawnRow = { component: string; requestId: string }

export type PressedButton = DrawnRow & { element: string; surface: RenderSurface }

export type PressPort<Action> = {
  ask: (row: DrawnRow) => Promise<void>
  sleep: (ms: number) => Promise<void>
  act: (action: Action, id: string, surface: RenderSurface) => Promise<void>
  gone: () => void
  fail: (error: unknown) => void
}

type Answer<Action> = { action: Action; id: string } | null

export type Wanted<Action> = Map<string, Action | null>

export type RowPresses<Action> = {
  press: (pressed: PressedButton) => Promise<void>
  wanted?: Wanted<Action> | undefined
}

export type PressSite<Action> = {
  press: RowPresses<Action>['press']
  port: PressPort<Action> | null
  asks: Map<string, Map<string, (answer: Answer<Action>) => void>>
}

function rowKey({ component, requestId }: DrawnRow): string {
  return `${component} ${requestId}`
}

async function answered<Action>(
  site: PressSite<Action>,
  port: PressPort<Action>,
  pressed: PressedButton,
): Promise<Answer<Action>> {
  const row = rowKey(pressed)
  const asks = site.asks.get(row) ?? new Map<string, (answer: Answer<Action>) => void>()
  site.asks.set(row, asks)
  const answer = new Promise<Answer<Action>>((resolve) => {
    asks.set(pressed.element, resolve)
  })
  try {
    await port.ask(pressed)
    const late = port.sleep(DRAWN_WITHIN_MS).then(
      () => null,
      () => answer,
    )
    return await Promise.race([answer, late])
  } finally {
    asks.delete(pressed.element)
    if (asks.size === 0) site.asks.delete(row)
  }
}

async function takePress<Action>(site: PressSite<Action>, pressed: PressedButton): Promise<void> {
  const { port } = site
  if (port === null || site.asks.get(rowKey(pressed))?.has(pressed.element) === true) return
  try {
    const answer = await answered(site, port, pressed)
    if (answer === null) port.gone()
    else await port.act(answer.action, answer.id, pressed.surface)
  } catch (error) {
    port.fail(error)
  }
}

export function newPressSite<Action>(): PressSite<Action> {
  const site: PressSite<Action> = {
    press: (pressed) => {
      void takePress(site, pressed)
      return Promise.resolve()
    },
    port: null,
    asks: new Map(),
  }
  return site
}

export function rowPresses<Action>(site: PressSite<Action>, row: DrawnRow): RowPresses<Action> {
  const asks = site.asks.get(rowKey(row))
  return {
    press: site.press,
    wanted: asks === undefined ? undefined : new Map([...asks.keys()].map((key) => [key, null])),
  }
}

export function offer<Action>(presses: RowPresses<Action>, key: string, action: Action): void {
  if (presses.wanted?.has(key) === true) presses.wanted.set(key, action)
}

export function answerPresses<Action>(
  site: PressSite<Action>,
  row: DrawnRow,
  id: string,
  { wanted = new Map() }: RowPresses<Action>,
): Action[] {
  const asks = site.asks.get(rowKey(row))
  return [...wanted].flatMap(([key, action]) => {
    asks?.get(key)?.(action === null ? null : { action, id })
    return action === null ? [] : [action]
  })
}
