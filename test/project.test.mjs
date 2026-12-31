import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { locate, remoteId } from '../src/project.mjs'
import { registry } from '../src/store.mjs'
import { world } from './kit.mjs'

test('projects never see each other', async t => {
  const w = world(t)
  const shop = w.repo('code/shop')
  const clinic = w.repo('code/clinic')
  await w.brain(shop, 'add', 'd: Stripe for payments, not Adyen: faster start', 'b: double charge on retry: idempotency key')
  await w.brain(clinic, 'add', 'd: iyzico for payments: local cards', 'b: double sms on retry: unique job id')
  for (const args of [[], ['find', 'payments'], ['find', 'retry'], ['find', 'd:'], ['pack'], ['get', '1']]) {
    const a = await w.brain(shop, ...args)
    const b = await w.brain(clinic, ...args)
    assert.doesNotMatch(a, /iyzico|sms|clinic/, args.join(' '))
    assert.doesNotMatch(b, /Stripe|charge|shop/, args.join(' '))
  }
  assert.match(await w.brain(shop, 'find', 'iyzico'), /no match/)
})

test('any folder inside a repository is that project', async t => {
  const w = world(t)
  const shop = w.repo('code/shop')
  const deep = w.dir('code', 'shop', 'packages', 'api', 'src')
  w.file(path.join(shop, 'packages', 'api', 'package.json'), '{}')
  await w.brain(deep, 'add', 'f: one')
  assert.equal(locate(shop, w.home, w).name, 'shop')
  assert.equal(locate(deep, w.home, w).name, 'shop')
})

test('folders without git: the project is the folder below the shelf', t => {
  const w = world(t)
  assert.equal(locate(w.dir('Desktop', 'Projeler', 'blog', 'src', 'pages'), w.home, w).name, 'blog')
  assert.equal(locate(w.dir('stuff', 'thesis'), w.home, w).name, 'thesis')
  w.file(path.join(w.dir('stuff', 'tool', 'lib', 'x'), '..', '..', 'pyproject.toml'))
  assert.equal(locate(w.dir('stuff', 'tool', 'lib', 'x'), w.home, w).name, 'tool')
})

test('a folder full of projects is not a project, and says which ones there are', async t => {
  const w = world(t)
  const shelf = w.dir('Desktop', 'Projeler')
  w.repo('Desktop/Projeler/shop')
  w.repo('Desktop/Projeler/clinic')
  await w.brain(path.join(shelf, 'shop'), 'add', 'f: one')
  const out = await w.brain(shelf)
  assert.match(out, /several projects/)
  assert.match(out, /brain -p NAME \(shop\)/)
  assert.match(out, /cd into it and run brain \(clinic\)/)
  assert.match(await w.fails(shelf, 'add', 'd: lost?'), /^NOT SAVED/)
  assert.match(await w.brain(shelf, '-p', 'shop', 'find', 'one'), /f1 one/)
  assert.match(await w.brain(shelf, '-p', 'sh', 'add', 'f: a second note'), /saved f2/)
  assert.match(await w.fails(shelf, '-p', 'nope'), /no project "nope"\. Known: shop/)
  assert.match(await w.brain(shelf, '-p', 'shop'), /brain -p shop add/)
})

test('home, desktop and temp folders are never projects', async t => {
  const w = world(t)
  for (const d of [w.userHome, w.dir('Desktop'), w.dir('Documents'), path.parse(w.base).root]) {
    const r = await w.raw(d, ['add', 'f: x'])
    assert.equal(r.code, 1, d)
    assert.match(r.out, /^NOT SAVED/)
  }
  assert.ok(!fs.existsSync(w.home))
})

test('two folders with the same name are two projects', async t => {
  const w = world(t)
  const a = w.repo('acme/backend')
  const b = w.repo('globex/backend')
  await w.brain(a, 'add', 'f: acme only')
  assert.match(await w.brain(b), /^brain: off in globex-backend/)
  await w.brain(b, 'add', 'f: globex only')
  assert.doesNotMatch(await w.brain(b), /acme only/)
  assert.doesNotMatch(await w.brain(a), /globex only/)
  const c = w.repo('initech/globex/backend')
  await w.brain(c, 'add', 'f: a third one')
  assert.equal(Object.keys(registry(w.home)).length, 3)
})

test('a second clone and a renamed folder of the same repository keep the memory', async t => {
  const w = world(t)
  const a = w.repo('one/shop', 'git@github.com:acme/shop.git')
  await w.brain(a, 'add', 'd: tabs')
  const b = w.repo('two/shop-copy', 'https://user:pass123@github.com/Acme/shop')
  assert.match(await w.brain(b), /^brain: shop, 1 note\./)
  assert.doesNotMatch(fs.readFileSync(path.join(w.home, 'projects.json'), 'utf8'), /pass123/)
  fs.renameSync(a, path.join(w.userHome, 'one', 'webshop'))
  assert.match(await w.brain(path.join(w.userHome, 'one', 'webshop')), /^brain: shop, 1 note\./)
})

