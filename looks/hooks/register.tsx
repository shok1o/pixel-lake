import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import type { Lake, Pals, Season, Sights } from '../types'
import { festivalOf, isOn, keptDay, parseDay, sayDay } from './days'
import { GARDEN } from './garden'
import { NEON } from './neon'
import { CAT_RUNS, CAT_SLEEPS, MARKS, SAID, markOf } from './pals'
import { PIXELS } from './pixels'
import { placeOf, seek } from './places'
import type { Place } from './places'
import { BIRTHDAY, NEW_YEAR, PETS } from './pixels-scene'
import { dress, seasonOf } from './seasons'

const LOOKS = {
  pixels: { ...PIXELS, title: 'пиксели', words: ['пиксели', 'пиксель', 'pixels', 'pixel'] },
  garden: { ...GARDEN, title: 'сад', words: ['сад', 'garden'] },
  neon: { ...NEON, title: 'неон', words: ['неон', 'neon'] },
}

type Name = keyof typeof LOOKS

const NAMES = Object.keys(LOOKS) as Name[]
const OFF = ['выкл', 'выключить', 'off']
const DEFAULT: Name = 'pixels'
const SEASONS: Record<string, Season> = { весна: 'spring', лето: 'summer', осень: 'autumn', зима: 'winter' }
const LAKE = 'pixel-lake'

// How long the lanterns rise after an answer, and what else lasts a while.
const DONE_MS = 20_000
const SALUTE_MS = 40_000
const LIGHTS_MS = 90_000
const MEDAL_MS = 15_000
// All five found within this long: the secret, and how long its lights last.
const SECRET_MS = 120_000
const SECRET_LIGHTS_MS = 10 * 60_000
// An answer that took this long earns the lights in the sky.
const LONG_TURN_MS = 10 * 60_000
const WATCH_MS = 4_000
const QUIET_MS = 30_000
const HOUR_MS = 5 * 60_000
const BOATS = 5
const LAMPS = 10
const EDITS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']

const QUIET: Lake = {
  night: 0,
  dawn: 0,
  mood: 0,
  fill: 0,
  limit: 0,
  work: LAMPS,
  edits: 0,
  boats: 0,
  feast: 0,
  lights: false,
  season: 'spring',
  decor: 'none',
}

const lake = atom({ plugin: 'looks', key: 'lake' } as const, QUIET, { shape: 'lake-1' })
const pals = atom({ plugin: 'looks', key: 'pals' } as const, { look: 'off', cat: true, icons: true }, { shape: 'pals-1' })

const NOTHING: Sights = { taps: 0, cat: 0, frog: 0, fox: 0, bird: 0, lamp: 0, secrets: 0, looks: 0, seasons: 0, birthday: 0 }

// For other mods to read: what the store keeps.
const sights = atom({ plugin: 'looks', key: 'sights' } as const, NOTHING, { shape: 'sights-1' })

let watch: { cancel: () => void } | undefined
let turn = 0
let isSalute = false
let salutes = 0
let secretUntil = 0
const found = new Map<Place, number>()
const sailing = new Set<string>()

const ramp = (from: number, to: number, x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)))
const cents = (x: number) => Math.round(x * 100) / 100

// Writes only what changes, so a scene that stands is not drawn again.
async function show($: EngineInterface, patch: Partial<Lake>): Promise<void> {
  const old: Lake = await read($, lake)

  if (Object.entries(patch).some(([key, value]) => old[key as keyof Lake] !== value)) {
    await update($, lake, value => ({ ...value, ...patch }))
  }
}

async function showPals($: EngineInterface, patch: Partial<Pals>): Promise<void> {
  const old: Pals = await read($, pals)

  if (Object.entries(patch).some(([key, value]) => old[key as keyof Pals] !== value)) {
    await update($, pals, value => ({ ...value, ...patch }))
  }
}

// Adds to what was seen, in the store that every session shares, and tells it.
async function saw($: EngineInterface, fn: (old: Sights) => Partial<Sights>): Promise<void> {
  const kept = (await $.store.get('sights')) as Partial<Sights> | undefined
  const old = { ...NOTHING, ...kept }
  const patch = fn(old)

  if (Object.entries(patch).some(([key, value]) => old[key as keyof Sights] !== value)) {
    await $.store.set('sights', { ...old, ...patch })
  }
  await update($, sights, () => ({ ...old, ...patch }))
}

// One more of what is kept as a list of names, and how many there are.
async function sawOne($: EngineInterface, key: 'looks' | 'seasons', name: string): Promise<void> {
  const kept = await $.store.get(`seen:${key}`)
  const names = Array.isArray(kept) ? kept.filter(one => typeof one === 'string') : []

  if (!names.includes(name)) {
    names.push(name)
    await $.store.set(`seen:${key}`, names)
  }
  await saw($, () => ({ [key]: names.length }))
}

