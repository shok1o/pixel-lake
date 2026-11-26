import type { On, Register } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { checkColors } from './make-colors.js'
import { festivalOf, keptDay, parseDay } from './days'
import { GARDEN } from './garden'
import { NEON } from './neon'
import { MARKS, markOf } from './pals'
import { PIXELS } from './pixels'
import { PLACES, placeOf, seek } from './places'
import { COLORS } from './pixels-palette'
import { BIRTHDAY, NEW_YEAR, PETS } from './pixels-scene'
import { dress, seasonOf } from './seasons'

type Dollar = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[0]

function engine(on: On, kept: Record<string, unknown> = {}, at = '2026-11-25T12:00') {
  const seen = {
    clock: mock.clock(on, { now: Date.parse(`${at}:00`) }),
    kept: { ...kept } as Record<string, unknown>,
    percent: undefined as number | undefined,
    limit: undefined as number | undefined,
    scenes: [] as unknown[],
    parts: [] as string[],
    toasts: [] as string[],
    clears: 0,
    logs: 0,
    ran: 0,
    fails: false,
  }
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200000, ...(seen.percent === undefined ? {} : { percent: seen.percent }) },
      rateLimits: seen.limit === undefined ? [] : [{ kind: 'seven_day', percentUsed: 99 }, { kind: 'five_hour', percentUsed: seen.limit }],
    },
  }) as never)
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.end', () => ({}) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', () => {
    seen.ran++
    return (seen.fails ? { deny: 'no' } : { result: {} }) as never
  })
  on('command.register', () => ({ value: { command: 'look' } }))
  on('store.get', (_, e) => ({ value: seen.kept[e.key] }))
  on('store.set', (_, e) => {
    seen.kept[e.key] = e.value
    return { value: undefined }
  })
  on('store.delete', (_, e) => {
    delete seen.kept[e.key]
    return { value: undefined }
  })
  on('theme.set', (_, e) => {
    seen.scenes.push((e.backdrop as { scene?: string }).scene)
    seen.parts = Object.keys(e)
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => {
    seen.clears++
    return { value: { isDrawn: false, reason: 'cleared' } }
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
const GLASS = { blur: 2, opacity: 0.7 } as const

const look = async ($: Dollar, args: string) => (await $.command.run({ command: 'look', args } as never)).text ?? ''

async function drawn($: Dollar, surface: 'desktop' | 'mobile' = 'desktop') {
  const ui = await $.ui.mount({ plugin: 'looks', surface, component: 'Backdrop', requestId: 'backdrop', props: { scene: 'pixel-lake', plugin: 'looks', glass: GLASS } })
  const shader = (await ui.find({ type: 'Shader' })) as unknown as { props: { values: Record<string, number> } }
  const svg = (await ui.find({ type: 'Svg' })) as unknown as { props: { source: string } }
  await ui.unmount()

  return { values: shader.props.values, source: svg.props.source }
}

const values = async ($: Dollar) => (await drawn($)).values

test('no palette is one the app refuses', async () => {
  for (const one of [PIXELS, GARDEN, NEON]) {
    expect(one.problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
  }
  expect(checkColors(COLORS).filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
})

test('a first session wears pixels, whole', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)

  expect(seen.scenes).toEqual(['pixel-lake'])
  expect(seen.parts).toContain('style')
  expect(seen.parts).toContain('sound')
  expect(seen.logs).toBe(0)
})

test('/look changes the look, whole, and keeps it', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)

  for (const [args, scene, kept] of [['неон', 'neon-street', 'neon'], [' Сад ', 'misty-pond', 'garden'], ['пиксели', 'pixel-lake', 'pixels']] as const) {
    await look($, args)
    expect(seen.scenes.at(-1)).toBe(scene)
    expect(seen.parts).toContain('sound')
    expect(seen.kept.look).toBe(kept)
  }
  expect(seen.scenes.length).toBe(4)
  expect(seen.logs).toBe(0)
})

test('the kept look is worn by the next session', async ($, on) => {
  const seen = engine(on, { look: 'garden' })
  await $.session.start(START)

  expect(seen.scenes).toEqual(['misty-pond'])
})

test('off clears the look and stays off', async ($, on) => {
  const seen = engine(on)
  await look($, 'выкл')
  expect(seen.clears).toBe(1)
  await $.session.start(START)

  expect(seen.scenes).toEqual([])
})

test('an unknown word changes nothing and lists what there is', async ($, on) => {
  const seen = engine(on)
  const text = await look($, 'космос')

  for (const word of ['неон', 'зима', 'кот', 'значки', 'салют', 'день рождения']) {
    expect(text).toContain(word)
  }
  expect(seen.scenes).toEqual([])
  expect(seen.kept).toEqual({})
})

for (const surface of ['desktop', 'mobile'] as const) {
  for (const scene of ['pixel-lake', 'misty-pond', 'neon-street']) {
    test(`${scene} draws on ${surface}`, async $ => {
      const ui = await $.ui.mount({ plugin: 'looks', surface, component: 'Backdrop', requestId: 'backdrop', props: { scene, plugin: 'looks', glass: GLASS } })

      expect(await ui.find({ type: 'Svg' })).toBeDefined()
      await ui.unmount()
    })
  }
}

test('the shader is sent exactly the values it names, each within its range', async ($, on) => {
  const seen = engine(on, {}, '2026-12-31T23:00')
  seen.percent = 100
  seen.limit = 140
  await $.session.start(START)
  for (let i = 0; i < 9; i++) {
    await $.turn.start({ text: '', turnId: `a${i}`, agentId: `sub${i}` })
  }
  const now = await values($)
  const ranges: Record<string, readonly [number, number]> = { night: [0, 1], dawn: [0, 1], mood: [-1, 2], fill: [0, 1], limit: [0, 1], work: [0, 10], edits: [0, 1023], flags: [0, 1023] }

  expect(Object.keys(now).sort()).toEqual(Object.keys(ranges).sort())
  for (const [key, [low, high]] of Object.entries(ranges)) {
    expect((now[key] ?? -99) >= low && (now[key] ?? 99) <= high).toBe(true)
  }
  expect(now.flags).toBe(5 + 8 + 64)
})

test('the lake follows a turn: work, answer, then quiet', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  expect((await values($)).mood).toBe(0)
  await $.turn.start({ text: 'hi', turnId: 't' })
  expect((await values($)).mood).toBe(1)
  await $.turn.complete({ ...END, reason: 'answer' })
  expect((await values($)).mood).toBe(-1)
  await clock.advance(21_000)
  expect((await values($)).mood).toBe(0)
})

