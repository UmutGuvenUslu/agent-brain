import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ENTRY } from '../src/cli.mjs'
import { Index } from '../src/search.mjs'
import { abandoned, load, parse, serialize } from '../src/store.mjs'
import { world } from './kit.mjs'

test('a notes file survives a round trip unchanged', () => {
  const src = `# shop

> now: cart done; next: checkout (2026-01-15)

- 1 d! Postgres, not Mongo: relational data [[3]] [[7]] (2026-01-02)
    first line of detail
      indented code stays indented
- 2 b crash on start (old: 3) (2026-01-03)
- 3 f plain
`
  const doc = parse(src)
  assert.equal(doc.now.text, 'cart done; next: checkout')
  assert.deepEqual(doc.notes[0], { id: 1, type: 'd', pin: true, text: 'Postgres, not Mongo: relational data', date: '2026-01-02', links: [3, 7], detail: ['first line of detail', '  indented code stays indented'], after: [] })
  assert.equal(doc.notes[1].text, 'crash on start (old: 3)')
  assert.equal(serialize(doc, 'shop'), src)
})

test('hand written lines are kept and get a number', () => {
  const doc = parse('# my notes\r\nsome intro\r\n- d: use tabs\r\n* just a line\r\n- 5 f numbered\r\n## a heading\r\nfree text\r\n- 5 f same number\r\n')
  assert.deepEqual(doc.head, ['# my notes', 'some intro'])
  assert.deepEqual(doc.notes.map(n => [n.id, n.type, n.text]), [[6, 'd', 'use tabs'], [7, 'f', 'just a line'], [5, 'f', 'numbered'], [8, 'f', 'same number']])
  const again = serialize(doc, 'x')
  for (const part of ['some intro', '## a heading', 'free text']) assert.ok(again.includes(part), part)
})

test('numbers are never used twice, so old links stay right', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  await w.brain(shop, 'add', 'd: one apple', 'd: two pears')
  await w.brain(shop, 'rm', '2')
  assert.match(await w.brain(shop, 'add', 'd: three plums'), /saved d3/)
})

test('notes are private files', { skip: process.platform === 'win32' }, async t => {
  const w = world(t)
  await w.brain(w.repo('shop'), 'add', 'd: one')
  assert.equal(fs.statSync(path.join(w.home, 'projects', 'shop', 'notes.md')).mode & 0o777, 0o600)
  assert.equal(fs.statSync(w.home).mode & 0o777, 0o700)
})

test('many agents writing at the same time lose nothing', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  await w.brain(shop, 'accept')
  const env = { ...process.env, ...w.env, BRAIN_HOME: w.home }
  const names = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliet', 'kilo', 'lima']
  const codes = await Promise.all(names.map(n => new Promise(done => {
    const p = spawn(process.execPath, [ENTRY, 'add', `f: ${n} was here`], { cwd: shop, env, stdio: 'ignore' })
    p.on('close', done)
  })))
  assert.deepEqual(codes, names.map(() => 0))
  const { notes } = load(w.home, 'shop')
  assert.deepEqual(notes.map(n => n.text.split(' ')[0]).sort(), names)
  assert.deepEqual(notes.map(n => n.id).sort((a, b) => a - b), names.map((_, i) => i + 1))
  assert.deepEqual(fs.readdirSync(path.join(w.home, 'projects', 'shop')), ['notes.md'])
})

test('a lock left behind by a crash does not block for ever', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  await w.brain(shop, 'add', 'f: one')
  const lock = w.file(path.join(w.home, 'projects', 'shop', '.lock'))
  const old = new Date(Date.now() - 60000)
  fs.utimesSync(lock, old, old)
  assert.match(await w.brain(shop, 'add', 'f: two more'), /saved f2/)
})

test('a slow agent that still runs keeps its lock', t => {
  const w = world(t)
  const lock = path.join(w.base, '.lock')
  const held = (pid, seconds) => {
    w.file(lock, String(pid))
    const then = new Date(Date.now() - seconds * 1000)
    fs.utimesSync(lock, then, then)
    return !abandoned(lock)
  }
  const gone = spawnSync(process.execPath, ['-e', '']).pid
  assert.equal(held(process.pid, 60), true)
  assert.equal(held(gone, 60), false)
  assert.equal(held(gone, 2), true)
  assert.equal(held(process.pid, 3600), false)
})

test('saving reads every note once, however many are added', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  await w.brain(shop, 'add', ...Array.from({ length: 30 }, (_, i) => `f: widget${i} talks to gadget${i}`))
  const add = Index.prototype.add
  let seen = 0
  t.after(() => { Index.prototype.add = add })
  Index.prototype.add = function (n) { seen++; return add.call(this, n) }
  await w.brain(shop, 'add', ...Array.from({ length: 20 }, (_, i) => `f: rocket${i} talks to planet${i}`))
  assert.equal(seen, 50)
})

test('without write access the agent is told what to do', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async t => {
  const w = world(t)
  const shop = w.repo('shop')
  await w.brain(shop, 'add', 'f: one')
  const dir = path.join(w.home, 'projects', 'shop')
  fs.chmodSync(dir, 0o500)
  fs.chmodSync(w.home, 0o500)
  try {
    assert.match(await w.fails(shop, 'add', 'f: two'), /^NOT SAVED: no write access.*run this brain command again on its own, outside the sandbox.*brain setup$/)
  } finally {
    fs.chmodSync(w.home, 0o700)
    fs.chmodSync(dir, 0o700)
  }
})
