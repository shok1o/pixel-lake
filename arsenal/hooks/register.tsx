import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Mode, Told } from '../types'
import { LEVELS, levelOf, nextOf, shortOf, skillsOf, titleOf } from './catalog'
import type { Skill } from './catalog'
import { BATCH, SYSTEM, askOf, keptOf, parse, printOf } from './explain'
import type { Kept } from './explain'
import { plainOf } from './plain'
import type { Note } from './plain'
import { CELL, COLUMNS, EDGE, ROW, TIMES, WIDE, rack, sizeOf, tallOf, thing } from './rack'
import type { Stand } from './rack'

const PANE = 'arsenal'
const TITLE = 'Арсенал'
const PINNED = 'pinned'
const TOUCH = 'touch-'

// How often it is looked whether a skill came or went.
const WATCH_MS = 30_000

// Of the notes Claude writes: by which model, how long one answer may take, how many answers a session asks for,
// and how long another session's word that it writes a note is believed.
const MODEL = 'sonnet'
const ANSWER_MS = 60_000
const ANSWERS = 10
const CLAIM_MS = 120_000

const tick = atom({ plugin: 'arsenal', key: 'tick' } as const, 0)
const mode = atom({ plugin: 'arsenal', key: 'mode' } as const, 'rack', { shape: 'mode-1' })
const picked = atom({ plugin: 'arsenal', key: 'picked' } as const, '')
const place = atom({ plugin: 'arsenal', key: 'place' } as const, '')
const query = atom({ plugin: 'arsenal', key: 'query' } as const, '')
const told = atom({ plugin: 'arsenal', key: 'told' } as const, {} as Told, { shape: 'told-1' })

const redraw = ($: EngineInterface) => update($, tick, n => n + 1)

const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

// Both are kept in the store, for every session: how often each skill was used, and the favorites.
async function usesOf($: EngineInterface): Promise<Record<string, number>> {
  const kept = (await $.store.get('uses')) as Record<string, unknown> | undefined

  return Object.fromEntries(Object.entries(kept ?? {}).map(([name, value]) => [name, number(value)]))
}

async function pinsOf($: EngineInterface): Promise<string[]> {
  const kept = await $.store.get('pins')

  return Array.isArray(kept) ? kept.filter((one): one is string => typeof one === 'string') : []
}

async function togglePin($: EngineInterface, name: string): Promise<void> {
  const pins = await pinsOf($)
  await $.store.set('pins', pins.includes(name) ? pins.filter(one => one !== name) : [...pins, name])
  await redraw($)
}

async function used($: EngineInterface, name: string): Promise<void> {
  const uses = await usesOf($)
  const before = levelOf(uses[name] ?? 0)
  uses[name] = (uses[name] ?? 0) + 1
  await $.store.set('uses', uses)
  await redraw($)
  const level = levelOf(uses[name] ?? 0)

  if (level > before && level > 1) {
    $.ui.toast(`Скилл «${shortOf(name)}»: ${LEVELS[level]}, уровень ${level}`, { timeoutMs: 6_000 })
  }
}

// Puts the skill in the prompt box, for the person to add words to and send.
async function take($: EngineInterface, name: string): Promise<void> {
  const { isFilled } = await $.prompt.fill({ text: `/${name} ` })

  if (!isFilled) {
    $.ui.toast(`Не вышло вставить. Набери сам: /${name}`)
  }
}

const notesOf = async ($: EngineInterface): Promise<Record<string, Kept>> => keptOf(await $.store.get('notes'))

// What a skill is told by: the words written for it by hand, or those Claude wrote of the description it has now.
const noteOf = (skill: Skill, notes: Record<string, Kept>): Note | undefined => {
  const kept = Object.hasOwn(notes, skill.name) ? notes[skill.name] : undefined

  return plainOf(skill) ?? (kept?.of === printOf(skill.about) ? kept : undefined)
}

// A skill not looked at yet: one that came after the words here were written.
const isFresh = (skill: Skill, notes: Record<string, Kept>) => plainOf(skill) === undefined && (!Object.hasOwn(notes, skill.name) || notes[skill.name]?.isNew === true)

const matches = (skill: Skill, words: string, note: Note | undefined) =>
  words === '' || `${skill.name} ${skill.about} ${titleOf(skill.group)} ${note === undefined ? '' : `${note.for} ${note.does} ${note.plus}`}`.toLowerCase().includes(words.toLowerCase())

let isWriting = false
let answers = 0
const failed = new Set<string>()

