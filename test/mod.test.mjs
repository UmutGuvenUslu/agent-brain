import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { register, words } from '../mod/hooks/register.mjs'
import { world } from './kit.mjs'

/** Stands in for Claude Code: only what the mod uses, with real files and real processes. */
function claude(w, cwd, taken = []) {
  const hooks = []
  const added = []
  const env = { ...process.env, BRAIN_HOME: w.home, BRAIN_NO_OPEN: '1', BRAIN_NO_CLIP: '1', BRAIN_CMD: '' }
  const $ = {
    env: { get: async name => ({ HOME: w.userHome })[name] },
    fs: { read: async f => fs.readFileSync(f, 'utf8') },
    session: { cwd: async () => cwd, id: async () => 's1' },
    command: { register: async c => { if (taken.includes(c.name)) throw new Error('refused'); added.push(c.name) } },
    process: { run: async ([file, ...args], o) => { const r = spawnSync(file, args, { cwd: o.cwd, input: o.stdin, env, encoding: 'utf8' }); if (r.error) throw r.error; return r } },
  }
  register((event, ...rest) => hooks.push({ event, match: rest.length > 1 ? rest[0].command : '', fn: rest.at(-1) }))
  return {
    added,
    start: () => hooks.find(h => h.event === 'session.start').fn($, { cwd }, async e => e),
    type: (command, args = '') => hooks.find(h => h.event === 'command.run' && h.match === command).fn($, { command, args }),
  }
}

test('the commands of the mod show what the brain says, for the person alone', async t => {
  const w = world(t)
  const shop = w.repo("Projeler/Ayşe'nin dükkanı")
  await w.brain(shop, 'add', 'd: tabs')
  w.dir('.claude')
  await w.brain(w.userHome, 'setup', 'claude', '--yes')
  const c = claude(w, shop)
  for (const [command, args, good] of [
    ['yardim', '', /Bu proje: ayse-nin-dukkani, 1 not\n/], ['brain-help', '', /This project: ayse-nin-dukkani, 1 note\n/],
    ['harita', '', /haritası tarayıcıda açıldı/], ['brain-view', '', /map in your browser/],
    ['sync', '', /BRAIN1:/], ['sync', 'get nonsense', /Geçersiz sync kodu/], ['sync', 'foo', /^`\/sync`/],
  ]) {
    const answer = await c.type(command, args)
    assert.match(answer.text, good, `${command} ${args}`)
    assert.equal(answer.isTextDisplayOnly, true)
  }
  const code = /BRAIN1:\S+/.exec((await c.type('sync')).text)[0]
  assert.match((await c.type('sync', `get ${code}`)).text, /1 zaten mevcuttu/)
})

test('without setup it says so, and a name that is taken stops no other', async t => {
  const w = world(t)
  const c = claude(w, w.repo('shop'), ['yardim', 'brain-help'])
  assert.match((await c.type('yardim')).text, /brain setup/)
  assert.deepEqual(await c.start(), { cwd: w.dir('shop') })
  assert.deepEqual(c.added, ['harita', 'sync', 'brain-view'])
})

test('the command from the settings is split like a shell does', () => {
  assert.deepEqual(words(`/usr/bin/node '/a b/it'\\''s/brain.mjs' hook claude brain`), ['/usr/bin/node', "/a b/it's/brain.mjs", 'hook', 'claude', 'brain'])
  assert.deepEqual(words('node "C:/Ayşe Y/brain.mjs" hook claude'), ['node', 'C:/Ayşe Y/brain.mjs', 'hook', 'claude'])
})
