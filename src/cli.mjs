// Every command. run() is used by the terminal, the MCP server and the tests.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { boot, count, line } from './boot.mjs'
import { accepted, below, byName, candidates, locate, real, register, slug } from './project.mjs'
import { Index, refs } from './search.mjs'
import { BrainError, TYPES, change, changeMe, changeRegistry, homeDir, load, loadArchive, loadMe, projectDir, registry, today } from './store.mjs'
import { argv, clip, fold, secret, tidy, tokens, words } from './text.mjs'
import { VERSION } from './version.mjs'

export const ENTRY = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'bin', 'brain.mjs')

// Turkish and English names for every command, matched without diacritics.
const VERBS = new Map(Object.entries({
  add: 'add save remember ekle kaydet hatirla', find: 'find search recall bul ara', get: 'get show open goster oku',
  edit: 'edit update duzenle degistir', rm: 'rm remove delete forget sil unut', restore: 'restore gerial',
  now: 'now state simdi durum', me: 'me ben', suggest: 'suggest suggestion oneri oner', skill: 'skill skills yetenek beceri',
  pack: 'pack paket', paste: 'paste yapistir', sync: 'sync senkron esitle', projects: 'projects projeler', init: 'init baslat', rename: 'rename adlandir',
  accept: 'accept kabul onayla', private: 'private gizli', setup: 'setup kur', hook: 'hook', mcp: 'mcp', view: 'view harita', help: 'help', guide: 'guide yardim rehber', version: 'version surum',
}).flatMap(([k, v]) => v.split(' ').map(w => [w, k])))

const KINDS = {
  d: 'd decision karar', b: 'b bug hata fix', f: 'f fact bilgi note not', t: 't todo yapilacak gorev', p: 'p preference pref rule tercih kural',
}
const KIND = new Map(Object.entries(KINDS).flatMap(([k, v]) => v.split(' ').map(w => [w, k])))
const PREFIX = /^\s*([\p{L}]{1,11})(!?)\s*:\s*(?=\S)/u

const HELP = `agent-brain: one memory for every AI agent, one project at a time
To connect an agent, send it: Run \`brain\` in the terminal.

  brain                       connect: print this project's memory
  brain add 'd: ...' 'b: ..'  save notes. d decision, b bug, f fact, t todo, p preference
                              d!: pins a note. [[12]] links to note 12. A second plain
                              argument is the detail that is only read on demand.
  brain find WORDS            search this project ("find d:" lists decisions,
                              --more shows more, --all includes the archive)
  brain get ID...             whole notes with their links
  brain edit ID 'text'        replace a note, the old text goes to the archive
  brain rm ID... | restore ID archive a note, or bring it back
  brain now 'text'            where you are and what comes next
  brain me 'text'             a preference of yours for every project
  brain suggest WORDS         ask the other projects (the only command that reads them)
  brain skill [NAME]          list or load playbooks
  brain skill new NAME 'when to use it' 'steps' [-g]

  brain setup                 connect Claude Code, Codex, Antigravity, Cursor... by themselves
  brain accept [NAME | off]   turn the brain on in this project. Without it nothing is
                              loaded or saved here. off: turn it off, the notes are kept
  brain pack | paste          for chats without a terminal (ChatGPT, DeepSeek, Gemini web)
  brain sync | sync get CODE  carry the notes to another computer as one code, and merge them
                              there without duplicates (--file: as a file)
  brain mcp config            for apps with MCP but no terminal (Claude Desktop): paste it there
  brain view                  see the notes as a map in your browser
  brain guide | yardim        every feature and skill explained, in English or Turkish.
                              In a chat: /brain-help or /yardim, shown by a hook without tokens
  brain projects | init [NAME] | rename NAME | private on|off
  -p NAME before a command picks another project folder. Notes live in ~/.agent-brain`

export async function run(argv, ctx = {}) {
  try { return { out: await command([...argv], { env: process.env, cwd: process.cwd(), ...ctx }), code: 0 } } catch (e) {
    if (e instanceof BrainError) return { out: e.message, code: 1 }
    throw e
  }
}

const OFF = ['off', 'hayir', 'kapat', 'no', 'false']
const fail = msg => { throw new BrainError(msg) }

