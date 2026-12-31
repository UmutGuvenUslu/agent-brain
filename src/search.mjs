// Ranking without embeddings: inflections (English and Turkish), typos and a
// bilingual concept table, weighted by how rare a word is in this project.
import { CONCEPT, DISTINCT, GENERIC, KIND } from './lexicon.mjs'
import { fold, words } from './text.mjs'

// Turkish endings are chains (ödeme-ler-imiz-den), so the pattern repeats.
const TR = '(?:l[ae]r|[iu]m[iu]z|[iu]n[iu]z|n[iu]n|[iu][mn]|s[iu]n?|y[iu]|n[iu]|[iu]|y?[ae]|n[ae]|[dt][ae]n?|y?l[ae]|l[iu]k?|s[iu]z|c[iu]|c[ae]|m[ae]k?|m[ae]d[ae]n|[dt][iu]r?|m[iu]s|[iu]?yor|[ae]c[ae]k|[aeiu]r|[iu]l|[iu]p|[ae]n|d[iu]k|k[iu]|m[ae]l[iu]|l[ae]n|l[ae]s|a?syon)'
const EN = 's|es|d|ed|er|ers|or|ors|ing|ings|ion|ions|ation|ations|ment|ments|ly|able|ive|ity|y|ies|e|al'
const TAIL = new RegExp(`^(?:${EN}|${TR}{1,5})$`)
const isTail = s => !s || TAIL.test(s)

function common(a, b) {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i
}

/** Edit distance with swaps, given up as soon as it exceeds max. */
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let p2 = []
  let p1 = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p1[j] + 1, row[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1)
      row.push(v)
      if (v < best) best = v
    }
    if (best > max) return max + 1
    p2 = p1
    p1 = row
  }
  return p1[b.length]
}

/** 0 to 1: are these two forms of one word? */
export function kin(a, b) {
  if (a === b) return 1
  if (a.length > b.length) [a, b] = [b, a]
  if (a[0] !== b[0] || a.length < 3) return 0
  if (/\d/.test(a) || /\d/.test(b)) return 0 // 404 is not 4040, v1 is not v2
  const n = common(a, b)
  if (n < 3 || DISTINCT.has(`${a}|${b}`)) return 0
  const x = a.slice(n)
  const y = b.slice(n)
  if (n === a.length) {
    if (isTail(y)) return n > 3 ? 0.95 : y.length > 2 ? 0.9 : 0.55
    return n > 3 && n / b.length >= 0.55 ? 0.45 : 0
  }
  if (n < 4) return 0
  // kitap / kitabı, renk / rengi: the last consonant softens
  if (x.length === 1 && 'ptck'.includes(x) && 'bdcg'.includes(y[0]) && isTail(y.slice(1))) return 0.85
  return isTail(x) && isTail(y) ? 0.85 : 0
}

const HARD = { b: 'p', d: 't', g: 'k' }
const conceptCache = new Map()
export function concepts(w) {
  let c = conceptCache.get(w)
  if (c !== undefined) return c
  c = CONCEPT.get(w) || null
  for (let k = w.length - 1; !c && k >= 3; k--) {
    if (!isTail(w.slice(k))) continue
    const base = w.slice(0, k)
    const hard = HARD[base[k - 1]] // kuyruk, kuyruğa
    if (CONCEPT.has(base) && (k > 3 || w.length - k > 1)) c = CONCEPT.get(base)
    else if (hard && k > 4) c = CONCEPT.get(base.slice(0, -1) + hard) || null
  }
  conceptCache.set(w, c)
  return c
}

const related = (a, b) => { const x = concepts(a); if (!x) return false; const y = concepts(b); return !!y && x.some(g => y.includes(g)) }

/** Links typed inside the text count as well as the ones at the end. */
export const refs = n => [...n.links, ...[...n.text.matchAll(/\[\[(\d+)\]\]/g)].map(m => +m[1])]

