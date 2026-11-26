import type { EngineInterface, Register } from 'claude-code'

import { dangerOf } from './danger'

const YES = 'Разрешить один раз'
const NO = 'Не разрешать'
const SHOWN = 700

const isOn = async ($: EngineInterface) => (await $.store.get('off')) !== true

// Asks the person; anything but a plain yes, a closed dialog and nobody to ask included, is a no.
async function allowed($: EngineInterface, what: string, text: string): Promise<boolean> {
  const shown = text.length > SHOWN ? `${text.slice(0, SHOWN)}… (ещё ${text.length - SHOWN} знаков)` : text

  try {
    return (await $.ui.ask(`Защита: ${what}. Claude хочет выполнить:\n\n${shown}\n\nРазрешить?`, { options: [NO, YES], header: 'Защита' })) === YES
  } catch {
    return false
  }
}

const refusal = (what: string) =>
  `Защита пользователя остановила это (${what}): разрешения не было. Не пробуй другим способом; объясни, зачем это нужно, и спроси.`

const FAILED = 'Защита пользователя не смогла проверить это действие, поэтому оно остановлено.'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'guard',
      description: 'Защита от опасных команд: вкл, выкл или проверить',
      argumentHint: '[вкл|выкл]',
    })

    return next(e)
  })

  on('command.run', { command: 'guard' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()

    if (['вкл', 'включить', 'on'].includes(word)) {
      await $.store.delete('off')
    } else if (['выкл', 'выключить', 'off'].includes(word)) {
      await $.store.set('off', true)
    } else if (word !== '') {
      return { text: `Не знаю «${word}». Есть: /guard вкл, /guard выкл`, isTextDisplayOnly: true }
    }

    return {
      text: (await isOn($)) ? 'Защита включена: перед опасной командой я спрошу.' : 'Защита выключена. Включить: /guard вкл',
      isTextDisplayOnly: true,
    }
  })

  on('tool.call', { tool: ['Bash', 'Monitor'] }, async ($, e, next) => {
    const command = e.command ?? ''
    const what = dangerOf(command)

    if (what === undefined || !(await isOn($)) || (await allowed($, what, command))) {
      return next(e)
    }

    return { deny: refusal(what) }
  }).catch(($, e, next) => (next.called ? next(e) : { deny: FAILED }))

  // The guard's own files are changed only with the person's word.
  on('tool.call', { tool: ['Edit', 'Write'] }, async ($, e, next) => {
    const what = 'изменение самой защиты'

    if (!/\/\.claude\/(?:[^/]+\/)*guard\/(?:[^/]+\/)?(?:hooks|\.claude-plugin)\//.test(e.file_path) || !(await isOn($)) || (await allowed($, what, e.file_path))) {
      return next(e)
    }

    return { deny: refusal(what) }
  }).catch(($, e, next) => (next.called ? next(e) : { deny: FAILED }))
}