async function command(args, ctx) {
  const home = ctx.home || homeDir(ctx.env)
  const opt = { project: ctx.env.BRAIN_PROJECT || ctx.project || '' }
  while (args.length && /^-/.test(args[0])) {
    const a = args.shift()
    if (a === '-p' || a === '--project') opt.project = args.shift() || fail('-p needs a project name')
    else if (a === '-h' || a === '--help') return HELP
    else if (a === '-v' || a === '--version') return VERSION
    else fail(`unknown option ${a}. See: brain help`)
  }
  if (args.length === 1 && /^[dbftp]?\d+$/.test(args[0])) args.unshift('get')
  if (args.length && isKind(args[0])) args.unshift('add') // brain 'd: ...'
  const word = args.shift()
  const verb = word === undefined ? 'boot' : VERBS.get(fold(word))
  if (!verb) fail(`unknown command "${clip(tidy(word), 12)}", nothing was saved. Commands: add find get edit rm now suggest skill help`)

  const here = () => opt.project ? byName(home, opt.project) : locate(ctx.cwd, home, ctx)
  const project = lost => {
    const p = here()
    if (p.none) fail((lost ? 'NOT SAVED. ' : '') + noProject(p, home, selfName(ctx.env)))
    return gate(p, lost)
  }
  const gate = (p, lost) => accepted(home, p) ? p : fail((lost ? 'NOT SAVED. ' : '') + notAccepted(p, home, self()))
  const self = () => selfName(ctx.env) + (opt.project ? ` -p ${byName(home, opt.project).name}` : '')
  const save = fn => change(home, register(home, project(true)), fn)

  /** This folder becomes a project of the brain, or joins the one called NAME. */
  const claim = async names => {
    const p = locate(ctx.cwd, home, ctx)
    const root = real(ctx.cwd)
    if (p.none && !names.length && isShared(p, home)) fail(`${root} holds several projects. To treat it as one anyway: brain init NAME`)
    if (path.dirname(root) === root || root === real(ctx.userHome || (await import('node:os')).homedir())) fail('a home or root folder can not be a project')
    const name = names.length ? slug(names.join('-')) : p.none ? slug(path.basename(root)) : p.name
    const reg = registry(home)
    const known = !!reg[name]
    const atTop = p.root && real(p.root) === root
    // Two projects never share a remote, or a third clone could not be told apart.
    const taken = Object.keys(reg).some(n => n !== name && reg[n].remote && reg[n].remote === p.remote)
    const final = register(home, { name, root: names.length ? root : p.root || root, remote: (atTop || !names.length) && !taken ? p.remote : '', fresh: p.fresh && !names.length })
    turn(final, true)
    return { name: final, known, moved: names.length ? '' : p.moved }
  }
  // Other projects can be asked from anywhere, except where the brain is off.
  const asking = () => { const p = here(); return p.none ? p : gate(p) }
  const turn = (name, on) => { if (!registry(home)[name].off === on) return; changeRegistry(home, reg => { if (on) delete reg[name].off; else reg[name].off = true }) }

  switch (verb) {
    case 'help': return HELP
    case 'version': return VERSION
    case 'guide': {
      const p = here()
      return (await import('./guide.mjs')).guide({ lang: fold(word) === 'guide' ? 'en' : 'tr', home, project: p.none ? '' : p.name, cmd: selfName(ctx.env) })
    }
    case 'boot': return (await connect({ home, ctx, opt, here, self })).text

    case 'add': {
      const global = take(args, '-g', '--global')
      const list = args.length && args.join() !== '-' ? split(args) : split(piped(ctx).split(/\r?\n(?=\S)/).filter(s => s.trim()))
      if (!list.length) fail(`nothing to save. Example: brain add 'd: Postgres not Mongo: relational data'`)
      for (const n of list) guard(n)
      return global ? addMe(home, list, ctx) : save((doc, io) => addNotes(doc, io, list, today(ctx.env), self()))
    }

    case 'find': {
      const all = take(args, '--all', '-a')
      const more = take(args, '--more', '-m')
      const p = project()
      let notes = load(home, p.name).notes
      if (all) {
        const old = new Map(loadArchive(home, p.name).notes.map(n => [n.id, n])) // the last version wins
        for (const n of notes) old.delete(n.id)
        notes = [...notes, ...[...old.values()].map(n => ({ ...n, text: `(archived) ${n.text}` }))]
      }
      return find(notes, args.join(' '), { more, cmd: self() })
    }

    case 'get': {
      if (OTHER.test(args[0] || '')) return suggest(home, asking(), args.slice(0, 1), self) // as printed by suggest
      const p = project()
      const { notes } = load(home, p.name)
      if (!args.length) fail('which note? Example: brain get 12')
      return args.flatMap(a => a.split(',')).filter(Boolean).map(a => show(notes, num(a), () => loadArchive(home, p.name).notes)).join('\n\n')
    }

    case 'edit': {
      const id = num(args.shift())
      const [next, ...rest] = split(args)
      if (!next) fail(`nothing changed. Example: brain edit ${id} 'new text'`)
      if (rest.length) next.detail.push(...rest.flatMap(r => [r.text, ...r.detail]))
      guard(next)
      return save((doc, io) => {
        const n = doc.notes.find(n => n.id === id) || fail(`no note ${id} here`)
        io.archive({ ...n, detail: [...n.detail, `replaced ${today(ctx.env)}`] })
        n.text = next.text
        if (next.kind) { n.type = next.type; n.pin = next.pin || n.pin }
        if (next.detail.length) n.detail = next.detail
        n.date = today(ctx.env)
        n.links = linksFor(doc.notes, n, next.links.length ? next.links : n.links)
        return `updated ${n.type}${id}${arrow(n)}`
      })
    }

    case 'rm': {
      if (!args.length) fail('which note? Example: brain rm 12')
      const ids = args.flatMap(a => a.split(',')).filter(Boolean).map(num)
      return save((doc, io) => {
        for (const id of ids) if (!doc.notes.some(n => n.id === id)) fail(`no note ${id} here, nothing removed`)
        for (const n of doc.notes.filter(n => ids.includes(n.id))) io.archive({ ...n, detail: [...n.detail, `removed ${today(ctx.env)}`] })
        doc.notes = doc.notes.filter(n => !ids.includes(n.id))
        for (const n of doc.notes) n.links = n.links.filter(l => !ids.includes(l))
        return `archived ${ids.join(', ')}`
      })
    }

    case 'restore': {
      const id = num(args[0])
      const p = project()
      const old = loadArchive(home, p.name).notes.findLast(n => n.id === id) || fail(`note ${id} is not in the archive`)
      return save((doc, io) => {
        const at = doc.notes.findIndex(n => n.id === id)
        const back = { ...old, detail: old.detail.filter(l => !/^(?:replaced|removed) \d{4}-\d\d-\d\d$/.test(l)), after: [] }
        if (at < 0) doc.notes.push(back)
        else { io.archive({ ...doc.notes[at], detail: [...doc.notes[at].detail, `replaced ${today(ctx.env)}`] }); doc.notes[at] = back }
        doc.notes.sort((a, b) => a.id - b.id)
        return `restored ${line(back)}`
      })
    }

    case 'now': {
      const text = tidy(args.join(' '))
      if (!args.length) { const { now } = load(home, project().name); return now ? `${now.text}${now.date ? ` (${now.date})` : ''}` : 'empty' }
      guard({ text, detail: [] })
      return save(doc => { doc.now = text ? { text, date: today(ctx.env) } : null; return text ? 'saved' : 'cleared' })
    }

    case 'me': {
      if (!args.length) return loadMe(home).notes.map(n => `${n.id} ${n.text}`).join('\n') || `nothing yet. Example: brain me 'answer in Turkish'`
      if (['rm', 'sil'].includes(fold(args[0])) && args.length > 1 && args.slice(1).every(a => /^\d+$/.test(a))) {
        const ids = args.slice(1).map(num)
        return changeMe(home, doc => { doc.notes = doc.notes.filter(n => !ids.includes(n.id)); return `removed ${ids.join(', ')}` })
      }
      const list = split(args)
      for (const n of list) guard(n)
      return addMe(home, list, ctx)
    }

    case 'suggest': return suggest(home, asking(), args, self)

    case 'skill': {
      const { skill } = await import('./skills.mjs')
      return skill({ home, args, here, save: p => register(home, gate(p, true)), ctx, fail })
    }

    case 'pack': case 'paste': {
      const chat = await import('./chat.mjs')
      return verb === 'pack' ? chat.pack({ home, project: project(), args, ctx }) : chat.paste({ args, ctx, add: list => save((doc, io) => {
        for (const n of list.notes) guard(n)
        if (list.now) { guard({ text: list.now, detail: [] }); doc.now = { text: list.now, date: today(ctx.env) } }
        return list.notes.length ? addNotes(doc, io, list.notes, today(ctx.env), self()) : 'saved'
      }), split })
    }

    case 'sync': {
      const sync = await import('./sync.mjs')
      const sub = fold(args[0] || '')
      if (sub === 'get' || sub === 'al' || sub === 'import') {
        const raw = args.slice(1).join(' ').trim() || (ctx.stdin ? ctx.stdin.trim() : '')
        const res = sync.syncImport({ home, project: project(true), rawInput: raw, ctx })
        return sync.formatSyncImport(res)
      }
      const res = sync.syncExport({ home, project: project(), args, ctx })
      return sync.formatSyncExport(res)
    }

    case 'projects': return listProjects(home, here())

    case 'init': {
      const { name, known } = await claim(args)
      return known ? `this folder now belongs to ${name} (${count(load(home, name).notes.length)})` : `project ${name} is ready`
    }

    case 'accept': {
      const off = args.length === 1 && OFF.includes(fold(args[0]))
      if (args.length === 1 && ['on', 'ac'].includes(fold(args[0]))) args.shift()
      let p = here()
      if (p.none && (off || !args.length)) fail(noProject(p, home, selfName(ctx.env)))
      if (off) {
        if (!accepted(home, p)) return `brain is already off in ${p.name}`
        turn(p.name, false)
        return `brain is off in ${p.name}: nothing is loaded or saved here. The notes are kept. On again: ${self()} accept`
      }
      if (opt.project) turn(p.name, true)
      else p = await claim(args)
      // Whoever ran this can start working at once, without a second command.
      return `brain is on in ${p.name}. Off again: ${self()} accept off\n${(await connect({ home, ctx, here: () => p, self })).text}`
    }

    case 'rename': {
      const p = project()
      const name = slug(args.join('-') || fail('new name? Example: brain rename shop'))
      changeRegistry(home, reg => {
        if (reg[name]) fail(`${name} already exists`)
        if (fs.existsSync(projectDir(home, p.name))) fs.renameSync(projectDir(home, p.name), projectDir(home, name))
        reg[name] = reg[p.name]
        delete reg[p.name]
      })
      return `${p.name} is now ${name}`
    }

    case 'private': {
      const p = project()
      const on = !args.length || !OFF.includes(fold(args[0]))
      const name = register(home, p)
      changeRegistry(home, reg => { if (on) reg[name].private = true; else delete reg[name].private })
      return on ? `${name} is private: suggest never shows it to other projects` : `${name} can appear in suggest again`
    }

    case 'setup': return (await import('./setup.mjs')).setup({ args, ctx, home, fail })
    case 'hook': return (await import('./hook.mjs')).hook({ args, ctx, home })
    case 'mcp':
      if (fold(args[0] || '') !== 'config') return (await import('./mcp.mjs')).serve(ctx)
      // Full paths, because apps started from the dock or the start menu do not know "brain".
      return JSON.stringify({ mcpServers: { brain: { command: (await import('./setup.mjs')).nodePath(ctx.env), args: [ENTRY, 'mcp'] } } }, null, 2)
    case 'view': return (await import('./view.mjs')).view({ home, project: project(), args, ctx })
  }
}

