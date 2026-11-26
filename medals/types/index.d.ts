export type View = 'near' | 'won' | 'all'

declare module 'claude-code' {
  interface PluginState {
    medals: {
      /** Says when to draw the shelf again. */
      tick: number
      view: Shaped<View>
      /** Goes up when a medal is won: the lake salutes. */
      fresh: number
    }
  }
}
