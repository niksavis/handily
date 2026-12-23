import type { Color, RenderElement } from 'claude-code'
import type { PaneElements } from './pane'
import { displayWidth, fitted } from './width'

export const PART_LEAD = ' · '

const CUT_MARK = '\u2026'

export type Part = { text: string; color?: Color }

function partsWidth(parts: readonly Part[], lead: string): number {
  return displayWidth(parts.map((part) => part.text).join(lead))
}

function wrappedParts(parts: readonly Part[], room: number, lead: string): Part[][] {
  const lines: Part[][] = []
  for (const part of parts) {
    const current = lines.at(-1)
    if (current !== undefined && partsWidth([...current, part], lead) <= room) current.push(part)
    else lines.push([part])
  }
  return lines
}

function partsLine(
  elements: PaneElements,
  key: string,
  parts: readonly Part[],
  room: number,
  lead: string,
): RenderElement {
  const { Box, Text } = elements
  return Box({
    key,
    flexDirection: 'row',
    children: parts.flatMap((part, at) => [
      at === 0 ? null : Text({ dimColor: true, children: lead }),
      part.color === undefined
        ? Text({ dimColor: true, children: fitted(part.text, room) })
        : Text({ color: part.color, children: fitted(part.text, room) }),
    ]),
  })
}

export function fitParts<T extends { text: string }>(parts: readonly T[], columns: number): T[] {
  let room = columns
  const kept: T[] = []
  for (const part of parts) {
    if (room <= 0) break
    const text = fitted(part.text, room)
    room -= displayWidth(text)
    kept.push({ ...part, text })
  }
  return kept
}

export function drawPartLines(
  elements: PaneElements,
  key: string,
  parts: readonly Part[],
  room: number,
  lead = PART_LEAD,
): RenderElement[] {
  return wrappedParts(parts, room, lead).map((line, index) =>
    partsLine(elements, `${key}:${String(index)}`, line, room, lead),
  )
}

export type FitLine = { key: string; fit: (room: number) => readonly Part[] }

export function spansWidth(parts: readonly Part[]): number {
  return displayWidth(parts.map((part) => part.text).join(''))
}

export function firstFitting(room: number, forms: readonly (readonly Part[])[]): Part[] {
  const fitting = forms.find((form) => spansWidth(form) <= room)
  return fitting === undefined ? fitParts(forms.at(-1) ?? [], room) : [...fitting]
}

export function fitLineText(line: FitLine): string {
  return line
    .fit(Number.POSITIVE_INFINITY)
    .map((part) => part.text)
    .join('')
}

export type Atom = { parts: readonly Part[]; dropRank?: number }

export type FlowAtom = { forms: readonly (readonly Part[])[]; isWhole?: boolean }

function joined(atoms: readonly Atom[], lead: string): Part[] {
  return atoms.flatMap((atom, index) =>
    index === 0 ? [...atom.parts] : [{ text: lead }, ...atom.parts],
  )
}

function lastOfRank(atoms: readonly Atom[]): number {
  const rank = Math.max(-1, ...atoms.map((atom) => atom.dropRank ?? -1))
  if (rank < 0) return -1
  return atoms.map((atom) => atom.dropRank).lastIndexOf(rank)
}

export function fitAtoms(atoms: readonly Atom[], room: number, lead = PART_LEAD): Part[] {
  let kept = [...atoms]
  while (spansWidth(joined(kept, lead)) > room) {
    const dropped = lastOfRank(kept)
    if (dropped < 0) break
    kept = kept.filter((_atom, index) => index !== dropped)
  }
  return withoutDanglingLead(fitParts(joined(kept, lead), room), lead)
}

function withoutDanglingLead(parts: readonly Part[], lead: string): Part[] {
  const kept = [...parts]
  let isCut = false
  while (kept.length > 0 && ['', lead].includes(kept.at(-1)?.text ?? '')) {
    kept.pop()
    isCut = true
  }
  return isCut ? [...kept, { text: CUT_MARK }] : kept
}

function withAtom(line: readonly Part[], form: readonly Part[], lead: string): Part[] {
  return line.length === 0 ? [...form] : [...line, { text: lead }, ...form]
}

export function flowLines(
  atoms: readonly FlowAtom[],
  firstRoom: number,
  room: number,
  lead = PART_LEAD,
): Part[][] {
  const lines: Part[][] = [[]]
  for (const atom of atoms) {
    const line = lines.at(-1) ?? []
    const lineRoom = lines.length === 1 ? firstRoom : room
    const used = line.length === 0 ? 0 : spansWidth(line) + displayWidth(lead)
    const forms = line.length > 0 && atom.isWhole === true ? atom.forms.slice(0, 1) : atom.forms
    const form = forms.find((one) => used + spansWidth(one) <= lineRoom)
    if (form !== undefined) lines[lines.length - 1] = withAtom(line, form, lead)
    else lines.push(firstFitting(room, atom.forms))
  }
  return lines
}

export function drawFitLine(elements: PaneElements, line: FitLine, room: number): RenderElement {
  const { Box, Text } = elements
  return Box({
    key: line.key,
    flexDirection: 'row',
    children: line
      .fit(room)
      .map((part) =>
        part.color === undefined
          ? Text({ dimColor: true, children: part.text })
          : Text({ color: part.color, children: part.text }),
      ),
  })
}