test('a moved folder without a remote is offered, never assumed', async t => {
  const w = world(t)
  const a = w.repo('old/shop')
  await w.brain(a, 'add', 'd: tabs')
  const b = path.join(w.dir('new'), 'shop')
  fs.renameSync(a, b)
  const out = await w.brain(b)
  assert.match(out, /^brain: off in new-shop/)
  assert.match(out, /If this is the "shop" project moved here \(1 note\): brain init shop/)
  assert.match(await w.brain(b, 'init', 'shop'), /belongs to shop \(1 note\)/)
  assert.match(await w.brain(b), /^brain: shop, 1 note\./)
})

test('git worktrees share the memory of their main checkout', async t => {
  const w = world(t)
  const main = w.dir('code', 'app')
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: main, stdio: 'ignore' })
  git('init')
  git('commit', '--allow-empty', '-m', 'x')
  git('worktree', 'add', path.join(w.userHome, 'elsewhere', 'feature-x'))
  await w.brain(main, 'add', 'd: one memory')
  assert.match(await w.brain(path.join(w.userHome, 'elsewhere', 'feature-x')), /^brain: app, 1 note\./)
})

test('spelling of the path does not matter: accents, case', { skip: process.platform === 'linux' }, async t => {
  const w = world(t)
  const dir = w.repo('Masaüstü/Dükkan')
  await w.brain(dir, 'add', 'f: one')
  assert.equal(locate(dir.normalize('NFD'), w.home, w).name, 'dukkan')
  assert.equal(locate(dir.normalize('NFC'), w.home, w).name, 'dukkan')
  assert.equal(locate(dir.toUpperCase().replace(w.userHome.toUpperCase(), w.userHome), w.home, w).name, 'dukkan')
})

test('init can split a monorepo and join folders', async t => {
  const w = world(t)
  const mono = w.repo('mono', 'git@github.com:acme/mono.git')
  await w.brain(mono, 'add', 'f: about everything')
  const web = w.dir('mono', 'apps', 'web')
  assert.match(await w.brain(web, 'init', 'web'), /project web is ready/)
  await w.brain(path.join(w.dir('mono', 'apps', 'web', 'src')), 'add', 'f: about the web app')
  assert.match(await w.brain(web), /^brain: web, 1 note\./)
  assert.match(await w.brain(mono), /^brain: mono, 1 note\./)
  assert.match(await w.fails(w.userHome, 'init', 'all'), /can not be a project/)
})

test('rename and private', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  const other = w.repo('other')
  await w.brain(other, 'add', 'f: x')
  await w.brain(shop, 'add', 'b: login loop in Safari: SameSite cookie')
  assert.equal(await w.brain(shop, 'rename', 'Web', 'Shop'), 'shop is now web-shop')
  assert.match(await w.brain(shop), /^brain: web-shop, 1 note\./)
  assert.match(await w.fails(shop, 'rename', 'other'), /already exists/)
  assert.match(await w.brain(other, 'suggest', 'safari login'), /web-shop:b1/)
  await w.brain(shop, 'private', 'on')
  assert.doesNotMatch(await w.brain(other, 'suggest', 'safari login'), /web-shop/)
  assert.match(await w.brain(other, 'projects'), /web-shop {2}1 note, private/)
  await w.brain(shop, 'private', 'off')
  assert.match(await w.brain(other, 'suggest', 'safari login'), /web-shop:b1/)
  const empty = w.repo('empty')
  await w.brain(empty, 'init')
  assert.equal(await w.brain(empty, 'rename', 'full'), 'empty is now full')
})

test('looking never creates anything', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  for (const args of [[], ['me'], ['skill'], ['skill', 'debug'], ['projects'], ['help'], ['guide'], ['accept', 'off']]) await w.brain(shop, ...args)
  for (const args of [['find', 'x'], ['now'], ['suggest', 'login bug'], ['pack']]) await w.fails(shop, ...args)
  await w.fails(shop, 'rm', '3')
  await w.fails(shop, 'edit', '3', 'x')
  assert.ok(!fs.existsSync(w.home))
})

test('remotes are compared without protocol, user, port and .git', () => {
  const same = ['git@github.com:Acme/Shop.git', 'https://github.com/acme/shop', 'https://token123@github.com/acme/shop.git/', 'ssh://git@github.com:22/acme/shop.git']
  assert.deepEqual(new Set(same.map(remoteId)), new Set(['github.com/acme/shop']))
  assert.equal(remoteId('C:\\repos\\shop.git'), 'c:/repos/shop')
  assert.notEqual(remoteId('git@github.com:acme/shop'), remoteId('git@gitlab.com:acme/shop'))
})
