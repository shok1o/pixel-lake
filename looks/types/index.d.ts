export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

/** What the pixel lake shows of the moment. */
export type Lake = {
  /** The hour, for the dark scene and for the bright one: 0 to 1. */
  night: number
  dawn: number
  /** -1 done, 0 quiet, 1 at work, 2 failed. */
  mood: number
  /** How full the context window is, and how much of the five-hour limit is spent: 0 to 1. */
  fill: number
  limit: number
  /** Lamps lit by this turn's calls, 0 to 10; all of them between turns. */
  work: number
  /** Files changed, counted up: a fish for each. */
  edits: number
  /** Subagents at work, 0 to 5. */
  boats: number
  /** 0 none, 1 fireworks, 2 a birthday. */
  feast: number
  /** Lights in the sky, after a very long answer. */
  lights: boolean
  season: Season
  decor: 'none' | 'newyear' | 'birthday'
}

/** What the person has found and touched by the lake, ever. */
export type Sights = {
  taps: number
  cat: number
  frog: number
  fox: number
  bird: number
  lamp: number
  secrets: number
  looks: number
  seasons: number
  birthday: number
}

export type Pals = { look: 'pixels' | 'garden' | 'neon' | 'off'; cat: boolean; icons: boolean }

declare module 'claude-code' {
  interface PluginState {
    looks: { lake: Shaped<Lake>; pals: Shaped<Pals>; sights: Shaped<Sights> }
  }
}
