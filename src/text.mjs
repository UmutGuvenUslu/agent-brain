// Folding, tokenizing, token estimation and safety checks. No dependencies.
import { CONCEPT, STOP } from './lexicon.mjs'

/** Lower case, and drop diacritics so that "Ödeme" == "odeme" and "ışık" == "isik". */
export function fold(s) {
  s = s.toLowerCase()
  if (!/[^\x00-\x7f]/.test(s)) return s
  return s.replace(/ı/g, 'i').normalize('NFKD').replace(/\p{M}/gu, '')
}

/** Search terms of a text: folded words, plus the parts of camelCase words. */
export function words(text, keepStop = false) {
  const out = []
  // Turkish and English apostrophe endings carry no meaning: API'nin, user's
  let prev = ''
  // and "don't" is not the Turkish word "don".
  const clean = !/['’]/.test(text) ? text : text.replace(/\b(?:do|does|did|is|are|was|were|has|have|had|ca|could|wo|would|should|must)n['’]t\b/gi, ' ').replace(/(?<=[\p{L}\p{N}])['’]\p{L}{1,5}(?!\p{L})/gu, '')
  for (const w of clean.match(/[\p{L}\p{N}]+/gu) || []) {
    if (/[\u3040-\u30ff\u3400-\u9fff]/.test(w)) { // no spaces between words: use pairs
      if (w.length < 2) out.push(w)
      for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2))
      continue
    }
    const f = fold(w)
    if (f.length > 1 && (keepStop || !STOP.has(f))) out.push(f)
    if (CONCEPT.has(prev + f) && prev) out.push(prev + f) // "sign out" is also "signout"
    prev = f
    if (/^[a-z]+$/.test(w)) continue // most words: nothing to take apart
    if (!/\p{Ll}\p{Lu}|\p{L}\p{N}|\p{N}\p{L}|\p{Lu}{2}\p{Ll}/u.test(w)) continue
    for (const p of w.match(/\p{Lu}+(?!\p{Ll})|\p{Lu}?\p{Ll}+|\p{N}+/gu) || []) {
      const q = fold(p)
      if (q !== f && q.length > 1 && !STOP.has(q)) out.push(q)
    }
  }
  return out
}

/**
 * Token estimate without a tokenizer. Fitted on English, Turkish and mixed
 * engineering notes against o200k_base (see bench/tokens.mjs).
 */
export function tokens(s) {
  let n = 0
  for (const m of s.match(/[A-Za-z]+|[0-9]+|[^\S\n]+|\n+|[^\x00-\x7f]+|[^A-Za-z0-9\s]/g) || []) {
    const c = m.charCodeAt(0)
    if (c > 127) n += m.length * 0.75
    else if (/[A-Za-z]/.test(m)) n += m.length <= 4 ? 1 : 1 + (m.length - 4) * 0.17
    else if (/[0-9]/.test(m)) n += Math.ceil(m.length / 3)
    else if (m[0] === '\n') n += 1
    else if (m[0] !== ' ') n += 0.85
    else if (m.length > 1) n += 1
  }
  return Math.ceil(n)
}

/** Cut at a word boundary. The ellipsis tells the agent that `get` shows more. */
export function clip(s, max = 32) {
  if (s.length < max * 2 || tokens(s) <= max) return s
  let lo = 0
  let hi = s.length
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (tokens(s.slice(0, mid)) <= max - 1) lo = mid
    else hi = mid - 1
  }
  const cut = s.slice(0, lo)
  const sp = cut.lastIndexOf(' ')
  return (sp > lo * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-–—(]+$/, '') + ' …'
}

/** One line, no control characters or terminal escapes. */
export const tidy = s => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/[\x00-\x1f\x7f\u2028\u2029]+/g, ' ').replace(/ {2,}/g, ' ').trim()

/** Split like a shell, but let an apostrophe inside a quoted text be. */
export function argv(cmd) {
  const out = []
  for (const m of cmd.matchAll(/'((?:[^']|'(?=[^\s]))*)'(?=\s|$)|"((?:[^"\\]|\\[\s\S]|"(?=[^\s]))*)"(?=\s|$)|(\S+)/g)) {
    out.push(m[1] ?? (m[2] !== undefined ? m[2].replace(/\\(["\\])/g, '$1') : m[3]))
  }
  return out
}

const SECRETS = [
  ['API key', /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}/],
  ['GitHub token', /\b(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{20,}/],
  ['GitLab token', /\bglpat-[A-Za-z0-9_-]{16,}/],
  ['AWS key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['Google key', /\bAIza[0-9A-Za-z_-]{30,}/],
  ['Slack token', /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['password in URL', /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]*:(?![$<{*])[^\s@/]{3,}@/i],
]
const ASSIGNED = /(?:password|passwd|pwd|parola|şifre|sifre|secret|api[_-]?key|token)["']?\s*[:=]\s*["']?([^\s"',;]{8,})/gi

/** Notes are plain text that gets sent to AI providers, so secrets never go in. */
export function secret(s) {
  for (const [name, re] of SECRETS) if (re.test(s)) return name
  for (const [, v] of s.matchAll(ASSIGNED)) {
    // A value has letters and digits. ENV_NAMES, $refs, paths, calls and <placeholders> are fine.
    if (/\d/.test(v) && /[A-Za-z]/.test(v) && !/^[A-Z][A-Z0-9_]*$|^[$<{[]|[/().]/.test(v)) return 'password'
  }
  return ''
}
