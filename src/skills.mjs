// Playbooks in the open Agent Skills format (a folder with SKILL.md). Only their
// names are shown when an agent connects; the steps are loaded when needed.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { piped } from './cli.mjs'
import { clip, fold, secret, tidy } from './text.mjs'
import { locked, projectDir, read, write } from './store.mjs'

/** Instead of fs.cpSync: with Node 22 on Windows a copy to a folder with Turkish letters did not arrive. */
export function copy(from, to) {
  if (!fs.statSync(from).isDirectory()) return fs.copyFileSync(from, to)
  fs.mkdirSync(to, { recursive: true })
  for (const f of fs.readdirSync(from)) copy(path.join(from, f), path.join(to, f))
}

const BUILTIN = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'skills')
const clean = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48)

function dirs(home, project) {
  return [
    ...(project ? [['project', path.join(projectDir(home, project), 'skills')]] : []),
    ['yours', path.join(home, 'skills')],
    ['built in', BUILTIN],
  ]
}

function inside(dir) {
  try { return fs.readdirSync(dir).filter(n => /^[a-z0-9-]+$/.test(n) && fs.existsSync(path.join(dir, n, 'SKILL.md'))) } catch { return [] }
}

/** Every skill once: a project skill replaces yours, yours replaces the built in one. */
function all(home, project) {
  const out = new Map()
  for (const [scope, dir] of dirs(home, project)) for (const name of inside(dir)) if (!out.has(name)) out.set(name, { name, scope, dir: path.join(dir, name), file: path.join(dir, name, 'SKILL.md') })
  return out
}

export const names = (home, project) => [...all(home, project).keys()].slice(0, 40)

/** For the guide: what each skill is for, its first sentence, and that in Turkish if it has one. */
export const about = (home, project) => [...all(home, project).values()].map(s => {
  const { about, tr } = open(s.file)
  return { name: s.name, scope: s.scope, about, first: about.split(/\.(?:\s|$)/)[0], tr }
})

function open(file) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(read(file))
  if (!m) return { about: '', tr: '', body: read(file).trim() }
  const field = re => (re.exec(m[1])?.[1].trim() || '').replace(/^(["'])([\s\S]*)\1$/, '$2').replace(/\\"/g, '"')
  return { about: field(/^description:\s*(.+)$/m), tr: field(/^[ \t]+tr:\s*(.+)$/m), body: m[2].trim() }
}

export async function skill({ home, args, here, save, ctx, fail }) {
  const p = here()
  const project = p.none ? '' : p.name
  const list = all(home, project)
  const [first, ...rest] = args
  const verb = first && fold(first)

  if (!first) return [...list.values()].map(s => `${s.name}${s.scope === 'built in' ? '' : ` (${s.scope})`}: ${clip(open(s.file).about, 26)}`).join('\n')

  if (['new', 'yeni', 'add', 'ekle'].includes(verb)) {
    const i = rest.findIndex(a => a === '-g' || a === '--global')
    if (i >= 0) rest.splice(i, 1)
    const name = clean(rest.shift() || '')
    const about = tidy(rest.shift() || '')
    const body = (rest.length ? rest.join('\n') : piped(ctx)).trim()
    if (!name || !about || !body) fail(`Example: brain skill new deploy 'when shipping to production' '1. Run the tests. 2. ...'  (-g: for every project)`)
    if (secret(`${about}\n${body}`)) fail('NOT SAVED: this contains something that looks like a secret')
    if (i < 0 && !project) fail('no project here. Add -g to make it a skill for every project')
    const base = i >= 0 ? path.join(home, 'skills') : path.join(projectDir(home, save(p)), 'skills')
    const file = path.join(base, name, 'SKILL.md')
    const old = fs.existsSync(file)
    locked(base, () => write(file, `---\nname: ${name}\ndescription: ${JSON.stringify(about)}\n---\n\n${body}\n`))
    return `${old ? 'updated' : 'created'} skill ${name} (${i >= 0 ? 'every project' : 'this project'})`
  }

  if (['rm', 'sil', 'remove', 'delete'].includes(verb)) {
    const s = list.get(clean(rest[0] || '')) || fail(`no skill "${rest[0] || ''}"`)
    if (s.scope === 'built in') fail(`${s.name} is built in. To replace it, make your own: brain skill new ${s.name} ...`)
    fs.rmSync(s.dir, { recursive: true })
    return `removed skill ${s.name}`
  }

  // Native slash commands: /debug in Claude Code, $debug in Codex and so on.
  if (['export', 'aktar'].includes(verb)) {
    const user = ctx.userHome || os.homedir()
    const which = rest.length ? rest.map(n => list.get(clean(n)) || fail(`no skill "${n}"`)) : [...list.values()]
    const to = [path.join(user, '.agents', 'skills')]
    if (fs.existsSync(path.join(user, '.claude'))) to.push(path.join(user, '.claude', 'skills'))
    let n = 0
    const kept = []
    for (const s of which) for (const dir of to) {
      const file = path.join(dir, s.name, 'SKILL.md')
      if (fs.existsSync(file) && read(file) !== read(s.file)) { kept.push(file); continue }
      copy(s.dir, path.join(dir, s.name))
      n++
    }
    return `copied ${n} skill folder${n === 1 ? '' : 's'} to ${to.join(' and ')}${kept.length ? `\nleft alone, a different one exists: ${kept.join(', ')}` : ''}`
  }

  const s = list.get(clean(first))
  if (!s) fail(`no skill "${clip(tidy(first), 10)}". Have: ${[...list.keys()].join(' ')}. Make one: brain skill new NAME 'when' 'steps'`)
  const extra = fs.readdirSync(s.dir, { recursive: true }).map(String).filter(f => f !== 'SKILL.md' && fs.statSync(path.join(s.dir, f)).isFile())
  return open(s.file).body + (extra.length ? `\nFiles in ${s.dir}: ${extra.join(', ')}` : '')
}
