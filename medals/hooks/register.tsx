import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { View } from '../types'
import { MEDALS, RANKS } from './list'
import type { Medal, Metric } from './list'
import { SHELF_SIZE, badge, shelf, tell } from './shelf'

const PANE = 'medals'
const TITLE = 'Полка'
const FLUSH_MS = 15_000
const NEAR = 5
const EDITS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const COMMANDS = ['Bash', 'Monitor']
const METRICS = [...new Set(MEDALS.map(one => one.metric))].filter(one => one !== 'won')

const tick = atom({ plugin: 'medals', key: 'tick' } as const, 0)
const view = atom({ plugin: 'medals', key: 'view' } as const, 'near', { shape: 'view-1' })
const fresh = atom({ plugin: 'medals', key: 'fresh' } as const, 0)

// The store is every session's: a count is read again before it is added to, a medal before it is won.
const known = new Map<Metric, number>()
const won = new Map<string, string>()
// What this session counted since it last wrote: to add, and the most there has been.
const more = new Map<Metric, number>()
const most = new Map<Metric, number>()
const sailing = new Set<string>()
let writing: Promise<void> = Promise.resolve()

const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
const count = (metric: Metric, by = 1) => void more.set(metric, (more.get(metric) ?? 0) + by)
const reach = (metric: Metric, value: number) => void (value > (most.get(metric) ?? 0) && most.set(metric, value))

const dayOf = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

async function load($: EngineInterface): Promise<void> {
  for (const metric of METRICS) {
    known.set(metric, number(await $.store.get(`n:${metric}`)))
  }

  for (const { id } of MEDALS) {
    const when = await $.store.get(`won:${id}`)

    if (typeof when === 'string') {
      won.set(id, when)
    }
  }
}

function valueOf({ metric }: Medal): number {
  if (metric === 'won') {
    return won.size
  }

  return Math.max((known.get(metric) ?? 0) + (more.get(metric) ?? 0), most.get(metric) ?? 0)
}

// Gives what is earned: the last of them may earn one more, for the number of them.
async function award($: EngineInterface): Promise<void> {
  const now: Medal[] = []
  let isMore = true

  while (isMore) {
    isMore = false

    for (const medal of MEDALS) {
      if (won.has(medal.id) || valueOf(medal) < medal.goal) {
        continue
      }
      const kept = await $.store.get(`won:${medal.id}`)
      const when = typeof kept === 'string' ? kept : dayOf(new Date(await $.clock.now()))
      won.set(medal.id, when)
      isMore = true

      if (typeof kept !== 'string') {
        await $.store.set(`won:${medal.id}`, when)
        now.push(medal)
      }
    }
  }

  if (now.length > 0) {
    const [one] = now
    $.ui.toast(
      now.length === 1 && one !== undefined ? `Достижение «${one.title}»: ${one.about}` : `Достижения: ${now.map(medal => `«${medal.title}»`).join(', ')}`,
      { timeoutMs: 9_000 },
    )
    await update($, fresh, n => n + now.length)
  }
  await update($, tick, n => n + 1)
}

async function write($: EngineInterface): Promise<void> {
  const adds = [...more]
  const tops = [...most]
  more.clear()
  most.clear()

  for (const [metric, by] of adds) {
    const value = number(await $.store.get(`n:${metric}`)) + by
    await $.store.set(`n:${metric}`, value)
    known.set(metric, value)
  }

  for (const [metric, top] of tops) {
    const old = number(await $.store.get(`n:${metric}`))

    if (top > old) {
      await $.store.set(`n:${metric}`, top)
    }
    known.set(metric, Math.max(top, old))
  }

  if (adds.length + tops.length > 0) {
    await award($)
  }
}

// One at a time, and a failure of one is not the next one's.
function flush($: EngineInterface): Promise<void> {
  writing = writing.then(() => write($)).catch(error => $.ui.log(String(error), { to: 'debug' }))

  return writing
}

// Counts a day once, whichever session sees it first.
async function once($: EngineInterface, metric: Metric, today: string): Promise<void> {
  if ((await $.store.get(`last:${metric}`)) !== today) {
    await $.store.set(`last:${metric}`, today)
    count(metric)
  }
}

async function answered($: EngineInterface, durationMs: number): Promise<void> {
  const date = new Date(await $.clock.now())
  const today = dayOf(date)
  const hour = date.getHours()
  count('turns')
  reach('long', Math.floor(durationMs / 60_000))

  if (hour < 4) {
    await once($, 'nights', today)
  }

  if (hour >= 5 && hour < 8) {
    await once($, 'mornings', today)
  }

  if (date.getDay() === 0 || date.getDay() === 6) {
    await once($, 'weekends', today)
  }

  if ((date.getMonth() === 11 && date.getDate() === 31) || (date.getMonth() === 0 && date.getDate() === 1)) {
    reach('newyear', 1)
  }
  const { last, days } = ((await $.store.get('streak')) ?? {}) as { last?: unknown; days?: unknown }

  if (last !== today) {
    const yesterday = dayOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1))
    const run = last === yesterday ? number(days) + 1 : 1
    await $.store.set('streak', { last: today, days: run })
    reach('streak', run)
  }
}

// What another mod keeps and shows: its numbers, under the names of ours.
function take(value: unknown): void {
  for (const metric of METRICS) {
    const top = (value as Partial<Record<Metric, unknown>> | undefined)?.[metric]

    if (typeof top === 'number') {
      reach(metric, top)
    }
  }
}

const isOpen = (medal: Medal) => won.has(medal.id)

