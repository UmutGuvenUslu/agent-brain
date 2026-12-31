import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { asksGuide } from '../src/guide.mjs'
import { rulePath } from '../src/setup.mjs'
import { world } from './kit.mjs'

const all = (dir, out = {}) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) all(p, out); else out[p] = fs.readFileSync(p, 'utf8') } return out }
const FOLDERS = ['.claude', '.codex', '.gemini/antigravity', '.gemini/antigravity-cli', '.cursor', '.copilot', '.config/opencode']

test('setup shows a plan first, applies it once, and undo leaves no trace', async t => {
  const w = world(t)
  for (const f of FOLDERS) w.dir(...f.split('/'))
  w.file(path.join(w.userHome, '.claude', 'settings.json'), '{ "model": "opus",\n  "permissions": {"allow": ["Bash(ls *)"], "deny": ["Read(.env)"]},\n  "hooks": {"SessionStart": [{"hooks": [{"type": "command", "command": "echo mine"}]}]} }')
  w.file(path.join(w.userHome, '.gemini', 'settings.json'), '{"theme": "dark"}')
  w.file(path.join(w.userHome, '.copilot', 'copilot-instructions.md'), '# Mine\n\nAlways use tabs.\n')
  const before = all(w.userHome)

  assert.match(await w.brain(w.userHome, 'setup'), /Nothing was changed yet\. Apply: brain setup --yes/)
  assert.deepEqual(all(w.userHome), before)

  const out = await w.brain(w.userHome, 'setup', '--yes')
  for (const a of ['Claude Code', 'Codex', 'Antigravity', 'Gemini CLI', 'Cursor', 'Copilot', 'OpenCode']) assert.ok(out.includes(a), a)
  const claude = JSON.parse(fs.readFileSync(path.join(w.userHome, '.claude', 'settings.json'), 'utf8'))
  assert.equal(claude.model, 'opus')
  assert.equal(claude.hooks.SessionStart.length, 2)
  assert.equal(claude.hooks.SessionStart[0].hooks[0].command, 'echo mine')
  assert.match(claude.hooks.UserPromptSubmit[0].hooks[0].command, /brain\.mjs["']? hook claude brain$/)
  assert.ok(claude.permissions.allow.includes('Bash(ls *)') && claude.permissions.allow.includes('Bash(brain add *)'))
  assert.deepEqual(claude.permissions.deny, ['Read(.env)'])
  assert.match(fs.readFileSync(path.join(w.userHome, '.codex', 'rules', 'agent-brain.rules'), 'utf8'), /prefix_rule\(pattern = \["brain", \["find"/)
  assert.ok(fs.readFileSync(path.join(w.userHome, '.codex', 'config.toml'), 'utf8').endsWith(`[sandbox_workspace_write]\nwritable_roots = [${JSON.stringify(w.home)}]\n`))
  assert.match(fs.readFileSync(path.join(w.userHome, '.copilot', 'copilot-instructions.md'), 'utf8'), /^# Mine\n\nAlways use tabs\.\n\n<!-- agent-brain -->\nRun `brain` once/)
  assert.ok(JSON.parse(fs.readFileSync(path.join(w.userHome, '.gemini', 'config', 'hooks.json'), 'utf8'))['agent-brain'].PreInvocation)
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(w.userHome, '.gemini', 'antigravity-cli', 'settings.json'), 'utf8')), { permissions: { allow: [`write_file(${rulePath(w.home)})`] } })
  const cursor = JSON.parse(fs.readFileSync(path.join(w.userHome, '.cursor', 'hooks.json'), 'utf8')).hooks
  assert.deepEqual([cursor.sessionStart.length, cursor.beforeSubmitPrompt.length], [1, 1])
  // The guide is a command people can pick, but no model pays for its description.
  assert.match(fs.readFileSync(path.join(w.userHome, '.claude', 'commands', 'yardim.md'), 'utf8'), /^---\ndescription: ".+"\ndisable-model-invocation: true\n---\n/)
  assert.match(fs.readFileSync(path.join(w.userHome, '.codex', 'skills', 'yardim', 'agents', 'openai.yaml'), 'utf8'), /allow_implicit_invocation: false/)
  assert.equal(asksGuide(JSON.parse(/^prompt = (".+")$/m.exec(fs.readFileSync(path.join(w.userHome, '.gemini', 'commands', 'yardim.toml'), 'utf8'))[1]), 'gemini'), 'tr')

  const applied = all(w.userHome)
  assert.doesNotMatch(await w.brain(w.userHome, 'setup', '--yes'), /^\+/m)
  assert.deepEqual(all(w.userHome), applied)

  assert.match(await w.brain(w.userHome, 'setup', '--undo', '--yes'), /Undone/)
  assert.deepEqual(all(w.userHome), before)
  assert.ok(!fs.existsSync(path.join(w.userHome, '.claude', 'skills', 'agent-brain')))
  assert.ok(!fs.existsSync(path.join(w.userHome, '.codex', 'skills', 'yardim')))
  assert.doesNotMatch(await w.brain(w.userHome, 'setup', '--undo', '--yes'), /^-/m)
})

test('a command of the same name that is not ours stays', async t => {
  const w = world(t)
  const file = w.file(path.join(w.userHome, '.claude', 'commands', 'yardim.md'), 'My own command')
  assert.match(await w.brain(w.userHome, 'setup', '--yes'), /^! Claude Code: .*yardim\.md is yours, so it was left alone$/m)
  await w.brain(w.userHome, 'setup', '--undo', '--yes')
  assert.equal(fs.readFileSync(file, 'utf8'), 'My own command')
})

test('the mod for Claude Code: updated in place, removed as a whole, never over a folder of yours', async t => {
  const w = world(t)
  const dir = path.join(w.dir('.claude'), 'skills', 'agent-brain')
  const code = path.join(dir, 'hooks', 'register.mjs')
  await w.brain(w.userHome, 'setup', 'claude', '--yes')
  const now = fs.readFileSync(code, 'utf8')
  fs.writeFileSync(code, '// an older version')
  assert.match(await w.brain(w.userHome, 'setup', 'claude', '--yes'), /^ {4}change .*register\.mjs$/m)
  assert.equal(fs.readFileSync(code, 'utf8'), now)
  assert.ok(!fs.existsSync(`${code}.before-brain`))
  w.file(path.join(dir, '.claude-plugin', 'types', 'x.d.ts'), 'written by Claude Code')
  await w.brain(w.userHome, 'setup', 'claude', '--undo', '--yes')
  assert.ok(!fs.existsSync(dir))

  const mine = w.file(path.join(dir, 'SKILL.md'), 'my own skill')
  assert.match(await w.brain(w.userHome, 'setup', 'claude', '--yes'), /^! Claude Code: .*skills.agent-brain is yours, so it was left alone$/m)
  await w.brain(w.userHome, 'setup', 'claude', '--undo', '--yes')
  assert.equal(fs.readFileSync(mine, 'utf8'), 'my own skill')
})

test('undo also removes our commands of an older version', async t => {
  const w = world(t)
  fs.mkdirSync(path.join(w.userHome, '.claude'))
  await w.brain(w.userHome, 'setup', '--yes')
  const file = path.join(w.userHome, '.claude', 'commands', 'yardim.md')
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^description: .+$/m, 'description: "from an older version"'))
  await w.brain(w.userHome, 'setup', '--undo', '--yes')
  assert.ok(!fs.existsSync(file))
})

test('Codex may write to the notes folder, whatever its config looks like', async t => {
  const w = world(t)
  const me = JSON.stringify(w.home)
  const file = path.join(w.userHome, '.codex', 'config.toml')
  const cases = [
    ['model = "x"\n\n[projects."/a"]\ntrust_level = "trusted"\n', s => s.endsWith(`trust_level = "trusted"\n\n# agent-brain: notes are kept outside the project folder\n[sandbox_workspace_write]\nwritable_roots = [${me}]\n`)],
    ['model = "x"', s => s.startsWith('model = "x"\n\n# agent-brain')],
    ['[sandbox_workspace_write]\nnetwork_access = true\n\n[desktop]\nwritable_roots = ["/no"]\n', s => s.startsWith(`[sandbox_workspace_write]\nwritable_roots = [${me}]\nnetwork_access = true\n`) && s.includes('writable_roots = ["/no"]')],
    ['[sandbox_workspace_write]\nwritable_roots = [\n  "/one",\n  "/two",\n]\n[desktop]\n', s => s.includes(`writable_roots = [${me}, \n  "/one",`)],
    ['[sandbox_workspace_write]\nwritable_roots = ["/one"]\n', s => s.includes(`writable_roots = [${me}, "/one"]`)],
  ]
  for (const [src, good] of cases) {
    w.file(file, src)
    await w.brain(w.userHome, 'setup', 'codex', '--yes')
    const now = fs.readFileSync(file, 'utf8')
    assert.ok(good(now), now)
    assert.match(await w.brain(w.userHome, 'setup', 'codex', '--yes'), /already connected/)
    await w.brain(w.userHome, 'setup', 'codex', '--undo', '--yes')
    assert.equal(fs.readFileSync(file, 'utf8'), src)
  }
  // A setting added to our table later must not end up in another table.
  w.file(file, cases[0][0])
  await w.brain(w.userHome, 'setup', 'codex', '--yes')
  fs.appendFileSync(file, 'network_access = true\n')
  await w.brain(w.userHome, 'setup', 'codex', '--undo', '--yes')
  assert.match(fs.readFileSync(file, 'utf8'), /\[sandbox_workspace_write\]\nnetwork_access = true\n$/)
  const profile = 'default_permissions = ":workspace"\n'
  w.file(file, profile)
  await w.brain(w.userHome, 'setup', 'codex', '--yes')
  assert.equal(fs.readFileSync(file, 'utf8'), profile)
  const odd = 'sandbox_workspace_write.network_access = true\n'
  w.file(file, odd)
  assert.match(await w.brain(w.userHome, 'setup', 'codex', '--yes'), /^! Codex.*Add .* to writable_roots by hand/m)
  assert.equal(fs.readFileSync(file, 'utf8'), odd)
})

test('undo keeps what changed in the meantime', async t => {
  const w = world(t)
  const file = w.file(path.join(w.userHome, '.claude', 'settings.json'), '{"model": "opus"}')
  await w.brain(w.userHome, 'setup', 'claude', '--yes')
  const d = JSON.parse(fs.readFileSync(file, 'utf8'))
  d.model = 'sonnet'
  fs.writeFileSync(file, JSON.stringify(d))
  await w.brain(w.userHome, 'setup', 'claude', '--undo', '--yes')
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { model: 'sonnet' })
})