test('an error brings rain, the next turn clears it; an interruption brings neither', async ($, on) => {
  engine(on)
  await $.turn.complete({ ...END, reason: 'error' })
  expect((await values($)).mood).toBe(2)
  await $.turn.start({ text: '', turnId: 'a', agentId: 'sub' })
  expect((await values($)).mood).toBe(2)
  await $.turn.start({ text: 'again', turnId: 'u' })
  expect((await values($)).mood).toBe(1)
  await $.turn.complete({ ...END, reason: 'aborted', isAborted: true })
  expect((await values($)).mood).toBe(0)
})

test('a lamp is lit for each call of a turn, all of them when it is over', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)
  expect((await values($)).work).toBe(10)
  await $.turn.start({ text: 'hi', turnId: 't' })
  expect((await values($)).work).toBe(0)
  for (let i = 0; i < 3; i++) {
    await $.tool.call({ tool: 'Bash', command: 'ls' })
  }
  expect((await values($)).work).toBe(3)
  for (let i = 0; i < 12; i++) {
    await $.tool.call({ tool: 'Bash', command: 'ls' })
  }
  expect((await values($)).work).toBe(10)
  expect(seen.ran).toBe(15)
  await $.turn.complete({ ...END, reason: 'answer' })
  expect((await values($)).work).toBe(10)
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect((await values($)).work).toBe(10)
})