// --- connect -----------------------------------------------------------------

export async function connect({ home, ctx, opt = {}, here, self, help = true }) {
  const p = here()
  if (p.none) return { text: noProject(p, home, selfName(ctx.env)), ids: [], none: true }
  if (!accepted(home, p)) return { text: notAccepted(p, home, self()), ids: [] }
  const { names } = await import('./skills.mjs')
  return {
    name: p.name,
    ...boot({
      name: p.name, doc: load(home, p.name), me: loadMe(home), skills: names(home, p.name), cmd: self(), help,
      moved: p.moved, movedCount: p.moved ? load(home, p.moved).notes.length : 0,
      budget: +ctx.env.BRAIN_BUDGET || undefined,
    }),
  }
}

/** "brain" when that starts this program, otherwise the full command. */
export function selfName(env) {
  if (env.BRAIN_CMD) return env.BRAIN_CMD
  const win = process.platform === 'win32'
  for (const dir of (env.PATH || env.Path || '').split(path.delimiter)) {
    if (!dir) continue
    try {
      if (win) { if (fs.readFileSync(path.join(dir, 'brain.cmd'), 'utf8').includes('brain.mjs')) return 'brain' } else if (fs.realpathSync(path.join(dir, 'brain')) === fs.realpathSync(ENTRY)) return 'brain'
    } catch {}
  }
  return `node ${/\s/.test(ENTRY) ? JSON.stringify(ENTRY) : ENTRY}`
}

