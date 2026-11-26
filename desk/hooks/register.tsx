import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Item, Timer } from '../types'

const PANE = 'desk'
const TITLE = 'Стол'
const TICK_MS = 10_000

// Everything kept lives in the store, shared by every session; this only says when to draw again.
const tick = atom({ plugin: 'desk', key: 'tick' } as const, 0)
// For other mods to read: the store's own counts.
const stats = atom({ plugin: 'desk', key: 'stats' } as const, { closed: 0, timers: 0 })

let ticker: { cancel: () => void } | undefined
let made = 0

const redraw = ($: EngineInterface) => update($, tick, n => n + 1)

const kept = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

async function tell($: EngineInterface): Promise<void> {
  const [closed, timers] = [kept(await $.store.get('closed')), kept(await $.store.get('timers'))]
  await update($, stats, () => ({ closed, timers }))
}

async function bump($: EngineInterface, key: 'closed' | 'timers'): Promise<void> {
  await $.store.set(key, kept(await $.store.get(key)) + 1)
  await tell($)
}

// A task counts once, however often it is ticked.
async function toggle($: EngineInterface, id: string): Promise<void> {
  let isNew = false
  await change($, 'tasks', items =>
    items.map(item => {
      if (item.id !== id) {
        return item
      }
      isNew = !item.done && item.counted !== true

      return { ...item, done: !item.done, ...(isNew ? { counted: true as const } : {}) }
    }),
  )

  if (isNew) {
    await bump($, 'closed')
  }
}

async function list($: EngineInterface, key: 'tasks' | 'notes'): Promise<Item[]> {
  const value = await $.store.get(key)

  return Array.isArray(value) ? (value as Item[]).filter(one => typeof one?.text === 'string') : []
}

async function change($: EngineInterface, key: 'tasks' | 'notes', fn: (items: Item[]) => Item[]): Promise<void> {
  await $.store.set(key, fn(await list($, key)))
  await redraw($)
}

async function add($: EngineInterface, key: 'tasks' | 'notes', text: string): Promise<void> {
  const clean = text.trim()

  if (clean !== '') {
    const id = `${await $.clock.now()}-${++made}`
    await change($, key, items => [...items, { id, text: clean, done: false }])
  }
}

async function timerOf($: EngineInterface): Promise<Timer | undefined> {
  const value = (await $.store.get('timer')) as Timer | undefined

  return typeof value?.end === 'number' && typeof value.start === 'number' ? value : undefined
}

function stopTicking(): void {
  ticker?.cancel()
  ticker = undefined
}

function startTicking($: EngineInterface): void {
  ticker ??= $.clock.every(TICK_MS, async () => {
    const timer = await timerOf($)

    if (timer === undefined) {
      stopTicking()
    } else if ((await $.clock.now()) >= timer.end) {
      // Whichever session sees the end first clears it, so it rings once.
      await $.store.delete('timer')
      stopTicking()
      $.ui.toast('Время вышло! Пора размяться.', { timeoutMs: 15_000 })
      await bump($, 'timers')
    }
    await redraw($)
  })
}

async function startTimer($: EngineInterface, minutes: number): Promise<void> {
  const start = await $.clock.now()
  await $.store.set('timer', { start, end: start + minutes * 60_000 })
  startTicking($)
  await redraw($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'desk',
      description: 'Открыть стол: задачи, заметки и таймер. Со словами добавит задачу',
      argumentHint: '[новая задача]',
    })

    await tell($)

    if ((await $.store.get('open')) === true) {
      void $.ui.open({ id: PANE, title: TITLE })
    }

    return next(e)
  })

  on('command.run', { command: 'desk' }, async ($, e) => {
    const text = e.args.trim()

    if (text !== '') {
      await add($, 'tasks', text)

      return { text: `Задача добавлена: ${text}`, isTextDisplayOnly: true }
    }
    await $.store.set('open', true)
    const opened = await $.ui.open({ id: PANE, title: TITLE })

    return {
      text: opened.isPlaced ? 'Стол открыт.' : `Стол пока не видно: ${opened.reason}`,
      isTextDisplayOnly: true,
    }
  })

  // Closed by hand, it stays closed in the next session.
  on('ui.close', async ($, e, next) => {
    if (e.id === PANE && e.origin.kind === 'person') {
      await $.store.set('open', false)
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Input, Progress, Text } = $.ui.resolve(e)
    await read($, tick)
    const [tasks, notes, timer, now] = [await list($, 'tasks'), await list($, 'notes'), await timerOf($), await $.clock.now()]
    const left = timer === undefined ? 0 : Math.max(0, timer.end - now)
    const done = tasks.filter(one => one.done).length

    if (timer !== undefined) {
      startTicking($)
    }

    return (
      <Box flexDirection="column" gap={1} paddingX={1}>
        <Text mono weight="bold">{`▣ ТАЙМЕР`}</Text>
        {timer === undefined ? (
          <Box flexDirection="row" gap={1}>
            <Button key="timer-25" label="25 мин" variant="primary" onPress={() => startTimer($, 25)} />
            <Button key="timer-50" label="50 мин" onPress={() => startTimer($, 50)} />
            <Button key="timer-5" label="Отдых 5" onPress={() => startTimer($, 5)} />
          </Box>
        ) : (
          <Box flexDirection="column" gap={1}>
            <Progress
              label="До конца"
              value={timer.end - timer.start - left}
              max={timer.end - timer.start}
              valueText={left < 60_000 ? 'меньше минуты' : `${Math.ceil(left / 60_000)} мин`}
            />
            <Button
              key="timer-stop"
              label="Остановить"
              onPress={async () => {
                await $.store.delete('timer')
                stopTicking()
                await redraw($)
              }}
            />
          </Box>
        )}

        <Text mono weight="bold">{`▣ ЗАДАЧИ ${done}/${tasks.length}`}</Text>
        {tasks.length === 0 && <Text dimColor>Пока пусто</Text>}
        {tasks.map(one => (
          <Box key={`row-${one.id}`} flexDirection="row" gap={1}>
            <Button
              key={`done-${one.id}`}
              plain
              label={one.done ? '■' : '□'}
              onPress={() => toggle($, one.id)}
            />
            <Box flexGrow={1} flexShrink={1}>
              <Text dimColor={one.done} strikethrough={one.done}>{one.text}</Text>
            </Box>
            <Button key={`drop-${one.id}`} plain dimColor label="×" onPress={() => change($, 'tasks', items => items.filter(item => item.id !== one.id))} />
          </Box>
        ))}
        <Input key={`add-task-${tasks.length}`} placeholder="Новая задача" submitLabel="добавить" onSubmit={text => void add($, 'tasks', text)} />
        {done > 0 && (
          <Button key="clear-done" dimColor label={`Убрать сделанные (${done})`} onPress={() => change($, 'tasks', items => items.filter(item => !item.done))} />
        )}

        <Text mono weight="bold">{`▣ ЗАМЕТКИ`}</Text>
        {notes.map(one => (
          <Box key={`note-${one.id}`} flexDirection="row" gap={1}>
            <Box flexGrow={1} flexShrink={1}>
              <Text>{one.text}</Text>
            </Box>
            <Button key={`cut-${one.id}`} plain dimColor label="×" onPress={() => change($, 'notes', items => items.filter(item => item.id !== one.id))} />
          </Box>
        ))}
        <Input key={`add-note-${notes.length}`} rows={2} placeholder="Новая заметка" submitLabel="сохранить" onSubmit={text => void add($, 'notes', text)} />
      </Box>
    )
  })
}