// Asks Claude for notes on some skills; nothing where it did not come out.
async function written($: EngineInterface, skills: readonly Skill[]): Promise<(Note | undefined)[]> {
  try {
    const answer = await $.model.complete({ model: MODEL, system: SYSTEM, prompt: askOf(skills), maxTokens: 400 * skills.length + 200, effort: 'low', timeoutMs: ANSWER_MS })

    if (answer.isAnswered) {
      return parse(answer.text, skills.length)
    }
    $.ui.log(`arsenal: no notes, ${answer.reason}`, { to: 'debug' })
  } catch (error) {
    $.ui.log(String(error), { to: 'debug' })
  }

  return skills.map(() => undefined)
}

// Writes a note for each skill that has none, a few at a time, once for every session. The one asked for goes first.
async function explain($: EngineInterface, first = ''): Promise<void> {
  if (isWriting) {
    return
  }
  isWriting = true

  try {
    while (answers < ANSWERS) {
      const [skills, notes, now] = [skillsOf(await $.command.list()), await notesOf($), await $.clock.now()]
      const claims = ((await $.store.get('claims')) ?? {}) as Record<string, unknown>
      const some = skills
        .filter(one => one.about !== '' && noteOf(one, notes) === undefined && !failed.has(one.name) && now - number(claims[one.name]) >= CLAIM_MS)
        .sort((a, b) => Number(b.name === first) - Number(a.name === first))
        .slice(0, BATCH)

      if (some.length === 0) {
        return
      }
      answers += 1
      const names = some.map(one => one.name)
      await $.store.set('claims', { ...claims, ...Object.fromEntries(names.map(name => [name, now])) })
      await update($, told, old => ({ ...old, ...Object.fromEntries(names.map(name => [name, 'busy' as const])) }))
      const found = await written($, some)

      // Read again: another session may have kept some meanwhile.
      const kept = await notesOf($)
      const fresh = some.filter((one, i) => found[i] !== undefined && !Object.hasOwn(kept, one.name))
      some.forEach((one, i) => {
        const note = found[i]

        if (note === undefined) {
          failed.add(one.name)
        } else {
          kept[one.name] = { ...note, of: printOf(one.about), isNew: Object.hasOwn(kept, one.name) ? kept[one.name]?.isNew === true : true }
        }
      })
      await $.store.set('notes', kept)
      const left = ((await $.store.get('claims')) ?? {}) as Record<string, unknown>
      await $.store.set('claims', Object.fromEntries(Object.entries(left).filter(([name]) => !names.includes(name))))
      await update($, told, old => Object.fromEntries([...Object.entries(old).filter(([name]) => !names.includes(name)), ...names.filter(name => failed.has(name)).map(name => [name, 'failed' as const])]))
      await redraw($)

      if (fresh.length > 0) {
        const words = fresh.slice(0, 3).map(one => `«${shortOf(one.name)}»`).join(', ')
        $.ui.toast(fresh.length === 1 ? `Новый скилл на полке: ${words}. Что он умеет: /arsenal` : `Новые скиллы на полке (${fresh.length}): ${words}${fresh.length > 3 ? '…' : ''}. Что они умеют: /arsenal`, { timeoutMs: 9_000 })
      }
    }
  } finally {
    isWriting = false
  }
}

let seen = ''
let watch: ReturnType<EngineInterface['clock']['every']> | undefined

// Sees what came and what went since the last look, notes of other sessions among it, and has the new skills explained.
// A run that nobody sees is left alone.
async function survey($: EngineInterface): Promise<void> {
  if ((await $.session.surfaces()).length === 0) {
    return
  }
  const names = skillsOf(await $.command.list()).map(one => one.name)
  const notes = Object.entries(await notesOf($)).map(([name, one]) => [name, one.of, one.isNew])
  const now = JSON.stringify([names, notes])

  if (now !== seen) {
    seen = now
    await redraw($)
  }
  await explain($)
}

// In the background, and never at the cost of what it was started from.
const look = ($: EngineInterface) => survey($).catch((error: unknown) => $.ui.log(String(error), { to: 'debug' }))

// A press on a skill shows its card where it was pressed, or puts it away; a new one is new no more.
async function pick($: EngineInterface, name: string, group: string): Promise<void> {
  const isSame = (await read($, picked)) === name && (await read($, place)) === group
  await update($, place, () => group)
  await update($, picked, () => (isSame ? '' : name))
  const notes = await notesOf($)
  const kept = Object.hasOwn(notes, name) ? notes[name] : undefined

  if (kept?.isNew === true) {
    await $.store.set('notes', { ...notes, [name]: { ...kept, isNew: false } })
  }
}

// 1 раз, 2 раза, 5 раз, 22 раза.
const timesOf = (count: number) => (count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? 'раза' : 'раз')

const PARTS: readonly (readonly [part: keyof Note, title: string])[] = [
  ['for', 'Для чего'],
  ['does', 'Что делает'],
  ['plus', 'В чём плюс'],
]