test('a fish for each file changed, none for one refused', async ($, on) => {
  const seen = engine(on)
  await $.tool.call({ tool: 'Write', file_path: '/a', content: '' })
  await $.tool.call({ tool: 'Edit', file_path: '/a', old_string: 'a', new_string: 'b' })
  await $.tool.call({ tool: 'Read', file_path: '/a' })
  expect((await values($)).edits).toBe(2)
  seen.fails = true
  const ran = await $.tool.call({ tool: 'Write', file_path: '/a', content: '' })
  expect(ran.deny).toBe('no')
  expect((await values($)).edits).toBe(2)
})

test('a boat for each subagent, five at most, gone when it is done', async ($, on) => {
  engine(on)
  for (let i = 0; i < 7; i++) {
    await $.turn.start({ text: '', turnId: `t${i}`, agentId: `a${i}` })
  }
  expect((await values($)).flags).toBe(5)
  for (let i = 0; i < 5; i++) {
    await $.turn.complete({ ...END, turnId: `t${i}`, agentId: `a${i}`, reason: 'answer' })
  }
  expect((await values($)).flags).toBe(2)
  expect((await values($)).mood).toBe(0)
  await $.session.start(START)
  expect((await values($)).flags).toBe(0)
})

test('a very long answer earns the lights in the sky for a while', async ($, on) => {
  const { clock } = engine(on)
  await $.turn.complete({ ...END, durationMs: 11 * 60_000, reason: 'answer' })
  expect((await values($)).flags).toBe(32)
  await clock.advance(91_000)
  expect((await values($)).flags).toBe(0)
  await $.turn.complete({ ...END, durationMs: 11 * 60_000, reason: 'error' })
  expect((await values($)).flags).toBe(0)
})

test('the meters follow the session: at the start, in a long turn, after it, and when the window empties', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)
  expect((await values($)).fill).toBe(0)
  seen.percent = 42
  seen.limit = 23.5
  await $.session.measure({ context: { window: 200000, percent: 42 }, rateLimits: [], changed: ['context'] })
  expect((await values($)).fill).toBe(0.42)
  expect((await values($)).limit).toBe(0.24)
  await $.turn.start({ text: 'hi', turnId: 't' })
  seen.percent = 57
  await seen.clock.advance(4_100)
  expect((await values($)).fill).toBe(0.57)
  await $.turn.complete({ ...END, reason: 'answer' })
  seen.percent = undefined
  await seen.clock.advance(4_100)
  expect((await values($)).fill).toBe(0.57)
  await seen.clock.advance(30_000)
  expect((await values($)).fill).toBe(0)
})

for (const [at, night, dawn] of [['03:00', 1, 0], ['07:00', 0, 1], ['13:00', 0, 0], ['21:00', 0.5, 0], ['23:30', 1, 0]] as const) {
  test(`at ${at} it is night ${night}, dawn ${dawn}`, async ($, on) => {
    engine(on, {}, `2026-11-25T${at}`)
    await $.session.start(START)
    const now = await values($)
    expect([now.night, now.dawn]).toEqual([night, dawn])
  })
}

test('the hour goes by in a quiet session', async ($, on) => {
  const { clock } = engine(on, {}, '2026-11-25T19:50')
  await $.session.start(START)
  expect((await values($)).night).toBe(0)
  await clock.advance(80 * 60_000)
  expect(((await values($)).night ?? 0) > 0.4).toBe(true)
})

test('every season changes every color it names, and leaves the rest', async () => {
  const all = new Set<string>()

  for (const [month, name] of [[0, 'winter'], [3, 'spring'], [6, 'summer'], [10, 'autumn'], [11, 'winter']] as const) {
    expect(seasonOf(month)).toBe(name)
    const svg = dress(PIXELS.svg, name)
    expect(svg.length).toBe(PIXELS.svg.length)
    all.add(svg)
  }
  expect(all.size).toBe(4)
  expect(dress(PIXELS.svg, 'autumn')).toContain('.pk{fill:#c65f2f}')
  expect(dress(PIXELS.svg, 'autumn')).toContain('.pk{fill:#e0763f}')
  expect(dress(PIXELS.svg, 'winter')).not.toContain('.pk{fill:#f3b4cb}')
})

