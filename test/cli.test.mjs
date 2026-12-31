import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { split } from '../src/cli.mjs'
import { load } from '../src/store.mjs'
import { tokens } from '../src/text.mjs'
import { world } from './kit.mjs'

const setup = t => { const w = world(t); return { w, dir: w.repo('shop'), b: (...a) => w.brain(path.join(w.userHome, 'shop'), ...a), no: (...a) => w.fails(path.join(w.userHome, 'shop'), ...a) } }

test('one call connects: manual, preferences, state and notes', async t => {
  const { b } = setup(t)
  await b('accept')
  assert.match(await b(), /^brain: shop, no notes yet\.\nSave every decision[\s\S]*skill onboard$/)
  await b('add', 'd: Postgres, not Mongo: relational data', 'p!: commit messages in English', 't: add refunds')
  await b('now', 'cart done; next: checkout')
  await b('me', 'answer in Turkish')
  const out = await b()
  for (const s of ['brain: shop, 3 notes', 'User: answer in Turkish', 'Now: cart done; next: checkout', 'd1 Postgres, not Mongo: relational data', 'p2 commit messages', 't3 add refunds']) assert.ok(out.includes(s), s)
})

test('connecting costs the same for 60 and for 3,000 notes', async t => {
  const { w, b } = setup(t)
  const kinds = ['d', 'b', 'f', 't', 'p']
  const nouns = 'invoice cart login search upload export mail stock coupon report'.split(' ')
  const note = i => `- ${i + 1} ${kinds[i % 5]} ${nouns[i % 10]} part ${i}: the ${nouns[(i * 7) % 10]} service answers slowly when batch ${i} is imported at night (2026-01-01)`
  await b('init')
  const size = async n => {
    w.file(path.join(w.home, 'projects', 'shop', 'notes.md'), `# shop\n\n${Array.from({ length: n }, (_, i) => note(i)).join('\n')}\n`)
    return tokens(await b())
  }
  const small = await size(60)
  const large = await size(3000)
  assert.ok(small < 520, `60 notes: ${small}`)
  assert.ok(Math.abs(large - small) < 40, `60 notes: ${small}, 3000 notes: ${large}`)
})

test('pinned notes always show, and every kind gets a place', async t => {
  const { b } = setup(t)
  await b('add', 'd!: the pinned decision about blue widgets')
  await b('add', ...Array.from({ length: 30 }, (_, i) => `p: preference number ${i} about topic${i}`), ...Array.from({ length: 30 }, (_, i) => `d: decision number ${i} about subject${i}`), ...Array.from({ length: 10 }, (_, i) => `b: bug number ${i} in module${i}`))
  const out = await b()
  assert.match(out, /pinned decision/)
  for (const k of ['p', 'd', 'b']) assert.match(out, new RegExp(`^${k}\\d+ `, 'm'), k)
})

test('add understands what agents actually type', async t => {
  const n = (...a) => split(a).map(x => [x.type, x.text, ...x.detail])
  assert.deepEqual(n('d: a b', 'b: c d'), [['d', 'a b'], ['b', 'c d']])
  assert.deepEqual(n('d: a b', 'the longer reason'), [['d', 'a b', 'the longer reason']])
  assert.deepEqual(n('no kind given'), [['f', 'no kind given']])
  assert.deepEqual(n('decision: a', 'KARAR: b', 'Hata: c', 'todo: d'), [['d', 'a'], ['d', 'b'], ['b', 'c'], ['t', 'd']])
  assert.deepEqual(n('d:', 'text apart'), [['d', 'text apart']])
  assert.deepEqual(n('d:', 'without', 'any', 'quotes'), [['d', 'without any quotes']])
  assert.deepEqual(n('- d: from a list'), [['d', 'from a list']])
  assert.deepEqual(n('d: first line\nsecond line\nthird'), [['d', 'first line', 'second line', 'third']])
  assert.deepEqual(n('http://localhost:3000 is the dev server'), [['f', 'http://localhost:3000 is the dev server']])
  // cmd.exe on Windows does not know single quotes
  assert.deepEqual(n("'d:", 'one', "two'", "'b:", 'three', "four'"), [['d', 'one two'], ['b', 'three four']])
  assert.deepEqual(split(['d: replaces the old one [[4]] [[7]]'])[0].links, [4, 7])
})

test('add from standard input keeps indented lines as detail', async t => {
  const { w, dir } = setup(t)
  await w.brain(dir, 'accept')
  const r = await w.raw(dir, ['add'], { stdin: 'd: one\n  because of this\nb: two\n' })
  assert.equal(r.out, 'saved d1\nsaved b2')
  assert.match(w.notes('shop'), /- 1 d one \(2026-01-15\)\n {4}because of this\n- 2 b two/)
})

