import type { ClientModule, ClientPointerEvent } from 'claude-code'

/** What lies under this: the rack's names in order and its measures in its own pixels, and how many racks wide and tall this region is. */
export type TouchProps = { names: string[]; columns: number; cell: number; row: number; edge: number; wide: number; tall: number; times: number }

type State = { over: number }

const INK = '#f1e4c6'
const SHADE = '#150e0d'
const LIGHT = '#f7cf5b'

// The app gives a region only as many rows as it draws, however tall its place is: this many fill any.
const FILL = 4_000

// The corners of a frame around a thing: where each bar lies in the frame's own pixels, and its size.
const FRAME = { x: 4, y: 7, wide: 16, tall: 13 }
const BARS: readonly (readonly [x: number, y: number, wide: number, tall: number])[] = [
  [0, 0, 3, 1],
  [0, 1, 1, 2],
  [13, 0, 3, 1],
  [15, 1, 1, 2],
  [0, 12, 3, 1],
  [0, 10, 1, 2],
  [13, 12, 3, 1],
  [15, 10, 1, 2],
]

// A letter of the name, in cells: a little over what it takes, so that no name is cut at the rack's edge.
const LETTER = 0.85

// Laid over a drawn rack: it paints only the name above the thing under the pointer and the corners around it, and tells which was pressed.
const Touch: ClientModule<TouchProps, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { names, columns, cell, row, edge, wide, tall, times } = props
  const over = surface.state?.over ?? -1

  // Cells to one of the rack's pixels. A region is told in whole cells, so this one is many racks large: half a cell is then nothing.
  const across = (surface.columns + 0.5) / (wide * times)
  const down = (surface.rows + 0.5) / (tall * times)

  const at = (e: ClientPointerEvent) => {
    const x = (e.fine?.x ?? e.x + 0.5) / across - edge
    const y = (e.fine?.y ?? e.y + 0.5) / down - edge
    const i = Math.floor(y / row) * columns + Math.floor(x / cell)

    return x >= 0 && x < columns * cell && y >= 0 && i < names.length ? i : -1
  }

  surface.onPointer(e => {
    const i = e.type === 'leave' ? -1 : at(e)

    if (i !== (surface.state?.over ?? -1)) {
      surface.setState({ over: i })
    }

    if (e.type === 'down' && (e.button ?? 'left') === 'left' && i >= 0) {
      surface.post({ pick: names[i] ?? '' })
    }
  })

  const name = names[over]

  if (name === undefined) {
    return <Box height={FILL} />
  }
  const x = edge + (over % columns) * cell
  const y = edge + Math.floor(over / columns) * row
  const short = name.slice(name.lastIndexOf(':') + 1)

  // The name stands over the middle of its thing, and is moved in where it would pass the rack's side.
  const half = Math.min(wide / 2 - 2, ((short.length + 2) * LETTER) / across / 2)
  const middle = Math.max(2 + half, Math.min(wide - 2 - half, x + cell / 2))

  return (
    <Box height={FILL}>
      {BARS.map(([barX, barY, barWide, barTall]) => (
        <Box
          key={`${barX}-${barY}`}
          position="absolute"
          left={(x + FRAME.x + barX) * across}
          top={(y + FRAME.y + barY) * down}
          width={barWide * across}
          height={barTall * down}
          backgroundColor={LIGHT}
        />
      ))}
      <Box position="absolute" left={(middle - wide / 2) * across} top={(y - 1.5) * down} width={wide * across} flexDirection="row" justifyContent="center">
        <Text size="footnote" wrap="truncate-end" color={INK} backgroundColor={SHADE}>{` ${short} `}</Text>
      </Box>
    </Box>
  )
}

export default Touch
