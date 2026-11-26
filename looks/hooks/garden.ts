import type { ThemeMessageRule, ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE } from './garden-scene'

// A morning garden, so it is made for light mode alone.
const { theme, problems } = makeColors({
  label: 'Japanese garden',
  only: 'light',
  roles: { accent: '#2a6f78', danger: '#b23a3a', success: '#4a7a3c', warning: '#a3691a', pro: '#9a4f78' },
  light: {
    git: { added: '#2c6b3a', removed: '#a5322f', modified: '#85540f', merged: '#73408f', closed: '#a5322f', conflicting: '#8a4a12', draft: '#556058' },
    gray: {
      anchors: {
        'surface-0': '#f2efe5',
        'surface-1': '#f7f5ed',
        'surface-2': '#fcfaf5',
        'text-primary': '#222a24',
        'text-secondary': '#424d44',
        'text-muted': '#556058',
      },
    },
  },
})

const BASE: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'light',
  backdrop: { scene: 'misty-pond', glass: { blur: 16, tint: '#f5f2e8', opacity: 0.74 } },
}

const USER: ThemeMessageRule = {
  color: '#3a1f26',
  backgroundColor: '#f8dde0',
  radius: [18, 18, 4, 18],
  borderWidth: 1,
  borderColor: '#dfa5ae',
  paddingX: 16,
  paddingY: 10,
  shadow: { y: 2, blur: 8, color: '#8a4a5826' },
}

const PAPER = '#fbf9f2'

const STYLE: ThemeStyle = {
  Text: { fontFamily: ['serif'], fontSize: 16, lineHeight: 25 },
  Heading: { color: '#245c50', fontWeight: 'semibold' },
  UserMessage: [
    { ...USER, fill: { gradient: { angle: 135, stops: ['#fbe6e7', '#f5d3d8'] } } },
    { ...USER, fill: { gradient: { angle: 135, stops: ['#fae4dc', '#f6d6d2'] } } },
  ],
  // A sheet of paper with a thin edge and a blossom in its top right corner.
  AssistantMessage: {
    color: '#222a24',
    backgroundColor: PAPER,
    paddingLeft: 20,
    paddingRight: 38,
    paddingTop: 14,
    paddingBottom: 14,
    shadow: { y: 2, blur: 10, color: '#46584a26' },
    fill: {
      vector: {
        viewBox: 96,
        slice: 40,
        paths: [
          { d: 'M8 0H88A8 8 0 0 1 96 8V88A8 8 0 0 1 88 96H8A8 8 0 0 1 0 88V8A8 8 0 0 1 8 0Z', color: '#c3cdb9' },
          { d: 'M8 1H88A7 7 0 0 1 95 8V88A7 7 0 0 1 88 95H8A7 7 0 0 1 1 88V8A7 7 0 0 1 8 1Z', color: PAPER },
          { d: 'M77 6A4.5 4.5 0 1 1 77 15A4.5 4.5 0 1 1 77 6Z', color: '#f4bfc8' },
          { d: 'M83 10.5A4.5 4.5 0 1 1 83 19.5A4.5 4.5 0 1 1 83 10.5Z', color: '#f1b3be' },
          { d: 'M81 17.5A4.5 4.5 0 1 1 81 26.5A4.5 4.5 0 1 1 81 17.5Z', color: '#f4bfc8' },
          { d: 'M73 17.5A4.5 4.5 0 1 1 73 26.5A4.5 4.5 0 1 1 73 17.5Z', color: '#f1b3be' },
          { d: 'M71 10.5A4.5 4.5 0 1 1 71 19.5A4.5 4.5 0 1 1 71 10.5Z', color: '#f4bfc8' },
          { d: 'M77 14.5A2 2 0 1 1 77 18.5A2 2 0 1 1 77 14.5Z', color: '#e08a9c' },
        ],
      },
    },
  },
  ToolUse: {
    color: '#3c483f',
    backgroundColor: '#eef1e6f5',
    radius: 8,
    borderWidth: 1,
    borderColor: '#c3cdb9',
    paddingX: 10,
    paddingY: 4,
  },
}

// Water, a little wind, a far bird, and now and then a bamboo knock.
const SOUND: ThemeSound = {
  ambience: {
    reverb: 0.35,
    layers: [
      { wave: 'pink', drone: true, gain: 0.1, filter: { type: 'bandpass', hz: 900, to: 1300 } },
      { wave: 'brown', drone: true, gain: 0.1, filter: { type: 'lowpass', hz: 300, to: 480 }, tremolo: { hz: 0.08, depth: 0.5 } },
      { wave: 'sine', notes: ['E6', 'G6', 'A6'], scatter: 0.06, glide: 3, gain: 0.02, attack: 0.02, release: 0.25, pan: 0.5 },
      { wave: 'triangle', notes: ['D4', 'E4'], scatter: 0.03, glide: -5, gain: 0.1, attack: 0.002, release: 0.12, pan: -0.4 },
      { wave: 'bell', notes: ['D5', 'E5', 'A5', 'B5'], scatter: 0.03, gain: 0.03, attack: 0.01, release: 1.8 },
    ],
  },
  cues: {
    send: { reverb: 0.3, layers: [{ wave: 'sine', notes: ['A5'], glide: -7, gain: 0.12, release: 0.16 }] },
    tool: { layers: [{ wave: 'triangle', notes: ['E5'], gain: 0.05, attack: 0.002, release: 0.06 }] },
    done: { reverb: 0.4, layers: [{ wave: 'bell', notes: ['D5', 'A5', 'B5'], step: 0.15, gain: 0.16, release: 0.9 }] },
    ask: { reverb: 0.3, layers: [{ wave: 'triangle', notes: ['D4', 'A4'], step: 0.2, gain: 0.2, attack: 0.002, release: 0.3 }] },
    error: { layers: [{ wave: 'triangle', notes: ['E4', 'D4'], step: 0.18, gain: 0.15, release: 0.35 }] },
    click: { reverb: 0.5, layers: [{ wave: 'bell', notes: ['D5', 'E5', 'G5', 'A5', 'B5', 'D6'], gain: 0.1, release: 0.8 }] },
  },
}

export const GARDEN = {
  base: BASE,
  style: STYLE,
  sound: SOUND,
  svg: SCENE,
  alt: 'A misty garden pond with a red bridge and falling petals',
  problems: problems,
}
