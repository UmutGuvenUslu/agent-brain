// Measures what matters: is the right note found, what does it cost, how fast?
//
//   node bench/run.mjs heldout    data the search was never tuned on, the numbers in the README
//   node bench/run.mjs            data used for tuning, tuning2 is a second set of it
//   node bench/run.mjs speed      time per command
//
// Every number comes from the text an agent really gets, not from internals.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ENTRY, run } from '../src/cli.mjs'
import { tokens } from '../src/text.mjs'
import { count, data, exact } from './tokens.mjs'

const what = process.argv[2] || 'tuning'
const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'brain-bench-')))
process.on('exit', () => fs.rmSync(base, { recursive: true, force: true }))
const home = path.join(base, 'brain')
const env = { BRAIN_CMD: 'brain', BRAIN_TODAY: '2026-01-15', PATH: process.env.PATH }
const folder = name => { const d = path.join(base, 'code', name); fs.mkdirSync(path.join(d, '.git'), { recursive: true }); return d }
const brain = async (name, args, stdin = '') => (await run(args, { cwd: folder(name), home, userHome: base, env, stdin, tty: false })).out
const pct = (a, b) => `${a}/${b} (${Math.round(a / b * 100)}%)`
const mean = list => list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0

if (what === 'speed') speed(); else await quality(data(what))

async function quality(D) {
  const at = {} // key of a note in the data -> its number in the brain
  for (const [name, p] of Object.entries(D.projects)) {
    await brain(name, ['accept'])
    const out = (await brain(name, ['add', ...p.notes.flatMap(n => n.detail ? [`${n.type}: ${n.text}`, n.detail] : [`${n.type}: ${n.text}`])])).split('\n')
    p.notes.forEach((n, i) => { at[n.k] = +/^(?:saved|already known as|added to) \w(\d+)/.exec(out[i])[1] })
  }
  const text = out => out && JSON.parse(out).hookSpecificOutput.additionalContext // what the model gets
  const ids = text => [...text.matchAll(/^(?:\S+:)?[dbftp](\d+) /gm)].map(m => +m[1])
  console.log(`${what}: ${Object.keys(D.projects).length} projects, ${Object.values(D.projects).reduce((a, p) => a + p.notes.length, 0)} notes. Tokens: ${exact ? 'o200k_base' : 'estimated'}\n`)

  const kinds = {}
  const cost = []
  for (const q of D.queries) {
    const out = await brain(q.project, ['find', q.q])
    const place = ids(out).findIndex(id => q.want.some(k => at[k] === id))
    const k = kinds[q.kind] ||= { n: 0, first: 0, shown: 0 }
    k.n++
    if (place === 0) k.first++
    if (place >= 0) k.shown++
    cost.push(count(out))
  }
  const all = Object.values(kinds).reduce((a, k) => ({ n: a.n + k.n, first: a.first + k.first, shown: a.shown + k.shown }), { n: 0, first: 0, shown: 0 })
  console.log('brain find: is the right note in the answer?')
  for (const [k, v] of [...Object.entries(kinds), ['all', all]]) console.log(`  ${k.padEnd(10)} first ${pct(v.first, v.n).padEnd(13)} shown ${pct(v.shown, v.n)}`)
  console.log(`  ${mean(cost)} tokens per answer\n`)

  let clean = 0
  const wasted = []
  for (const q of D.no_answer) {
    const out = await brain(q.project, ['find', q.q])
    if (/^(?:no match|weak match)/.test(out)) clean++
    wasted.push(count(out))
  }
  console.log(`Questions nothing is known about: ${pct(clean, D.no_answer.length)} say "no match" or "weak match", ${mean(wasted)} tokens\n`)

  const r = { about: 0, found: 0, other: 0, wrong: 0, tokens: [] }
  for (const [i, q] of D.prompts.entries()) {
    const out = await brain(q.project, ['hook', 'claude', 'brain'], JSON.stringify({ session_id: `x${i}`, cwd: folder(q.project), hook_event_name: 'UserPromptSubmit', prompt: q.text }))
    const got = ids(text(out))
    r.tokens.push(out ? count(text(out)) : 0)
    if (q.want.length) { r.about++; if (q.want.some(k => got.includes(at[k]))) r.found++ } else { r.other++; if (got.length) r.wrong++ }
  }
  console.log('Message hook: notes that come up by themselves')
  console.log(`  message is about a note:  right note shown ${pct(r.found, r.about)}`)
  console.log(`  message is about nothing: something shown  ${pct(r.wrong, r.other)}`)
  console.log(`  ${mean(r.tokens)} tokens per message on average\n`)

  let hit = 0
  const paid = []
  for (const q of D.cross) {
    const out = await brain(q.from, ['suggest', q.q])
    if (q.want.some(([p, k]) => new RegExp(`^${p}:[dbf]${at[k]} `, 'm').test(out))) hit++
    paid.push(count(out))
  }
  console.log(`brain suggest: the similar case in another project is shown ${pct(hit, D.cross.length)}, ${mean(paid)} tokens\n`)

  console.log('Connecting: tokens an agent reads at the start of a session')
  const lines = Object.values(D.projects).flatMap(p => p.notes)
  for (const n of [0, 10, 60, 1000, 10000]) {
    const name = `size${n}`
    await brain(name, ['init'])
    const file = path.join(home, 'projects', name, 'notes.md')
    if (n) {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, `# ${name}\n\n${Array.from({ length: n }, (_, i) => { const x = lines[i % lines.length]; return `- ${i + 1} ${x.type} ${x.text} (2026-01-01)${x.detail ? `\n    ${x.detail}` : ''}` }).join('\n')}\n`)
    }
    const start = count(await brain(name, []))
    const full = !n ? 0 : n > 1000 ? tokens(fs.readFileSync(file, 'utf8')) : count(fs.readFileSync(file, 'utf8'))
    console.log(`  ${String(n).padStart(6)} notes  ${String(start).padStart(4)}   (all notes as one file: ${full.toLocaleString('en-US')})`)
  }
}

