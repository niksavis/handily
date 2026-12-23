import { describe, expect, test } from 'claude-code/testing'
import type { ButtonAction } from './hooks/draw'
import {
  answerPresses,
  newPressSite,
  rowPresses,
  type PressPort,
  type PressSite,
} from './hooks/press'
import { fakeTree, fenced, together } from './fixtures/layout'
import { nodesOf } from './fixtures/sketch'

type Site = PressSite<ButtonAction>

type Heard = { copied: string[]; gone: number; failed: unknown[] }

type Redraw = () => void

const PRESSED = {
  component: 'AssistantMessage',
  element: 'copy-reply',
  surface: 'terminal',
} as const
const PROSE = Array.from({ length: 40 }, (_, index) => `- Step ${String(index)}`).join('\n')

function answerText(number: number): string {
  return together(
    `Answer ${String(number)}`,
    ['| Name | Count |', '| --- | --- |', `| row | ${String(number)} |`].join('\n'),
    fenced('sh', `echo ${String(number)}`),
    PROSE,
  )
}

function rowOf(number: number) {
  return { component: PRESSED.component, requestId: `message-${String(number)}` }
}

function drawAnswer(site: Site, number: number, text = answerText(number)): unknown[] {
  const presses = rowPresses(site, rowOf(number))
  const tree = fakeTree(text, {}, presses)
  answerPresses(site, rowOf(number), `reply-${String(number)}`, presses)
  return nodesOf(tree).flatMap((node) => (node.type === 'Button' ? [node.props?.onPress] : []))
}

function listened(site: Site, redraw: Redraw): { heard: Heard; settled: Promise<void> } {
  const heard: Heard = { copied: [], gone: 0, failed: [] }
  const settling: { done: () => void } = { done: () => undefined }
  const settled = new Promise<void>((resolve) => {
    settling.done = resolve
  })
  const port: PressPort<ButtonAction> = {
    ask: () => {
      redraw()
      return Promise.resolve()
    },
    sleep: () => Promise.resolve(),
    act: (action) => {
      if ('text' in action) heard.copied.push(action.text)
      settling.done()
      return Promise.resolve()
    },
    gone: () => {
      heard.gone += 1
      settling.done()
    },
    fail: (error) => {
      heard.failed.push(error)
      settling.done()
    },
  }
  site.port = port
  return { heard, settled }
}

describe('the press function of the reply buttons', () => {
  test('10 replies and 100 replies keep the same one function, also when they draw again', () => {
    const site: Site = newPressSite()
    const kept = new Set<unknown>()
    let buttons = 0
    for (const replies of [10, 100]) {
      for (let number = 1; number <= replies; number += 1) {
        const functions = drawAnswer(site, number)
        buttons += functions.length
        for (const press of functions) kept.add(press)
      }
      expect(kept.size).toBe(1)
    }
    expect(buttons).toBe(110 * 5)
    expect(site.asks.size).toBe(0)
  })

  test('a press on the first of 100 replies copies the text of the first reply', async () => {
    const site: Site = newPressSite()
    for (let number = 1; number <= 100; number += 1) drawAnswer(site, number)
    const { heard, settled } = listened(site, () => {
      for (let number = 100; number >= 1; number -= 1) drawAnswer(site, number)
    })
    await site.press({ ...PRESSED, ...rowOf(1) })
    await settled
    expect(heard).toEqual({ copied: [answerText(1)], gone: 0, failed: [] })
    await Promise.resolve()
    expect(site.asks.size).toBe(0)
  })

  test('a press on a reply that does not draw again copies nothing and says that the button is gone', async () => {
    const site: Site = newPressSite()
    drawAnswer(site, 1)
    const { heard, settled } = listened(site, () => {
      drawAnswer(site, 2)
    })
    await site.press({ ...PRESSED, ...rowOf(1) })
    await settled
    expect(heard).toEqual({ copied: [], gone: 1, failed: [] })
  })

  test('a press on a button that the new drawing no longer has copies nothing', async () => {
    const site: Site = newPressSite()
    drawAnswer(site, 1)
    const { heard, settled } = listened(site, () => {
      drawAnswer(site, 1, 'Only prose now.')
    })
    await site.press({ ...PRESSED, ...rowOf(1), element: 'block-1-copy' })
    await settled
    expect(heard).toEqual({ copied: [], gone: 1, failed: [] })
  })
})
