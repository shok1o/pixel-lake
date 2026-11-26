import type { On, Register } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { FULL, SHADE } from './art'
import { MEDALS } from './list'
import { SHELF_SIZE, badge, shelf, tell } from './shelf'

type Dollar = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[0]

function engine(on: On, kept: Record<string, unknown> = {}, at = '2026-11-25T12:00') {
  const seen = {
    clock: mock.clock(on, { now: Date.parse(`${at}:00`) }),
    kept: { ...kept } as Record<string, unknown>,
    toasts: [] as string[],
    opened: 0,
    logs: 0,
    denied: false,
  }
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', () => (seen.denied ? { deny: 'no' } : { result: {} }) as never)
  on('command.register', () => ({ value: { command: 'medals' } }))
  on('store.get', (_, e) => ({ value: seen.kept[e.key] }))
  on('store.set', (_, e) => {
    seen.kept[e.key] = e.value
    return { value: undefined }
  })
  on('ui.open', () => {
    seen.opened++
    return { value: { isPlaced: true } }
  })
  on('ui.toast', (_, e) => {
    seen.toasts.push(e.text)
    return { value: undefined }
  })
  on('ui.log', () => {
    seen.logs++
    return { value: undefined }
  })

  return seen
}

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const END = { turnId: 't', answer: 'ok', durationMs: 9000, isAborted: false, text: 'ok' } as const
const answer = ($: Dollar, more: object = {}) => $.turn.complete({ ...END, reason: 'answer', ...more } as never)
const won = (seen: { kept: Record<string, unknown> }) => Object.keys(seen.kept).filter(key => key.startsWith('won:')).map(key => key.slice(4)).sort()

test('every medal has its art, its own name, and a goal in reach', async () => {
  expect(MEDALS.length).toBe(28)
  expect(new Set(MEDALS.map(one => one.id)).size).toBe(28)
  expect(new Set(MEDALS.map(one => one.title)).size).toBe(28)
  expect(Object.keys(FULL).sort()).toEqual(MEDALS.map(one => one.id).sort())

  for (const medal of MEDALS) {
    expect(FULL[medal.id].includes('<path')).toBe(true)
    expect(SHADE[medal.id].length > 0).toBe(true)
    expect(medal.goal > 0).toBe(true)
  }
})

test('a first answer is a first step, said once', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)
  expect(won(seen)).toEqual([])
  await answer($)
  expect(won(seen)).toEqual(['first'])
  expect(seen.kept['won:first']).toBe('2026-11-25')
  expect(seen.toasts.length).toBe(1)
  expect(seen.toasts[0]).toContain('Первый шаг')
  await answer($)
  expect(seen.toasts.length).toBe(1)
  expect(seen.kept['n:turns']).toBe(2)
  expect(seen.logs).toBe(0)
})

test('an interruption, an error and a subagent\'s end are no answers', async ($, on) => {
  const seen = engine(on)
  await $.turn.complete({ ...END, reason: 'aborted', isAborted: true })
  await $.turn.complete({ ...END, reason: 'error' })
  await answer($, { agentId: 'a' })
  expect(seen.kept['n:turns']).toBe(undefined)
})

test('counts are added to what another session wrote meanwhile', async ($, on) => {
  const seen = engine(on, { 'n:turns': 98 })
  await $.session.start(START)
  await answer($)
  seen.kept['n:turns'] = 120
  await answer($)
  expect(seen.kept['n:turns']).toBe(121)
  expect(won(seen)).toContain('turns100')
})

test('a medal another session won is not won again', async ($, on) => {
  const seen = engine(on, { 'n:turns': 5 })
  await $.session.start(START)
  seen.kept['won:first'] = '2026-01-01'
  await answer($)
  expect(seen.kept['won:first']).toBe('2026-01-01')
  expect(seen.toasts.length).toBe(0)
})

test('files and commands are counted, refused ones are not, and kept without an answer', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)
  await $.tool.call({ tool: 'Write', file_path: '/a', content: '' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.tool.call({ tool: 'Read', file_path: '/a' })
  seen.denied = true
  const ran = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(ran.deny).toBe('no')
  await seen.clock.advance(16_000)
  expect([seen.kept['n:edits'], seen.kept['n:commands']]).toEqual([1, 2])
})

