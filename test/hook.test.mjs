import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { world } from './kit.mjs'

const setup = async t => {
  const w = world(t)
  const shop = w.repo('code/shop')
  await w.brain(shop, 'add', 'd: Stripe for payments, not Adyen: faster start', 'b: Prisma P2024 pool timeout under load: connection_limit 20', 'f: deploys run from GitHub Actions')
  const raw = async (agent, ev, env = {}) => (await w.raw('/', ['hook', agent, 'brain'], { stdin: JSON.stringify({ cwd: shop, ...ev }), env: { ...w.env, ...env } })).out
  /** For Claude Code and Codex the text the model gets, for the others the whole answer. */
  const send = async (agent, ev) => {
    const out = await raw(agent, ev)
    const text = /^{/.test(out) && ['claude', 'codex'].includes(agent) && JSON.parse(out).hookSpecificOutput
    if (!text?.additionalContext) return out
    assert.equal(text.hookEventName, ev.hook_event_name)
    return text.additionalContext
  }
  return { w, shop, raw, send }
}
const START = { session_id: 's1', hook_event_name: 'SessionStart', source: 'startup' }
const say = (prompt, more) => ({ session_id: 's1', hook_event_name: 'UserPromptSubmit', prompt, ...more })

test('a session starts with the memory of its project', async t => {
  const { send } = await setup(t)
  for (const agent of ['claude', 'codex']) assert.match(await send(agent, START), /^brain: shop, 3 notes[\s\S]*d1 Stripe for payments/)
})

test('a message brings its note once, other messages bring nothing', async t => {
  const { w, shop, send } = await setup(t)
  await w.brain(shop, 'add', ...Array.from({ length: 40 }, (_, i) => `f: filler number ${i} about widget${i} and gadget${i}`), 'b: XK4711 when the export runs at midnight: lock the table first')
  const start = await send('claude', START)
  assert.doesNotMatch(await send('claude', say('ok, thanks')), /./)
  // Notes that were already in the start text are not repeated.
  const shown = /^b\d+ XK4711/m.test(start)
  assert.equal(await send('claude', say('the export failed with XK4711 again')), shown ? '' : 'From brain:\nb44 XK4711 when the export runs at midnight: lock the table first')
  assert.equal(await send('claude', say('XK4711 is still there')), '')
  assert.match(await send('claude', say('XK4711 in a new session', { session_id: 's2' })), /^From brain:\nb44/)
})

test('every agent gets the format it understands', async t => {
  const { send } = await setup(t)
  const gemini = JSON.parse(await send('gemini', START))
  assert.equal(gemini.hookSpecificOutput.hookEventName, 'SessionStart')
  assert.match(gemini.hookSpecificOutput.additionalContext, /^brain: shop/)
  assert.equal(await send('gemini', { session_id: 'g', hook_event_name: 'BeforeAgent', prompt: 'hello' }), '{}')
  const cursor = JSON.parse(await send('cursor', { conversation_id: 'c', hook_event_name: 'sessionStart' }))
  assert.match(cursor.additional_context, /^brain: shop/)
})

test('PowerShell on the way can not garble Turkish notes or folders', async t => {
  const { w, raw } = await setup(t)
  const shop = w.repo('Masaüstü/çiçekçi')
  await w.brain(shop, 'add', 'd: ödeme iyzico ile, Stripe değil: Türkiye’de kart işlemi')
  const events = { claude: 'SessionStart', codex: 'SessionStart', gemini: 'SessionStart', cursor: 'sessionStart', antigravity: 'SessionStart' }
  for (const [agent, event] of Object.entries(events)) {
    const out = await raw(agent, { cwd: shop, session_id: agent, hook_event_name: event })
    assert.match(out, /^[\x20-\x7e]+$/, agent)
    assert.match(JSON.stringify(JSON.parse(out)), /d1 ödeme iyzico ile, Stripe değil: Türkiye’de kart işlemi/, agent)
  }
  const broken = { cwd: undefined, workspace_roots: [shop.replace(/[^\x00-\x7f]/g, '?')], hook_event_name: 'sessionStart' }
  assert.match(await raw('cursor', broken, { CURSOR_PROJECT_DIR: shop }), /^{"additional_context":"brain: cicekci, 1 note/)
})

test('Antigravity: one answer per message, helpers do not load everything', async t => {
  const { shop, send } = await setup(t)
  const ev = (event, more) => ({ cwd: undefined, workspacePaths: [shop], conversationId: 'a1', rootConversationId: 'a1', hookEventName: event, ...more })
  const start = JSON.parse(await send('antigravity', ev('SessionStart')))
  assert.match(start.injectSteps[0].systemMessage.systemMessage, /^brain: shop, 3 notes/)
  const call = n => send('antigravity', ev('PreInvocation', { conversationId: 'a2', rootConversationId: 'a2', invocationNum: n, lastUserInput: 'P2024 in production' }))
  assert.match(JSON.parse(await call(0)).injectSteps[0].systemMessage.systemMessage, /^From brain:\nb2/)
  assert.equal(await call(1), '{}')
  assert.equal(await send('antigravity', ev('SessionStart', { conversationId: 'helper' })), '{}')
})

test('/yardim is answered by the hook, never by the model', async t => {
  const { w, shop, send } = await setup(t)
  await w.brain(shop, 'skill', 'new', 'ship-it', 'when shipping', '1. test 2. ship')
  const shown = {
    claude: o => o.decision === 'block' && o.hookSpecificOutput.suppressOriginalPrompt && o.reason,
    codex: o => o.decision === 'block' && o.reason,
    gemini: o => o.decision === 'deny' && o.reason,
    cursor: o => o.continue === false && o.user_message,
    antigravity: o => o.terminationBehavior === 'terminate' && o.injectSteps[0].systemMessage.systemMessage === '' && o.injectSteps[0].systemMessage.metadata.user_markdown,
  }
  const ask = async (agent, prompt) => {
    const out = await send(agent, agent === 'antigravity' ? { conversationId: 'y', hookEventName: 'PreInvocation', lastUserInput: prompt } : say(prompt, { session_id: 'y', hook_event_name: { gemini: 'BeforeAgent', cursor: 'beforeSubmitPrompt' }[agent] || 'UserPromptSubmit' }))
    return out.startsWith('{') && shown[agent](JSON.parse(out)) // other texts are for the model
  }
  const skills = fs.readdirSync(new URL('../skills/', import.meta.url))
  for (const agent of Object.keys(shown)) {
    const tr = await ask(agent, '/yardim')
    assert.match(tr, /modele gitmedi, token harcamadı[\s\S]*Bu proje: shop, 3 not\n/, agent)
    assert.match(await ask(agent, '/brain-help'), /did not go to the model[\s\S]*This project: shop, 3 notes\n/, agent)
    assert.equal(await ask(agent, '/yardim'), tr, `${agent}: twice in a row`)
  }
  const tr = await ask('claude', '/yardim')
  const en = await ask('claude', '/brain-help')
  for (const text of [tr, en]) {
    for (const s of skills) assert.equal(text.match(new RegExp(`^• ${s}: .+`, 'gm'))?.length, 1, s)
    assert.match(text, /^• ship-it \((?:bu proje|this project)\): when shipping$/m)
    assert.ok(text.length < 9000, 'Claude Code cuts hook texts at 10,000 characters')
  }
  // Every feature and command is explained in both languages.
  assert.equal(tr.match(/^• /gm).length, en.match(/^• /gm).length)
  assert.doesNotMatch(tr.split('ÖZELLİKLER')[1], /undefined|Write|Find the/)

  for (const m of ['yardım', 'YARDIM!', ' /yardım', '$yardim', '[$yardim](/x/SKILL.md)', 'brain yardim', '<ide_opened_file>src/a.js</ide_opened_file>\n/yardim']) assert.ok(await ask('codex', m), m)
  for (const m of ['bana yardım et', 'yardım lazım, testler kırık', '/yardim sayfası 404 veriyor', 'fix /yardim-merkezi', 'help', 'see docs/yardim']) assert.ok(!await ask('codex', m), m)
  // There /yardim is a command file, whatever follows it.
  assert.ok(await ask('claude', '/yardim skill nedir'))
  // Nothing is counted as shown or said, so the memory works on as before.
  assert.match(await send('claude', say('P2024 pool timeout again', { session_id: 'y' })), /^From brain:\nb2/)

  // /harita and /brain view open the visual map via hook (0 tokens)
  const prevNoOpen = process.env.BRAIN_NO_OPEN
  const prevNoClip = process.env.BRAIN_NO_CLIP
  process.env.BRAIN_NO_OPEN = '1'
  process.env.BRAIN_NO_CLIP = '1'
  try {
    const viewTr = await ask('antigravity', '/harita')
    assert.match(viewTr, /shop.*haritası tarayıcıda açıldı/)
    assert.ok(fs.existsSync(path.join(w.home, 'projects', 'shop', 'view.html')))
    const viewEn = await ask('antigravity', '/brain view')
    assert.match(viewEn, /Opened \*\*shop\*\* map/)
    assert.ok(!await ask('antigravity', 'harita sayfası ekle'))

    // /sync and /sync get transfer & smart-merge notes via hook (0 tokens)
    const exported = await ask('antigravity', '/sync')
    const codeMatch = /BRAIN1:[A-Za-z0-9_-]+/.exec(exported)
    assert.ok(codeMatch, 'hook /sync should output BRAIN1:... code')
    // Re-importing same code into same project skips all duplicates
    const sameImport = await ask('antigravity', `/sync get ${codeMatch[0]}`)
    assert.match(sameImport, /0 yeni not eklendi, 3 zaten mevcuttu/)

    // Importing into a brand-new device/project adds all 3 notes
    const other = w.repo('code/shop-device2')
    const impRaw = (await w.raw('/', ['hook', 'antigravity', 'brain'], {
      stdin: JSON.stringify({ cwd: other, conversationId: 'z', hookEventName: 'PreInvocation', lastUserInput: `/brain sync get ${codeMatch[0]}` }),
      env: w.env,
    })).out
    const impText = shown.antigravity(JSON.parse(impRaw))
    assert.match(impText, /3 yeni not eklendi/)
  } finally {
    if (prevNoOpen === undefined) delete process.env.BRAIN_NO_OPEN
    else process.env.BRAIN_NO_OPEN = prevNoOpen
    if (prevNoClip === undefined) delete process.env.BRAIN_NO_CLIP
    else process.env.BRAIN_NO_CLIP = prevNoClip
  }
})

test('in a folder of several projects nothing is loaded until one is named', async t => {
  const { w, shop, send } = await setup(t)
  const code = path.dirname(shop)
  await w.brain(w.repo('code/clinic'), 'add', 'd: clinic uses NestJS')
  const at = { cwd: code }
  assert.match(await send('claude', { ...START, ...at }), /^brain: several projects here.*run: brain -p NAME \((shop, clinic|clinic, shop)\)$/)
  assert.equal(await send('claude', say('hello there', at)), '')
  const out = await send('claude', say("let's work on the clinic today", at))
  assert.match(out, /^brain: clinic, 1 note\.[\s\S]*brain -p clinic add/)
  assert.doesNotMatch(out, /Stripe/)
  assert.equal(await send('claude', say('the clinic again', at)), '')
  // The conversation was shortened: the same project comes back by itself.
  assert.match(await send('claude', { ...START, ...at, source: 'compact' }), /^brain: clinic, 1 note/)
})

test('one short reminder when nothing was saved for a while', async t => {
  const { w, shop, send } = await setup(t)
  await send('claude', START)
  const out = []
  for (let i = 0; i < 12; i++) out.push(await send('claude', say(`step ${i}`)))
  assert.deepEqual(out.map(o => /^Nothing saved for 6 messages.*brain add$/.test(o)), [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1].map(Boolean))
  for (let i = 0; i < 4; i++) await send('claude', say(`more ${i}`))
  const file = path.join(w.home, 'projects', 'shop', 'notes.md')
  await w.brain(shop, 'add', 'd: something was saved')
  fs.utimesSync(file, new Date(), new Date(Date.now() + 5000))
  for (let i = 0; i < 5; i++) assert.equal(await send('claude', say(`after ${i}`)), '')
  assert.match(await send('claude', say('sixth')), /^Nothing saved/)
})

test('folders that are no project cost nothing or one line', async t => {
  const { w, send } = await setup(t)
  assert.equal(await send('claude', { ...START, cwd: w.dir('Desktop') }), '')
  assert.match(await send('claude', { ...START, cwd: w.dir('stuff', 'photos') }), /^brain: no memory for this folder yet\. To start one, run: brain$/)
  assert.equal(await send('claude', say('hello', { cwd: w.dir('Desktop') })), '')
})

test('a broken brain never breaks the session of an agent', async t => {
  const { w, shop, send } = await setup(t)
  const quiet = { env: { ...w.env, BRAIN_DEBUG: '' } }
  for (const stdin of ['', 'not json', '[]', '{"cwd": 5}', '{"hook_event_name":"SessionStart","cwd":"/does/not/exist"}']) assert.equal((await w.raw(shop, ['hook', 'claude'], { stdin, ...quiet })).code, 0, stdin)
  w.file(path.join(w.home, 'projects.json'), '{ broken')
  assert.deepEqual(await w.raw(shop, ['hook', 'claude'], { stdin: JSON.stringify({ ...START, cwd: shop }), ...quiet }), { out: '', code: 0 })
  assert.deepEqual(await w.raw(shop, ['hook', 'gemini'], { stdin: JSON.stringify({ ...START, cwd: shop }), ...quiet }), { out: '{}', code: 0 })
  assert.match(await send('claude', START), /not valid JSON/) // with BRAIN_DEBUG it tells why
})
