// Which project does this folder belong to? This is what keeps projects apart,
// so when the answer is not clear we ask instead of guessing.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fold } from './text.mjs'
import { BrainError, changeRegistry, registry } from './store.mjs'

const MANIFESTS = [
  'package.json', 'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle', 'build.gradle.kts',
  'composer.json', 'Gemfile', 'pubspec.yaml', 'mix.exs', 'Package.swift', 'CMakeLists.txt', 'Makefile', 'deno.json',
  'AGENTS.md', 'CLAUDE.md', 'GEMINI.md',
]
// Folders people keep projects in. Only used when there is no git repository around.
const SHELVES = new Set((
  'desktop documents downloads projects repos repositories code dev workspace workspaces work github gitlab sites ' +
  'masaustu belgeler indirilenler projeler projelerim kodlar calismalar isler'
).split(' '))

/** Real path as the disk spells it. */
export function real(p) {
  try { return fs.realpathSync.native(p) } catch { return path.resolve(p) }
}

// macOS may hand out "ü" as one character or as "u" plus a mark, and like
// Windows it ignores case. Paths are compared through this key only.
const loose = process.platform === 'darwin' || process.platform === 'win32'
const key = p => { p = p.normalize('NFC'); return loose ? p.toLowerCase() : p }

const exists = p => { try { fs.statSync(p); return true } catch { return false } }
const readText = p => { try { return fs.readFileSync(p, 'utf8') } catch { return '' } }

/** Same repository = same project, wherever it is cloned. Never keeps credentials. */
export function remoteId(url) {
  if (!url) return ''
  let s = url.trim().replace(/\\/g, '/').replace(/\/+$/, '').replace(/\.git$/i, '')
  const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?([^/:]+)(?::\d+)?\/(.+)$/i.exec(s) || /^(?:[^@/\s]+@)?([^/:\s]{2,}):(?!\/)(.+)$/.exec(s)
  if (m) s = `${m[1]}/${m[2]}`
  return s.toLowerCase()
}

/** Read git's own files instead of starting git: about 100 times faster. */
export function gitInfo(dir) {
  const dot = path.join(dir, '.git')
  let common = dot
  let root = dir
  if (!fs.statSync(dot).isDirectory()) {
    const m = /^gitdir:\s*(.+)$/m.exec(readText(dot))
    if (!m) return { root, remote: '' }
    common = path.resolve(dir, m[1].trim())
    const up = readText(path.join(common, 'commondir')).trim()
    if (up) { // a linked worktree shares the memory of its main checkout
      common = path.resolve(common, up)
      root = path.basename(common) === '.git' ? path.dirname(common) : common
    }
  }
  const cfg = readText(path.join(common, 'config'))
  const url = /\[remote "origin"\][^[]*?\n\s*url\s*=\s*(.+)/.exec(cfg) || /\[remote "[^"]*"\][^[]*?\n\s*url\s*=\s*(.+)/.exec(cfg)
  return { root, remote: remoteId(url?.[1]) }
}

export function slug(name) {
  return fold(name).replace(/\.git$/, '').replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 40) || 'project'
}

const isTemp = p => [os.tmpdir(), '/tmp', '/private/tmp', '/var/tmp'].some(t => key(real(t)) === key(p))

/** Home, the desktop, a temp folder or a drive: never a project by itself. */
function isCommon(dir, home) {
  if (path.dirname(dir) === dir || key(dir) === key(home) || isTemp(dir)) return true
  return key(path.dirname(dir)) === key(home) && /^(desktop|documents|downloads|masaustu|belgeler|indirilenler)$/.test(fold(path.basename(dir)))
}

/** A folder with two or more repositories or known projects directly inside. */
function holdsProjects(dir, reg) {
  const k = key(dir)
  let n = 0
  for (const name in reg) if (reg[name].roots.some(r => key(path.dirname(r)) === k)) n++
  if (n > 1) return true
  let list
  try { list = fs.readdirSync(dir, { withFileTypes: true }) } catch { return false }
  n = 0
  for (const e of list.slice(0, 400)) {
    if (e.isDirectory() && e.name[0] !== '.' && e.name !== 'node_modules' && exists(path.join(dir, e.name, '.git')) && ++n > 1) return true
  }
  return false
}

/**
 * Returns { name, root } for a known project, { name, root, fresh: true } for a
 * project without notes yet, or { none: true, dir } when this is no project.
 */