test('three at once make a fleet, one after another do not', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)
  for (const id of ['a', 'b', 'c']) {
    await $.turn.start({ text: '', turnId: id, agentId: id })
    await $.turn.complete({ ...END, turnId: id, agentId: id, reason: 'answer' })
  }
  await seen.clock.advance(16_000)
  expect(won(seen)).toEqual([])
  for (const id of ['d', 'e', 'f']) {
    await $.turn.start({ text: '', turnId: id, agentId: id })
  }
  await seen.clock.advance(16_000)
  expect(won(seen)).toEqual(['fleet3'])
})

test('the meters and a long task', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)
  await $.session.measure({ context: { window: 200000, percent: 91 }, rateLimits: [{ kind: 'seven_day', percentUsed: 99 }, { kind: 'five_hour', percentUsed: 89 }], changed: ['context'] })
  await answer($, { durationMs: 11 * 60_000 })
  expect(won(seen)).toEqual(['fill90', 'first', 'long'])
  await $.session.measure({ context: { window: 200000 }, rateLimits: [{ kind: 'five_hour', percentUsed: 90.5 }], changed: ['rateLimits'] })
  await seen.clock.advance(16_000)
  expect(won(seen)).toEqual(['fill90', 'first', 'limit90', 'long'])
})

const DAYS = 86_400_000

test('days in a row, across a month, and a gap starts over', async ($, on) => {
  const seen = engine(on, {}, '2026-11-28T12:00')
  await $.session.start(START)
  for (let i = 0; i < 3; i++) {
    await answer($)
    await answer($)
    await seen.clock.advance(DAYS)
  }
  expect(seen.kept.streak).toEqual({ last: '2026-11-30', days: 3 })
  expect(won(seen)).toContain('streak3')
  await seen.clock.advance(DAYS)
  await answer($)
  expect(seen.kept.streak).toEqual({ last: '2026-12-02', days: 1 })
  expect(seen.kept['n:streak']).toBe(3)
})

test('a night, a morning and a day off are counted once a day', async ($, on) => {
  const seen = engine(on, {}, '2026-11-28T01:00')
  await $.session.start(START)
  await answer($)
  await answer($)
  expect([seen.kept['n:nights'], seen.kept['n:weekends'], seen.kept['n:mornings']]).toEqual([1, 1, undefined])
  await seen.clock.advance(5 * 3_600_000)
  await answer($)
  expect([seen.kept['n:nights'], seen.kept['n:weekends'], seen.kept['n:mornings']]).toEqual([1, 1, 1])
  await seen.clock.advance(19 * 3_600_000)
  await answer($)
  expect([seen.kept['n:nights'], seen.kept['n:weekends']]).toEqual([2, 2])
})

test('the new year is won on its day', async ($, on) => {
  const seen = engine(on, {}, '2026-12-31T20:00')
  await $.session.start(START)
  await answer($)
  expect(won(seen)).toEqual(['first', 'newyear'])
})

test('the twentieth wins one more, and all are said together', async ($, on) => {
  const kept: Record<string, unknown> = { 'n:turns': 99 }
  for (const { id } of MEDALS.filter(one => !['turns100', 'turns1000', 'collector', 'secret', 'streak30', 'streak7', 'newyear', 'birthday', 'seasons'].includes(one.id))) {
    kept[`won:${id}`] = '2026-01-01'
  }
  const seen = engine(on, kept)
  expect(won(seen).length).toBe(19)
  await $.session.start(START)
  await answer($)
  expect(won(seen)).toContain('turns100')
  expect(won(seen)).toContain('collector')
  expect(seen.toasts).toEqual(['Достижения: «Сто свитков», «Коллекционер»'])
})

// Each stands alone: the kit loads a plugin beside the one under test from its own text.
const DESK: { name: string; register: Register } = {
  name: 'desk',
  register: on => {
    on('command.run', { command: 'tell-desk' }, async ($, e) => {
      await $.state.set({ plugin: 'desk', key: 'stats' } as never, JSON.parse(e.args) as never)

      return { text: 'told' }
    })
  },
}

const LOOKS: { name: string; register: Register } = {
  name: 'looks',
  register: on => {
    on('command.run', { command: 'tell-looks' }, async ($, e) => {
      await $.state.set({ plugin: 'looks', key: 'sights' } as never, { shape: 'sights-1', value: JSON.parse(e.args) } as never)

      return { text: 'told' }
    })
  },
}

