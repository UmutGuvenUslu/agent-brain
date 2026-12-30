// A throwaway computer for every test: own home folder, own brain, own projects.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { run } from '../src/cli.mjs'

export function world(t) {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'brain-test-')))
  t.after(() => fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }))
  const userHome = path.join(base, 'home')
  const home = path.join(userHome, '.agent-brain')
  fs.mkdirSync(userHome)
  const env = { BRAIN_TODAY: '2026-01-15', BRAIN_CMD: 'brain', BRAIN_DEBUG: '1' }
  const w = {
    base, userHome, home, env,

    dir(...parts) {
      const d = path.join(userHome, ...parts)
      fs.mkdirSync(d, { recursive: true })
      return d
    },

    file(file, text = '') {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, text)
      return file
    },

    repo(name, remote) {
      const d = w.dir(...name.split('/'))
      w.file(path.join(d, '.git', 'config'), `[core]\n\tbare = false\n${remote ? `[remote "origin"]\n\turl = ${remote}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n` : ''}`)
      return d
    },

    raw: (cwd, args, ctx = {}) => run(args, { cwd, home, userHome, env, stdin: '', tty: false, ...ctx }),

    async brain(cwd, ...args) {
      const r = await w.raw(cwd, args)
      if (r.code) throw new Error(r.out)
      return r.out
    },

    async fails(cwd, ...args) {
      const r = await w.raw(cwd, args)
      if (!r.code) throw new Error(`should have failed, but printed: ${r.out}`)
      return r.out
    },

    notes: name => fs.readFileSync(path.join(home, 'projects', name, 'notes.md'), 'utf8'),
  }
  return w
}
