import type { RenderElement } from 'claude-code'
import { expect, test } from 'claude-code/testing'
import { OPEN_ITEMS_SHOWN } from './hooks/commands'
import { type PaneFit, fitTree } from './hooks/fit'
import { LOG_ROWS_AT_MOST } from './hooks/log'
import type { PaneElements } from './hooks/pane'

const DRAWS_AT_MOST = 8
const TASKS = 6
const ITEMS = 5
const TASKS_SHOWN = 3

function line(text: string): RenderElement {
  return { type: 'Text', props: {}, children: [text] }
}

function elementsAt(bodyRows: number): PaneElements {
  const element =
    (type: string) =>
    ({ children, ...props }: { children?: unknown }) => ({
      type,
      props,
      children: [children].flat(),
    })
  return {
    Box: element('Box'),
    Text: element('Text'),
    bodyRows,
    bodyColumns: 60,
  } as unknown as PaneElements
}

function closedItems({ logRows, itemsShown, forYouShown }: PaneFit): number {
  const foldRows = forYouShown < TASKS_SHOWN ? 2 : 1
  return logRows + itemsShown + forYouShown + foldRows + TASKS
}

function openItems(fit: PaneFit): number {
  const stackedButton = fit.itemsShown < ITEMS ? 1 : 0
  return closedItems({ ...fit, itemsShown: ITEMS }) + stackedButton
}

function inOrder(): PaneFit[] {
  const fits: PaneFit[] = []
  let fit = { logRows: LOG_ROWS_AT_MOST, itemsShown: OPEN_ITEMS_SHOWN, forYouShown: TASKS_SHOWN }
  fits.push(fit)
  while (fit.logRows > 1) fits.push((fit = { ...fit, logRows: fit.logRows - 1 }))
  while (fit.itemsShown > 1) fits.push((fit = { ...fit, itemsShown: fit.itemsShown - 1 }))
  while (fit.forYouShown > 1) fits.push((fit = { ...fit, forYouShown: fit.forYouShown - 1 }))
  return fits
}

function expectFirstFit(rowsAt: (fit: PaneFit) => number): void {
  for (let bodyRows = 1; bodyRows <= 40; bodyRows += 1) {
    const drawn: PaneFit[] = []
    const tree = fitTree(elementsAt(bodyRows), (fit) => {
      drawn.push(fit)
      return Array.from({ length: rowsAt(fit) }, () => line('a row'))
    })
    const all = inOrder()
    const first = all.findIndex((fit) => rowsAt(fit) <= bodyRows)
    const expected = all.at(first)
    if (expected === undefined) throw new Error('no fit')
    expect(drawn.at(-1)).toEqual(expected)
    expect(tree.length).toBe(rowsAt(expected) + (first < 0 ? 1 : 0))
    expect(drawn.length).toBeLessThanOrEqual(DRAWS_AT_MOST)
  }
}

test('at each pane height the pane draws the first fit that has room, in few draws', () => {
  expectFirstFit(closedItems)
})

test('when fewer items add a row, the pane still draws the first fit that has room', () => {
  expectFirstFit(openItems)
})