test('a season is picked, kept and given back to the calendar', async ($, on) => {
  const seen = engine(on)
  await $.session.start(START)
  const autumn = (await drawn($)).source
  await look($, 'Зима')
  expect(seen.kept.season).toBe('winter')
  const winter = (await drawn($)).source
  expect(winter === autumn).toBe(false)
  await $.session.start(START)
  expect((await drawn($)).source === winter).toBe(true)
  await look($, 'авто')
  expect(seen.kept.season).toBe(undefined)
  expect((await drawn($)).source === autumn).toBe(true)
})

test('the scene stays within what a drawing may hold, with everything in it', async ($, on) => {
  for (const [at, part] of [['2026-12-28T12:00', NEW_YEAR], ['2026-06-21T12:00', BIRTHDAY]] as const) {
    expect(part.length > 0 && at.length > 0).toBe(true)
  }
  engine(on, {}, '2026-12-28T12:00')
  await $.session.start(START)
  const { source } = await drawn($)
  expect(source).toContain(NEW_YEAR)
  expect(source).toContain(PETS)
  expect(source).toContain('class="still"')
  expect(source.includes('class="extra"')).toBe(false)
  expect(source.length < 131_072).toBe(true)
})

test('where no shader plays, the cat and the bird are drawn', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const { source } = await drawn($, 'mobile')
  expect(source).toContain(PETS)
  expect(source.includes('<g class="still">')).toBe(false)
})

for (const [text, day] of [['21.06', { month: 6, day: 21 }], ['1 марта', { month: 3, day: 1 }], ['9 мая', { month: 5, day: 9 }], ['29.02', { month: 2, day: 29 }], ['3/7', { month: 7, day: 3 }], ['5 декабря', { month: 12, day: 5 }], ['31.04', undefined], ['0.5', undefined], ['12.13', undefined], ['вчера', undefined], ['7 брюмера', undefined]] as const) {
  test(`a day is read: ${text}`, async () => expect(parseDay(text)).toEqual(day))
}

for (const [at, decor, feast] of [['2026-12-24T12:00', 'none', 0], ['2026-12-25T12:00', 'newyear', 0], ['2026-12-31T17:59', 'newyear', 0], ['2026-12-31T18:00', 'newyear', 1], ['2027-01-01T03:59', 'newyear', 1], ['2027-01-01T04:00', 'newyear', 0], ['2027-01-07T12:00', 'newyear', 0], ['2027-01-08T12:00', 'none', 0], ['2027-02-28T12:00', 'birthday', 2], ['2028-02-28T12:00', 'none', 0], ['2028-02-29T12:00', 'birthday', 2]] as const) {
  test(`${at} is ${decor}, ${feast}`, async () => expect(festivalOf(new Date(`${at}:00`), { month: 2, day: 29 })).toEqual({ decor, feast }))
}

test('a kept day an older version left is declined', async () => {
  expect([keptDay('x'), keptDay({ month: 13, day: 1 }), keptDay(null), keptDay({ month: 6, day: 21 })]).toEqual([undefined, undefined, undefined, { month: 6, day: 21 }])
})

test('a birthday is kept, greeted once on its day, and forgotten', async ($, on) => {
  const seen = engine(on, {}, '2026-06-21T10:00')
  await $.session.start(START)
  expect((await values($)).flags).toBe(0)
  expect(await look($, 'день рождения 32.05')).toContain('Не понял')
  expect(await look($, 'день рождения  21 июня')).toContain('21 июня')
  expect(seen.kept.birthday).toEqual({ month: 6, day: 21 })
  expect((await drawn($)).source).toContain(BIRTHDAY)
  expect((await values($)).flags).toBe(16)
  expect(seen.toasts.length).toBe(1)
  await $.session.start(START)
  expect(seen.toasts.length).toBe(1)
  expect(await look($, 'день рождения')).toContain('21 июня')
  await look($, 'день рождения нет')
  expect(seen.kept.birthday).toBe(undefined)
  expect((await values($)).flags).toBe(0)
})

