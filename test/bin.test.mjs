import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ENTRY, selfName } from '../src/cli.mjs'
import { world } from './kit.mjs'

const start = (w, cwd, args, input = '') => spawnSync(process.execPath, [ENTRY, ...args], { cwd, input, encoding: 'utf8', env: { ...process.env, BRAIN_HOME: w.home, HOME: w.userHome, USERPROFILE: w.userHome, BRAIN_TODAY: '2026-01-15', BRAIN_CMD: '' } })

test('the real program: output, errors, exit codes', t => {
  const w = world(t)
  const shop = w.repo('dükkan')
  let r = start(w, shop, ['add', 'd: ödeme kuruş olarak tutulur, ondalık değil: yuvarlama'])
  assert.deepEqual([r.stdout, r.stderr, r.status], ['saved d1\n', '', 0])
  r = start(w, shop, ['find', 'odeme'])
  assert.equal(r.stdout, 'd1 ödeme kuruş olarak tutulur, ondalık değil: yuvarlama\n')
  r = start(w, shop, ['get', '77'])
  assert.deepEqual([r.stdout, r.stderr, r.status], ['', 'no note 77 in this project\n', 1])
  r = start(w, shop, ['add'], '')
  assert.equal(r.status, 1)
  r = start(w, shop, ['add', 'f: second'])
  r = start(w, shop, ['hook', 'claude'], JSON.stringify({ hook_event_name: 'SessionStart', cwd: shop }))
  assert.match(r.stdout, /^brain: dukkan, 2 notes/)
  r = start(w, shop, ['mcp'], '{"jsonrpc":"2.0","id":1,"method":"ping"}\n')
  assert.equal(r.stdout, '{"jsonrpc":"2.0","id":1,"result":{}}\n')
})

test('notes can be piped in, and an input that never ends does not hang', { skip: process.platform === 'win32' }, async t => {
  const w = world(t)
  const shop = w.repo('shop')
  const env = { ...process.env, BRAIN_HOME: w.home, HOME: w.userHome, NODE: process.execPath, ENTRY }
  for (const [text, args] of [['piped', 'add'], ['dash', 'add -']]) {
    const r = spawnSync('sh', ['-c', `printf 'd: ${text} note\n    its detail\nb: ${text} second\n' | "$NODE" "$ENTRY" ${args}`], { cwd: shop, env, encoding: 'utf8' })
    assert.deepEqual([r.stderr, r.status], ['', 0])
    assert.match(r.stdout, /^saved d\d.*\nsaved b\d/)
  }
  assert.match(w.notes('shop'), /- 1 d piped note \(.*\)\n    its detail\n- 2 b piped second/)
  const p = spawn(process.execPath, [ENTRY, 'add'], { cwd: shop, env, stdio: ['pipe', 'ignore', 'pipe'] })
  const code = await new Promise(done => { p.on('exit', done); setTimeout(() => { p.kill(); done('hangs') }, 8000).unref() })
  assert.equal(code, 1)
})

test('it calls itself "brain" only when that works', { skip: process.platform === 'win32' }, t => {
  const w = world(t)
  const bin = w.dir('bin')
  assert.equal(selfName({ PATH: bin }), `node ${/\s/.test(ENTRY) ? JSON.stringify(ENTRY) : ENTRY}`)
  fs.symlinkSync(ENTRY, path.join(bin, 'brain'))
  assert.equal(selfName({ PATH: bin }), 'brain')
})

test('on Windows the npm shim is recognised', { skip: process.platform !== 'win32' }, t => {
  const w = world(t)
  const bin = w.dir('bin')
  w.file(path.join(bin, 'brain.cmd'), '@node "%~dp0\\node_modules\\agent-brain\\bin\\brain.mjs" %*')
  assert.equal(selfName({ Path: bin }), 'brain')
})
