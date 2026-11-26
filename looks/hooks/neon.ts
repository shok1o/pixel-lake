import type { ThemeMessageRule, ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE } from './neon-scene'

// A night street, so it is made for dark mode alone.
const { theme, problems } = makeColors({
  label: 'Neon night',
  only: 'dark',
  roles: { accent: '#22b8d6', danger: '#f0506e', success: '#3fc98a', warning: '#e8a33d', pro: '#a874ff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0d0a1c',
        'surface-1': '#131028',
        'surface-2': '#191533',
        'surface-3': '#1f1a3d',
        'text-primary': '#f3efff',
        'text-secondary': '#cdc5ea',
        'text-muted': '#aea5d2',
      },
    },
  },
})

const BASE: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'neon-street', glass: { blur: 18, tint: '#0d0a1c', opacity: 0.72 } },
}

const USER: ThemeMessageRule = {
  color: '#fff2fb',
  backgroundColor: '#43144f',
  radius: [18, 18, 4, 18],
  borderWidth: 1,
  borderColor: '#ff4fb4',
  paddingX: 16,
  paddingY: 10,
  shadow: { y: 0, blur: 12, color: '#ff4fb466' },
}

const STYLE: ThemeStyle = {
  Heading: { color: '#7eeaf7', fontWeight: 'bold', letterSpacing: 0.3 },
  UserMessage: [
    { ...USER, fill: { gradient: { angle: 120, stops: ['#3a1552', '#5d1650'] } } },
    { ...USER, fill: { gradient: { angle: 120, stops: ['#341a63', '#541a5c'] } } },
  ],
  AssistantMessage: {
    color: '#f0ecff',
    backgroundColor: '#110d24f2',
    radius: [4, 18, 18, 18],
    borderWidth: 1,
    borderColor: '#35e0f259',
    paddingX: 18,
    paddingY: 12,
    shadow: { y: 0, blur: 12, color: '#35e0f22e' },
  },
  ToolUse: {
    color: '#d3cbf0',
    backgroundColor: '#161130f2',
    radius: 10,
    borderWidth: 1,
    borderColor: '#9b6bff66',
    paddingX: 10,
    paddingY: 4,
  },
}

// Rain on the street, a far low hum, and now and then a single bell.
const SOUND: ThemeSound = {
  ambience: {
    reverb: 0.4,
    layers: [
      { wave: 'pink', drone: true, gain: 0.16, filter: { type: 'lowpass', hz: 1500, to: 2000 } },
      { wave: 'crackle', scatter: 2, gain: 0.07, release: 0.3, filter: { type: 'lowpass', hz: 3200 } },
      { wave: 'triangle', drone: true, notes: ['A2', 'E3'], gain: 0.07, filter: { type: 'lowpass', hz: 340, to: 520 } },
      { wave: 'bell', notes: ['A4', 'C5', 'E5', 'G5'], scatter: 0.05, gain: 0.04, attack: 0.02, release: 2 },
    ],
  },
  cues: {
    send: { layers: [{ wave: 'sine', notes: ['E5'], glide: 5, gain: 0.14, release: 0.18 }] },
    tool: { layers: [{ wave: 'triangle', notes: ['A5'], gain: 0.05, release: 0.07 }] },
    done: { reverb: 0.4, layers: [{ wave: 'bell', notes: ['A4', 'E5', 'G5'], step: 0.12, gain: 0.18, release: 0.9 }] },
    ask: { reverb: 0.3, layers: [{ wave: 'bell', notes: ['G4', 'C5'], step: 0.16, gain: 0.2, release: 0.6 }] },
    error: { layers: [{ wave: 'triangle', notes: ['E4', 'C4'], step: 0.16, gain: 0.16, release: 0.35 }] },
    click: { reverb: 0.5, layers: [{ wave: 'bell', notes: ['A4', 'C5', 'D5', 'E5', 'G5', 'A5'], gain: 0.1, release: 0.8 }] },
  },
}

export const NEON = {
  base: BASE,
  style: STYLE,
  sound: SOUND,
  svg: SCENE,
  alt: 'A neon city street at night in slow rain',
  problems: problems,
}