export function locate(cwd, home, { userHome = os.homedir() } = {}) {
  const reg = registry(home)
  const start = real(cwd)
  userHome = real(userHome)
  const byRoot = new Map()
  for (const name in reg) for (const r of reg[name].roots) byRoot.set(key(r), name)

  const chain = []
  for (let d = start; ; d = path.dirname(d)) {
    if (path.dirname(d) === d || key(d) === key(userHome)) break
    chain.push(d)
  }

  // 1. The nearest folder that is a known project or a git repository.
  for (let i = 0; i < chain.length; i++) {
    const dir = chain[i]
    const known = byRoot.get(key(dir))
    if (known) {
      // Unless a folder full of other projects lies in between.
      const shelf = chain.slice(0, i).findIndex(d => holdsProjects(d, reg))
      if (shelf === 0) return { none: true, dir: start }
      if (shelf > 0) return fresh(chain[shelf - 1])
      return { name: known, root: dir }
    }
    if (exists(path.join(dir, '.git'))) {
      const git = gitInfo(dir)
      const name = byRoot.get(key(git.root)) || (git.remote && Object.keys(reg).find(n => reg[n].remote === git.remote))
      if (name) return { name, root: git.root, remote: git.remote }
      return fresh(git.root, git.remote)
    }
  }

  // 2. No repository. The project is the folder right below a shelf.
  if (!chain.length || isCommon(start, userHome) || holdsProjects(start, reg)) return { none: true, dir: start }
  for (let i = 1; i < chain.length; i++) {
    if (SHELVES.has(fold(path.basename(chain[i]))) || holdsProjects(chain[i], reg)) return fresh(chain[i - 1])
  }
  // 3. Otherwise the topmost folder with a manifest, or simply this folder.
  return fresh(chain.findLast(d => MANIFESTS.some(f => exists(path.join(d, f)))) || start)

  function fresh(root, remote = '') {
    const base = slug(path.basename(root))
    const name = freeName(reg, root)
    // Same name, but its folder is gone: probably moved. Say so, never assume.
    const moved = reg[base] && !reg[base].roots.some(exists) ? base : ''
    return { name, root, remote, fresh: true, moved }
  }
}

/** Two folders called "backend" are two projects: backend and client-backend. */
function freeName(reg, root) {
  const base = slug(path.basename(root))
  const long = slug(`${path.basename(path.dirname(root))}-${base}`)
  if (!reg[base]) return base
  if (!reg[long]) return long
  for (let i = 2; ; i++) if (!reg[`${base}-${i}`]) return `${base}-${i}`
}

/**
 * The brain only works where the user said "brain accept". That puts a project
 * into the registry; "brain accept off" marks it there, so its notes can wait.
 */
export function accepted(home, p) {
  const e = !p.none && !p.fresh && registry(home)[p.name]
  return !!e && !e.off
}

/** Called by "brain accept" and "brain init", and when a known project is saved from a new folder. */
export function register(home, p) {
  const owns = (reg, name) => reg[name]?.roots.some(r => key(r) === key(p.root))
  const reg = registry(home)
  if (owns(reg, p.name) && (!p.remote || reg[p.name].remote)) return p.name
  return changeRegistry(home, reg => {
    // Another agent may have taken the name in the meantime.
    const name = p.fresh && reg[p.name] && !owns(reg, p.name) ? freeName(reg, p.root) : p.name
    const e = reg[name] ||= { roots: [] }
    for (const n in reg) if (n !== name) reg[n].roots = reg[n].roots.filter(r => key(r) !== key(p.root))
    e.roots = [p.root, ...e.roots.filter(r => key(r) !== key(p.root))].slice(0, 8)
    if (p.remote) e.remote = p.remote
    return name
  })
}

/** -p NAME: a full name or the only one that starts with it. */
export function byName(home, wanted) {
  const reg = registry(home)
  const s = slug(wanted)
  if (reg[s]) return { name: s, root: reg[s].roots[0] }
  const hits = Object.keys(reg).filter(n => n.startsWith(s))
  if (hits.length === 1) return { name: hits[0], root: reg[hits[0]].roots[0] }
  const all = Object.keys(reg)
  throw new BrainError(`no project "${wanted}". ${all.length ? `Known: ${all.join(', ')}` : 'No projects yet.'}. New one: cd into its folder and run brain accept`)
}

/** Known projects in or below a folder, for the "which project?" question. */
export function below(dir, home) {
  const reg = registry(home)
  const k = key(real(dir))
  const sep = k.endsWith(path.sep) ? k : k + path.sep
  return Object.keys(reg).filter(n => reg[n].roots.some(r => key(r).startsWith(sep)))
}

/** Project folders directly inside a shelf that have no notes yet. */
export function candidates(dir) {
  let list
  try { list = fs.readdirSync(dir, { withFileTypes: true }) } catch { return [] }
  return list.slice(0, 400).filter(e => e.isDirectory() && e.name[0] !== '.' && ['.git', ...MANIFESTS].some(f => exists(path.join(dir, e.name, f)))).map(e => e.name)
}