test('get shows detail and links in both directions', async t => {
  const { b } = setup(t)
  await b('add', 'd: sessions in Redis', 'because we run three servers')
  await b('add', 'b: logout did nothing: key had a wrong prefix [[1]]')
  assert.match(await b('get', '1'), /^d1 sessions in Redis \(2026-01-15\)\nbecause we run three servers\n-> b2 logout did nothing/)
  assert.match(await b('2'), /^b2 logout did nothing[^\n]*\n-> d1 sessions in Redis …$/)
  assert.match(await b('get', '1,2'), /d1[\s\S]*\n\nb2/)
  assert.match(await b('get', 'd1'), /^d1/)
})

test('notes about the same thing are linked by themselves', async t => {
  const { b } = setup(t)
  await b('add', 'd: Stripe webhook events are stored in processed_events before handling', 'f: the logo is a green leaf', 'd: search uses Meilisearch, not Elasticsearch: small server')
  assert.match(await b('add', 'b: Stripe webhook handled twice: unique index on processed_events'), /^saved b4 ->1/)
  assert.equal(await b('add', 'f: office plants are watered on Friday'), 'saved f5')
})

test('repeating a note does not store it twice, reversing it does', async t => {
  const { b } = setup(t)
  await b('add', 'd: Postgres, not Mongo: relational data')
  assert.equal(await b('add', 'd: postgres not mongo, relational data'), 'already known as d1')
  assert.equal(await b('add', 'd: Postgres, not Mongo: relational data', 'more detail'), 'added to d1')
  assert.match(await b('get', '1'), /more detail/)
  const out = await b('add', 'd: Mongo, not Postgres: relational data')
  assert.match(out, /^saved d2/)
  assert.match(out, /Close to d1 .*; if outdated: brain rm 1$/)
})

test('edit, rm and restore keep every old version', async t => {
  const { b, no } = setup(t)
  await b('add', 'd: version one', 'f: neighbour [[1]]')
  assert.match(await b('edit', '1', 'd: version two'), /^updated d1/)
  assert.match(await b('edit', '1', 'version three', 'with detail'), /^updated d1/)
  assert.match(await b('get', '1'), /^d1 version three.*\nwith detail/)
  assert.equal(await b('rm', '1'), 'archived 1')
  assert.doesNotMatch(await b(), /version/)
  assert.match(await b('find', 'version'), /no match/)
  assert.match(await b('find', '--all', 'version'), /^d1 \(archived\) version three/)
  assert.match(await b('get', '1'), /archived, 2026-01-15/)
  assert.match(await b('restore', '1'), /^restored d1 version three/)
  assert.match(await b('get', '1'), /^d1 version three \(2026-01-15\)\nwith detail(?!\nremoved)/)
  assert.match(await no('rm', '1', '99'), /no note 99 here, nothing removed/)
  assert.match(await b('get', '1'), /version three/)
  assert.match(await no('restore', '55'), /not in the archive/)
  assert.match(await no('edit', '1'), /nothing changed/)
  assert.match(await no('get', 'abc'), /not a note number/)
})

test('find: kinds, several forms of a word, nothing found', async t => {
  const { b } = setup(t)
  await b('accept')
  assert.equal(await b('find', 'x'), 'no notes in this project yet')
  await b('add', 'd: payment retries are queued', 'b: retry loop after timeout', 'f: retries use exponential backoff')
  assert.equal((await b('find', 'd:')).trim(), 'd1 payment retries are queued')
  assert.match(await b('find', 'b: retry'), /^b2 retry loop after timeout$/)
  assert.match(await b('find', 'karar:'), /^d1/)
  assert.equal(await b('find', 'p:'), 'no preference notes')
  assert.match(await b('find', 'retrying'), /retry loop/)
  assert.match(await b('find', 'zebra'), /^no match\. Try other words/)
})

test('now and me', async t => {
  const { b, w } = setup(t)
  await b('accept')
  assert.equal(await b('now'), 'empty')
  assert.equal(await b('now', 'a; next: b'), 'saved')
  assert.equal(await b('now'), 'a; next: b (2026-01-15)')
  assert.equal(await b('now', ''), 'cleared')
  assert.match(await b('me', 'short answers', 'no emojis'), /me 1/)
  assert.match(await b('add', '-g', 'p: tabs, not spaces'), /saved for every project/)
  const other = w.repo('other')
  await w.brain(other, 'accept')
  assert.match(await w.brain(other), /User: .*tabs, not spaces/)
  assert.match(await b('me', 'rm', '1'), /removed 1/)
  assert.doesNotMatch(await w.brain(other), /short answers/)
})

