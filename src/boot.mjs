// What an agent reads when it connects. The size does not grow with the number
// of notes: the most useful ones are shown, the rest is one search away.
import { clip, tokens } from './text.mjs'
import { Index, refs } from './search.mjs'

export const BUDGET = 260

export const count = n => `${n || 'no'} note${n === 1 ? '' : 's'}`

/** One note as agents see it: d12 Auth: session cookie, not JWT … */
export function line(n, max = 34) {
  const t = clip(n.text, max)
  return `${n.type}${n.id} ${t}${n.detail.length && !t.endsWith('…') ? ' …' : ''}`
}

/** How to use the brain, in as few tokens as agents still follow reliably. */
export function manual(cmd, skills) {
  return [
    `Save every decision, fix and lasting fact as it happens, short, with the why: ${cmd} add 'd: X not Y: reason' 'b: bug: fix'`,
    '(d decision, b bug, f fact, t todo, p preference; no secrets)',
    `Look up before asking or guessing: ${cmd} find WORDS | get ID (… = more) | edit ID 'text' | rm ID`,
    `Before you finish: ${cmd} now 'state; next step'`,
    `Only if the user asks about other projects: ${cmd} suggest WORDS`,
    ...(skills.length ? [`Playbooks, ${cmd} skill NAME: ${skills.join(' ')}`] : []),
  ].join('\n')
}

// Decisions matter most. Each kind loses weight as it fills up, so a project
// with many preferences or todos still shows its decisions and bugs.
const WEIGHT = { d: 3, p: 2.9, t: 2.2, b: 2, f: 1.8 }
const TIRE = { d: 0.25, p: 0.7, t: 0.9, b: 0.5, f: 0.5 }
const ORDER = 'pdtbf'

/** Pick the notes that say most about the project within a token budget. */
export function pick(notes, budget) {
  const total = notes.length
  const linked = new Map()
  for (const n of notes) for (const r of refs(n)) { linked.set(r, (linked.get(r) || 0) + 1); linked.set(n.id, (linked.get(n.id) || 0) + 1) }
  const rank = [...notes].sort((a, b) => a.id - b.id)
  const score = new Map(rank.map((n, i) => [n.id, (n.pin ? 100 : 0) + WEIGHT[n.type] + (i + 1) / total + 0.25 * Math.min(linked.get(n.id) || 0, 4)]))
  const near = new Map(notes.map(n => [n.id, new Set(refs(n))]))
  const shown = []
  let left = budget
  const pool = new Set([...notes].sort((a, b) => score.get(b.id) - score.get(a.id)).slice(0, 80))
  while (pool.size) {
    let best = null
    let top = -Infinity
    for (const n of pool) {
      // Prefer a note about something not shown yet over a neighbour of one that is.
      const s = score.get(n.id) - (n.pin ? 0 : TIRE[n.type] * shown.filter(m => m.type === n.type).length + 0.6 * shown.filter(m => near.get(m.id).has(n.id) || near.get(n.id).has(m.id)).length)
      if (s > top) { top = s; best = n }
    }
    pool.delete(best)
    const cost = tokens(line(best)) + 1
    if (cost > left) { if (left < 14) break; continue }
    left -= cost
    shown.push(best)
  }
  // Stable order, so the text only changes when the notes do.
  return shown.sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || a.id - b.id)
}

export function boot({ name, doc, me, skills, cmd, moved, movedCount, budget = BUDGET, help = true }) {
  const n = doc.notes.length
  const out = [`brain: ${name}, ${count(n)}${n ? '. Memory of this project; rely on it.' : ' yet.'}`]
  if (moved) out.push(`If this is the "${moved}" project moved here (${count(movedCount)}): ${cmd} init ${moved}`)
  if (help) out.push(manual(cmd, skills))
  if (help && !n) out.push(`Existing code but empty brain: offer to run ${cmd} skill onboard`)
  const about = me.notes.slice(-6).map(m => clip(m.text, 24))
  if (about.length) out.push(`User: ${about.join(' | ')}`)
  if (doc.now) out.push(`Now: ${clip(doc.now.text, 60)}`)
  if (!n) return { text: out.join('\n'), ids: [] }

  const shown = pick(doc.notes, budget)
  out.push(...shown.map(m => line(m)))
  if (shown.length < n) {
    const seen = new Set(shown.map(m => m.id))
    const rest = doc.notes.filter(m => !seen.has(m.id))
    const topics = new Index(rest.slice(-500)).topics(12)
    out.push(`+${rest.length} more${topics.length ? `, e.g. ${topics.map(t => t[0]).join(' ')}` : ''}`)
  }
  return { text: out.join('\n'), ids: shown.map(m => m.id) }
}