test('the new year is greeted once', async ($, on) => {
  const seen = engine(on, {}, '2027-01-01T10:00')
  await $.session.start(START)
  await $.session.start(START)
  expect(seen.toasts.length).toBe(1)
})

test('a salute goes up and is over', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  await look($, 'салют')
  expect((await values($)).flags).toBe(8)
  await clock.advance(41_000)
  expect((await values($)).flags).toBe(0)
})

const BAND = { plugin: 'looks', component: 'AbovePrompt', requestId: 'band' } as const
const band = (isWorking: boolean, hasSurvey = false) => ({ hasSurvey, isCollapsed: false, isWorking, maxRows: 10, bodyColumns: 80, scroll: { offset: 0, bodyRows: 10 }, view: {} }) as never

async function cat($: Dollar, surface: 'desktop' | 'terminal', props: never) {
  const ui = await $.ui.mount({ ...BAND, surface, props } as never)
  const found = (await ui.find({ type: 'Svg' })) as unknown as { props: { alt: string } } | undefined
  await ui.unmount()

  return found?.props.alt
}

test('the cat runs while Claude works and sleeps when it is done; a word sends it away and back', async ($, on) => {
  engine(on)
  await $.session.start(START)
  expect(await cat($, 'desktop', band(true))).toContain('бежит')
  expect(await cat($, 'desktop', band(false))).toContain('спит')
  expect(await cat($, 'desktop', band(true, true))).toBe(undefined)
  await look($, 'кот')
  expect(await cat($, 'desktop', band(true))).toBe(undefined)
  await $.session.start(START)
  expect(await cat($, 'desktop', band(true))).toBe(undefined)
  await look($, 'кот')
  expect(await cat($, 'desktop', band(false))).toContain('спит')
  await look($, 'неон')
  expect(await cat($, 'desktop', band(true))).toBe(undefined)
})

const ROW = { plugin: 'looks', surface: 'desktop', component: 'ToolUse', requestId: 'toolu_1' } as const

async function mark($: Dollar, tool: string, state: object = {}) {
  const ui = await $.ui.mount({ ...ROW, props: { tool_use_id: 'toolu_1', tool, input: {}, isRunning: false, isErrored: false, isInterrupted: false, ...state } } as never)
  const found = (await ui.find({ type: 'Svg' })) as unknown as { props: { alt: string; source: string } } | undefined
  await ui.unmount()

  return found?.props
}

test('each kind of call has its mark, and the mark says how it went', async ($, on) => {
  engine(on)
  await $.session.start(START)

  for (const [tool, said] of [['Read', 'Свиток'], ['Edit', 'Кисть'], ['Bash', 'Катана'], ['Agent', 'Лодочка'], ['WebSearch', 'Журавлик'], ['mcp__a__b', 'Фонарик']] as const) {
    expect((await mark($, tool))?.alt).toBe(said)
  }
  expect((await mark($, 'Bash', { isRunning: true }))?.source).toBe(MARKS.katana.busy)
  expect((await mark($, 'Bash', { isErrored: true }))?.source).toBe(MARKS.katana.failed)
  expect((await mark($, 'Bash'))?.source).toBe(MARKS.katana.still)
  expect(await mark($, 'AskUserQuestion')).toBe(undefined)
  expect([markOf('toString'), markOf('constructor')]).toEqual([undefined, undefined])
  await look($, 'значки')
  expect(await mark($, 'Bash')).toBe(undefined)
  await look($, 'значки')
  expect((await mark($, 'Bash'))?.alt).toBe('Катана')
  await look($, 'сад')
  expect(await mark($, 'Bash')).toBe(undefined)
})

