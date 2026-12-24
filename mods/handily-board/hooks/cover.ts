import type {
  BoxProps,
  ButtonProps,
  ClientProps,
  ElementConstructor,
  RenderElement,
  UiMessageArgument,
} from 'claude-code'
import { childrenOf } from './fit'
import { isElement } from './frame'
import { isRecord } from './store'
import { displayWidth } from './width'

export const COVER_LEAD = 'cover:'
const BRACKETS = 4
const CONTROL = /\p{Cc}/u

export type CoverFace = { label: string }

type Covered = { key: string; label: string; onPress: ButtonProps['onPress'] }

export type Covers = {
  panes: Map<string, ReadonlyMap<string, Covered>>
  isOff: boolean
}

type CoverElements = {
  Box: ElementConstructor<BoxProps>
  Button: ElementConstructor<ButtonProps>
  Client: ElementConstructor<ClientProps>
}

export function newCovers(): Covers {
  return { panes: new Map(), isOff: false }
}

function shownIn(tree: RenderElement, built: ReadonlyMap<RenderElement, Covered>): Covered[] {
  const covered = built.get(tree)
  if (covered !== undefined) return [covered]
  return childrenOf(tree)
    .filter(isElement)
    .flatMap((child) => shownIn(child, built))
}

export function coverButtons(
  { Box, Button, Client }: CoverElements,
  covers: Covers,
  pane: string,
): { Button: ElementConstructor<ButtonProps>; keep: (tree: RenderElement) => void } {
  if (covers.isOff) return { Button, keep: () => undefined }
  const built = new Map<RenderElement, Covered>()
  const covered: ElementConstructor<ButtonProps> = (props) => {
    const { key, label, onPress, plain } = props
    const button = Button(props)
    if (key === undefined || label === undefined || plain === true) return button
    if (CONTROL.test(key)) return button
    built.set(button, { key, label, onPress })
    const face: CoverFace = { label }
    const width = displayWidth(label) + BRACKETS
    const cover = Client({
      key: `${COVER_LEAD}${key}`,
      module: './cover-face.tsx',
      props: face,
      width,
      height: 1,
    })
    return Box({
      flexDirection: 'row',
      flexShrink: 0,
      alignSelf: 'flex-start',
      children: [button, Box({ flexShrink: 0, width, marginLeft: -width, children: [cover] })],
    })
  }
  return {
    Button: covered,
    keep: (tree) => {
      covers.panes.set(pane, new Map(shownIn(tree, built).map((one) => [one.key, one])))
    },
  }
}

export async function pressCovered(covers: Covers, message: UiMessageArgument): Promise<boolean> {
  const { element: cover, component, requestId, surface, data } = message
  const element = cover.slice(COVER_LEAD.length)
  const covered = covers.panes.get(requestId)?.get(element)
  if (covered === undefined || !isRecord(data) || data.label !== covered.label) return false
  await covered.onPress({ plugin: 'handily-board', element, component, requestId, surface })
  return true
}
