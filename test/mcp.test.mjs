import assert from 'node:assert/strict'
import fs from 'node:fs'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { TOOL, serve } from '../src/mcp.mjs'
import { tokens } from '../src/text.mjs'
import { world } from './kit.mjs'

async function talk(w, cwd, messages) {
  const input = new PassThrough()
  const output = new PassThrough()
  let text = ''
  output.on('data', d => { text += d })
  const done = serve({ cwd, env: { ...w.env, BRAIN_CMD: '' }, home: w.home, userHome: w.userHome, input, output })
  for (const m of messages) input.write((typeof m === 'string' ? m : JSON.stringify({ jsonrpc: '2.0', ...m })) + '\n')
  input.end()
  await done
  return text.trim().split('\n').filter(Boolean).map(l => JSON.parse(l))
}
const call = (id, args) => ({ id, method: 'tools/call', params: { name: 'brain', arguments: args } })
const text = m => m.result.content[0].text

test('handshake, one small tool, errors', async t => {
  const w = world(t)
  const out = await talk(w, w.repo('shop'), [
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {} } },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/list' },
    { id: 3, method: 'ping' },
    { id: 4, method: 'resources/list' },
    'not json',
    { id: 5, method: 'tools/call', params: { name: 'other' } },
  ])
  assert.equal(out[0].result.protocolVersion, '2025-03-26')
  assert.deepEqual(out[1].result.tools.map(t => t.name), ['brain'])
  assert.deepEqual(out[2].result, {})
  assert.equal(out[3].error.code, -32601)
  assert.equal(out[4].error.code, -32700)
  assert.equal(out[5].error.code, -32602)
  assert.equal(out.length, 6)
  // Sent with every request, so it has to stay tiny: 53 real tokens today.
  assert.ok(tokens(JSON.stringify(TOOL)) < 100)
})

test('the tool does what the command does', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  const [off] = await talk(w, shop, [call(1, {})])
  assert.match(text(off), /^brain: off in shop/)
  await w.brain(shop, 'accept')
  const out = await talk(w, shop, [
    call(1, {}), call(2, { cmd: `add 'd: don't use Mongo: relational data' "b: it said \\"no\\""` }), call(3, { cmd: 'brain find mongo' }),
    call(4, { cmd: 'nonsense' }), call(5, { cmd: 'setup --yes' }), { id: 6, method: 'prompts/list' }, { id: 7, method: 'prompts/get', params: { name: 'connect' } },
  ])
  assert.match(text(out[0]), /^brain: shop, no notes yet/)
  assert.equal(text(out[1]), 'saved d1\nsaved b2')
  assert.equal(text(out[2]), "d1 don't use Mongo: relational data")
  assert.ok(out[3].result.isError)
  assert.match(text(out[4]), /run this in a terminal/)
  assert.equal(out[5].result.prompts[0].name, 'connect')
  assert.match(out[6].result.messages[0].content.text, /b2 it said "no"/)
})

test('the settings for other apps point to files that exist', async t => {
  const w = world(t)
  const { brain } = JSON.parse(await w.brain(w.userHome, 'mcp', 'config')).mcpServers
  assert.ok(fs.existsSync(brain.command) && fs.existsSync(brain.args[0]))
  assert.equal(brain.args[1], 'mcp')
})

test('the project comes from the app or from the call', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  const clinic = w.repo('clinic')
  await w.brain(shop, 'add', 'f: shop note')
  await w.brain(clinic, 'add', 'f: clinic note')
  const out = await talk(w, w.userHome, [
    { id: 1, method: 'initialize', params: { protocolVersion: '2099-01-01', capabilities: { roots: {} } } },
    { method: 'notifications/initialized' },
    { id: 'roots', result: { roots: [{ uri: pathToFileURL(clinic).href }] } },
    call(2, {}), call(3, { dir: shop }), call(4, { cmd: '-p shop' }), call(5, { dir: 'shop' }), call(6, { cmd: "add 'f: lost'", dir: `${shop}/typo` }),
  ])
  assert.equal(out[0].result.protocolVersion, '2025-11-25')
  assert.deepEqual([out[1].id, out[1].method], ['roots', 'roots/list'])
  assert.match(text(out[2]), /clinic note/)
  assert.match(text(out[3]), /shop note/)
  assert.match(text(out[4]), /shop note/)
  assert.match(text(out[5]), /shop note/)
  assert.ok(out[6].result.isError)
  assert.match(text(out[6]), /^no such folder/)
})
