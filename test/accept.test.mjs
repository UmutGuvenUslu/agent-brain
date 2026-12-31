import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { registry } from '../src/store.mjs'
import { world } from './kit.mjs'

const hook = async (w, cwd, agent, ev) => (await w.raw('/', ['hook', agent, 'brain'], { stdin: JSON.stringify({ cwd, session_id: 's', ...ev }) })).out
const START = { hook_event_name: 'SessionStart', source: 'startup' }
const say = prompt => ({ hook_event_name: 'UserPromptSubmit', prompt })
const heard = out => out && JSON.parse(out).hookSpecificOutput.additionalContext

test('without accept every hook is silent and nothing can be read or saved', async t => {
  const w = world(t)
  await w.brain(w.repo('other'), 'add', 'b: login loop in Safari: SameSite cookie')
  const shop = w.repo('shop')
  w.file(path.join(shop, 'package.json'), '{}')
  assert.equal(await hook(w, shop, 'claude', START), '')
  // Not even the reminder to save something.
  for (let i = 0; i < 14; i++) assert.equal(await hook(w, shop, 'claude', say(`login loop in Safari ${i}`)), '')
  for (const agent of ['gemini', 'cursor', 'antigravity']) assert.equal(await hook(w, shop, agent, START), '{}', agent)
  for (const args of [['add', 'd: x'], ['now', 'x'], ['skill', 'new', 'ship', 'when', 'how']]) assert.match(await w.fails(shop, ...args), /^NOT SAVED\. brain: off in shop/, args[0])
  for (const args of [['find', 'login'], ['get', '1'], ['get', 'other:1'], ['suggest', 'login safari'], ['pack'], ['view', '--no-open']]) assert.match(await w.fails(shop, ...args), /^brain: off in shop.*Only if the user wants it here: brain accept$/, args.join(' '))
  assert.match(await w.brain(shop), /^brain: off in shop/)
  assert.deepEqual(Object.keys(registry(w.home)), ['other'])
  assert.ok(!fs.existsSync(path.join(w.home, 'projects', 'shop')))
})

test('accept turns it on, also from a folder inside the project and for a session that is already open', async t => {
  const w = world(t)
  await w.brain(w.repo('other'), 'accept')
  const shop = w.repo('shop')
  await hook(w, shop, 'claude', START)
  assert.match(await w.brain(w.dir('shop', 'src'), 'accept'), /^brain is on in shop\. Off again: brain accept off\nbrain: shop, no notes yet\.\nSave every decision/)
  assert.match(heard(await hook(w, shop, 'claude', say('hello'))), /^brain: shop, no notes yet/)
  assert.equal(await hook(w, shop, 'claude', say('hello again')), '')
  assert.equal(await w.brain(shop, 'add', 'd: tabs'), 'saved d1')
  assert.match(await w.brain(shop, 'accept'), /^brain is on in shop[\s\S]*brain: shop, 1 note\./)
  assert.match(await w.brain(shop, 'kabul'), /^brain is on in shop/)
})

test('a session that starts again after accept does not get the memory twice', async t => {
  const w = world(t)
  await w.brain(w.repo('other'), 'accept')
  const shop = w.repo('shop')
  await hook(w, shop, 'claude', START)
  await w.brain(shop, 'accept')
  assert.match(heard(await hook(w, shop, 'claude', { ...START, source: 'clear' })), /^brain: shop/)
  assert.equal(await hook(w, shop, 'claude', say('hello')), '')
})

test('accept off silences a project and keeps its notes', async t => {
  const w = world(t)
  const shop = w.repo('code/shop')
  const clinic = w.repo('code/clinic')
  await w.brain(clinic, 'accept')
  await w.brain(shop, 'add', 'b: login loop in Safari: SameSite cookie')
  const before = w.notes('shop')
  assert.match(await w.brain(shop, 'accept', 'off'), /^brain is off in shop.*notes are kept/)
  assert.equal(await w.brain(shop, 'accept', 'off'), 'brain is already off in shop')
  assert.equal(await hook(w, shop, 'claude', START), '')
  assert.equal(await hook(w, shop, 'claude', say('the login loop in Safari')), '')
  await w.fails(shop, 'add', 'd: x')
  await w.fails(shop, 'rm', '1')
  await w.fails(clinic, '-p', 'shop', 'find', 'login')
  assert.equal(w.notes('shop'), before)
  // Other projects and the folder above do not bring it back either.
  assert.equal(await w.brain(clinic, 'suggest', 'safari login'), 'no other projects to learn from yet')
  const code = path.dirname(shop)
  assert.doesNotMatch(await w.brain(code), /shop/)
  assert.doesNotMatch(heard(await hook(w, code, 'claude', { ...START, session_id: 'c' })), /shop/)
  assert.equal(await hook(w, code, 'claude', { ...say('work on shop'), session_id: 'c' }), '')
  assert.match(await w.brain(clinic, 'projects'), /shop {2}1 note, off/)
  assert.match(await w.brain(clinic, '-p', 'shop', 'accept'), /^brain is on in shop[\s\S]*b1 login loop/)
  assert.match(heard(await hook(w, shop, 'claude', { ...START, session_id: 'n' })), /^brain: shop, 1 note\./)
})

