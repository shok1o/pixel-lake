import { ITEMS } from './art'
import { itemOf, levelOf, shortOf } from './catalog'
import type { Skill } from './catalog'

// The rack's measures, in its own pixels; two points to one.
export const COLUMNS = 7
export const CELL = 24
export const ROW = 25
export const EDGE = 4
const UNIT = 2
// How many racks wide and tall the region over a rack is, for its size in cells to tell one cell's well. A Box takes 999% at most.
export const TIMES = 9
export const WIDE = COLUMNS * CELL + EDGE * 2

export const tallOf = (count: number) => Math.max(1, Math.ceil(count / COLUMNS)) * ROW + EDGE * 2
export const sizeOf = (count: number) => ({ width: WIDE * UNIT, height: tallOf(count) * UNIT })

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const svg = (width: number, height: number, box: string, inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box}" shape-rendering="crispEdges">${inside}</svg>`

export type Stand = { uses: number; isPinned: boolean; isPicked: boolean; isNew: boolean }

// The glitter of a skill not looked at yet.
const GLITTER = '<style>.new{animation:new 1.8s steps(1) infinite}@keyframes new{50%{opacity:.35}}</style>'

/** One skill's item by itself. */
export const thing = (name: string, size: number) => svg(size, size, '0 0 16 16', `<path fill="#241816" d="M1 0h14v1h1v14h-1v1h-14v-1h-1v-14h1z"/><path fill="#7d5138" d="M1 0h14v1h-14zM0 1h1v14h-1zM15 1h1v14h-1zM1 15h14v1h-14z"/><g transform="translate(2 2)">${ITEMS[itemOf(name)]}</g>`)

/** A rack of skills: each by its item, with a light for each level on the board's edge. */
export function rack(skills: readonly Skill[], standOf: (name: string) => Stand): string {
  const tall = tallOf(skills.length)
  const inner = WIDE - EDGE * 2 + 2
  let inside = `<path fill="#3a2620" d="M2 0h${WIDE - 4}v1h1v1h1v${tall - 4}h-1v1h-1v1h-${WIDE - 4}v-1h-1v-1h-1v-${tall - 4}h1v-1h1z"/>`
  inside += `<path fill="#241816" d="M${EDGE - 1} ${EDGE - 1}h${inner}v${tall - EDGE * 2 + 2}h-${inner}z"/>`

  for (let x = EDGE + 11; x < WIDE - EDGE; x += 24) {
    inside += `<path fill="#1e1412" d="M${x} ${EDGE - 1}h1v${tall - EDGE * 2 + 2}h-1z"/>`
  }

  for (let y = EDGE + 20; y < tall - 2; y += ROW) {
    inside += `<path fill="#a9734c" d="M${EDGE - 1} ${y}h${inner}v1h-${inner}z"/><path fill="#7d5138" d="M${EDGE - 1} ${y + 1}h${inner}v2h-${inner}z"/><path fill="#150e0d" d="M${EDGE - 1} ${y + 3}h${inner}v1h-${inner}z"/>`
  }

  skills.forEach((skill, i) => {
    const { uses, isPinned, isPicked, isNew } = standOf(skill.name)
    const x = EDGE + (i % COLUMNS) * CELL + (CELL - 12) / 2
    const y = EDGE + Math.floor(i / COLUMNS) * ROW
    const level = levelOf(uses)
    const glow = isPicked
      ? `<path fill="#f7cf5b" fill-opacity=".2" d="M${x - 4} ${y + 3}h20v17h-20z"/><path fill="#f7cf5b" fill-opacity=".2" d="M${x - 2} ${y + 1}h16v19h-16z"/>`
      : level > 0
        ? `<path fill="#f7cf5b" fill-opacity="${0.03 + level * 0.025}" d="M${x - 3} ${y + 5}h18v15h-18z"/>`
        : ''
    let lights = ''

    for (let n = 0; n < level; n++) {
      lights += `<path fill="#f7cf5b" d="M${x + Math.floor((13 - level * 3) / 2) + n * 3} ${y + 21}h2v1h-2z"/>`
    }
    const ribbon = isPinned ? `<path fill="#d9483f" d="M${x + 12} ${y + 4}h3v5h-1v-1h-1v1h-1z"/>` : ''
    const star = isNew ? `<g class="new"><path fill="#f7cf5b" d="M${x - 2} ${y + 4}h1v2h2v1h-2v2h-1v-2h-2v-1h2z"/><path fill="#fff6d8" d="M${x - 2} ${y + 6}h1v1h-1z"/></g>` : ''
    inside += `<g><title>${escape(shortOf(skill.name))}</title>${glow}${lights}<g transform="translate(${x} ${y + 8})">${ITEMS[itemOf(skill.name)]}</g>${ribbon}${star}</g>`
  })

  if (skills.some(skill => standOf(skill.name).isNew)) {
    inside = GLITTER + inside
  }
  const { width, height } = sizeOf(skills.length)

  return svg(width, height, `0 0 ${WIDE} ${tall}`, inside)
}
