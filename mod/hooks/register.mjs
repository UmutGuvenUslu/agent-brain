// A mod for Claude Code, put into ~/.claude/skills by "brain setup".
// There a hook can only answer a message by blocking it, which is drawn like an
// error. These commands show the same text as a normal line. The text still
// comes from the brain's own hook, so there is only one place that writes it.
// Runs inside Claude Code, without Node: everything outside goes through $.

const COMMANDS = {
  yardim: 'agent-brain: her özellik ve skill, kısaca (0 token)',
  harita: 'agent-brain: not haritasını tarayıcıda açar (0 token)',
  sync: 'agent-brain: notları başka bilgisayara taşır (0 token)',
  'brain-help': 'agent-brain: every feature and skill in short (0 tokens)',
  'brain-view': 'agent-brain: opens the map of your notes in the browser (0 tokens)',
}
const HOOK = /brain(?:\.mjs)?["']?\s+hook\s+claude\b/

/** The words of a command that setup wrote: 'single' or "double" quotes, no other shell features. */
export function words(command) {
  return (command.match(/(?:\\'|'[^']*'|"[^"]*"|[^\s'"])+/g) || []).map(w => w.replace(/\\'|'([^']*)'|"([^"]*)"/g, (all, a, b) => all === "\\'" ? "'" : a ?? b))
}

/** The hook command from the settings. It has full paths, which apps started from the dock need. */
async function hookCommand($) {
  const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? ''
  const dir = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? `${home}/.claude`
  try {
    const groups = JSON.parse(await $.fs.read(`${dir}/settings.json`)).hooks?.UserPromptSubmit ?? []
    return groups.flatMap(g => g.hooks ?? []).map(h => h.command ?? '').find(c => HOOK.test(c))
  } catch { return undefined }
}

async function ask($, prompt) {
  const command = await hookCommand($)
  if (!command) return 'agent-brain bağlı değil / is not connected. Terminal: `brain setup`'
  const cwd = await $.session.cwd()
  const stdin = JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: await $.session.id(), cwd, prompt })
  try {
    const { stdout, stderr } = await $.process.run(words(command), { cwd, stdin, timeoutMs: 10_000 })
    const text = stdout.trim() && JSON.parse(stdout).reason
    return text || `agent-brain cevap vermedi / gave no answer. ${stderr.trim().slice(0, 300)}`.trim()
  } catch (e) {
    return `agent-brain çalıştırılamadı / could not run: ${e?.message ?? e}`
  }
}

// The person sees the text; it goes into no request, now or later.
const show = text => ({ text, isTextDisplayOnly: true })

export const register = on => {
  on('session.start', async ($, e, next) => {
    // setup also leaves files for some of these, and then the name is refused. The
    // hooks below answer them all the same, so one refusal must not stop the others.
    for (const [name, description] of Object.entries(COMMANDS)) {
      try { await $.command.register({ name, description, ...(name === 'sync' ? { argumentHint: '[get KOD]' } : {}) }) } catch {}
    }
    return next(e)
  })
  for (const name of ['yardim', 'harita', 'brain-help', 'brain-view']) on('command.run', { command: name }, async $ => show(await ask($, `/${name}`)))
  on('command.run', { command: 'sync' }, async ($, e) => {
    const args = e.args.trim()
    if (args && !/^(?:get|al|import)(?:\s|$)/i.test(args)) return show('`/sync`: notları koda çevirir / turns the notes into a code. `/sync get KOD`: gelen kodu birleştirir / merges a code.')
    return show(await ask($, `/sync ${args}`.trim()))
  })
}
