// What a shell command would do that cannot be taken back, in the words the person reads.
// A belt, not a wall: it reads the text of a command, and a command can hide what it does.

// Where a command may begin: the line's start, after a separator, or after a word that runs the next.
const HEAD = String.raw`(?:^|[;&|({\n\x60]|\$\(|\b(?:sudo|xargs(?:\s+(?:-\S+|\d+|\{\}))*|exec|env|command|nohup|time|then|do|else|-exec|-execdir)\s)\s*(?:\w+=\S*\s+)*\\?(?:/(?:usr/)?(?:local/)?s?bin/)?`
const at = (rest: string, flags = '') => new RegExp(HEAD + rest, flags)

const RULES: readonly (readonly [what: string, test: RegExp])[] = [
  ['удаление файлов', at(String.raw`(?:rm|rmdir|unlink|shred|srm)(?:\s|$)`)],
  ['удаление файлов', /\bfind\b[^;|\n]*\s-delete\b/],
  ['удаление файлов', /\b(?:shutil\.rmtree|os\.(?:remove|unlink|rmdir)|fs(?:\.promises)?\.(?:rm|unlink|rmdir)(?:Sync)?)\s*\(/],
  ['удаление файлов', /\brsync\b[^;|\n]*\s--(?:delete|remove-source-files)/],
  ['потеря изменений в git', at(String.raw`git\b[^;|\n]*\s(?:reset\b[^;|\n]*--hard|clean\b[^;|\n]*\s-\w*[fdx]|stash\s+(?:drop|clear)|filter-branch|filter-repo|checkout\b[^;|\n]*\s(?:--|\.)(?:\s|$)|checkout\s+-f)`)],
  ['потеря изменений в git', at(String.raw`git\b[^;|\n]*\srestore\b(?![^;|\n]*--staged)`)],
  ['удаление ветки', at(String.raw`git\b[^;|\n]*\s(?:branch\b[^;|\n]*\s(?:-\w*D|--delete)|push\b[^;|\n]*\s(?:--delete|-d|:\S))`)],
  ['перезапись истории на сервере', at(String.raw`git\b[^;|\n]*\spush\b[^;|\n]*\s(?:-\w*f\b|--force|--mirror|\+\S)`)],
  ['команда от администратора', at(String.raw`(?:sudo|doas)\s`)],
  ['команда от администратора', /with administrator privileges/],
  ['запись на диск напрямую', at(String.raw`(?:dd\b[^;|\n]*\bof=|mkfs|newfs|diskutil\s+(?:\w+\s+)?(?:erase|delete|partition|reformat)\w*)`)],
  ['смена прав на целую папку', at(String.raw`(?:chmod|chown|chgrp)\b[^;|\n]*\s(?:-\w*R|--recursive)`)],
  ['запуск скрипта прямо из интернета', /\b(?:curl|wget)\b[^;\n]*\|\s*(?:sudo\s+)?(?:\S*\/)?(?:ba|z|da)?sh\b/],
  ['запуск скрипта прямо из интернета', /\b(?:ba|z)?sh\s+(?:-c\s+["']?\$\(|<\()\s*(?:curl|wget)\b/],
  ['выключение компьютера', at(String.raw`(?:shutdown|reboot|halt)\b`)],
  ['удаление данных из базы', /\b(?:drop\s+(?:table|database|schema)|truncate\s+table)\b/i],
  ['удаление данных из базы', /\bdelete\s+from\s+\S+\s*(?:;|"|'|$)/i],
  ['удаление настроек или задач системы', at(String.raw`(?:defaults\s+delete|crontab\s+-r|launchctl\s+(?:unload|bootout|remove)|security\s+delete)`)],
  ['удаление в сервисе', at(String.raw`(?:gh\s+(?:repo|release|issue|secret|run)\s+delete|docker\s+(?:system|volume|image|container)\s+(?:prune|rm)|brew\s+(?:uninstall|remove)|kubectl\s+delete|terraform\s+destroy)`)],
  ['публикация пакета', at(String.raw`(?:npm|yarn|pnpm|cargo)\s+publish\b`)],
  ['изменение самой защиты', /\/guard\b|\bplugin\s+(?:uninstall|disable|remove)\b|\.claude\/my-mods\/guard/],
]

const TEMP = /^\/private\/tmp\/claude-\d+\//

// A plain `rm` whose every target is in Claude's own temporary folder is let by.
function onlyTemp(command: string): boolean {
  const names = new Map<string, string>()

  for (const [, name, value] of command.matchAll(/(?:^|[;\n&])\s*(\w+)=["']?([^"'\s;$`]+)["']?/g)) {
    // A name set twice, or by anything but plain text, is not followed.
    names.set(name ?? '', names.has(name ?? '') ? '' : (value ?? ''))
  }
  const calls = [...command.matchAll(at(String.raw`(?:rm|rmdir|unlink)\s([^;&|)\n]*)`, 'g'))]

  return (
    calls.length > 0 &&
    !/\b(?:find|xargs|exec|eval|python3?|node|perl|ruby)\b|[`]|\$\(/.test(command) &&
    calls.every(([, args = '']) => {
      const targets = args
        .split(/\s+/)
        .map(one => one.replace(/["']/g, '').replace(/\$\{?(\w+)\}?/g, (_, name: string) => names.get(name) ?? ''))
        .filter(one => one !== '' && !one.startsWith('-') && !/^\d?>/.test(one) && one !== '/dev/null')

      return targets.length > 0 && targets.every(one => TEMP.test(one) && !one.includes('..'))
    })
  )
}

/** What is dangerous about a command, in a few words, or nothing. */
export function dangerOf(command: string): string | undefined {
  const text = command.replace(/\\\n/g, ' ')
  const found = [...new Set(RULES.filter(([, test]) => test.test(text)).map(([what]) => what))]

  if (found.length === 1 && found[0] === 'удаление файлов' && onlyTemp(text)) {
    return undefined
  }

  return found.length === 0 ? undefined : found.join(', ')
}