test('files it can not understand are left alone', async t => {
  const w = world(t)
  const src = '{\n  // my comment\n  "model": "opus"\n}'
  const file = w.file(path.join(w.userHome, '.claude', 'settings.json'), src)
  assert.match(await w.brain(w.userHome, 'setup', '--yes'), /^! Claude Code: .* left alone/)
  assert.equal(fs.readFileSync(file, 'utf8'), src)
})

test('settings behind a symlink stay behind it', { skip: process.platform === 'win32' }, async t => {
  const w = world(t)
  const target = w.file(path.join(w.dir('dotfiles'), 'claude.json'), '{}')
  fs.symlinkSync(target, path.join(w.dir('.claude'), 'settings.json'))
  await w.brain(w.userHome, 'setup', '--yes')
  assert.ok(fs.lstatSync(path.join(w.userHome, '.claude', 'settings.json')).isSymbolicLink())
  assert.match(fs.readFileSync(target, 'utf8'), /hook claude/)
})

test('no agent, unknown agent', async t => {
  const w = world(t)
  assert.match(await w.brain(w.userHome, 'setup'), /No known agent found.*Run `brain` in the terminal\.$/)
  assert.match(await w.fails(w.userHome, 'setup', 'hal9000'), /unknown agent "hal9000"\. Known: claude codex/)
})