test('a marked row keeps the engine\'s own row in it', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...ROW, props: { tool_use_id: 'toolu_1', tool: 'Bash', input: { command: 'ls' }, isRunning: false, isErrored: false, isInterrupted: false } } as never)
  const box = (await ui.find({ type: 'Box' })) as unknown as { children?: { type?: string }[] }
  const kinds = JSON.stringify(box)
  expect(kinds.includes('engine')).toBe(true)
  await ui.unmount()
})

const SPOTS = { cat: [0.06, 0.75], frog: [0.07, 0.93], fox: [0.17, 0.6], bird: [0.96, 0.1], lamp: [0.85, 0.68] } as const

for (const [place, [x, y]] of Object.entries(SPOTS)) {
  test(`a click at ${x}, ${y} is on the ${place}`, async () => expect(placeOf(x, y)).toBe(place))
}

test('a click in the middle of the sky is on nothing', async () => expect([placeOf(0.5, 0.2), placeOf(0.3, 0.1), placeOf(0.6, 0.95)]).toEqual([undefined, undefined, undefined]))

test('all five within the time are the secret, once; too slow are not', async () => {
  const found = new Map()
  expect(PLACES.map((place, i) => seek(found, place, 1000 + i, 120))).toEqual([false, false, false, false, true])
  expect(found.size).toBe(0)
  expect(PLACES.map((place, i) => seek(found, place, 1000 + i * 31, 120))).toEqual([false, false, false, false, false])
  expect(seek(found, 'cat', 1000 + 4 * 31 + 1, 120)).toBe(true)
})

// The test's own `$` reads no state: a plugin beside it does.
const PEEK: { name: string; register: Register } = {
  name: 'peek',
  register: on => {
    on('command.run', { command: 'peek' }, async $ => {
      const { value } = (await $.state.get({ plugin: 'looks', key: 'sights' } as never)) as { value?: { value?: unknown } }

      return { text: JSON.stringify(value?.value ?? {}) }
    })
  },
}

const sightsOf = async ($: Dollar) => JSON.parse((await $.command.run({ command: 'peek', args: '' } as never)).text ?? '{}') as Record<string, number>

test('what was seen before is told at the start, whole, whatever an older version left', { plugins: [PEEK] }, async ($, on) => {
  engine(on, { sights: { taps: 7, cat: 2 } })
  await $.session.start(START)
  const now = await sightsOf($)
  expect([now.taps, now.cat, now.fox, now.looks]).toEqual([7, 2, 0, 1])
})

test('looks and seasons are counted once each', { plugins: [PEEK] }, async ($, on) => {
  engine(on)
  await $.session.start(START)
  for (const word of ['сад', 'пиксели', 'неон', 'сад', 'пиксели', 'зима', 'лето', 'зима']) {
    await look($, word)
  }
  const now = await sightsOf($)
  expect([now.looks, now.seasons]).toEqual([3, 3])
})

test('a birthday spent here is seen', { plugins: [PEEK] }, async ($, on) => {
  engine(on, { birthday: { month: 6, day: 21 } }, '2026-06-21T12:00')
  await $.session.start(START)
  expect((await sightsOf($)).birthday).toBe(1)
})

const MEDALS: { name: string; register: Register } = {
  name: 'medals',
  register: on => {
    on('command.run', { command: 'win' }, async $ => {
      await $.state.set({ plugin: 'medals', key: 'fresh' } as never, 1 as never)

      return { text: 'won' }
    })
  },
}

test('a medal won is saluted over the lake, and nowhere else', { plugins: [MEDALS] }, async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  await $.command.run({ command: 'win', args: '' } as never)
  await clock.advance(100)
  expect((await values($)).flags).toBe(8)
  await clock.advance(16_000)
  expect((await values($)).flags).toBe(0)
  await look($, 'сад')
  await $.command.run({ command: 'win', args: '' } as never)
  await clock.advance(100)
  expect((await values($)).flags).toBe(0)
})

test('a later salute outlasts an earlier one', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  await look($, 'салют')
  await clock.advance(30_000)
  await look($, 'салют')
  await clock.advance(20_000)
  expect((await values($)).flags).toBe(8)
  await clock.advance(21_000)
  expect((await values($)).flags).toBe(0)
})
