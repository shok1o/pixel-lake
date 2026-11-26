export type Item = { id: string; text: string; done: boolean; counted?: true }
export type Timer = { start: number; end: number }

declare module 'claude-code' {
  interface PluginState {
    desk: {
      tick: number
      /** Tasks closed and timers run to their end, ever. */
      stats: { closed: number; timers: number }
    }
  }
}
