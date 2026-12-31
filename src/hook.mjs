// Run by the agents themselves, when a session starts and when a message is
// sent. Running costs no tokens; only the text printed here does, so a message
// that no note is about prints nothing at all.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { connect, movedHint, selfName } from './cli.mjs'
import { asksGuide, asksSync, asksView, guide } from './guide.mjs'
import { line } from './boot.mjs'
import { accepted, below, byName, locate } from './project.mjs'
import { Index } from './search.mjs'
import { load, projectDir, read, write } from './store.mjs'
import { formatSyncExport, formatSyncImport, syncExport, syncImport } from './sync.mjs'
import { fold } from './text.mjs'
import { view } from './view.mjs'

const START = /^session_?start$/i
const QUIET = 6 // messages without a new note until one short reminder
// How each agent adds a text for the model (any other one gets plain text) ...
const context = (text, event) => ({ hookSpecificOutput: { hookEventName: event, additionalContext: text } })
const WRAP = {
  claude: context,
  codex: context,
  gemini: context,
  cursor: text => ({ additional_context: text }),
  antigravity: text => ({ injectSteps: [{ systemMessage: { systemMessage: text } }] }),
}
// ... and how it shows one to the person instead of calling the model.
const SHOW = {
  claude: (text, event) => ({ decision: 'block', reason: text, hookSpecificOutput: { hookEventName: event, suppressOriginalPrompt: true } }),
  codex: text => ({ decision: 'block', reason: text }),
  gemini: text => ({ decision: 'deny', reason: text }),
  cursor: text => ({ continue: false, user_message: text }),
  antigravity: text => ({ injectSteps: [{ systemMessage: { systemMessage: '', metadata: { user_markdown: text } } }], terminationBehavior: 'terminate' }),
}

/** Only ASCII, because PowerShell, which runs hooks on many Windows computers, garbles other letters on the way. */
const json = o => JSON.stringify(o).replace(/[^\x00-\x7e]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)

/** The folder the agent works in. PowerShell may also have garbled its name, then the environment has it right. */
function folder(ev, ctx) {
  const told = ev.cwd || ev.workspace_roots?.[0] || ev.workspacePaths?.[0]
  return [told, ctx.env.CURSOR_PROJECT_DIR, ctx.env.CLAUDE_PROJECT_DIR].find(d => typeof d === 'string' && d && fs.existsSync(d)) || told || ctx.cwd
}

/** hook AGENT [COMMAND]: COMMAND is how this agent's own shell can call the brain. */
export async function hook({ args, ctx, home }) {
  const [agent = 'claude', cmd] = args
  let event = ''
  let text = ''
  let show = false
  try {
    const ev = JSON.parse((ctx.stdin ?? fs.readFileSync(0, 'utf8')) || '{}')
    event = ev.hook_event_name || ev.hookEventName || ''
    const at = { ...ctx, env: cmd ? { ...ctx.env, BRAIN_CMD: cmd } : ctx.env, cwd: folder(ev, ctx) }
    const prompt = ev.prompt || ev.lastUserInput || ''
    const lang = !START.test(event) && SHOW[agent] && asksGuide(prompt, agent)
    const viewLang = !lang && !START.test(event) && SHOW[agent] && asksView(prompt)
    const syncReq = !lang && !viewLang && !START.test(event) && SHOW[agent] && asksSync(prompt)
    show = !!(lang || viewLang || syncReq)
    // Cursor can stop a message but not add notes to it.
    if (lang) text = guide({ lang, home, project: current(ev, home, at), cmd: selfName(at.env), hook: true, markdown: agent === 'antigravity' })
    else if (syncReq) {
      const p = locate(at.cwd, home, at)
      const named = p.none && current(ev, home, at)
      // Its own folder, not the one above it that is open: importing registers the folder.
      const proj = p.none ? (named ? byName(home, named) : null) : p
      if (!proj) {
        text = 'Bu klasörde kayıtlı proje yok.'
      } else if (!accepted(home, proj)) {
        text = `Brain **${proj.name}** projesinde kapalı. Önce bu klasörde: \`brain accept\``
      } else if (syncReq.mode === 'export') {
        const res = syncExport({ home, project: proj, args: [], ctx: at })
        text = formatSyncExport(res, { hook: true })
      } else {
        try {
          const res = syncImport({ home, project: proj, rawInput: syncReq.raw, ctx: at })
          text = formatSyncImport(res, { hook: true })
        } catch (err) {
          text = `Senkronizasyon hatası: ${err.message}`
        }
      }
    }
    else if (viewLang) {
      const proj = current(ev, home, at)
      if (!proj) {
        text = viewLang === 'tr' ? 'Bu klasörde kayıtlı proje yok.' : 'No project memory in this folder.'
      } else if (!accepted(home, { name: proj })) {
        text = viewLang === 'tr' ? `Brain **${proj}** projesinde kapalı. Açmak için: \`brain accept\`` : `The brain is off in **${proj}**. To turn it on: \`brain accept\``
      } else {
        const res = view({ home, project: { name: proj }, args: at.env.BRAIN_NO_OPEN ? ['--no-open'] : [], ctx: at })
        if (res.endsWith('has no notes yet')) {
          text = viewLang === 'tr' ? `**${proj}** projesinde henüz not yok.` : `**${proj}** has no notes yet.`
        } else {
          const file = res.replace(/^opened /, '')
          text = viewLang === 'tr'
            ? `**${proj}** haritası tarayıcıda açıldı _(hook, 0 token)_.\n\n\`${file}\``
            : `Opened **${proj}** map in your browser _(hook, 0 tokens)_.\n\n\`${file}\``
        }
      }
    }
    else if (agent !== 'cursor' || START.test(event)) text = await answer(ev, event, { home, at })
  } catch (e) {
    if (ctx.env.BRAIN_DEBUG) throw e // a broken memory must never break a session
  }
  if (show && text) return json(SHOW[agent](text, event))
  if (text && WRAP[agent]) return json(WRAP[agent](text, event))
  return text || (['gemini', 'cursor', 'antigravity'].includes(agent) ? '{}' : '') // these always expect an answer
}

