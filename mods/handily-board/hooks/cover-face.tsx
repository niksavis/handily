import type { ClientModule, ClientPointerEvent } from 'claude-code'
import type { CoverFace } from './cover'

const pressed = new WeakMap<object, string>()

function isInside(at: ClientPointerEvent, columns: number, rows: number): boolean {
  return at.x >= 0 && at.y >= 0 && at.x < columns && at.y < rows
}

const Cover: ClientModule<CoverFace, { isOver: boolean }> = ({ label }, surface) => {
  const { Box, Text } = surface.elements
  surface.onPointer((at) => {
    switch (at.type) {
      case 'enter':
      case 'leave':
        surface.setState({ isOver: at.type === 'enter' })
        return
      case 'down':
        if (at.button === 'left') pressed.set(surface, label)
        else pressed.delete(surface)
        return
      case 'up': {
        const seen = pressed.get(surface)
        pressed.delete(surface)
        if (seen !== undefined && isInside(at, surface.columns, surface.rows)) {
          surface.post({ label: seen })
        }
        return
      }
      case 'move':
        return
    }
  })
  if (surface.state?.isOver !== true) return <Box />
  return (
    <Text inverse weight="semibold" wrap="truncate">
      {`[ ${label} ]`}
    </Text>
  )
}

export default Cover