const MODES: readonly (readonly [name: Mode, title: string])[] = [
  ['rack', 'Стеллаж'],
  ['list', 'Списком'],
]

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'arsenal', description: 'Стеллаж твоих скиллов для Claude', argumentHint: '[поиск]' })
    watch?.cancel()
    watch = $.clock.every(WATCH_MS, () => look($))

    return next(e)
  })

  on('command.run', { command: 'arsenal' }, async ($, e) => {
    await update($, query, () => e.args.trim())
    const skills = skillsOf(await $.command.list())
    const opened = await $.ui.open({ id: PANE, title: TITLE })
    $.clock.after(0, () => look($))

    return {
      text: `Скиллов в арсенале: ${skills.length}.${opened.isPlaced ? '' : ` Стеллаж пока не видно: ${opened.reason}`}`,
      isTextDisplayOnly: true,
    }
  })

  // Counted however it came: typed, called by Claude, or given to a subagent. Only looked at.
  on('skill.prompt', async ($, e, next) => {
    const done = await next(e)

    try {
      await used($, e.skill)
    } catch (error) {
      $.ui.log(String(error), { to: 'debug' })
    }

    return done
  })

  // A press on the rack itself.
  on('ui.message', async ($, e, next) => {
    const { pick: name } = (e.data ?? {}) as { pick?: unknown }

    if (e.requestId === PANE && typeof name === 'string' && name !== '') {
      await pick($, name, e.element.startsWith(TOUCH) ? e.element.slice(TOUCH.length) : '')
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Input, Progress, Text } = $.ui.resolve(e)
    await read($, tick)
    const [asked, chosen, spot, words, uses, pins, notes, work] = [await read($, mode), await read($, picked), await read($, place), await read($, query), await usesOf($), await pinsOf($), await notesOf($), await read($, told)]
    const all = skillsOf(await $.command.list())
    const found = all.filter(one => matches(one, words, noteOf(one, notes)))
    const shown: Mode = e.surface === 'terminal' ? 'list' : asked
    const news = new Set(all.filter(skill => isFresh(skill, notes)).map(skill => skill.name))
    const standOf = (name: string): Stand => ({ uses: uses[name] ?? 0, isPinned: pins.includes(name), isPicked: name === chosen, isNew: news.has(name) })

    // The favorites stand first, and in their own place too.
    const groups: { group: string; title: string; skills: Skill[] }[] = []
    const favorites = found.filter(skill => pins.includes(skill.name))

    if (favorites.length > 0) {
      groups.push({ group: PINNED, title: 'Избранное', skills: favorites })
    }

    for (const skill of found) {
      const last = groups.find(entry => entry.group === skill.group)

      if (last === undefined) {
        groups.push({ group: skill.group, title: titleOf(skill.group), skills: [skill] })
      } else {
        last.skills.push(skill)
      }
    }

    const picture = (name: string, size: number) => {
      if (e.surface === 'terminal') {
        return null
      }
      const { Svg } = $.ui.resolve(e)

      return <Svg source={thing(name, size)} alt={shortOf(name)} width={size} height={size} />
    }

    // The card opens right where the skill was pressed: in the group it was, or in the first it stands in.
    const home = groups.find(({ group, skills }) => group === spot && skills.some(skill => skill.name === chosen)) ?? groups.find(({ skills }) => skills.some(skill => skill.name === chosen))
    const isOpen = (group: string, name: string) => home?.group === group && name === chosen

    const toldOf = (one: Skill) => {
      const note = noteOf(one, notes)

      if (note !== undefined) {
        return PARTS.map(([part, title]) => (
          <Box key={`part-${part}`} flexDirection="column">
            <Text size="footnote" weight="semibold" dimColor>{title}</Text>
            <Text>{note[part]}</Text>
          </Box>
        ))
      }

      if (one.about === '') {
        return <Text dimColor>Автор не оставил описания. Спроси у Claude, что делает этот скилл.</Text>
      }

      return (
        <Box key="plain" flexDirection="column" gap={1}>
          <Text dimColor maxLines={6}>{one.about}</Text>
          {work[one.name] === 'busy' ? (
            <Text>Пишу простое описание…</Text>
          ) : (
            <Box flexDirection="row">
              <Button
                key="explain"
                label="Объяснить простыми словами"
                onPress={() => {
                  failed.delete(one.name)
                  answers = 0

                  return explain($, one.name)
                }}
              />
            </Box>
          )}
        </Box>
      )
    }

    const cardOf = (one: Skill) => {
      const count = uses[one.name] ?? 0
      const level = levelOf(count)
      const next = nextOf(count)

      return (
        <Box key="card" flexDirection="column" gap={1} borderStyle="round" paddingX={1}>
          <Box flexDirection="row" gap={1} alignItems="center">
            {picture(one.name, 48)}
            <Box flexDirection="column" flexGrow={1} flexShrink={1}>
              <Text weight="bold">{shortOf(one.name)}</Text>
              <Text size="footnote" dimColor>{`${titleOf(one.group)} · ${LEVELS[level]}, уровень ${level} · применён ${count} ${timesOf(count)}`}</Text>
            </Box>
          </Box>
          {toldOf(one)}
          {next !== undefined && <Progress label={`До уровня ${level + 1}: ${count} из ${next}`} value={count} max={next} />}
          <Box flexDirection="row" gap={1}>
            <Button key="take" label="Вставить в чат" variant="primary" onPress={() => take($, one.name)} />
            <Button key="pin" label={pins.includes(one.name) ? 'Убрать из избранного' : 'В избранное'} onPress={() => togglePin($, one.name)} />
            <Button key="drop" plain dimColor label="×" onPress={() => update($, picked, () => '')} />
          </Box>
        </Box>
      )
    }

    const shelfOf = ({ group, skills }: { group: string; skills: Skill[] }) => {
      if (e.surface === 'terminal') {
        return null
      }
      const { width, height } = sizeOf(skills.length)

      if (e.surface === 'desktop') {
        const { Client, Svg } = $.ui.resolve(e)

        return (
          <Box key={`rack-${group}`} position="relative" alignSelf="flex-start">
            <Svg source={rack(skills, standOf)} alt={`Скиллы: ${skills.map(skill => shortOf(skill.name)).join(', ')}`} width={width} height={height} />
            <Box position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
              <Box width={`${TIMES * 100}%`} height={`${TIMES * 100}%`} flexShrink={0}>
                <Client
                  key={`${TOUCH}${group}`}
                  module="./touch.tsx"
                  props={{ names: skills.map(skill => skill.name), columns: COLUMNS, cell: CELL, row: ROW, edge: EDGE, wide: WIDE, tall: tallOf(skills.length), times: TIMES }}
                  width="100%"
                  height="100%"
                />
              </Box>
            </Box>
          </Box>
        )
      }
      const { Svg } = $.ui.resolve(e)

      return <Svg source={rack(skills, standOf)} alt={`Скиллы: ${skills.map(skill => shortOf(skill.name)).join(', ')}`} width={width} height={height} isInteractive />
    }

    const rows = ({ group, skills }: { group: string; skills: Skill[] }) =>
      skills.map(skill => {
        const about = noteOf(skill, notes)?.for ?? skill.about

        return (
          <Box key={`row-${group}-${skill.name}`} flexDirection="column" gap={1}>
            <Box flexDirection="row" gap={1} alignItems="center">
              {picture(skill.name, 32)}
              <Box flexDirection="column" flexGrow={1} flexShrink={1}>
                <Button key={`pick-${group}-${skill.name}`} plain label={`${news.has(skill.name) ? '✦ ' : ''}${pins.includes(skill.name) ? '★ ' : ''}${shortOf(skill.name)}`} onPress={() => pick($, skill.name, group)} />
                <Text size="footnote" dimColor maxLines={2}>{about === '' ? 'Без описания' : about}</Text>
              </Box>
              <Text size="footnote" dimColor>{'●'.repeat(levelOf(uses[skill.name] ?? 0))}</Text>
            </Box>
            {isOpen(group, skill.name) && cardOf(skill)}
          </Box>
        )
      })

    return (
      <Box flexDirection="column" gap={1} paddingX={1}>
        <Text mono weight="bold">{`▣ АРСЕНАЛ ${found.length}${words === '' ? '' : ` из ${all.length}`}`}</Text>
        <Input
          key="find"
          placeholder="Найти скилл"
          submitLabel="найти"
          value={words}
          onSubmit={text => void update($, query, () => text.trim())}
        />
        <Box flexDirection="row" gap={1}>
          {e.surface !== 'terminal' &&
            MODES.map(([name, title]) => (
              <Button key={`mode-${name}`} label={title} variant={name === shown ? 'primary' : 'secondary'} onPress={() => update($, mode, () => name)} />
            ))}
          {words !== '' && <Button key="clear" label="Показать все" onPress={() => update($, query, () => '')} />}
        </Box>
        {found.length === 0 && <Text dimColor>{all.length === 0 ? 'Скиллов пока нет' : 'Ничего не нашлось'}</Text>}
        {groups.map(entry => (
          <Box key={`group-${entry.group}`} flexDirection="column" gap={1}>
            <Text mono weight="semibold">{`${entry.title.toUpperCase()} · ${entry.skills.length}`}</Text>
            {shown === 'rack' ? shelfOf(entry) : rows(entry)}
            {shown === 'rack' && entry.skills.filter(skill => isOpen(entry.group, skill.name)).map(cardOf)}
          </Box>
        ))}
      </Box>
    )
  })
}