const PEEK: { name: string; register: Register } = {
  name: 'peek',
  register: on => {
    on('command.run', { command: 'peek' }, async $ => ({
      text: JSON.stringify(((await $.state.get({ plugin: 'medals', key: 'fresh' } as never)) as { value?: unknown }).value ?? 0),
    }))
  },
}

const hear = ($: Dollar, name: string, what: object) => $.command.run({ command: `tell-${name}`, args: JSON.stringify(what) } as never)
const freshOf = async ($: Dollar) => Number((await $.command.run({ command: 'peek', args: '' } as never)).text)

test('what the desk and the lake tell is taken, and never goes back', { plugins: [DESK, LOOKS] }, async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)
  await hear($, 'desk', { closed: 1, timers: 10 })
  await hear($, 'looks', { taps: 50, cat: 9, frog: 10, fox: 1, secrets: 1, looks: 3, seasons: 4, birthday: 0 })
  await seen.clock.advance(16_000)
  expect(won(seen)).toEqual(['fox', 'frog', 'looks', 'seasons', 'secret', 'taps', 'task1', 'timer10'])
  await hear($, 'looks', { cat: 10, taps: 2 })
  await seen.clock.advance(16_000)
  expect(won(seen)).toContain('cat')
  expect(seen.kept['n:taps']).toBe(50)
})

test('what they kept before is taken at the start', { plugins: [DESK] }, async ($, on) => {
  const seen = engine(on)
  await hear($, 'desk', { closed: 25, timers: 0 })
  await $.session.start(START)
  expect(won(seen)).toEqual(['task1', 'task25'])
})

test('a medal won is told to the lake', { plugins: [PEEK] }, async ($, on) => {
  engine(on)
  await $.session.start(START)
  const before = await freshOf($)
  await answer($)
  expect((await freshOf($)) - before).toBe(1)
  await answer($)
  expect((await freshOf($)) - before).toBe(1)
})

const PANE = {
  plugin: 'medals',
  component: 'Pane',
  requestId: 'medals',
  props: { title: 'Полка', isFocused: false, bodyColumns: 46, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) {
  test(`the shelf draws on ${surface}, and its three views`, async ($, on) => {
    engine(on, { 'won:first': '2026-11-25', 'won:fox': '2026-11-26', 'n:turns': 40, 'n:cat': 9 })
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /ДОСТИЖЕНИЯ 2\/28/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Друг кота/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Хранитель озера/ })).toBe(undefined)
    await ui.press({ key: 'view-won' })
    expect(await ui.find({ type: 'Text', text: /Лиса-проводник/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Друг кота/ })).toBe(undefined)
    await ui.press({ key: 'view-all' })
    expect(await ui.find({ type: 'Text', text: /Коллекционер/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^Секрет$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Хранитель озера/ })).toBe(undefined)
    await ui.unmount()
  })
}

test('/medals opens the shelf and says what is nearest', async ($, on) => {
  const seen = engine(on, { 'n:turns': 60, 'won:first': '2026-11-25' })
  const { text } = await $.command.run({ command: 'medals', args: '' } as never)
  expect(seen.opened).toBe(1)
  expect(text).toContain('1 из 28')
  expect(text).toContain('Сто свитков')
})

test('what an older version left does not break the shelf', async ($, on) => {
  engine(on, { 'n:turns': 'many', 'won:first': 5, streak: 'x' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /ДОСТИЖЕНИЯ 0\/28/ })).toBeDefined()
  await ui.unmount()
  await answer($)
})

test('the drawing is whole, safe, and tells no secret', async () => {
  const closed = shelf(() => 0, () => false)
  const open = shelf(() => 999, () => true)
  expect([closed.length < 131_072, open.length < 131_072]).toEqual([true, true])
  expect(closed.includes('Хранитель')).toBe(false)
  expect(open).toContain('Хранитель озера')
  expect(closed.match(/<g>/g)?.length).toBe(28)
  expect(SHELF_SIZE).toEqual({ width: 352, height: 220 })

  for (const medal of MEDALS) {
    expect(badge(medal, true).startsWith('<svg')).toBe(true)
    expect(badge(medal, false) === badge(medal, true)).toBe(false)
    expect(/[<>&]/.test(tell(medal, 1, true))).toBe(false)
  }
})
