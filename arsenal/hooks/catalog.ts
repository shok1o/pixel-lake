import type { Item } from './art'

export type Skill = { name: string; about: string; group: string }

/** A command as the engine lists it: what is read of it here. */
export type Listed = { name: string; description: string; source: string; plugin?: string }

// Of what ships with Claude Code, the skills: the rest are the app's own commands.
const BUILT_IN = new Set([
  'artifact-capabilities',
  'artifact-design',
  'artifact-diagramming',
  'batch',
  'claude-api',
  'claude-approvals',
  'code-review',
  'dataviz',
  'debug',
  'deep-research',
  'design',
  'design-sync',
  'fewer-permission-prompts',
  'init',
  'keybindings-help',
  'loop',
  'plugin-authoring',
  'run',
  'run-skill-generator',
  'schedule',
  'security-review',
  'ship',
  'simplify',
  'skill-doctor',
  'steward',
  'update-config',
  'verify',
  'workflow-authoring',
])

// The skills of the person's claude.ai account come under one plugin's name, Anthropic's own and the person's alike. These are Anthropic's.
const ACCOUNT = 'anthropic-skills'
const ANTHROPIC = new Set([
  'built-in-browser',
  'chrome-browser',
  'computer-use',
  'consolidate-memory',
  'deep-research',
  'docs',
  'docx',
  'explain-usage',
  'google-workspace',
  'import-memory',
  'morning',
  'pdf',
  'pptx',
  'setup-claude',
  'setup-cowork',
  'skill-creator',
  'xlsx',
])

export const MINE = 'mine'
export const SHIPPED = 'shipped'

const TITLES: Record<string, string> = {
  [MINE]: 'Мои',
  [SHIPPED]: 'Встроенные',
  engineering: 'Инженерия',
  design: 'Дизайн',
  'anthropic-skills': 'От Anthropic',
}

export const titleOf = (group: string) => TITLES[group] ?? group

/** A skill's own name, without its plugin's. */
export const shortOf = (name: string) => name.slice(name.lastIndexOf(':') + 1)

// A plugin's skill is told with its plugin's name; with none, it is a command of a plugin.
function groupOf(name: string): string | undefined {
  const colon = name.indexOf(':')
  const plugin = name.slice(0, Math.max(0, colon))

  return colon < 1 ? undefined : plugin === ACCOUNT && !ANTHROPIC.has(shortOf(name)) ? MINE : plugin
}

/** The skills among the commands, the person's own first and the app's last. */
export function skillsOf(commands: readonly Listed[]): Skill[] {
  const all = new Map<string, Skill>()

  for (const { name, description, source } of commands) {
    const group = source === 'user' ? MINE : source === 'plugin' ? groupOf(name) : source === 'builtin' && BUILT_IN.has(name) ? SHIPPED : undefined

    if (group !== undefined && !all.has(name)) {
      all.set(name, { name, about: description, group })
    }
  }
  const rank = (group: string) => (group === MINE ? 0 : group === SHIPPED ? 2 : 1)

  return [...all.values()].sort((a, b) => rank(a.group) - rank(b.group) || a.group.localeCompare(b.group) || shortOf(a.name).localeCompare(shortOf(b.name)))
}

const KNOWN: Record<string, Item> = {
  'adopt-c-bounds-safety': 'padlock',
  'app-intents-specialist': 'bolt',
  'app-intents-whats-new-27': 'spark',
  'app-resizability': 'window',
  'audit-xcode-security-settings': 'shield',
  'building-document-based-swiftui-applications': 'papers',
  'device-interaction': 'phone',
  'modernize-tests': 'flask',
  'swiftui-specialist': 'bird',
  'swiftui-whats-new-27': 'newbird',
  xctrace: 'stopwatch',
  architecture: 'temple',
  'code-review': 'magnifier',
  debug: 'beetle',
  'deploy-checklist': 'rocket',
  documentation: 'book',
  'incident-response': 'bell',
  standup: 'bubble',
  'system-design': 'gears',
  'tech-debt': 'coins',
  'testing-strategy': 'flask',
  'accessibility-review': 'eye',
  'design-critique': 'palette',
  'design-handoff': 'ruler',
  'design-system': 'blocks',
  'research-synthesis': 'bulb',
  'user-research': 'people',
  'ux-copy': 'quill',
  'built-in-browser': 'compass',
  'chrome-browser': 'globe',
  'computer-use': 'monitor',
  'consolidate-memory': 'brain',
  'deep-research': 'telescope',
  docs: 'scroll',
  docx: 'doc',
  'explain-usage': 'chart',
  'google-workspace': 'folder',
  'import-memory': 'box',
  morning: 'sunrise',
  pdf: 'docred',
  pptx: 'slides',
  'setup-claude': 'wrench',
  'skill-creator': 'anvil',
  xlsx: 'grid',
  'artifact-capabilities': 'plug',
  'artifact-design': 'brush',
  'artifact-diagramming': 'network',
  batch: 'papers',
  'claude-api': 'spark',
  'claude-approvals': 'stamp',
  dataviz: 'chart',
  design: 'palette',
  'design-sync': 'loop',
  'fewer-permission-prompts': 'key',
  init: 'sprout',
  'keybindings-help': 'keyboard',
  loop: 'loop',
  'plugin-authoring': 'puzzle',
  run: 'play',
  'run-skill-generator': 'anvil',
  schedule: 'calendar',
  'security-review': 'shield',
  ship: 'boat',
  simplify: 'broom',
  'skill-doctor': 'medkit',
  steward: 'lantern',
  'update-config': 'gears',
  verify: 'check',
  'workflow-authoring': 'network',
}

