import { makeColors } from './make-colors.js'

const { theme, problems } = makeColors({
  label: 'Pixel Japan',
  light: {
    roles: { accent: '#1f7263', danger: '#b8383c', success: '#3f7d3f', warning: '#a3691a', pro: '#a0446f' },
    git: { added: '#2c6b3a', removed: '#a5322f', modified: '#85540f', merged: '#73408f', closed: '#a5322f', conflicting: '#8a4a12', draft: '#575469' },
    gray: {
      anchors: {
        'surface-0': '#f3f2ee',
        'surface-1': '#f8f7f4',
        'surface-2': '#fcfbf9',
        'text-primary': '#231f37',
        'text-secondary': '#444058',
        'text-muted': '#575469',
      },
    },
  },
  dark: {
    roles: { accent: '#f0995f', danger: '#ee6a62', success: '#93b865', warning: '#eab255', pro: '#e59ab6' },
    gray: {
      anchors: {
        'surface-0': '#1a1217',
        'surface-1': '#21181e',
        'surface-2': '#291e25',
        'surface-3': '#30242c',
        'text-primary': '#fbefe8',
        'text-secondary': '#e0d0ca',
        'text-muted': '#c2b0ae',
      },
    },
  },
})

// The message colors go in beside the design system's own names.
export const COLORS: typeof theme = {
  ...theme,
  inputs: {
    light: {
      ...theme.inputs.light,
      'bg-user-message': '#d9d6d3',
      'text-user-message': '#37323f',
      'bg-assistant-message': '#e9e7e3',
      'text-assistant-message': '#37323f',
    },
    dark: {
      ...theme.inputs.dark,
      'bg-user-message': '#2d262b',
      'text-user-message': '#e6dad4',
      'bg-assistant-message': '#1f1a1e',
      'text-assistant-message': '#e6dad4',
    },
  },
}

export const PROBLEMS = problems