/** For agents that were told to run brain everywhere: carry on, and leave the decision to the user. */
function notAccepted(p, home, cmd) {
  return `brain: off in ${p.name}, nothing is loaded or saved. Work without it. Only if the user wants it here: ${cmd} accept${movedHint(p, home, cmd)}`
}

/** The notes of a moved folder would otherwise seem to be lost. */
export const movedHint = (p, home, cmd) => p.moved && accepted(home, { name: p.moved }) ? `\nIf this is the "${p.moved}" project moved here (${count(load(home, p.moved).notes.length)}): ${cmd} init ${p.moved}` : ''

function noProject(p, home, cmd) {
  const inside = below(p.dir, home)
  const known = inside.filter(name => accepted(home, { name }))
  const other = candidates(p.dir).filter(c => !inside.includes(slug(c)))
  if (!known.length && !other.length) return `brain: ${p.dir} is no project. cd into one, or make this one: ${cmd} init NAME`
  return `brain: this folder holds several projects, so nothing is loaded. Work on one: ${known.length ? `${cmd} -p NAME (${known.join(', ')})` : ''}${known.length && other.length ? ', or ' : ''}${other.length ? `cd into it and run ${cmd} (${other.slice(0, 20).join(', ')})` : ''}`
}
const isShared = (p, home) => below(p.dir, home).length + candidates(p.dir).length > 0