const memory = (ev, home) => session(home, ev.session_id || ev.conversation_id || ev.conversationId)

/** The project of this conversation. */
function current(ev, home, at) {
  const p = locate(at.cwd, home, at)
  return p.none ? memory(ev, home).load().project : p.name
}

async function answer(ev, event, { home, at }) {
  const { cwd } = at
  const memo = memory(ev, home)
  const p = locate(cwd, home, at)
  // Helpers started by the main agent get matching notes, not the whole start text.
  const helper = !!ev.rootConversationId && ev.rootConversationId !== ev.conversationId
  const start = async name => {
    const self = () => selfName(at.env) + (name ? ` -p ${name}` : '')
    const c = await connect({ home, ctx: at, here: () => name ? { name } : p, self })
    memo.save({ ids: c.ids, project: name || (p.none ? '' : p.name), off: false })
    return c.text
  }

  // Silent until the user says "brain accept"; from the next message on it is connected.
  if (!p.none && !accepted(home, p)) {
    if (!memo.load().off) memo.save({ ids: [], project: '', off: true })
    return START.test(event) && !helper ? movedHint(p, home, selfName(at.env)).trim().replace(/^I/, 'brain: i') : ''
  }
  const known = below(cwd, home).filter(name => accepted(home, { name }))

  if (START.test(event)) {
    if (helper) return ''
    if (p.none) {
      // After the conversation was shortened, go back to the project it was about.
      const last = ev.source === 'compact' && memo.load().project
      if (last && known.includes(last)) return start(last)
      memo.save({ ids: [], project: '' })
      return known.length ? `brain: several projects here. When work on one starts, run: ${selfName(at.env)} -p NAME (${known.join(', ')})` : ''
    }
    return start('')
  }

  const message = ev.prompt || ev.lastUserInput || ''
  if (!message.trim()) return ''
  const seen = memo.load()
  // Antigravity asks before every model call, so answer each message only once.
  const hash = crypto.createHash('sha1').update(message).digest('hex').slice(0, 12)
  if (event === 'PreInvocation' && seen.last === hash) return ''

  if (seen.off && !p.none && !helper) { const text = await start(''); memo.save({ last: hash }); return text }

  let name = p.none ? seen.project : p.name
  if (p.none) {
    // Opened in a folder full of projects: naming one of them connects to it.
    const said = ` ${fold(message).replace(/[^a-z0-9]+/g, ' ')} `
    const named = known.filter(n => said.includes(` ${n.replace(/[^a-z0-9]+/g, ' ')} `))
    if (named.length === 1 && named[0] !== seen.project) { const text = await start(named[0]); memo.save({ last: hash }); return text }
    if (!known.includes(name)) { memo.save({ last: hash }); return '' }
  }
  const hits = new Index(load(home, name).notes).recall(message).filter(h => !seen.ids.includes(h.note.id))
  // Memories fail when nobody writes them down, so count messages since the last save.
  const saved = changed(home, name)
  const quiet = seen.saved === saved ? seen.quiet + 1 : 1
  const remind = quiet >= QUIET && !helper
  memo.save({ last: hash, project: name, ids: [...seen.ids, ...hits.map(h => h.note.id)], saved, quiet: remind ? 0 : quiet })
  return [
    ...(hits.length ? ['From brain:', ...hits.map(h => line(h.note, 44))] : []),
    ...(remind ? [`Nothing saved for ${QUIET} messages. If something was decided, fixed or learned: ${selfName(at.env)}${p.none ? ` -p ${name}` : ''} add`] : []),
  ].join('\n')
}

const changed = (home, name) => { try { return fs.statSync(path.join(projectDir(home, name), 'notes.md')).mtimeMs } catch { return 0 } }

/** Which notes this session has already seen, so none is sent twice. */
function session(home, id) {
  const dir = path.join(home, '.sessions')
  const file = id && path.join(dir, String(id).replace(/[^A-Za-z0-9-]/g, '').slice(0, 64))
  const empty = { ids: [], project: '', last: '', saved: 0, quiet: 0, off: false }
  const load = () => { try { return { ...empty, ...JSON.parse(read(file) || '{}') } } catch { return empty } }
  return {
    load: () => file ? load() : empty,
    save(change) {
      if (!file || !fs.existsSync(home)) return
      try {
        write(file, JSON.stringify({ ...load(), ...change }))
        if (Math.random() < 0.05) for (const f of fs.readdirSync(dir)) if (Date.now() - fs.statSync(path.join(dir, f)).mtimeMs > 3 * 864e5) fs.unlinkSync(path.join(dir, f))
      } catch {}
    },
  }
}