test('a project turned off while a folder above it is open stops there too', async t => {
  const w = world(t)
  const shop = w.repo('code/shop')
  await w.brain(shop, 'add', 'b: login loop in Safari: SameSite cookie')
  await w.brain(w.repo('code/clinic'), 'accept')
  const code = path.dirname(shop)
  await hook(w, code, 'claude', START)
  assert.match(heard(await hook(w, code, 'claude', say('work on shop'))), /^brain: shop, 1 note/)
  await w.brain(shop, 'add', 'b: XK4711 in export: lock the table')
  await w.brain(shop, 'accept', 'off')
  assert.equal(await hook(w, code, 'claude', say('XK4711 again')), '')
})

test('folders that are no project are never accepted by accident', async t => {
  const w = world(t)
  w.repo('code/a')
  w.repo('code/b')
  for (const d of [w.userHome, w.dir('Desktop'), w.dir('code')]) for (const args of [['accept'], ['accept', 'off']]) await w.fails(d, ...args)
  assert.ok(!fs.existsSync(w.home))
})

test('a moved project says where its notes are, also through the hook', async t => {
  const w = world(t)
  const a = w.repo('old/shop')
  await w.brain(a, 'add', 'd: tabs')
  const b = path.join(w.dir('new'), 'shop')
  fs.renameSync(a, b)
  assert.equal(heard(await hook(w, b, 'claude', START)), 'brain: if this is the "shop" project moved here (1 note): brain init shop')
  await w.brain(b, 'init', 'shop')
  assert.match(heard(await hook(w, b, 'claude', START)), /^brain: shop, 1 note\./)
})

test('the guide and the map tell that the brain is off', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  const shown = async m => JSON.parse(await hook(w, shop, 'claude', say(m))).reason
  assert.match(await shown('/yardim'), /Bu proje: shop\. Brain burada kapalı/)
  assert.match(await shown('/brain-help'), /This project: shop\. The brain is off here/)
  assert.match(await shown('/harita'), /kapalı.*brain accept/)
})

test('sync only works where the brain is on, in the terminal and in a chat', async t => {
  const w = world(t)
  const chat = async (cwd, m, session_id = 's') => JSON.parse((await w.raw('/', ['hook', 'claude', 'brain'], { stdin: JSON.stringify({ cwd, session_id, ...say(m) }) })).out).reason
  const from = w.repo('one/shop')
  await w.brain(from, 'add', 'd: tabs, not spaces', 'b: XK4711 in export: lock the table')
  const code = /BRAIN1:\S+/.exec(await w.brain(from, 'sync'))[0]
  // What the chat tells you to paste works in a chat and in a terminal.
  assert.match(await chat(from, 'brain sync'), new RegExp(`^brain sync get ${code}$`, 'm'))

  const to = w.repo('two/store')
  assert.match(await chat(to, '/sync'), /store.*kapalı.*brain accept/)
  assert.match(await chat(to, `/sync get ${code}`), /store.*kapalı.*brain accept/)
  assert.match(await w.fails(to, 'sync'), /^brain: off in store/)
  assert.match(await w.fails(to, 'sync', 'get', code), /^NOT SAVED\. brain: off in store/)
  assert.deepEqual(Object.keys(registry(w.home)), ['shop'])

  await w.brain(to, 'accept')
  assert.match(await w.brain(to, 'sync', 'get', code), /2 yeni not eklendi/)
  assert.match(await w.brain(to, 'sync', 'get', code), /0 yeni not eklendi, 2 zaten mevcuttu/)
  assert.match(w.notes('store'), /tabs, not spaces/)
})

test('sync from a folder of several projects does not turn that folder into one', async t => {
  const w = world(t)
  const shop = w.repo('code/shop')
  await w.brain(shop, 'add', 'd: tabs')
  await w.brain(w.repo('code/clinic'), 'accept')
  const code = /BRAIN1:\S+/.exec(await w.brain(shop, 'sync'))[0]
  const shelf = path.dirname(shop)
  await hook(w, shelf, 'claude', START)
  await hook(w, shelf, 'claude', say('work on shop'))
  assert.match(JSON.parse(await hook(w, shelf, 'claude', say(`brain sync get ${code}`))).reason, /shop.*zaten mevcuttu/)
  assert.deepEqual(registry(w.home).shop.roots, [shop])
})