function speed() {
  const ms = (args, cwd, input = '') => {
    const runs = []
    for (let i = 0; i < 7; i++) {
      const t = performance.now()
      const p = spawnSync(process.execPath, args.map(a => a.replace('RUN', `run${i}`)), { cwd, input, encoding: 'utf8', env: { ...process.env, BRAIN_HOME: home } })
      if (p.status) throw new Error(p.stderr)
      runs.push(performance.now() - t)
    }
    return runs.sort((a, b) => a - b)[3]
  }
  const node = ms(['-e', '0'], base)
  console.log(`Median of 7 runs. Starting Node alone takes ${node.toFixed(0)} ms, the rest is the brain:\n`)
  const lines = Object.values(data('tuning').projects).flatMap(p => p.notes)
  for (const n of [100, 1000, 10000]) {
    const cwd = folder(`speed${n}`)
    ms([ENTRY, 'init'], cwd)
    const file = path.join(home, 'projects', `speed${n}`, 'notes.md')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, `# x\n\n${Array.from({ length: n }, (_, i) => { const x = lines[i % lines.length]; return `- ${i + 1} ${x.type} ${x.text}${i < lines.length ? '' : ` part${i % 977} zone${i % 389}`} (2026-01-01)` }).join('\n')}\n`)
    const message = JSON.stringify({ session_id: 's', cwd, hook_event_name: 'UserPromptSubmit', prompt: 'production throws P2024 again during the sale, can you look into the pool?' })
    const cells = [['connect', [ENTRY]], ['find', [ENTRY, 'find', 'stripe webhook twice']], ['hook', [ENTRY, 'hook', 'claude'], message], ['add', [ENTRY, 'add', `f: speed test RUN of ${n}`]]]
    console.log(`  ${String(n).padStart(6)} notes  ${cells.map(([k, a, i]) => `${k} +${Math.max(0, ms(a, cwd, i) - node).toFixed(0)} ms`).join('   ')}`)
  }
}
