import type { Season } from '../types'

// The lake's year: the colors that differ from spring's, as [name, spring's [day, dusk], this season's [day, dusk]].
type Change = readonly [name: string, from: readonly [string, string], to: readonly [string, string]]

const CHANGES: Record<Season, readonly Change[]> = {
  spring: [],
  summer: [
    ['pk', ['#f3b4cb', '#e9c4c4'], ['#79b86e', '#6f8a52']],
    ['pd', ['#e389ab', '#c9979d'], ['#4f9460', '#4d6b42']],
    ['pw', ['#fff8fa', '#fbeceb'], ['#a3cf86', '#8da468']],
    ['lk', ['#f3b4cb', '#e9c4c4'], ['#f6c6d6', '#e9c4c4']],
  ],
  autumn: [
    ['pk', ['#f3b4cb', '#e9c4c4'], ['#e0763f', '#c65f2f']],
    ['pd', ['#e389ab', '#c9979d'], ['#b8432f', '#8f3327']],
    ['pw', ['#fff8fa', '#fbeceb'], ['#f0ae4e', '#dd9444']],
    ['tl', ['#3b957a', '#5e6b3f'], ['#5b9a68', '#6c6f3a']],
    ['m4', ['#a4b1bf', '#5c6579'], ['#b3ada4', '#6a6270']],
  ],
  winter: [
    ['pk', ['#f3b4cb', '#e9c4c4'], ['#dfe9f1', '#d9d3d6']],
    ['pd', ['#e389ab', '#c9979d'], ['#bccfde', '#b3adb8']],
    ['pw', ['#fff8fa', '#fbeceb'], ['#eef4f8', '#f0e9e8']],
    ['tl', ['#3b957a', '#5e6b3f'], ['#f2f6f9', '#d4ced2']],
    ['tm', ['#277262', '#445438'], ['#4f8f86', '#5c6660']],
    ['rf', ['#6f7c9c', '#5b6190'], ['#eef3f7', '#cfc9d2']],
    ['st', ['#b9bab9', '#97898b'], ['#e9edf0', '#c6bfc3']],
    ['m1', ['#eaebee', '#a6979c'], ['#f1f3f6', '#b6aab0']],
    ['m2', ['#dcdfe5', '#8f8794'], ['#e6ebf0', '#a39ca8']],
    ['sk1', ['#f8f5f2', '#c2a79b'], ['#f3f5f6', '#b3a7a6']],
    ['sk2', ['#faf4f0', '#cdaa98'], ['#f1f3f5', '#baa9a4']],
    ['sk3', ['#fbf1ec', '#d8ae97'], ['#eef1f4', '#c2aba2']],
    ['lk', ['#f3b4cb', '#e9c4c4'], ['#eef3f6', '#cfc9d2']],
    ['lw', ['#fff8fa', '#fbeceb'], ['#ffffff', '#f0e9e8']],
    ['ld', ['#e389ab', '#c9979d'], ['#dbe5ec', '#b3adb8']],
  ],
}

export function seasonOf(month: number): Season {
  return month < 2 || month === 11 ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn'
}

/** The scene in a season's colors: the day's rule comes first in its style, the dusk's last. */
export function dress(scene: string, season: Season): string {
  let svg = scene

  for (const [name, from, to] of CHANGES[season]) {
    for (const i of [0, 1] as const) {
      const rule = `.${name}{fill:${from[i]}}`
      const at = i === 0 ? svg.indexOf(rule) : svg.lastIndexOf(rule)

      if (at >= 0) {
        svg = `${svg.slice(0, at)}.${name}{fill:${to[i]}}${svg.slice(at + rule.length)}`
      }
    }
  }

  return svg
}
