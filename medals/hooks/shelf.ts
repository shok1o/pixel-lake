import { FULL, SHADE } from './art'
import { MEDALS, RANKS } from './list'
import type { Medal } from './list'

const COLUMNS = 7
const CELL = 24
const ROW = 25
const EDGE = 4
const UNIT = 2
const ROWS = Math.ceil(MEDALS.length / COLUMNS)
const WIDE = COLUMNS * CELL + EDGE * 2
const TALL = ROWS * ROW + EDGE * 2 + 2

export const SHELF_SIZE = { width: WIDE * UNIT, height: TALL * UNIT }

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** What is said of a medal: all of it once won, how far it is until then, nothing of a hidden one. */
export function tell(medal: Medal, value: number, isWon: boolean): string {
  if (isWon) {
    return `${medal.title}: ${medal.about}`
  }

  return medal.isHidden ? 'Секрет: найди сам' : `${medal.title}: ${medal.about}${medal.goal > 1 ? ` (${Math.min(value, medal.goal)} из ${medal.goal})` : ''}`
}

const svg = (width: number, height: number, box: string, inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box}" shape-rendering="crispEdges">${inside}</svg>`

/** One medal by itself. */
export function badge(medal: Medal, isWon: boolean): string {
  const color = RANKS[medal.rank].color
  const plate = isWon ? `<path fill="#2a1d1a" d="M1 0h14v1h1v14h-1v1h-14v-1h-1v-14h1z"/><path fill="${color}" d="M1 0h14v1h-14zM0 1h1v14h-1zM15 1h1v14h-1zM1 15h14v1h-14z"/>` : '<path fill="#8f868c" fill-opacity=".18" d="M1 0h14v1h1v14h-1v1h-14v-1h-1v-14h1z"/>'
  const art = isWon ? FULL[medal.id] : medal.isHidden ? QUESTION : `<path fill="#8f868c" fill-opacity=".55" d="${SHADE[medal.id]}"/>`

  return svg(32, 32, '0 0 16 16', `${plate}<g transform="translate(2 2)">${art}</g>`)
}

const QUESTION = '<path fill="#8f868c" fill-opacity=".7" d="M3 1h6v1h-6zM2 2h3v2h-3zM8 2h3v4h-3zM7 5h3v2h-3zM5 6h3v3h-3zM5 10h3v2h-3z"/>'

/** The whole shelf: what is won in its colors, what is not as a shadow on the wall. */
export function shelf(value: (medal: Medal) => number, isWon: (medal: Medal) => boolean): string {
  let inside = `<path fill="#3a2620" d="M2 0h${WIDE - 4}v1h1v1h1v${TALL - 4}h-1v1h-1v1h-${WIDE - 4}v-1h-1v-1h-1v-${TALL - 4}h1v-1h1z"/>`
  inside += `<path fill="#241816" d="M${EDGE - 1} ${EDGE - 1}h${WIDE - EDGE * 2 + 2}v${TALL - EDGE * 2 + 2}h-${WIDE - EDGE * 2 + 2}z"/>`

  // The wall's boards.
  for (let x = EDGE + 11; x < WIDE - EDGE; x += 24) {
    inside += `<path fill="#1e1412" d="M${x} ${EDGE - 1}h1v${TALL - EDGE * 2 + 2}h-1z"/>`
  }

  for (let row = 0; row < ROWS; row++) {
    const y = EDGE + row * ROW + 20
    inside += `<path fill="#a9734c" d="M${EDGE - 1} ${y}h${WIDE - EDGE * 2 + 2}v1h-${WIDE - EDGE * 2 + 2}z"/><path fill="#7d5138" d="M${EDGE - 1} ${y + 1}h${WIDE - EDGE * 2 + 2}v2h-${WIDE - EDGE * 2 + 2}z"/><path fill="#150e0d" d="M${EDGE - 1} ${y + 3}h${WIDE - EDGE * 2 + 2}v1h-${WIDE - EDGE * 2 + 2}z"/>`
  }

  MEDALS.forEach((medal, i) => {
    const x = EDGE + (i % COLUMNS) * CELL + (CELL - 12) / 2
    const y = EDGE + Math.floor(i / COLUMNS) * ROW
    const won = isWon(medal)
    const color = RANKS[medal.rank].color
    // A won one stands in a little light, with its rank on the board's edge.
    const glow = won ? `<path fill="${color}" fill-opacity=".1" d="M${x - 3} ${y + 5}h18v15h-18z"/><path fill="${color}" fill-opacity=".1" d="M${x - 1} ${y + 3}h14v17h-14z"/>` : ''
    const rank = won ? `<path fill="${color}" d="M${x + 2} ${y + 21}h8v1h-8z"/>` : ''
    const art = won ? FULL[medal.id] : medal.isHidden ? QUESTION : `<path fill="#4a3430" d="${SHADE[medal.id]}"/>`
    inside += `<g><title>${escape(tell(medal, value(medal), won))}</title><path fill="#000" fill-opacity="0" d="M${x - 5} ${y}h22v24h-22z"/>${glow}${rank}<g transform="translate(${x} ${y + 8})">${art}</g></g>`
  })

  return svg(SHELF_SIZE.width, SHELF_SIZE.height, `0 0 ${WIDE} ${TALL}`, inside)
}
