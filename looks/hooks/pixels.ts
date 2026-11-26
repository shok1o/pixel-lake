import type { ThemeMessageRule, ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { COLORS, PROBLEMS } from './pixels-palette'
import { SCENE } from './pixels-scene'

// The scene and the colors both follow the person's own mode: day in light, sunset in dark.
const BASE: ThemeSetArgs = {
  colors: COLORS,
  backdrop: { scene: 'pixel-lake', glass: { blur: 2, opacity: 0.7 } },
}

// Pixel frame with stepped corners: the sheet first, then a thin see-through line
// around it, so one gray is a shade darker by day and a shade lighter at sunset.
const OUTER = 'M8 0H88V4H92V8H96V88H92V92H88V96H8V92H4V88H0V8H4V4H8Z'
const INNER = 'M8 3H88V4H89V7H92V8H93V88H92V89H89V92H88V93H8V92H7V89H4V88H3V8H4V7H7V4H8Z'
const ROW_OUTER = 'M4 0H60V2H62V4H64V60H62V62H60V64H4V62H2V60H0V4H2V2H4Z'
const ROW_INNER = 'M4 1H60V3H61V4H63V60H61V61H60V63H4V61H3V60H1V4H3V3H4Z'
const LINE = '#8f868c55'
const SHADOW = { x: 2, y: 2, blur: 0, color: '#1e121926' } as const

const USER: ThemeMessageRule = {
  color: 'text-user-message',
  backgroundColor: 'bg-user-message',
  paddingX: 18,
  paddingY: 13,
  shadow: SHADOW,
  fill: {
    vector: {
      viewBox: 96,
      slice: 16,
      paths: [
        { d: OUTER, color: 'bg-user-message' },
        { d: OUTER + INNER, color: LINE },
      ],
    },
  },
}

const STYLE: ThemeStyle = {
  Heading: { fontWeight: 'bold' },
  UserMessage: USER,
  AssistantMessage: {
    color: 'text-assistant-message',
    backgroundColor: 'bg-assistant-message',
    paddingX: 20,
    paddingY: 16,
    shadow: SHADOW,
    fill: {
      vector: {
        viewBox: 96,
        slice: 16,
        paths: [
          { d: OUTER, color: 'bg-assistant-message' },
          { d: OUTER + INNER, color: LINE },
        ],
      },
    },
  },
  // A tool row: a small sheet of the same fog as the messages, with one thin line along its edge.
  ToolUse: {
    color: 'text-assistant-message',
    backgroundColor: 'bg-assistant-message',
    paddingX: 12,
    paddingY: 5,
    fill: {
      vector: {
        viewBox: 64,
        slice: 12,
        paths: [
          { d: ROW_OUTER, color: 'bg-assistant-message' },
          { d: ROW_OUTER + ROW_INNER, color: LINE },
        ],
      },
    },
  },
}

// Lake water and a little wind, a far bird, a soft plucked note; cues like an old handheld, kept quiet.
const SOUND: ThemeSound = {
  ambience: {
    reverb: 0.35,
    layers: [
      { wave: 'pink', drone: true, gain: 0.09, filter: { type: 'bandpass', hz: 800, to: 1200 } },
      { wave: 'brown', drone: true, gain: 0.1, filter: { type: 'lowpass', hz: 300, to: 460 }, tremolo: { hz: 0.08, depth: 0.5 } },
      { wave: 'sine', notes: ['E6', 'G6', 'A6'], scatter: 0.05, glide: 3, gain: 0.02, attack: 0.02, release: 0.25, pan: 0.5 },
      { wave: 'triangle', notes: ['D5', 'Eb5', 'G5', 'A5', 'Bb5'], scatter: 0.05, gain: 0.04, attack: 0.003, release: 1.4 },
    ],
  },
  cues: {
    send: { layers: [{ wave: 'triangle', notes: ['D5', 'A5'], step: 0.06, gain: 0.12, release: 0.12, filter: { type: 'lowpass', hz: 3000 } }] },
    tool: { layers: [{ wave: 'triangle', notes: ['G5'], gain: 0.05, attack: 0.002, release: 0.05 }] },
    done: { reverb: 0.25, layers: [{ wave: 'triangle', notes: ['D5', 'G5', 'A5', 'D6'], step: 0.09, gain: 0.15, release: 0.35 }] },
    ask: { reverb: 0.2, layers: [{ wave: 'triangle', notes: ['A4', 'D5'], step: 0.14, gain: 0.18, release: 0.3 }] },
    error: { layers: [{ wave: 'triangle', notes: ['G4', 'Eb4'], step: 0.15, gain: 0.15, release: 0.3 }] },
    click: { reverb: 0.4, layers: [{ wave: 'triangle', notes: ['D5', 'Eb5', 'G5', 'A5', 'Bb5', 'D6'], gain: 0.1, release: 0.6 }] },
  },
}

export const PIXELS = {
  base: BASE,
  style: STYLE,
  sound: SOUND,
  svg: SCENE,
  alt: 'A pixel-art Japanese lake with a torii gate, a pagoda and blossom branches',
  problems: PROBLEMS,
}
