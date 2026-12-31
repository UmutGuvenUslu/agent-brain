// The brain on disk: one plain Markdown file per project, one line per note.
//
//   ~/.agent-brain/
//     projects.json                 which folder belongs to which project
//     me.md                         your own preferences, shown in every project
//     projects/<name>/notes.md      the notes of one project
//     projects/<name>/archive.md    replaced and removed notes
//     projects/<name>/skills/       skills of one project
//     skills/                       your skills for every project
//
//   - 12 d! Auth: httpOnly session cookie, not JWT: XSS [[3]] [[7]] (2026-12-30)
//       longer explanation, only read on demand
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const TYPES = { d: 'decision', b: 'bug', f: 'fact', t: 'todo', p: 'preference' }

export class BrainError extends Error {}

const DENIED = new Set(['EPERM', 'EACCES', 'EROFS'])
const OUTSIDE = 'If your shell is sandboxed, run this brain command again on its own, outside the sandbox. If you can not, tell the user to run once: brain setup'

export const homeDir = env => env.BRAIN_HOME ? path.resolve(env.BRAIN_HOME) : path.join(os.homedir(), '.agent-brain')
export const projectDir = (home, name) => path.join(home, 'projects', name)

export function today(env = process.env) {
  if (env.BRAIN_TODAY) return env.BRAIN_TODAY
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function read(file) {
  try { return fs.readFileSync(file, 'utf8').replace(/^\ufeff/, '') } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return ''
    if (DENIED.has(e.code)) throw new BrainError(`NOT LOADED: no read access to ${file} (${e.code}). ${OUTSIDE}`)
    throw e
  }
}

const NOTE = /^- (\d+) ([dbftp])(!?) (.+)$/
const DATE = / \((\d{4}-\d\d-\d\d)\)$/

function note(id, type, pin, text) {
  let date = ''
  text = text.replace(DATE, (_, d) => { date = d; return '' })
  const links = []
  let m
  while ((m = /^(.*?)\s*\[\[(\d+)\]\]$/.exec(text)) && m[1]) { links.unshift(+m[2]); text = m[1] }
  return { id, type, pin, text, date, links, detail: [], after: [] }
}

/**
 * Parse a notes file. Lines written by hand are kept, whatever they contain.
 * The archive holds several versions of a note, so there ids may repeat.
 */
export function parse(src, versions = false) {
  const doc = { head: [], now: null, notes: [] }
  let cur = null
  for (const line of src.split(/\r?\n/)) {
    let m
    if ((m = NOTE.exec(line))) doc.notes.push(cur = note(+m[1], m[2], !!m[3], m[4]))
    else if (!line.trim()) continue
    else if (cur && !cur.after.length && /^(?: {2,}|\t)/.test(line)) cur.detail.push(line.replace(/^(?: {4}|\t| {2,3})/, ''))
    else if (!cur && (m = /^> now: (.*)$/.exec(line))) {
      const d = DATE.exec(m[1])
      doc.now = { text: d ? m[1].slice(0, d.index) : m[1], date: d ? d[1] : '' }
    } else if ((m = /^[-*] (.+)$/.exec(line))) { // a bullet typed by hand
      const t = /^([dbftp])(!?):\s*(.+)$/.exec(m[1])
      doc.notes.push(cur = t ? note(0, t[1], !!t[2], t[3]) : note(0, 'f', false, m[1]))
    } else if (cur) cur.after.push(line)
    else doc.head.push(line)
  }
  let max = doc.notes.reduce((a, n) => Math.max(a, n.id), 0)
  const seen = new Set()
  for (const n of doc.notes) {
    if (!n.id || (!versions && seen.has(n.id))) n.id = ++max
    seen.add(n.id)
  }
  return doc
}

export function noteLine(n) {
  const links = n.links.map(l => ` [[${l}]]`).join('')
  return `- ${n.id} ${n.type}${n.pin ? '!' : ''} ${n.text}${links}${n.date ? ` (${n.date})` : ''}` +
    n.detail.map(l => `\n    ${l}`).join('')
}

export function serialize(doc, title) {
  const out = doc.head.length ? [...doc.head] : [`# ${title}`]
  if (doc.now) out.push('', `> now: ${doc.now.text}${doc.now.date ? ` (${doc.now.date})` : ''}`)
  out.push('')
  for (const n of doc.notes) out.push(noteLine(n), ...n.after)
  return out.join('\n') + '\n'
}

