import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { tokens } from '../src/text.mjs'
import { world } from './kit.mjs'

const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'skills')

test('default skills follow the Agent Skills format and stay short', () => {
  const names = fs.readdirSync(DIR)
  assert.ok(names.length >= 10)
  for (const name of names) {
    const src = fs.readFileSync(path.join(DIR, name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n')
    const m = /^---\nname: (.+)\ndescription: (.+)\nmetadata:\n  tr: .+\n---\n\n([\s\S]+)$/.exec(src)
    assert.ok(m, name)
    assert.equal(m[1], name)
    assert.ok(m[2].length <= 1024 && /Use (?:when|for|before|after)/.test(m[2]), `${name} says when to use it`)
    assert.ok(tokens(m[3]) < 260, `${name}: ${tokens(m[3])}`)
  }
})

test('make, load, replace and remove a skill', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  const other = w.repo('other')
  await w.brain(shop, 'accept')
  assert.equal(await w.brain(shop, 'skill', 'new', 'Deploy Shop', 'when shipping', '1. test\n2. push'), 'created skill deploy-shop (this project)')
  assert.equal(await w.brain(shop, 'skill', 'deploy-shop'), '1. test\n2. push')
  assert.match(await w.brain(shop), /Playbooks, brain skill NAME: deploy-shop /)
  assert.match(await w.fails(other, 'skill', 'deploy-shop'), /no skill "deploy-shop"/)
  assert.match(await w.brain(shop, 'skill'), /^deploy-shop \(project\): when shipping$/m)
  assert.match(await w.brain(shop, 'skill', 'new', 'deploy-shop', 'when shipping', '1. only push'), /^updated/)

  await w.brain(shop, 'skill', 'new', 'debug', 'my way', 'my steps', '-g')
  assert.equal(await w.brain(other, 'skill', 'debug'), 'my steps')
  assert.match(await w.brain(shop, 'skill', 'rm', 'debug'), /removed/)
  assert.match(await w.brain(other, 'skill', 'debug'), /Reproduce it/)
  assert.match(await w.fails(shop, 'skill', 'rm', 'debug'), /built in/)
  assert.match(await w.fails(shop, 'skill', 'new', 'x'), /Example/)
})

test('a skill folder may hold more files', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  w.file(path.join(w.home, 'skills', 'chart', 'SKILL.md'), '---\nname: chart\ndescription: "draw \\"nice\\" charts"\n---\nRun draw.py')
  w.file(path.join(w.home, 'skills', 'chart', 'draw.py'), 'print(1)')
  assert.match(await w.brain(shop, 'skill', 'chart'), /^Run draw\.py\nFiles in .*chart: draw\.py$/)
  assert.match(await w.brain(shop, 'skill'), /chart \(yours\): draw "nice" charts/)
})

test('export makes native skills and never overwrites others', async t => {
  const w = world(t)
  const shop = w.repo('shop')
  w.dir('.claude')
  const mine = w.file(path.join(w.userHome, '.claude', 'skills', 'review', 'SKILL.md'), 'mine')
  assert.match(await w.brain(shop, 'skill', 'export', 'debug', 'review'), /^copied 3 skill folders[\s\S]*left alone/)
  assert.ok(fs.existsSync(path.join(w.userHome, '.agents', 'skills', 'debug', 'SKILL.md')))
  assert.ok(fs.existsSync(path.join(w.userHome, '.claude', 'skills', 'debug', 'SKILL.md')))
  assert.equal(fs.readFileSync(mine, 'utf8'), 'mine')
})