test('suggest reads other projects, and only suggest does', async t => {
  const { b, w } = setup(t)
  const clinic = w.repo('clinic')
  await w.brain(clinic, 'add', "b: Aynı randevu için iki SMS gitti: cron iki sunucuda çalışıyordu, kuyruğa taşındı", 'p: secret habits about sms', 't: sms todo of the clinic')
  await b('add', 'd: our own sms note')
  const out = await b('suggest', 'duplicate sms cron')
  assert.match(out, /^SUGGESTION \(öneri\)/)
  assert.match(out, /clinic:b1 Aynı randevu/)
  assert.doesNotMatch(out, /our own|habits|todo of/)
  assert.match(out, /Whole note: brain suggest clinic:1$/m)
  assert.match(await b('öneri', 'clinic:1'), /öneri\) from clinic:\nb1 Aynı randevu/)
  assert.match(await b('get', 'clinic:b1'), /öneri\) from clinic:\nb1 Aynı randevu/)
  assert.match(await b('suggest', 'kubernetes ingress'), /nothing similar/)
  assert.doesNotMatch(await b('find', 'cron'), /clinic|randevu/)
})

test('secrets are refused everywhere', async t => {
  const { w, dir, no } = setup(t)
  const key = 'sk' + '-live-' + 'a1B2c3D4'.repeat(4)
  for (const args of [['add', `f: key ${key}`], ['add', 'f: key', key], ['now', key], ['me', key], ['skill', 'new', 'x', 'when', key], ['paste', `f: ${key}`]]) assert.match(await no(...args), /NOT SAVED/, args[0])
  await w.brain(dir, 'add', 'f: ok')
  assert.match(await no('edit', '1', key), /NOT SAVED/)
  assert.ok(!w.notes('shop').includes(key))
})

test('pack and paste carry the memory through a web chat', async t => {
  const { w, dir, b } = setup(t)
  await b('add', 'd: Stripe, not Adyen: faster start', 'fees were compared in March', 'b: double charge: idempotency key', 'f: deploys run from GitHub Actions')
  await b('now', 'refunds half done')
  const packed = await b('pack')
  for (const s of ['```brain', 'Project: shop', 'Now: refunds half done', 'd1 Stripe, not Adyen: faster start\n  fees were compared in March']) assert.ok(packed.includes(s), s)
  assert.ok(tokens(await b('pack', '--budget', '40', 'stripe')) < 260)

  const reply = 'Sure! Here is the plan.\n\n```brain\nd: Refunds only by admins: abuse\n- b: total was off by one cent: round at the end\n  seen with 3 items\nnow: refunds done; next: emails\n```\nAnything else?'
  const r = await w.raw(dir, ['paste'], { stdin: reply })
  assert.match(r.out, /saved d4[\s\S]*saved b5/)
  assert.match(await b('get', '5'), /off by one cent[^\n]*\nseen with 3 items/)
  assert.match(await b('now'), /refunds done; next: emails/)
  assert.match((await w.raw(dir, ['paste'], { stdin: 'some text\nKarar: tek para birimi\nmore text: here' })).out, /^saved d6$/)
  assert.match((await w.raw(dir, ['paste'], { stdin: 'just chatting' })).out, /nothing to save/)
})

test('helpful errors', async t => {
  const { b, no } = setup(t)
  assert.match(await no('sav', 'd: x'), /unknown command "sav", nothing was saved/)
  assert.match(await no('add'), /nothing to save\. Example/)
  assert.match(await no('--nope'), /unknown option/)
  assert.match(await b('help'), /brain suggest WORDS/)
  assert.match(await b('--version'), /^\d+\.\d+\.\d+$/)
})

test('Turkish command names work', async t => {
  const { b } = setup(t)
  await b('accept')
  assert.match(await b('ekle', 'karar: SQLite, sunucu yok'), /saved d1/)
  assert.match(await b('bul', 'sunucu'), /^d1 SQLite/)
  assert.match(await b('göster', '1'), /^d1/)
  assert.match(await b('düzenle', '1', 'SQLite, dosya yeter'), /updated/)
  assert.match(await b('şimdi', 'devam'), /saved/)
  assert.match(await b('unut', '1'), /archived/)
})

test('the map contains every note and nothing can break out of it', async t => {
  const { b } = setup(t)
  await b('accept')
  assert.match(await b('view', '--no-open'), /no notes yet/)
  await b('add', 'f: </script><script>alert(1)</script> & <!-- $& $1 -->', 'd!: second')
  const html = fs.readFileSync(await b('view', '--no-open'), 'utf8')
  assert.equal(html.match(/<\/script>/g).length, 1)
  const data = JSON.parse(/const DATA = (.*)/.exec(html)[1])
  assert.equal(data.notes[0].text, '</script><script>alert(1)</script> & <!-- $& $1 -->')
  assert.equal(data.notes.length, 2)
  assert.deepEqual(data.notes.map(n => n.pin), [false, true])
})

test('a note keeps its shape on disk', async t => {
  const { b, w } = setup(t)
  await b('add', 'd: text that ends like a link [[99]]', '  indented detail\n\nafter an empty line')
  const [n] = load(w.home, 'shop').notes
  assert.equal(n.text, 'text that ends like a link')
  assert.deepEqual(n.links, [])
  assert.deepEqual(n.detail, ['  indented detail', 'after an empty line'])
})