// --- writing -----------------------------------------------------------------

const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/** A lock is left behind when its owner crashed. A slow owner that still runs keeps it. */
export function abandoned(lock) {
  const age = Date.now() - fs.statSync(lock).mtimeMs
  if (age < 10000) return false
  const pid = +fs.readFileSync(lock, 'utf8')
  if (!pid || age > 300000) return true // the number may belong to another program by now
  try { process.kill(pid, 0); return false } catch (e) { return e.code !== 'EPERM' }
}

/** Several agents may write at the same time, so every write happens under a lock. */
export function locked(dir, fn) {
  const lock = path.join(dir, '.lock')
  const end = Date.now() + 5000
  let fd
  for (;;) {
    try {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
      fd = fs.openSync(lock, 'wx', 0o600)
      break
    } catch (e) {
      // On Windows a lock that is just being removed reports EPERM instead of EEXIST.
      const busy = e.code === 'EEXIST' || (process.platform === 'win32' && DENIED.has(e.code))
      if (!busy) throw denied(e, dir)
      if (Date.now() > end) throw process.platform === 'win32' && e.code !== 'EEXIST' ? denied(e, dir) : new BrainError(`NOT SAVED: brain is locked. If no other agent is writing, delete ${lock}`)
      try { if (abandoned(lock)) fs.unlinkSync(lock) } catch {}
      pause(4 + Math.random() * 12)
    }
  }
  try { fs.writeSync(fd, String(process.pid)); return fn() } catch (e) { throw denied(e, dir) } finally {
    fs.closeSync(fd)
    try { fs.unlinkSync(lock) } catch {}
  }
}

function denied(e, dir) {
  if (!DENIED.has(e.code)) return e
  return new BrainError(`NOT SAVED: no write access to ${dir} (${e.code}). ${OUTSIDE}`)
}

/** Readers never see a half written file. */
export function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, text, { mode: 0o600 })
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return } catch (e) {
      // Windows refuses to replace a file while another process has it open.
      if (i < 40 && process.platform === 'win32' && (DENIED.has(e.code) || e.code === 'EBUSY')) { pause(5 + i); continue }
      try { fs.unlinkSync(tmp) } catch {}
      throw e
    }
  }
}

// --- notes -------------------------------------------------------------------

export const load = (home, name) => parse(read(path.join(projectDir(home, name), 'notes.md')))
export const loadMe = home => parse(read(path.join(home, 'me.md')))
export const loadArchive = (home, name) => parse(read(path.join(projectDir(home, name), 'archive.md')), true)

/** Change the notes of one project. fn gets the parsed file and may edit it. */
export function change(home, name, fn) {
  const dir = projectDir(home, name)
  return locked(dir, () => {
    const doc = load(home, name)
    const gone = []
    const nextId = () => {
      // Numbers are never reused, so an old [[12]] can not point to a new note.
      const ids = [...doc.notes, ...gone, ...loadArchive(home, name).notes].map(n => n.id)
      return ids.reduce((a, b) => Math.max(a, b), 0) + 1
    }
    const result = fn(doc, { nextId, archive: n => gone.push(n) })
    if (gone.length) {
      const file = path.join(dir, 'archive.md')
      const old = read(file)
      write(file, (old || `# ${name}: replaced and removed notes\n\n`) + gone.map(n => noteLine(n) + '\n').join(''))
    }
    write(path.join(dir, 'notes.md'), serialize(doc, name))
    return result
  })
}

export function changeMe(home, fn) {
  return locked(home, () => {
    const doc = loadMe(home)
    const result = fn(doc, { nextId: () => doc.notes.reduce((a, n) => Math.max(a, n.id), 0) + 1 })
    write(path.join(home, 'me.md'), serialize(doc, 'me'))
    return result
  })
}

// --- registry ----------------------------------------------------------------

export function registry(home) {
  const src = read(path.join(home, 'projects.json'))
  if (!src.trim()) return {}
  try { return JSON.parse(src) } catch { throw new BrainError(`${path.join(home, 'projects.json')} is not valid JSON. Fix or delete it.`) }
}

export function changeRegistry(home, fn) {
  return locked(home, () => {
    const reg = registry(home)
    const result = fn(reg)
    write(path.join(home, 'projects.json'), JSON.stringify(reg, null, 1) + '\n')
    return result
  })
}