/** Names of things: BullMQ, processed_events, S3, Stripe in mid sentence. */
function names(text) {
  const out = new Set()
  for (const m of text.matchAll(/[\p{L}\p{N}_]+/gu)) {
    const w = m[0]
    if (w.length > 1 && (/\p{Ll}\p{Lu}|_|\p{L}\d|\p{Lu}{2}/u.test(w) || (/^\p{Lu}/u.test(w) && !/(?:^|[.:;!?]\s*["'(]?)$/.test(text.slice(Math.max(0, m.index - 3), m.index))))) {
      for (const f of words(w, true)) out.add(f)
    }
  }
  return out
}

const genericCache = new Map()
function isGeneric(w) {
  let g = genericCache.get(w)
  if (g === undefined) {
    g = GENERIC.has(w)
    for (let k = w.length - 1; !g && k >= 3; k--) g = GENERIC.has(w.slice(0, k)) && isTail(w.slice(k))
    genericCache.set(w, g)
  }
  return g
}

// Between equally good matches a decision says more than a todo.
const VALUE = { d: 1.08, b: 1.05, f: 1.02, p: 1, t: 0.96 }

let RECALL = 1.3
let TELLING = 8
export const tune = (r, t) => { RECALL = r; TELLING = t } // only for bench/

export class Index {
  constructor(notes) {
    this.notes = []
    this.vocab = new Map() // word -> [note index, weight, note index, weight, ...]
    this.terms = []
    for (const n of notes) this.add(n)
  }

  /** Building the index is the slow part of saving, so a new note joins the one that is there. */
  add(n) {
    const i = this.notes.push(n) - 1
    const t = new Map()
    for (const w of words(n.text)) t.set(w, 1)
    for (const l of n.detail) for (const w of words(l)) if (!t.has(w)) t.set(w, 0.6)
    for (const [w, v] of t) {
      const p = this.vocab.get(w)
      if (p) p.push(i, v); else this.vocab.set(w, [i, v])
    }
    this.terms.push(t)
  }

  /** The few notes that can have the same words as a text, oldest first. */
  holding(text) {
    const lists = [...new Set(words(text))].map(w => this.vocab.get(w) || [])
    if (!lists.length) return this.notes
    const rarest = lists.reduce((a, b) => (b.length < a.length ? b : a))
    const out = []
    for (let k = 0; k < rarest.length; k += 2) out.push(this.notes[rarest[k]])
    return out
  }

  /** Every word of this project that a query word may stand for. */
  expand(q) {
    const hit = []
    for (const w of this.vocab.keys()) {
      const v = kin(q, w)
      if (v) hit.push([w, v]); else if (related(q, w)) hit.push([w, 0.7])
    }
    if (!hit.some(h => h[1] > 0.6) && q.length > 4 && !/\d/.test(q)) {
      const max = q.length > 7 ? 2 : 1
      for (const w of this.vocab.keys()) {
        if (w.length < 4 || w[0] !== q[0]) continue
        // Compare with the start of longer words too: "randveu" / "randevular"
        let d = distance(q, w, max)
        if (d > max && w.length > q.length) for (const k of [q.length, q.length + 1, q.length - 1]) if (k > 3 && isTail(w.slice(k))) d = Math.min(d, distance(q, w.slice(0, k), max))
        if (d <= max) hit.push([w, d === 1 ? 0.75 : 0.55])
      }
    }
    return hit
  }

  idf(df) { return Math.log(1 + (this.notes.length - df + 0.5) / (df + 0.5)) }

  /** Notes for a query, best first. cover: how much of the query a note answers. */
  search(query, { chat = false } = {}) {
    let q = [...new Set(words(query))]
    if (!q.length && !chat) return this.literal(words(query, true))
    if (!q.length || !this.notes.length) return []
    // "web hook" also means "webhook"
    const seq = words(query, true)
    const joined = new Map()
    for (let i = 0; i + 1 < seq.length; i++) {
      const j = seq[i] + seq[i + 1]
      if (this.vocab.has(j)) { joined.set(seq[i], j); joined.set(seq[i + 1], j) }
    }
    const kinds = new Set(q.map(w => KIND.get(w)).filter(Boolean))
    if (kinds.size && q.some(w => !KIND.has(w))) q = q.filter(w => !KIND.has(w))
    const score = new Map()
    let total = 0
    for (const w of q) {
      const best = new Map()
      const by = new Map() // the word of the note that matched
      const hits = this.expand(w)
      if (joined.has(w)) hits.push([joined.get(w), 1])
      for (const [t, v] of hits) {
        const p = this.vocab.get(t)
        for (let k = 0; k < p.length; k += 2) if (v * p[k + 1] > (best.get(p[k]) || 0)) { best.set(p[k], v * p[k + 1]); if (chat) by.set(p[k], t) }
      }
      const generic = chat && isGeneric(w)
      const idf = this.idf(best.size) * (generic ? 0.35 : 1)
      total += idf
      for (const [i, v] of best) {
        const s = score.get(i) || { sum: 0, n: 0, exact: 0, telling: false, by: new Set() }
        if (chat && s.by.has(by.get(i))) continue // "auth" and "authenticator" are one hint, not two
        s.by.add(by.get(i))
        s.sum += idf * v
        if (!generic) {
          s.n++
          if (v >= 0.85) s.exact++
          if (v >= 0.95 && w.length >= TELLING && best.size < 3) s.telling = true
        }
        score.set(i, s)
      }
    }
    const out = []
    for (const [i, s] of score) {
      const cover = s.sum / total
      const n = this.notes[i]
      out.push({ note: n, i, n: s.n, exact: s.exact, telling: s.telling, of: q.length, sum: s.sum, cover, score: s.sum * (0.4 + 0.6 * cover) * (n.pin ? 1.05 : 1) * VALUE[n.type] * (kinds.has(n.type) ? 1.3 : 1) })
    }
    out.sort((a, b) => b.score - a.score || b.note.id - a.note.id)
    return out
  }

  /** Only very common words were asked for ("once", "her"): match them as they are. */
  literal(q) {
    if (!q.length) return []
    const has = n => { const t = new Set(words([n.text, ...n.detail].join(' '), true)); return q.every(w => t.has(w)) }
    return this.notes.map((note, i) => ({ note, i, n: q.length, exact: q.length, telling: false, of: q.length, sum: 1, cover: 1, score: 1 })).filter(h => has(h.note)).reverse()
  }

  /**
   * Notes worth showing for a chat message nobody asked to search for. A wrong
   * note costs tokens, so this wants two matching words, or one that is
   * unmistakable: an error code, an identifier or a long word hardly any other
   * note contains.
   */
  recall(message, max = 2) {
    const rare = this.idf(1)
    const ids = new Set((message.match(/[\p{L}\p{N}_]+/gu) || []).filter(w => w.length > 4 && (/\p{L}.*\d|\d.*\p{L}|_|\p{Ll}\p{Lu}/u.test(w) || /^\p{Lu}{5,}$/u.test(w))).map(fold))
    const hits = this.search(message.slice(0, 2000), { chat: true }).slice(0, 12).filter(h => {
      const r = h.sum / rare
      if (h.telling || (h.n > 1 && h.exact && r >= RECALL)) return true
      return ids.size > 0 && [...ids].some(id => this.terms[h.i].has(id))
    })
    return hits.filter(h => h.score >= hits[0].score * 0.6).slice(0, max)
  }

  /** Notes about the same thing as this one. Used for links and duplicates. */
  near(note, skip = 0) {
    const mine = new Map()
    for (const w of words(note.text)) mine.set(w, 1)
    for (const l of note.detail || []) for (const w of words(l)) if (!mine.has(w)) mine.set(w, 0.6)
    const proper = names([note.text, ...(note.detail || [])].join('. '))
    const sum = new Map()
    let total = 0
    for (const [w, field] of mine) {
      const best = new Map()
      for (const [t, p] of this.vocab) {
        const v = kin(w, t) || (related(w, t) ? 0.35 : 0)
        if (v < 0.35) continue
        for (let k = 0; k < p.length; k += 2) if (v * p[k + 1] > (best.get(p[k]) || 0)) best.set(p[k], v * p[k + 1])
      }
      const idf = this.idf(best.size) * field * (isGeneric(w) ? 0.3 : proper.has(w) ? 1.5 : 1)
      total += idf
      for (const [i, v] of best) {
        const s = sum.get(i) || { s: 0, n: 0 }
        s.s += idf * v
        if (v > 0.5 && !isGeneric(w)) s.n++
        sum.set(i, s)
      }
    }
    const out = []
    for (const [i, s] of sum) {
      const n = this.notes[i]
      if (n.id === skip || !s.n) continue
      let own = 0
      for (const [w, v] of this.terms[i]) own += this.idf(this.vocab.get(w).length / 2) * v * (isGeneric(w) ? 0.3 : 1)
      out.push({ note: n, shared: s.n, score: s.s / Math.sqrt(total * own || 1) })
    }
    return out.sort((a, b) => b.score - a.score || b.note.id - a.note.id)
  }

  /** The words this project is about, for the "ask me about" line. */
  topics(max) {
    const base = new Map()
    const all = [...this.vocab.keys()].filter(w => w.length > 2 && !/^\d+$/.test(w)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))
    const known = new Set()
    for (const w of all) {
      let root = w
      for (let k = Math.max(4, Math.ceil(w.length * 0.5)); k < w.length; k++) if (known.has(w.slice(0, k)) && isTail(w.slice(k))) { root = w.slice(0, k); break }
      if (root === w) known.add(w)
      const set = base.get(root) || new Set()
      const p = this.vocab.get(w)
      for (let k = 0; k < p.length; k += 2) if (p[k + 1] === 1) set.add(p[k])
      base.set(root, set)
    }
    return [...base].filter(([w, s]) => s.size > 1 && !isGeneric(w)).sort((a, b) => b[1].size - a[1].size || (a[0] < b[0] ? -1 : 1)).slice(0, max).map(([w, s]) => [this.surface(w), s.size])
  }

  /** Topics are folded inside; show them the way they were written. */
  surface(w) {
    const count = new Map()
    const p = this.vocab.get(w)
    for (let k = 0; k < p.length && k < 24; k += 2) {
      for (const m of this.notes[p[k]].text.match(/[\p{L}\p{N}]+/gu) || []) if (fold(m) === w) { const l = m.toLowerCase(); count.set(l, (count.get(l) || 0) + 1) }
    }
    return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] || w
  }
}