function near(): Medal[] {
  return MEDALS.filter(one => !isOpen(one) && one.isHidden !== true)
    .sort((a, b) => valueOf(b) / b.goal - valueOf(a) / a.goal || a.goal - b.goal)
    .slice(0, NEAR)
}

const VIEWS: readonly (readonly [name: View, title: string])[] = [
  ['near', 'Ближайшие'],
  ['won', 'Полученные'],
  ['all', 'Все'],
]

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'medals', description: 'Полка достижений', argumentHint: '' })
    sailing.clear()
    await load($)
    take((await $.state.get({ plugin: 'looks', key: 'sights' } as never) as { value?: { value?: unknown } }).value?.value)
    take((await $.state.get({ plugin: 'desk', key: 'stats' } as never) as { value?: unknown }).value)
    await flush($)
    $.clock.every(FLUSH_MS, () => (more.size + most.size > 0 ? flush($) : undefined))

    return next(e)
  })

  on('command.run', { command: 'medals' }, async $ => {
    await flush($)
    await load($)
    const opened = await $.ui.open({ id: PANE, title: TITLE })
    const [first] = near()
    const lead = `Достижений: ${won.size} из ${MEDALS.length}.`
    const rest = first === undefined ? '' : ` Ближе всего: ${tell(first, valueOf(first), false)}.`

    return { text: `${lead}${rest}${opened.isPlaced ? '' : ` Полку пока не видно: ${opened.reason}`}`, isTextDisplayOnly: true }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined) {
      sailing.add(e.agentId)
      reach('fleet', sailing.size)
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) {
      sailing.delete(e.agentId)
    } else if (e.reason === 'answer') {
      try {
        await answered($, e.durationMs)
        await flush($)
      } catch (error) {
        $.ui.log(String(error), { to: 'debug' })
      }
    }

    return next(e)
  })

  // Only looked at: the call goes on as it came.
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)

    if (ran.deny === undefined && ran.isError !== true) {
      if (EDITS.includes(e.tool)) {
        count('edits')
      } else if (COMMANDS.includes(e.tool)) {
        count('commands')
      }
    }

    return ran
  })

  on('session.measure', async ($, e, next) => {
    reach('fill', e.context.percent ?? 0)
    reach('limit', e.rateLimits.find(one => one.kind === 'five_hour')?.percentUsed ?? 0)

    return next(e)
  })

  // What the lake and the desk show of themselves.
  on('state.set', { plugin: 'looks', key: 'sights' } as never, async ($, e, next) => {
    const done = await next(e)
    take((e as unknown as { value?: { value?: unknown } }).value?.value)

    return done
  })

  on('state.set', { plugin: 'desk', key: 'stats' } as never, async ($, e, next) => {
    const done = await next(e)
    take((e as unknown as { value?: unknown }).value)

    return done
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Progress, Text } = $.ui.resolve(e)
    await read($, tick)
    const shown: View = await read($, view)
    await load($)
    const list =
      shown === 'near'
        ? near()
        : shown === 'won'
          ? MEDALS.filter(isOpen).sort((a, b) => (won.get(b.id) ?? '').localeCompare(won.get(a.id) ?? ''))
          : MEDALS

    const picture = () => {
      if (e.surface === 'terminal') {
        return null
      }
      const { Svg } = $.ui.resolve(e)

      return (
        <Svg
          source={shelf(valueOf, isOpen)}
          alt={`Полка достижений: ${won.size} из ${MEDALS.length}`}
          width={SHELF_SIZE.width}
          height={SHELF_SIZE.height}
          isInteractive
        />
      )
    }

    const mark = (medal: Medal) => {
      if (e.surface === 'terminal') {
        return <Text>{isOpen(medal) ? '◆' : '◇'}</Text>
      }
      const { Svg } = $.ui.resolve(e)

      return <Svg source={badge(medal, isOpen(medal))} alt={isOpen(medal) ? 'Получено' : 'Ещё не получено'} width={32} height={32} />
    }

    return (
      <Box flexDirection="column" gap={1} paddingX={1}>
        <Text mono weight="bold">{`▣ ДОСТИЖЕНИЯ ${won.size}/${MEDALS.length}`}</Text>
        {picture()}
        <Box flexDirection="row" gap={1}>
          {VIEWS.map(([name, title]) => (
            <Button key={`view-${name}`} label={title} variant={name === shown ? 'primary' : 'secondary'} onPress={() => update($, view, () => name)} />
          ))}
        </Box>
        {list.length === 0 && <Text dimColor>{shown === 'won' ? 'Пока пусто. Первое уже близко.' : 'Всё собрано!'}</Text>}
        {list.map(medal => {
          const isHere = isOpen(medal)
          const isSecret = medal.isHidden === true && !isHere

          return (
            <Box key={`medal-${medal.id}`} flexDirection="row" gap={1} alignItems="center">
              {mark(medal)}
              <Box flexDirection="column" flexGrow={1} flexShrink={1}>
                <Text weight="semibold" dimColor={!isHere}>{isSecret ? 'Секрет' : medal.title}</Text>
                <Text size="footnote" dimColor>{`${isSecret ? 'Найди сам' : medal.about} · ${RANKS[medal.rank].name}`}</Text>
                {!isHere && !isSecret && medal.goal > 1 && (
                  <Progress label={`${Math.min(Math.floor(valueOf(medal)), medal.goal)} из ${medal.goal}`} value={Math.min(valueOf(medal), medal.goal)} max={medal.goal} />
                )}
              </Box>
            </Box>
          )
        })}
      </Box>
    )
  })
}
