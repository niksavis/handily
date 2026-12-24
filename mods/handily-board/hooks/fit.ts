import type { RenderElement } from 'claude-code'
import { OPEN_ITEMS_SHOWN } from './commands'
import { isElement, wrappedText } from './frame'
import { LOG_ROWS_AT_MOST } from './log'
import type { PaneElements } from './pane'
import { fitted } from './width'

export type PaneFit = {
  logRows: number
  itemsShown: number
  forYouShown: number
}

const LOG_ROWS_AT_LEAST = 1
const ITEMS_AT_LEAST = 1
const FOR_YOU_SHOWN = 3
const WHOLE: PaneFit = {
  logRows: LOG_ROWS_AT_MOST,
  itemsShown: OPEN_ITEMS_SHOWN,
  forYouShown: FOR_YOU_SHOWN,
}

function numberProp(props: Record<string, unknown>, name: string): number {
  const value = props[name]
  return typeof value === 'number' ? value : 0
}

function propsOf(element: RenderElement): Record<string, unknown> {
  return 'props' in element ? (element.props ?? {}) : {}
}

export function childrenOf(element: RenderElement): readonly unknown[] {
  return 'children' in element ? (element.children ?? []) : []
}

function textOf(element: RenderElement): string {
  return childrenOf(element)
    .map((child) => (typeof child === 'string' ? child : isElement(child) ? textOf(child) : ''))
    .join('')
}

function textRows(element: RenderElement, columns: number): number {
  const props = propsOf(element)
  if (props.wrap !== undefined) return 1
  return textOf(element)
    .split('\n')
    .reduce((sum, line) => sum + wrappedText(line, columns).length, 0)
}

function rowChildRows(child: RenderElement, room: number): number {
  if (child.type !== 'Box') return 1
  const props = propsOf(child)
  return treeRows(child, typeof props.width === 'number' ? props.width : room)
}

export function treeRows(element: RenderElement, columns: number): number {
  if (element.type === 'Text') return textRows(element, columns)
  if (element.type !== 'Box') return 1
  const props = propsOf(element)
  const room =
    columns -
    numberProp(props, 'paddingLeft') -
    numberProp(props, 'marginLeft') -
    numberProp(props, 'paddingRight') -
    numberProp(props, 'marginRight')
  const edges =
    numberProp(props, 'paddingTop') +
    numberProp(props, 'paddingBottom') +
    numberProp(props, 'marginTop') +
    numberProp(props, 'marginBottom')
  const children = childrenOf(element).filter(isElement)
  const rows =
    props.flexDirection === 'column'
      ? children.reduce((sum, child) => sum + treeRows(child, room), 0)
      : Math.max(0, ...children.map((child) => rowChildRows(child, room)))
  return rows + edges
}

export type RowSpan = { top: number; rows: number; hotkeys: readonly string[] }

function hotkeysOf(element: RenderElement): string[] {
  const { hotkey } = propsOf(element)
  const under = childrenOf(element).filter(isElement).flatMap(hotkeysOf)
  return typeof hotkey === 'string' ? [hotkey, ...under] : under
}

const TASK_KEYS = ['task:for:', 'shared:', 'waiting:']

export function taskSpans(tree: RenderElement, columns: number): Map<string, RowSpan> {
  const spans = new Map<string, RowSpan>()
  let top = 0
  for (const child of childrenOf(tree).filter(isElement)) {
    const { key } = propsOf(child)
    const rows = treeRows(child, columns)
    if (typeof key === 'string' && TASK_KEYS.some((lead) => key.startsWith(lead))) {
      spans.set(key, { top, rows, hotkeys: hotkeysOf(child) })
    }
    top += rows
  }
  return spans
}

function fitSteps(): { logs: PaneFit[]; items: PaneFit[]; folding: PaneFit[] } {
  const logs = Array.from({ length: LOG_ROWS_AT_MOST - LOG_ROWS_AT_LEAST }, (_, index) => ({
    ...WHOLE,
    logRows: LOG_ROWS_AT_MOST - 1 - index,
  }))
  const least = { ...WHOLE, logRows: LOG_ROWS_AT_LEAST }
  const items = Array.from({ length: OPEN_ITEMS_SHOWN - ITEMS_AT_LEAST }, (_, index) => ({
    ...least,
    itemsShown: OPEN_ITEMS_SHOWN - 1 - index,
  }))
  const fewest = { ...least, itemsShown: ITEMS_AT_LEAST }
  const folding = Array.from({ length: FOR_YOU_SHOWN - 1 }, (_, index) => ({
    ...fewest,
    forYouShown: FOR_YOU_SHOWN - 1 - index,
  }))
  return { logs, items, folding }
}

export function overText(count: number): string {
  return count === 1 ? '1 row does not fit' : `${String(count)} rows do not fit`
}

export function fitTree(
  elements: PaneElements,
  draw: (fit: PaneFit) => readonly (RenderElement | null)[],
): (RenderElement | null)[] {
  const { bodyRows, bodyColumns } = elements
  if (bodyRows === undefined) return [...draw(WHOLE)]
  const rowsOf = (tree: readonly (RenderElement | null)[]) =>
    tree.filter(isElement).reduce((sum, child) => sum + treeRows(child, bodyColumns), 0)
  let tree = draw(WHOLE)
  if (rowsOf(tree) <= bodyRows) return [...tree]
  const { logs, items, folding } = fitSteps()
  const fitsAt = (fit: PaneFit) => {
    tree = draw(fit)
    return rowsOf(tree) <= bodyRows
  }
  for (const steps of [logs, items]) {
    let fits = steps.length - 1
    if (!fitsAt(steps[fits] ?? WHOLE)) continue
    let tooTall = -1
    let drawn = fits
    while (fits - tooTall > 1) {
      drawn = Math.floor((tooTall + fits) / 2)
      if (fitsAt(steps[drawn] ?? WHOLE)) fits = drawn
      else tooTall = drawn
    }
    return [...(drawn === fits ? tree : draw(steps[fits] ?? WHOLE))]
  }
  for (const fit of folding) if (fitsAt(fit)) return [...tree]
  const over = rowsOf(tree) + 1 - bodyRows
  const note = elements.Box({
    key: 'rows-over',
    children: [elements.Text({ dimColor: true, children: fitted(overText(over), bodyColumns) })],
  })
  return [note, ...tree]
}
