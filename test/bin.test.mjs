import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ENTRY, selfName } from '../src/cli.mjs'
import { copy } from '../src/skills.mjs'
import { world } from './kit.mjs'

const start = (w, cwd, args, input = '') => spawnSync(process.execPath, [ENTRY, ...args], { cwd, input, encoding: 'utf8', env: { ...process.env, BRAIN_HOME: w.home, HOME: w.userHome, USERPROFILE: w.userHome, BRAIN_TODAY: '2026-01-15', BRAIN_CMD: '' } })

test('the real program: output, errors, exit codes', t => {
  const w = world(t)
  const shop = w.repo('dükkan')
  let r = start(w, shop, ['add', 'd: too early'])
  assert.equal(r.status, 1)
  assert.match(r.stderr, /^NOT SAVED\. brain: off in dukkan/)
  r = start(w, shop, ['accept'])
  assert.match(r.stdout, /^brain is on in dukkan/)
  r = start(w, shop, ['add', 'd: ödeme kuruş olarak tutulur, ondalık değil: yuvarlama'])
  assert.deepEqual([r.stdout, r.stderr, r.status], ['saved d1\n', '', 0])
  r = start(w, shop, ['find', 'odeme'])
  assert.equal(r.stdout, 'd1 ödeme kuruş olarak tutulur, ondalık değil: yuvarlama\n')
  r = start(w, shop, ['get', '77'])
  assert.deepEqual([r.stdout, r.stderr, r.status], ['', 'no note 77 in this project\n', 1])
  r = start(w, shop, ['add'], '')
  assert.equal(r.status, 1)
  r = start(w, shop, ['add', 'f: second'])
  r = start(w, shop, ['hook', 'claude'], JSON.stringify({ hook_event_name: 'SessionStart', cwd: shop }))
  assert.match(JSON.parse(r.stdout).hookSpecificOutput.additionalContext, /^brain: dukkan, 2 notes/)
  r = start(w, shop, ['mcp'], '{"jsonrpc":"2.0","id":1,"method":"ping"}\n')
  assert.equal(r.stdout, '{"jsonrpc":"2.0","id":1,"result":{}}\n')
})

/** Every shell that agents run hooks with on this computer. */
const SHELLS = process.platform === 'win32'
  ? ['cmd.exe', 'powershell.exe', 'pwsh.exe', 'C:\\Program Files\\Git\\bin\\bash.exe']
  : ['/bin/sh', '/bin/bash', '/bin/zsh']

test('the hooks that setup writes run in every shell, also from folders with spaces and Turkish letters', t => {
  const w = world(t)
  const program = w.dir('Ayşe Yılmaz', 'npm', 'agent-brain')
  for (const f of ['bin', 'src', 'skills', 'package.json']) copy(path.join(path.dirname(path.dirname(ENTRY)), f), path.join(program, f))
  const env = { ...process.env, HOME: w.userHome, USERPROFILE: w.userHome, BRAIN_HOME: '', BRAIN_CMD: '' }
  const shop = w.repo('Projeler/çiçek dükkanı')
  const brain = (...args) => spawnSync(process.execPath, [path.join(program, 'bin', 'brain.mjs'), ...args], { cwd: shop, env, encoding: 'utf8' })
  brain('accept')
  const added = brain('add', 'd: ödeme iyzico ile, Stripe değil')
  assert.match(added.stdout + added.stderr, /^saved d1/)
  assert.match(brain('setup', 'claude', 'codex', 'gemini', 'cursor', '--yes').stdout, /Done\./)
  const config = (...f) => JSON.parse(fs.readFileSync(path.join(w.userHome, ...f), 'utf8')).hooks
  const commands = {
    claude: config('.claude', 'settings.json').UserPromptSubmit[0].hooks[0].command,
    codex: config('.codex', 'hooks.json').UserPromptSubmit[0].hooks[0].command,
    gemini: config('.gemini', 'settings.json').BeforeAgent[0].hooks[0].command,
    cursor: config('.cursor', 'hooks.json').beforeSubmitPrompt[0].command,
  }
  const found = SHELLS.filter(s => !spawnSync('exit 0', { shell: s }).error)
  t.diagnostic(`shells: ${found.join(', ')}`)
  assert.ok(found.length > (process.platform === 'win32' ? 2 : 0))
  for (const shell of found) for (const [agent, command] of Object.entries(commands)) {
    const r = spawnSync(command, { shell, cwd: w.userHome, env, encoding: 'utf8', input: JSON.stringify({ cwd: shop, prompt: '/yardım', hook_event_name: 'UserPromptSubmit' }) })
    assert.deepEqual([r.stderr, r.status], ['', 0], `${agent} in ${shell}: ${command}`)
    const answer = JSON.parse(r.stdout)
    assert.match(answer.reason || answer.user_message, /ortak belleği\n[\s\S]*Bu proje: cicek-dukkani, 1 not\n/, `${agent} in ${shell}`)
  }
})

test('notes can be piped in, and an input that never ends does not hang', { skip: process.platform === 'win32' }, async t => {
  const w = world(t)
  const shop = w.repo('shop')
  const env = { ...process.env, BRAIN_HOME: w.home, HOME: w.userHome, NODE: process.execPath, ENTRY }
  await w.brain(shop, 'accept')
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