async function tapped($: EngineInterface, x: number, y: number): Promise<void> {
  const place = placeOf(x, y)
  const now = await $.clock.now()
  const isSecret = place !== undefined && seek(found, place, now, SECRET_MS)
  await saw($, old => ({
    taps: old.taps + 1,
    ...(place === undefined ? {} : { [place]: old[place] + 1 }),
    ...(isSecret ? { secrets: old.secrets + 1 } : {}),
  }))

  if (isSecret) {
    secretUntil = now + SECRET_LIGHTS_MS
    $.ui.toast('Секрет озера найден: посмотри на небо!', { timeoutMs: 9_000 })
    await show($, { lights: true })
    $.clock.after(SECRET_LIGHTS_MS, async () => {
      if ((await $.clock.now()) >= secretUntil) {
        await show($, { lights: false })
      }
    })
  }
}

// Fireworks for a while; a later salute outlasts an earlier one.
async function salute($: EngineInterface, ms: number): Promise<void> {
  const mine = ++salutes
  isSalute = true
  await tellTime($)
  $.clock.after(ms, async () => {
    if (salutes === mine) {
      isSalute = false
      await tellTime($)
    }
  })
}

// What the last pick was, kept across sessions: a look's name, or `off`.
async function picked($: EngineInterface): Promise<Name | 'off'> {
  const value = await $.store.get('look')

  return value === 'off' ? 'off' : (NAMES.find(name => name === value) ?? DEFAULT)
}

async function wear($: EngineInterface, name: Name): Promise<boolean> {
  const { base, style, sound } = LOOKS[name]
  // An older app may not take the sound or the style: give up one at a time.
  const tries: ThemeSetArgs[] = [{ ...base, style, sound }, { ...base, style }, base]

  for (const look of tries) {
    try {
      await $.theme.set(look)
      await sawOne($, 'looks', name)

      return true
    } catch (error) {
      $.ui.log(String(error), { to: 'debug' })
    }
  }

  return false
}

async function tellTime($: EngineInterface): Promise<void> {
  const date = new Date(await $.clock.now())
  const hour = date.getHours() + date.getMinutes() / 60
  const kept = await $.store.get('season')
  const season = Object.values(SEASONS).find(one => one === kept) ?? seasonOf(date.getMonth())
  const { decor, feast } = festivalOf(date, keptDay(await $.store.get('birthday')))

  await show($, {
    season,
    decor,
    feast: isSalute ? Math.max(feast, 1) : feast,
    night: cents(hour < 12 ? 1 - ramp(5, 7, hour) : ramp(20, 22, hour)),
    dawn: cents(hour < 12 ? ramp(4.5, 6, hour) * (1 - ramp(8, 10, hour)) : 0),
  })

  if ((await read($, pals)).look === 'pixels') {
    await sawOne($, 'seasons', season)

    if (decor === 'birthday') {
      await saw($, () => ({ birthday: 1 }))
    }
  }
}

// The context window and the five-hour limit, as the app's own meters read them; nothing yet is empty.
async function measure($: EngineInterface): Promise<void> {
  const { context, rateLimits } = await $.session.usage()
  const limit = rateLimits.find(one => one.kind === 'five_hour')?.percentUsed ?? 0

  await show($, { fill: (context.percent ?? 0) / 100, limit: Math.min(1, cents(limit / 100)) })
}

function stopWatching(): void {
  watch?.cancel()
  watch = undefined
}

// Once on the day: the store remembers which day was greeted.
async function greet($: EngineInterface): Promise<void> {
  const date = new Date(await $.clock.now())
  const birthday = keptDay(await $.store.get('birthday'))
  const words =
    birthday !== undefined && isOn(date, birthday)
      ? 'С днём рождения! Сегодня озеро празднует вместе с тобой.'
      : date.getMonth() === 0 && date.getDate() === 1
        ? 'С Новым годом! Загляни на озеро.'
        : undefined
  const today = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

  if (words !== undefined && (await $.store.get('greeted')) !== today) {
    await $.store.set('greeted', today)
    $.ui.toast(words, { timeoutMs: 12_000 })
  }
}

// The lake as a season, a feast and a surface want it. The shader draws its own cat and bird, so on
// the desktop the drawn ones stand by for a person who asked for less motion.
const drawn = new Map<string, string>()

function lakeSvg(season: Season, decor: Lake['decor'], isDesktop: boolean): string {
  const key = `${season} ${decor} ${isDesktop}`
  const kept = drawn.get(key)

  if (kept !== undefined) {
    return kept
  }
  const pets = isDesktop ? `<g class="still">${PETS}</g>` : PETS
  const feast = decor === 'newyear' ? NEW_YEAR : decor === 'birthday' ? BIRTHDAY : ''
  const svg = dress(PIXELS.svg.replace('<g class="extra"/>', () => feast + pets), season)
  drawn.set(key, svg)

  return svg
}

