export type Mode = 'rack' | 'list'

/** A skill a note is being written for, or one it could not be written for. */
export type Told = Record<string, 'busy' | 'failed'>

declare module 'claude-code' {
  interface PluginState {
    arsenal: {
      /** Says when to draw the rack again. */
      tick: number
      mode: Shaped<Mode>
      /** The skill looked at, by name; none is ''. */
      picked: string
      /** The group it was picked in: a favorite stands in two. */
      place: string
      /** What is looked for. */
      query: string
      /** Of the notes Claude writes: which are under way, and which did not come out. */
      told: Shaped<Told>
    }
  }
}