// --- notes -------------------------------------------------------------------

function take(args, ...flags) {
  const i = args.findIndex(a => flags.includes(a))
  if (i < 0) return false
  args.splice(i, 1)
  return true
}

const num = s => { const m = /^[dbftp#]?(\d+)$/.exec(s || ''); return m ? +m[1] : fail(`"${clip(tidy(String(s ?? '')), 10)}" is not a note number`) }

/** Text piped in by a shell. Other programs may leave our input open, and waiting for it would hang. */
export function piped(ctx) {
  if (ctx.stdin !== undefined) return ctx.stdin
  if (ctx.tty ?? process.stdin.isTTY) return ''
  try {
    const s = process.platform === 'win32' || fs.fstatSync(0)
    return s === true || s.isFIFO() || s.isFile() ? fs.readFileSync(0, 'utf8') : ''
  } catch { return '' }
}

function isKind(s) { const m = PREFIX.exec(s || ''); return !!m && KIND.has(fold(m[1])) }

/** 'd: text' 'detail' 'b: text' -> notes. Also accepts a sentence without quotes. */
export function split(args) {
  args = args.filter(a => a.trim())
  // cmd.exe knows no single quotes: it passes them on and splits at every space.
  if (args.length > 1 && /^'/.test(args[0]) && /'$/.test(args.at(-1))) args = argv(args.join(' '))
  if (args.length > 1 && !args.some(a => /\s/.test(a.trim())) && !args.slice(1).some(isKind)) args = [args.join(' ')]
  for (let i = 0; i + 1 < args.length; i++) if (/:\s*$/.test(args[i]) && isKind(`${args[i]} x`)) args.splice(i, 2, `${args[i]} ${args[i + 1]}`)
  const out = []
  for (const raw of args) {
    const a = raw.trim().replace(/^'([\s\S]*)'$/, '$1').replace(/^[-*] (?=\S)/, '')
    if (out.length && !isKind(a)) { out.at(-1).detail.push(...lines(raw)); continue }
    const m = isKind(a) ? PREFIX.exec(a) : null
    const [first, ...rest] = (m ? a.slice(m[0].length) : a).split(/\r?\n/)
    const links = []
    const text = tidy(first).replace(/(?:\s*\[\[[\d\s,]+\]\])+$/, l => { links.push(...l.match(/\d+/g).map(Number)); return '' })
    out.push({ kind: !!m, type: m ? KIND.get(fold(m[1])) : 'f', pin: !!m?.[2], text, links, detail: lines(rest.join('\n')) })
  }
  return out.filter(n => n.text)
}

/** Detail lines without the indentation they all share. */
function lines(s) {
  const out = s.split(/\r?\n/).map(l => l.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').trimEnd()).filter(l => l.trim())
  const indent = Math.min(...out.map(l => /^\s*/.exec(l)[0].length))
  return out.map(l => l.slice(indent))
}

function guard(n) {
  const s = secret([n.text, ...n.detail].join('\n'))
  if (s) fail(`NOT SAVED: this looks like a ${s}. Notes are plain text and are sent to AI providers. Save where the secret is kept, not the secret.`)
}

const SAME = 0.5
// Same words in the same order. "A, not B" and "B, not A" are different decisions.
const sig = s => words(s, true).join(' ') || s.trim()
const arrow = n => { const r = refs(n); return r.length ? ` ->${r.join(',')}` : '' }

/** Links the agent gave, plus up to two notes that are clearly about the same thing. */
function linksFor(notes, n, given, near = new Index(notes.filter(m => m.id !== n.id)).near(n)) {
  const ids = new Set(notes.map(m => m.id))
  const links = given.filter(l => ids.has(l) && l !== n.id)
  const known = new Set([...links, ...refs({ links: [], text: n.text }), n.id])
  // With few notes every word looks common, so scores are lower.
  const enough = notes.filter(m => m.id !== n.id).length < 20 ? 0.12 : 0.16
  for (const r of near.slice(0, 2)) if (r.score >= enough && !known.has(r.note.id)) links.push(r.note.id)
  return links
}

export function addNotes(doc, io, list, date, cmd) {
  const said = []
  let id = io.nextId()
  let index = new Index(doc.notes)
  for (const n of list) {
    const key = sig(n.text)
    const same = index.holding(n.text).find(m => sig(m.text) === key)
    if (same) {
      const more = n.detail.filter(l => !same.detail.includes(l))
      same.detail.push(...more)
      if (more.length) index = new Index(doc.notes) // its words changed
      if (n.pin) same.pin = true
      said.push(`${more.length || n.pin ? 'added to' : 'already known as'} ${same.type}${same.id}`)
      continue
    }
    const close = index.near(n)
    const near = close[0]
    const item = { id: id++, type: n.type, pin: n.pin, text: n.text, date, links: [], detail: n.detail, after: [] }
    item.links = linksFor(doc.notes, item, n.links, close)
    doc.notes.push(item)
    index.add(item)
    let s = `saved ${item.type}${item.id}${arrow(item)}`
    // Contradicting notes are worse than missing ones, so point at the twin.
    if (near && near.score >= SAME) s += `. Close to ${line(near.note, 18)}; if outdated: ${cmd} rm ${near.note.id}`
    said.push(s)
  }
  return said.join('\n')
}

function addMe(home, list, ctx) {
  return changeMe(home, (doc, io) => list.map(n => {
    const same = doc.notes.find(m => sig(m.text) === sig(n.text))
    if (same) return `already known as ${same.id}`
    const id = io.nextId()
    doc.notes.push({ id, type: 'p', pin: false, text: n.text, date: today(ctx.env), links: [], detail: n.detail, after: [] })
    return `saved for every project (me ${id})`
  }).join('\n'))
}

function find(notes, query, { more, cmd }) {
  if (!notes.length) return 'no notes in this project yet'
  const m = PREFIX.exec(`${query} `) || /^\s*([\p{L}]{1,11})(!?)\s*:\s*$/u.exec(query)
  if (m && KIND.has(fold(m[1]))) {
    const type = KIND.get(fold(m[1]))
    notes = notes.filter(n => n.type === type)
    query = query.slice(m[0].trimEnd().length).trim()
    if (!notes.length) return `no ${TYPES[type]} notes`
  }
  if (!query.trim()) return list([...notes].sort((a, b) => b.id - a.id), more ? 2000 : 400)
  const index = new Index(notes)
  const hits = index.search(query)
  if (!hits.length) { const t = index.topics(12); return `no match. Try other words${t.length ? `; topics here: ${t.map(x => x[0]).join(' ')}` : ''}` }
  const weak = hits[0].cover < 0.25
  const good = hits.filter(h => h.score >= hits[0].score * (more ? 0.1 : 0.35))
  const best = good.slice(0, more ? 20 : 4)
  const rest = good.length - best.length
  return (weak ? 'weak match, try other words:\n' : '') + best.map(h => line(h.note, 48)).join('\n') + (rest && !weak ? `\n+${rest} more, add a word to narrow down` : '')
}

function list(notes, budget) {
  const out = []
  for (const n of notes) {
    const l = line(n)
    budget -= tokens(l) + 1
    if (budget < 0 && out.length) break
    out.push(l)
  }
  if (out.length < notes.length) out.push(`+${notes.length - out.length} older`)
  return out.join('\n')
}

function show(notes, id, archive) {
  let n = notes.find(n => n.id === id)
  let gone = ''
  if (!n) { n = archive().findLast(n => n.id === id) || fail(`no note ${id} in this project`); gone = 'archived, ' }
  const out = [`${n.type}${n.id}${n.pin ? '!' : ''} ${n.text}${n.date ? ` (${gone}${n.date})` : ''}`, ...n.detail]
  const mine = refs(n)
  const linked = [...new Set([...mine, ...notes.filter(m => refs(m).includes(id)).map(m => m.id)])].filter(l => l !== id)
  for (const l of linked.slice(0, 5)) { const m = notes.find(m => m.id === l); if (m) out.push(`-> ${line(m, 24)}`) }
  if (linked.length > 5) out.push(`-> +${linked.length - 5}: ${linked.slice(5, 15).join(' ')}`)
  return out.join('\n')
}

// --- other projects ----------------------------------------------------------

const OTHER = /^([^:\s]+):[dbftp]?(\d+)$/

/** The only place that opens the notes of other projects. */
function suggest(home, p, args, self) {
  const reg = registry(home)
  const mine = p.none ? '' : p.name
  const others = Object.keys(reg).filter(n => n !== mine && !reg[n].private && !reg[n].off)
  if (!others.length) return 'no other projects to learn from yet'
  const one = OTHER.exec(args.join(' ').trim())
  if (one) {
    if (!others.includes(slug(one[1]))) fail(`no other project "${one[1]}"`)
    return `SUGGESTION (öneri) from ${slug(one[1])}:\n${show(load(home, slug(one[1])).notes, +one[2], () => [])}`
  }
  const query = args.join(' ')
  if (!words(query).length) fail('about what? Example: brain suggest login loop safari')
  const hits = []
  for (const name of others) {
    const index = new Index(load(home, name).notes)
    // Preferences and todos of another project are nobody else's business.
    for (const h of index.search(query).filter(h => 'dbf'.includes(h.note.type)).slice(0, 5)) {
      if (h.cover >= 0.08) hits.push({ name, ...h, fit: h.cover * (h.note.type === 'b' ? 1.1 : 1), clear: h.cover >= 0.12 && h.sum >= index.idf(1) })
    }
  }
  if (!hits.length) return 'nothing similar in the other projects'
  hits.sort((a, b) => b.fit - a.fit)
  // Asked for by the user and rarely, so a few lines more are worth it here.
  const best = hits.filter(h => h.fit >= hits[0].fit * 0.45).slice(0, 6)
  return [best.some(h => h.clear)
    ? `SUGGESTION (öneri) from other projects. Say which project it comes from; check that it fits before using it. Whole note: ${self()} suggest ${best[0].name}:${best[0].note.id}`
    : 'Nothing clearly similar in the other projects, try other words. The closest notes, probably unrelated:',
  ...best.map(h => `${h.name}:${line(h.note, 48)}`)].join('\n')
}

function listProjects(home, p) {
  const reg = registry(home)
  const rows = Object.keys(reg).sort().map(n => {
    return `${n === p.name ? '* ' : '  '}${n}  ${count(load(home, n).notes.length)}${reg[n].private ? ', private' : ''}${reg[n].off ? ', off' : ''}  ${reg[n].roots[0] || '(no folder)'}`
  })
  return rows.join('\n') || 'no projects yet. cd into one and run: brain accept'
}
