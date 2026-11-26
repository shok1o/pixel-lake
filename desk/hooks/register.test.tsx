import type { On, Register } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

function engine(on: On, kept: Record<string, unknown> = {}) {
  const seen = { kept: { ...kept } as Record<string, unknown>, opened: 0, toasts: [] as string[] }
  const clock = mock.clock(on, { now: 1_000_000 })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'desk' } }))
  on('store.get', (_, e) => ({ value: seen.kept[e.key] }))
  on('store.set', (_, e) => {
    seen.kept[e.key] = e.value
    return { value: undefined }
  })
  on('store.delete', (_, e) => {
    delete seen.kept[e.key]
    return { value: undefined }
  })
  on('ui.open', () => {
    seen.opened++
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => ({ value: undefined }))
  on('ui.toast', (_, e) => {
    seen.toasts.push(e.text)
    return { value: undefined }
  })

  return { seen, clock }
}

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const PANE = {
  plugin: 'desk',
  component: 'Pane',
  requestId: 'desk',
  props: { title: 'Стол', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const
const texts = (seen: { kept: Record<string, unknown> }, key: string) => ((seen.kept[key] ?? []) as { text: string; done: boolean }[]).map(one => `${one.done ? '+' : '-'}${one.text}`)

for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) {
  test(`tasks are added, ticked, cleared; notes kept, on ${surface}`, async ($, on) => {
    const { seen } = engine(on)
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.input({ key: 'add-task-0', text: '  первая ' })
    await ui.input({ key: 'add-task-1', text: 'вторая' })
    await ui.input({ key: 'add-task-2', text: '   ' })
    expect(texts(seen, 'tasks')).toEqual(['-первая', '-вторая'])

    const [first] = seen.kept.tasks as { id: string }[]
    await ui.press({ key: `done-${first?.id}` })
    expect(texts(seen, 'tasks')).toEqual(['+первая', '-вторая'])
    expect(await ui.find({ type: 'Text', text: /ЗАДАЧИ 1\/2/ })).toBeDefined()
    await ui.press({ key: 'clear-done' })
    expect(texts(seen, 'tasks')).toEqual(['-вторая'])

    await ui.input({ key: 'add-note-0', text: 'мысль' })
    expect(texts(seen, 'notes')).toEqual(['-мысль'])
    const [note] = seen.kept.notes as { id: string }[]
    await ui.press({ key: `cut-${note?.id}` })
    expect(texts(seen, 'notes')).toEqual([])
    await ui.unmount()
  })
}

test('the timer runs, rings once at its end, and goes', async ($, on) => {
  const { seen, clock } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'timer-25' })
  expect(await ui.find({ key: 'timer-stop' })).toBeDefined()
  await clock.advance(24 * 60_000)
  expect(seen.toasts.length).toBe(0)
  await clock.advance(2 * 60_000)
  expect(seen.toasts.length).toBe(1)
  expect(seen.kept.timer).toBe(undefined)
  expect(await ui.find({ key: 'timer-25' })).toBeDefined()
  await ui.unmount()
})

test('a stopped timer never rings', async ($, on) => {
  const { seen, clock } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'timer-5' })
  await ui.press({ key: 'timer-stop' })
  await clock.advance(10 * 60_000)
  expect(seen.toasts.length).toBe(0)
  await ui.unmount()
})

test('/desk opens it, and the next session opens it again', async ($, on) => {
  const { seen } = engine(on)
  await $.session.start(START)
  expect(seen.opened).toBe(0)
  await $.command.run({ command: 'desk', args: '' } as never)
  expect(seen.opened).toBe(1)
  await $.session.start(START)
  expect(seen.opened).toBe(2)
})

test('/desk with words adds a task and opens nothing', async ($, on) => {
  const { seen } = engine(on)
  await $.command.run({ command: 'desk', args: 'купить хлеб' } as never)
  expect(texts(seen, 'tasks')).toEqual(['-купить хлеб'])
  expect(seen.opened).toBe(0)
})

test('what an older version left does not break the drawing', async ($, on) => {
  engine(on, { tasks: 'junk', notes: [null, { text: 'ok', id: '1' }], timer: 5 })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /ok/ })).toBeDefined()
  await ui.unmount()
})

// The test's own `$` reads no state: a plugin beside it does.
const PEEK: { name: string; register: Register } = {
  name: 'peek',
  register: on => {
    on('command.run', { command: 'peek' }, async $ => ({
      text: JSON.stringify(((await $.state.get({ plugin: 'desk', key: 'stats' } as never)) as { value?: unknown }).value ?? null),
    }))
  },
}

type Dollar = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[0]
const told = async ($: Dollar) => JSON.parse((await $.command.run({ command: 'peek', args: '' } as never)).text ?? 'null') as unknown

test('a task closed counts once, however often it is ticked, and a timer run out counts', { plugins: [PEEK] }, async ($, on) => {
  const { seen, clock } = engine(on, { closed: 4, timers: 'junk' })
  await $.session.start(START)
  expect(await told($)).toEqual({ closed: 4, timers: 0 })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.input({ key: 'add-task-0', text: 'дело' })
  const [task] = seen.kept.tasks as { id: string }[]
  await ui.press({ key: `done-${task?.id}` })
  await ui.press({ key: `done-${task?.id}` })
  await ui.press({ key: `done-${task?.id}` })
  expect(texts(seen, 'tasks')).toEqual(['+дело'])
  expect(await told($)).toEqual({ closed: 5, timers: 0 })
  await ui.press({ key: 'timer-5' })
  await clock.advance(5 * 60_000 + 11_000)
  expect(await told($)).toEqual({ closed: 5, timers: 1 })
  await ui.press({ key: 'timer-5' })
  await ui.press({ key: 'timer-stop' })
  await clock.advance(10 * 60_000)
  expect(await told($)).toEqual({ closed: 5, timers: 1 })
  expect([seen.kept.closed, seen.kept.timers]).toEqual([5, 1])
  await ui.unmount()
})
