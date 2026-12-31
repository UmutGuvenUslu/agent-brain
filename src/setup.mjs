// Connects installed agents, so that not even the first message is needed.
// Shows every change first, keeps what is already there, and can undo itself.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline/promises'
import { ENTRY, selfName } from './cli.mjs'
import { COMMANDS } from './guide.mjs'
import { fold } from './text.mjs'
import { read, write } from './store.mjs'

const CALLS = ['find', 'get', 'suggest', 'skill', 'add', 'edit', 'now', 'rm', 'restore'] // may run without a question
const OPEN = '<!-- agent-brain -->'
const CLOSE = '<!-- /agent-brain -->'
const win = process.platform === 'win32'

/** A path to node that survives updates: /opt/homebrew/bin/node, not .../26.1.0/bin/node */
export function nodePath(env) {
  for (const dir of (env.PATH || '').split(path.delimiter)) {
    try { if (dir && fs.realpathSync(path.join(dir, 'node')) === fs.realpathSync(process.execPath)) return path.join(dir, 'node') } catch {}
  }
  return process.execPath
}

const quote = s => /^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`

/** Apps started from the dock have a short PATH, so hooks use full paths. */
function hookCommand(agent, env) {
  const name = selfName(env)
  const say = name === 'brain' ? ' brain' : ''
  // node.exe is on the PATH on Windows; forward slashes work in cmd, PowerShell and Git Bash
  if (win) return `node "${ENTRY.replace(/\\/g, '/')}" hook ${agent}${say}`
  return `${quote(nodePath(env))} ${quote(ENTRY)} hook ${agent}${say}`
}

/** As Antigravity compares paths: on Windows without the drive and with forward slashes. */
export const rulePath = p => win ? p.replace(/^[a-z]:/i, '').replace(/\\/g, '/') : p

const ours = h => /brain(?:\.mjs)?["']?\s+hook\s/.test(h?.command || '')

/** Change a JSON file without losing anything else in it. */
function json(file, fn) {
  const src = read(file)
  let data
  try { data = src.trim() ? JSON.parse(src) : {} } catch { return { file, skip: 'not plain JSON (comments?), so it was left alone' } }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { file, skip: 'unexpected content, so it was left alone' }
  const before = JSON.stringify(data)
  fn(data)
  if (JSON.stringify(data) === before) return { file, same: true }
  return { file, next: JSON.stringify(data, null, 2) + '\n' }
}

/** After an undo the file should look like it did before we came. */
function original(change) {
  const old = read(`${change.file}.before-brain`)
  if (!old) return /^\{\s*(?:"version": 1\s*)?\}\s*$/.test(change.next) ? { ...change, next: '' } : change // we created it
  const same = (a, b) => { try { return JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b)) } catch { return a.trim() === b.trim() } }
  return same(old, change.next) ? { ...change, next: old, tidy: true } : change
}

/** hooks.Event = [{ matcher, hooks: [...] }] as in Claude Code, Codex and Gemini. */
function groups(data, event, group, undo) {
  const hooks = data.hooks ||= {}
  const kept = (hooks[event] || []).map(g => ({ ...g, hooks: (g.hooks || []).filter(h => !ours(h)) })).filter(g => g.hooks.length)
  if (!undo) kept.push(group)
  if (kept.length) hooks[event] = kept; else delete hooks[event]
  if (!Object.keys(hooks).length) delete data.hooks
}

/** permissions.allow = [...], which Claude Code and Antigravity share. */
function allow(data, rules, undo) {
  const list = (data.permissions?.allow || []).filter(r => !rules.includes(r))
  if (!undo) list.push(...rules)
  if (list.length) (data.permissions ||= {}).allow = list
  else if (data.permissions) { delete data.permissions.allow; if (!Object.keys(data.permissions).length) delete data.permissions }
}

/**
 * One more folder that commands in the Codex sandbox may write to. There is no
 * TOML parser here, so only the plain spellings are touched.
 */
function writable(file, dir, undo) {
  const src = read(file)
  const item = JSON.stringify(dir)
  const line = `writable_roots = [${item}]\n`
  const table = `\n# agent-brain: notes are kept outside the project folder\n[sandbox_workspace_write]\n${line}`
  const done = next => next === src ? { file, same: true } : { file, next }
  if (undo) {
    const i = src.indexOf(table)
    const rest = src.slice(i + table.length)
    if (i >= 0 && /^\s*(?:\[|$)/.test(rest)) return done(src.slice(0, i) + rest)
    return done(src.replace(line, '').replace(`${item}, `, '').replace(`, ${item}`, ''))
  }
  if (src.includes(item)) return { file, same: true }
  const head = /^[ \t]*\[sandbox_workspace_write\][^\n]*\n/m.exec(src)
  if (!head) {
    // Permission profiles replace this table and must not be mixed with it.
    if (/^[ \t]*default_permissions[ \t]*=/m.test(src)) return { file, same: true }
    if (src.includes('sandbox_workspace_write')) return { file, skip: `written in an unusual way. Add ${item} to writable_roots by hand` }
    return done(src + (src && !src.endsWith('\n') ? '\n' : '') + table)
  }
  const from = head.index + head[0].length
  const size = src.slice(from).search(/^[ \t]*\[/m)
  const body = size < 0 ? src.slice(from) : src.slice(from, from + size)
  const list = /^[ \t]*writable_roots[ \t]*=[ \t]*\[/m.exec(body)
  const at = from + (list ? list.index + list[0].length : 0)
  return done(src.slice(0, at) + (list ? `${item}, ` : line) + src.slice(at))
}

function block(file, text, undo) {
  const src = read(file)
  const re = new RegExp(`\\n*${OPEN}[\\s\\S]*?${CLOSE}\\n*`)
  const rest = src.replace(re, m => src.startsWith(m) || src.endsWith(m) ? '\n' : '\n\n').replace(/^\n+/, '')
  const next = undo ? rest : `${rest.trimEnd()}${rest.trim() ? '\n\n' : ''}${OPEN}\n${text}\n${CLOSE}\n`
  return next === src || (undo && !re.test(src)) ? { file, same: true } : { file, next: next.trim() ? next : '' }
}

/** A file that is entirely ours, also in an older version. One with the same name that is not stays as it is. */
function own(file, text, undo) {
  const old = fs.existsSync(file) ? read(file) : null
  const mine = /The agent-brain hook did not run|^# agent-brain: /m.test(old || '')
  if (undo) return mine ? { file, next: '' } : { file, same: true }
  return old === text ? { file, same: true } : old === null || mine ? { file, next: text } : { file, skip: 'yours, so it was left alone' }
}

/**
 * The mod for Claude Code. In ~/.claude/skills it loads in every session, from
 * version 2.1.287 on; older ones ignore it and show the answer of the hook.
 */
const MOD = path.join(path.dirname(path.dirname(ENTRY)), 'mod')
const MOD_FILES = ['.claude-plugin/plugin.json', 'hooks/hooks.json', 'hooks/register.mjs']
function mod(dir, undo) {
  let name = ''
  try { name = JSON.parse(read(path.join(dir, MOD_FILES[0]))).name } catch {}
  const mine = name === 'agent-brain'
  // Claude Code writes files of its own into the folder, so undo takes the whole folder.
  if (undo) return [mine ? { file: dir, next: '', folder: true } : { file: dir, same: true }]
  if (!mine && fs.existsSync(dir)) return [{ file: dir, skip: 'yours, so it was left alone' }]
  return MOD_FILES.map(f => {
    const file = path.join(dir, ...f.split('/'))
    const next = read(path.join(MOD, ...f.split('/')))
    return read(file) === next ? { file, same: true } : { file, next, ours: true }
  })
}

/** /yardim and /brain-help. Hidden from the model, so they cost nothing in other messages. */
const commands = (dir, ending, text, undo) => Object.entries(COMMANDS).map(([name, c]) => own(path.join(dir, name + ending), text(name, c), undo))
const head = (...fields) => `---\n${fields.join('\n')}\n---\n`

const AGENTS = {
  claude: {
    label: 'Claude Code', dir: '.claude', what: 'hooks: load memory at start, recall on each message; a mod for /yardim /harita /sync; allow brain commands',
    plan: ({ at, env, undo, cmd }) => [json(at('.claude', 'settings.json'), d => {
      const command = hookCommand('claude', env)
      // On resume the earlier text is still in the conversation, so do not pay twice.
      groups(d, 'SessionStart', { matcher: 'startup|clear|compact', hooks: [{ type: 'command', command, timeout: 10 }] }, undo)
      groups(d, 'UserPromptSubmit', { hooks: [{ type: 'command', command, timeout: 10 }] }, undo)
      allow(d, [`Bash(${cmd})`, ...CALLS.map(v => `Bash(${cmd} ${v} *)`)], undo)
    }), ...commands(at('.claude', 'commands'), '.md', (_, c) => `${head(`description: ${JSON.stringify(c.about)}`, 'disable-model-invocation: true')}\n${c.body}\n`, undo), ...mod(at('.claude', 'skills', 'agent-brain'), undo)],
  },
  codex: {
    label: 'Codex (CLI, IDE and ChatGPT desktop)', dir: '.codex', what: 'hooks as above, $yardim; let brain commands save although Codex runs in a sandbox',
    after: 'Codex asks once to trust the new hooks: open /hooks (or the hook notice) and accept them. For the guide type $yardim there; its terminal does not know /yardim.',
    plan: ({ at, env, undo, cmd, home }) => {
      const base = env.CODEX_HOME || at('.codex')
      const command = hookCommand('codex', env)
      const words = cmd.startsWith('node ') ? ['node', cmd.slice(5).replace(/^"|"$/g, '')] : [cmd]
      const rule = `# agent-brain: saving a note writes to a folder outside the project\nprefix_rule(pattern = [${words.map(w => JSON.stringify(w)).join(', ')}, ${JSON.stringify(CALLS)}], decision = "allow")\n`
      const rules = path.join(base, 'rules', 'agent-brain.rules')
      return [
        json(path.join(base, 'hooks.json'), d => {
          groups(d, 'SessionStart', { matcher: 'startup|clear|compact', hooks: [{ type: 'command', command, timeout: 10 }] }, undo)
          groups(d, 'UserPromptSubmit', { hooks: [{ type: 'command', command, timeout: 10 }] }, undo)
        }),
        // The rule covers "brain add" alone, the folder also "npm test && brain add".
        undo ? (fs.existsSync(rules) ? { file: rules, next: '' } : { file: rules, same: true }) : read(rules) === rule ? { file: rules, same: true } : { file: rules, next: rule },
        writable(path.join(base, 'config.toml'), home, undo),
        // Skills are how Codex learns new commands. Not under ~/.agents, where other agents would pay for them.
        ...commands(path.join(base, 'skills'), '/SKILL.md', (name, c) => `${head(`name: ${name}`, `description: ${JSON.stringify(c.about)}`)}\n${c.body}\n`, undo),
        ...commands(path.join(base, 'skills'), '/agents/openai.yaml', () => '# agent-brain: keeps the name out of the model\'s context\npolicy:\n  allow_implicit_invocation: false\n', undo),
      ]
    },
  },
  antigravity: {
    label: 'Google Antigravity (app, IDE and CLI)', dir: '.gemini/antigravity', alt: ['.gemini/antigravity-ide', '.gemini/antigravity-cli', '.gemini/config'], what: 'hooks: load memory at start, recall on each message, /yardim',
    after: ({ home }) => `Antigravity app: its sandbox hides every folder outside the project. Under Settings > Permissions > File access rules allow writing to ${home}`,
    plan: ({ at, env, undo, home }) => [
      json(at('.gemini', 'config', 'hooks.json'), d => {
        const h = { type: 'command', command: hookCommand('antigravity', env), timeout: 10 }
        if (undo) delete d['agent-brain']; else d['agent-brain'] = { SessionStart: [h], PreInvocation: [h] }
      }),
      // The command line tool keeps the same permission in a file.
      ...(['.gemini/antigravity-cli', '.gemini/bin/agy', '.gemini/bin/agy.exe'].some(p => fs.existsSync(at(...p.split('/'))))
        ? [json(at('.gemini', 'antigravity-cli', 'settings.json'), d => allow(d, [`write_file(${rulePath(home)})`], undo))] : []),
    ],
  },
  gemini: {
    label: 'Gemini CLI', file: '.gemini/settings.json', what: 'hooks: load memory at start, recall on each message, /yardim',
    plan: ({ at, env, undo }) => [json(at('.gemini', 'settings.json'), d => {
      const h = { name: 'agent-brain', type: 'command', command: hookCommand('gemini', env), timeout: 10000 }
      groups(d, 'SessionStart', { hooks: [h] }, undo)
      groups(d, 'BeforeAgent', { hooks: [h] }, undo)
    }), ...commands(at('.gemini', 'commands'), '.toml', (name, c) => `description = ${JSON.stringify(c.about)}\nprompt = ${JSON.stringify(`${c.body}\n/${name}`)}\n`, undo)],
  },
  cursor: {
    label: 'Cursor', dir: '.cursor', what: 'hooks: load memory at start, /yardim',
    plan: ({ at, env, undo }) => [json(at('.cursor', 'hooks.json'), d => {
      for (const event of ['sessionStart', 'beforeSubmitPrompt']) {
        const list = (d.hooks?.[event] || []).filter(h => !ours(h))
        if (!undo) list.push({ command: hookCommand('cursor', env) })
        if (list.length) (d.hooks ||= {})[event] = list; else if (d.hooks) delete d.hooks[event]
      }
      if (d.hooks && !Object.keys(d.hooks).length) delete d.hooks
      if (!undo) d.version ??= 1
    })],
  },
  copilot: {
    label: 'GitHub Copilot CLI', dir: '.copilot', what: 'one line in the global instructions',
    plan: ({ at, undo, cmd }) => [block(at('.copilot', 'copilot-instructions.md'), pointer(cmd), undo)],
  },
  opencode: {
    label: 'OpenCode', dir: '.config/opencode', what: 'one line in the global instructions',
    plan: ({ at, undo, cmd }) => [block(at('.config', 'opencode', 'AGENTS.md'), pointer(cmd), undo)],
  },
}

const MESSAGE = 'Run `brain` in the terminal.' // plain "Run brain." is not understood by every agent

const pointer = cmd => `Run \`${cmd}\` once before the first task in a project and follow it: it is the memory of that project.`

export async function setup({ args, ctx, home, fail }) {
  const user = ctx.userHome || os.homedir()
  const at = (...p) => path.join(user, ...p)
  const flag = (...f) => { const i = args.findIndex(a => f.includes(a)); if (i >= 0) args.splice(i, 1); return i >= 0 }
  const undo = flag('--undo', '--remove')
  let yes = flag('--yes', '-y')
  const has = a => [a.file || a.dir, ...(a.alt || [])].some(p => fs.existsSync(at(...p.split('/'))))
  const wanted = args.map(a => fold(a))
  for (const w of wanted) if (!AGENTS[w]) fail(`unknown agent "${w}". Known: ${Object.keys(AGENTS).join(' ')}. Any other agent, send it: ${MESSAGE}`)
  const chosen = wanted.length ? wanted : Object.keys(AGENTS).filter(k => has(AGENTS[k]))
  if (!chosen.length) return `No known agent found on this computer. That is fine: any agent with a terminal connects when you send it: ${MESSAGE}`

  const cmd = selfName(ctx.env)
  const out = []
  const todo = []
  const notes = []
  for (const k of chosen) {
    const a = AGENTS[k]
    const changes = a.plan({ at, env: ctx.env, undo, cmd, home }).map(c => undo && c.next ? original(c) : c)
    const open = changes.filter(c => c.next !== undefined)
    for (const c of changes.filter(c => c.skip)) out.push(`! ${a.label}: ${c.file} is ${c.skip}`)
    if (!open.length) { if (!changes.some(c => c.skip)) out.push(`= ${a.label}: ${undo ? 'nothing to undo' : 'already connected'}`); continue }
    out.push(`${undo ? '-' : '+'} ${a.label}${undo ? '' : `: ${a.what}`}`, ...open.map(c => `    ${c.next === '' ? 'remove' : fs.existsSync(c.file) ? 'change' : 'create'} ${c.file}`))
    todo.push(...open)
    if (a.after && !undo) notes.push(typeof a.after === 'function' ? a.after({ home }) : a.after)
  }
  if (!todo.length) return out.join('\n')

  if (!yes && (ctx.tty ?? (process.stdin.isTTY && process.stdout.isTTY))) {
    process.stdout.write(out.join('\n') + '\n')
    out.length = 0
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    yes = /^(?:y|yes|e|evet)$/i.test((await rl.question(undo ? 'Undo this? [y/N] ' : 'Apply? Everything else in these files stays as it is. [y/N] ')).trim())
    rl.close()
    if (!yes) return 'Nothing was changed.'
  }
  if (!yes) return [...out, `Nothing was changed yet. Apply: brain setup ${[...wanted, undo ? '--undo' : '', '--yes'].filter(Boolean).join(' ')}`].join('\n')

  if (!undo) fs.mkdirSync(home, { recursive: true, mode: 0o700 }) // hooks remember here what a session has seen
  for (const c of todo) {
    if (c.folder) { fs.rmSync(c.file, { recursive: true, force: true }); continue }
    if (c.next === '') {
      fs.rmSync(c.file, { force: true })
      fs.rmSync(`${c.file}.before-brain`, { force: true })
      // The folders of our own commands go too, unless something else is in them.
      for (let d = path.dirname(c.file); ['agents', ...Object.keys(COMMANDS)].includes(path.basename(d)); d = path.dirname(d)) try { fs.rmdirSync(d) } catch { break }
      continue
    }
    // Agents may keep settings behind a symlink; follow it instead of replacing it.
    let file = c.file
    try { file = fs.realpathSync(c.file) } catch {}
    if (!undo && !c.ours && fs.existsSync(file) && !fs.existsSync(`${file}.before-brain`)) fs.copyFileSync(file, `${file}.before-brain`)
    const mode = fs.existsSync(file) ? fs.statSync(file).mode & 0o777 : 0o600
    write(file, c.next)
    try { fs.chmodSync(file, mode) } catch {}
    if (c.tidy) fs.rmSync(`${c.file}.before-brain`, { force: true })
  }
  return [...out, undo ? 'Undone. Your notes are untouched.' : 'Done. Now choose where it works: cd into a project and run: brain accept. Everywhere else it stays silent. Undo: brain setup --undo', ...notes.map(n => `* ${n}`)].join('\n')
}