const say = (text: string) => ({ text, isTextDisplayOnly: true }) as const

async function toggle($: EngineInterface, key: 'cat' | 'icons'): Promise<boolean> {
  const is = (await $.store.get(key)) === false
  await $.store.set(key, is)
  await showPals($, { [key]: is })

  return is
}

async function birthday($: EngineInterface, word: string): Promise<string> {
  if (word === 'нет' || word === 'забудь') {
    await $.store.delete('birthday')
    await tellTime($)

    return 'День рождения забыт.'
  }
  const day = parseDay(word)

  if (day !== undefined) {
    await $.store.set('birthday', day)
    await tellTime($)
    await greet($)

    return `Запомнил: ${sayDay(day)}. В этот день озеро будет праздновать. Дата хранится только на этом компьютере.`
  }
  const kept = keptDay(await $.store.get('birthday'))
  const ask = 'Напиши так: /look день рождения 21 июня'

  return word === ''
    ? kept === undefined
      ? `День рождения пока не записан. ${ask}`
      : `День рождения: ${sayDay(kept)}. Забыть: /look день рождения нет`
    : `Не понял дату «${word}». ${ask}`
}

async function overview($: EngineInterface, lead: string): Promise<string> {
  const now = await picked($)
  const list = NAMES.map(one => (one === now ? `${LOOKS[one].title} (сейчас)` : LOOKS[one].title)).join(', ')

  return (
    `${lead}Оформления: ${list}, выкл${now === 'off' ? ' (сейчас)' : ''}. ` +
    'Время года на озере: весна, лето, осень, зима, авто. ' +
    'Ещё: кот, значки, салют, день рождения 21 июня. Например: /look зима'
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'look',
      description: 'Оформление: пиксели, сад, неон, время года, кот, значки, салют',
      argumentHint: '[пиксели|сад|неон|выкл|зима|авто|кот|значки|салют]',
    })
    sailing.clear()
    found.clear()
    isSalute = false
    salutes++
    secretUntil = 0
    await saw($, () => ({}))
    const name = await picked($)
    await showPals($, {
      look: name,
      cat: (await $.store.get('cat')) !== false,
      icons: (await $.store.get('icons')) !== false,
    })
    await show($, { mood: 0, work: LAMPS, boats: 0, lights: false })
    await tellTime($)
    await measure($)
    $.clock.every(QUIET_MS, () => measure($))
    // The hour goes by in a quiet session too.
    $.clock.every(HOUR_MS, () => tellTime($))

    if (name !== 'off') {
      await wear($, name)
      await greet($)
    }

    return next(e)
  })

  on('command.run', { command: 'look' }, async ($, e) => {
    const word = e.args.trim().toLowerCase().replace(/\s+/g, ' ')

    if (OFF.includes(word)) {
      await $.store.set('look', 'off')
      await showPals($, { look: 'off' })
      await $.theme.clear()

      return say('Оформление выключено. Вернуть: /look пиксели')
    }

    if (word === 'авто' || Object.hasOwn(SEASONS, word)) {
      const season = SEASONS[word]
      await (season === undefined ? $.store.delete('season') : $.store.set('season', season))
      await tellTime($)

      return say(season === undefined ? 'Время года: по календарю.' : `Время года: ${word}. Вернуть по календарю: /look авто`)
    }

    if (word === 'кот') {
      return say((await toggle($, 'cat')) ? 'Кот вернулся на поле ввода.' : 'Кот ушёл с поля ввода. Позвать: /look кот')
    }

    if (word === 'значки') {
      return say((await toggle($, 'icons')) ? 'Значки у действий включены.' : 'Значки у действий убраны. Вернуть: /look значки')
    }

    if (word === 'салют') {
      await salute($, SALUTE_MS)

      return say('Салют!')
    }

    if (word.startsWith('день рождения') || word === 'др') {
      return say(await birthday($, word.replace(/^день рождения|^др/, '').trim()))
    }
    const name = NAMES.find(one => LOOKS[one].words.includes(word))

    if (name === undefined) {
      return say(await overview($, word === '' ? '' : `Не знаю «${word}». `))
    }

    if (!(await wear($, name))) {
      return say(`Не получилось включить «${LOOKS[name].title}».`)
    }
    await $.store.set('look', name)
    await showPals($, { look: name })

    return say(`Оформление: ${LOOKS[name].title}`)
  })

  // Fireflies while Claude works, a paper boat for each subagent.
  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined) {
      sailing.add(e.agentId)
      await show($, { boats: Math.min(BOATS, sailing.size) })

      return next(e)
    }
    turn++
    await tellTime($)
    await show($, { mood: 1, work: 0, lights: (await $.clock.now()) < secretUntil })
    // A long turn fills the window as it goes.
    watch ??= $.clock.every(WATCH_MS, () => measure($))

    return next(e)
  })

  // Paper lanterns for an answer, rain for an error, until the next turn.
  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) {
      sailing.delete(e.agentId)
      await show($, { boats: Math.min(BOATS, sailing.size) })

      return next(e)
    }
    const mine = ++turn
    const isLong = e.reason === 'answer' && e.durationMs >= LONG_TURN_MS
    stopWatching()
    await tellTime($)
    await show($, { mood: e.reason === 'answer' ? -1 : e.reason === 'error' ? 2 : 0, work: LAMPS, lights: isLong || (await $.clock.now()) < secretUntil })

    if (e.reason === 'answer') {
      $.clock.after(DONE_MS, () => (turn === mine ? show($, { mood: 0 }) : undefined))
    }

    if (isLong) {
      $.clock.after(LIGHTS_MS, async () => {
        if (turn === mine && (await $.clock.now()) >= secretUntil) {
          await show($, { lights: false })
        }
      })
    }

    return next(e)
  })

  // A lamp for each call, a fish for each file changed. Only looked at: the call goes on as it came.
  on('tool.call', async ($, e, next) => {
    const isEdit = EDITS.includes(e.tool)

    try {
      const { mood, work } = await read($, lake)

      if (mood === 1 && work < LAMPS) {
        await show($, { work: work + 1 })
      }
    } catch (error) {
      $.ui.log(String(error), { to: 'debug' })
    }
    const ran = await next(e)

    if (isEdit && ran.deny === undefined && ran.isError !== true) {
      try {
        const { edits } = await read($, lake)
        await show($, { edits: (edits + 1) % 1000 })
      } catch (error) {
        $.ui.log(String(error), { to: 'debug' })
      }
    }

    return ran
  })

  // Pushed after each turn; a compaction between turns is seen by the quiet look above.
  on('session.measure', async ($, e, next) => {
    await measure($)

    return next(e)
  })

  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') {
      sailing.clear()
      await show($, { fill: 0, boats: 0 })
    }

    return next(e)
  })

  // A click on the bare lake: the shader answers it, and here it is counted.
  on('ui.pointer', async ($, e, next) => {
    if (e.scene === LAKE) {
      try {
        await tapped($, e.x, e.y)
      } catch (error) {
        $.ui.log(String(error), { to: 'debug' })
      }
    }

    return next(e)
  })

  // A medal won is saluted over the lake.
  on('state.set', { plugin: 'medals', key: 'fresh' } as never, async ($, e, next) => {
    const done = await next(e)

    if ((await read($, pals)).look === 'pixels') {
      $.clock.after(50, () => salute($, MEDAL_MS))
    }

    return done
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const look = Object.values(LOOKS).find(one => one.base.backdrop?.scene === e.props.scene)

    // Another mod's scene is its own to draw.
    if (look === undefined || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }

    const { Shader, Svg } = $.ui.resolve(e)

    if (look.base.backdrop?.scene !== LAKE) {
      return <Svg source={look.svg} alt={look.alt} isInteractive />
    }
    const { night, dawn, mood, fill, limit, work, edits, boats, feast, lights, season, decor } = await read($, lake)
    const flags = boats + 8 * feast + (lights ? 32 : 0) + (decor === 'newyear' ? 64 : 0)

    return (
      <Shader module="./lake.ts" values={{ night, dawn, mood, fill, limit, work, edits, flags }}>
        <Svg source={lakeSvg(season, decor, e.surface === 'desktop')} alt={look.alt} isInteractive />
      </Shader>
    )
  })

  // Drawn as wide as its own markup, or as the room there is. The cat on the prompt: it runs while Claude works and sleeps when it is done.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.hasSurvey) {
      return next(e)
    }
    const { look, cat } = await read($, pals)

    if (look !== 'pixels' || !cat) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return e.props.isWorking ? (
      <Svg source={CAT_RUNS} alt="Кот бежит: Claude работает" />
    ) : (
      <Svg source={CAT_SLEEPS} alt="Кот спит" />
    )
  })

  // A mark beside a tool call: a scroll to read, a brush to change, a katana to run.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const mark = markOf(e.props.tool)

    if (e.surface !== 'desktop' || mark === undefined) {
      return next(e)
    }
    const { look, icons } = await read($, pals)

    if (look !== 'pixels' || !icons) {
      return next(e)
    }
    const { Box, Svg } = $.ui.resolve(e)
    const { still, busy, failed } = MARKS[mark]
    const row = await next(e)

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        <Svg source={e.props.isRunning ? busy : e.props.isErrored ? failed : still} alt={SAID[mark]} width={16} height={16} />
        {row}
      </Box>
    )
  })
}