// For a skill not known: what its name says it is about, the first that fits.
const HINTS: readonly (readonly [test: RegExp, item: Item])[] = [
  [/whats?-?new|release-notes/, 'spark'],
  [/test|qa\b/, 'flask'],
  [/secur|safety|auth|privacy|guard/, 'shield'],
  [/debug|bug|fix|crash/, 'beetle'],
  [/perf|profil|trace|bench|speed/, 'stopwatch'],
  [/swift|ios|mac|apple|xcode/, 'bird'],
  [/android|phone|device|mobile/, 'phone'],
  [/deploy|ship|launch|publish/, 'rocket'],
  [/xlsx|excel|sheet|csv|table/, 'grid'],
  [/pptx|slide|deck|present/, 'slides'],
  [/pdf/, 'docred'],
  [/docx|word|letter/, 'doc'],
  [/chart|data|viz|metric|analytic|usage|stat/, 'chart'],
  [/review|audit|critique|check|lint/, 'magnifier'],
  [/write|copy|text|blog|edit|translat/, 'quill'],
  [/doc|guide|manual|wiki|readme/, 'book'],
  [/design|theme|style|color|palette|brand/, 'palette'],
  [/image|photo|draw|art|logo|icon/, 'brush'],
  [/search|research|explor|find/, 'telescope'],
  [/browser|web|chrome|http|site/, 'globe'],
  [/memory|learn|remember/, 'brain'],
  [/schedul|calendar|plan|daily|week/, 'calendar'],
  [/loop|sync|refresh|migrat/, 'loop'],
  [/key|secret|token|permission/, 'key'],
  [/config|setting|setup|install/, 'wrench'],
  [/git|commit|branch|merge|flow|pipeline/, 'network'],
  [/law|legal|contract|policy|approv/, 'stamp'],
  [/money|budget|finance|price|invoice/, 'coins'],
  [/team|people|user|customer|hr\b/, 'people'],
  [/chat|message|mail|slack|talk|standup/, 'bubble'],
  [/alert|incident|monitor|notif/, 'bell'],
  [/plugin|extension|mod\b/, 'puzzle'],
  [/api|connect|integrat|mcp/, 'plug'],
  [/clean|simpl|tidy|refactor/, 'broom'],
  [/build|make|create|generat/, 'anvil'],
  [/idea|brainstorm|think/, 'bulb'],
  [/file|folder|drive|storage/, 'folder'],
  [/access|vision|see/, 'eye'],
]

const GEMS: readonly Item[] = ['gem0', 'gem1', 'gem2', 'gem3', 'gem4', 'gem5']

/** What stands on the shelf for a skill: the same thing each time. */
export function itemOf(name: string): Item {
  const short = shortOf(name).toLowerCase()

  if (Object.hasOwn(KNOWN, short)) {
    return KNOWN[short] ?? 'scroll'
  }
  const hint = HINTS.find(([test]) => test.test(short))

  if (hint !== undefined) {
    return hint[1]
  }
  let sum = 0

  for (const letter of short) {
    sum = (sum * 31 + letter.charCodeAt(0)) % 9973
  }

  return GEMS[sum % GEMS.length] ?? 'gem0'
}

/** How well a skill is known, from how often it was used: 0 to 5. */
export const levelOf = (uses: number) => (uses < 1 ? 0 : uses < 3 ? 1 : uses < 8 ? 2 : uses < 20 ? 3 : uses < 50 ? 4 : 5)

const NEXT = [1, 3, 8, 20, 50]

/** How many uses the next level takes, or nothing at the last. */
export const nextOf = (uses: number) => NEXT[levelOf(uses)]

export const LEVELS = ['новый', 'ученик', 'подмастерье', 'мастер', 'знаток', 'легенда'] as const
