export type Place = 'cat' | 'frog' | 'fox' | 'bird' | 'lamp'

export const PLACES: readonly Place[] = ['cat', 'frog', 'fox', 'bird', 'lamp']

/** Remembers that a place was found, and says whether all are, each within the time given. */
export function seek(found: Map<Place, number>, place: Place, now: number, within: number): boolean {
  found.set(place, now)

  if (!PLACES.every(one => now - (found.get(one) ?? -Infinity) < within)) {
    return false
  }
  found.clear()

  return true
}

/**
 * What stands where the window was clicked, as near as can be told: the app says how far across and
 * down, not how the window is shaped. The shader knows better, and answers by itself.
 */
export function placeOf(x: number, y: number): Place | undefined {
  if (x >= 0.9 && y < 0.23) {
    return 'bird'
  }

  if ((x >= 0.79 && x < 0.9 && y >= 0.53 && y < 0.82) || (x >= 0.39 && x < 0.49 && y >= 0.56 && y < 0.82)) {
    return 'lamp'
  }

  if (x >= 0.02 && x < 0.12 && y >= 0.85) {
    return 'frog'
  }

  if (x < 0.13 && y >= 0.62 && y < 0.85) {
    return 'cat'
  }

  return x >= 0.13 && x < 0.36 && y >= 0.36 && y < 0.88 ? 'fox' : undefined
}
