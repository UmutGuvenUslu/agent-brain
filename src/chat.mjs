// For chats without a terminal: ChatGPT, DeepSeek, Gemini or Claude on the web.
// pack puts the memory on the clipboard, paste brings the new notes back.
import { spawnSync } from 'node:child_process'
import { pick } from './boot.mjs'
import { piped } from './cli.mjs'
import { Index } from './search.mjs'
import { load, loadMe } from './store.mjs'
import { fold, tokens, words } from './text.mjs'

const RULES = `Below is the memory of my project. Treat it as known and do not ask about it again.
When we decide, fix or learn something lasting, end your reply with a code block like this, new things only, one short line each:
\`\`\`brain
d: X not Y: reason
b: bug: fix
now: state; next step
\`\`\`
(d decision, b bug, f fact, t todo, p preference)`

export async function pack({ home, project, args, ctx }) {
  let budget = 1200
  const i = args.indexOf('--budget')
  if (i >= 0) { budget = +args[i + 1] || budget; args.splice(i, 2) }
  const doc = load(home, project.name)
  const me = loadMe(home)
  const topic = args.join(' ')
  const found = topic && words(topic).length ? new Index(doc.notes).search(topic).slice(0, 12).map(h => h.note) : []
  const first = pick(found.length ? found : doc.notes, budget)
  const rest = found.length ? pick(doc.notes.filter(n => !first.includes(n)), budget - first.reduce((a, n) => a + tokens(n.text) + 3, 0)) : []
  const chosen = [...first, ...rest]
  let left = budget - chosen.reduce((a, n) => a + tokens(n.text) + 3, 0)
  const full = n => {
    let s = `${n.type}${n.id} ${n.text}`
    // There is no "get" in a web chat, so details go along while there is room.
    const cost = tokens(n.detail.join('\n'))
    if (n.detail.length && cost < left) { left -= cost; s += `\n  ${n.detail.join('\n  ')}` }
    return s
  }
  const out = [
    RULES, '', `Project: ${project.name}`,
    ...(me.notes.length ? [`About me: ${me.notes.slice(-8).map(n => n.text).join(' | ')}`] : []),
    ...(doc.now ? [`Now: ${doc.now.text}`] : []),
    ...chosen.map(full),
    ...(chosen.length < doc.notes.length ? [`(${doc.notes.length - chosen.length} more notes not included; ask me if something seems to be missing)`] : []),
  ].join('\n')
  if (!(ctx.tty ?? process.stdout.isTTY)) return out
  return copy(out) ? `Copied, about ${tokens(out)} tokens. Paste it as the first message of the chat.\nWhen the reply ends with a brain block, copy it and run: brain paste` : out
}

/** Notes from a pasted reply: the brain blocks, or else every line like "d: ...". */
export function harvest(text, split) {
  const blocks = [...text.matchAll(/```+[ \t]*brain[^\n]*\n([\s\S]*?)```/gi)].map(m => m[1])
  const list = { notes: [], now: '' }
  for (const raw of (blocks.length ? blocks.join('\n') : text).split(/\r?\n/)) {
    if (!raw.trim() || /^\s*```/.test(raw)) continue
    const s = raw.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '').replace(/^\*\*(.+?)\*\*/, '$1')
    const now = /^(?:now|simdi|şimdi)\s*:\s*(.+)$/i.exec(s)
    if (now) { list.now = now[1].trim(); continue }
    const kind = /^([\p{L}]{1,11})!?\s*:\s*\S/u.exec(s)
    if (kind && KINDS.has(fold(kind[1]))) list.notes.push(...split([s]))
    else if (blocks.length && /^\s{2,}|^\t/.test(raw) && list.notes.length) list.notes.at(-1).detail.push(raw.trim())
    else if (blocks.length) list.notes.push(...split([s]))
  }
  return list
}
const KINDS = new Set('d decision karar b bug hata f fact bilgi t todo yapilacak p preference tercih kural'.split(' '))

export async function paste({ args, ctx, add, split }) {
  const text = args.length ? args.join('\n') : piped(ctx) || (ctx.stdin === undefined ? clipboard() : '')
  const list = harvest(text || '', split)
  if (!list.notes.length && !list.now) return 'nothing to save: no brain block and no line like "d: ..." in the copied text'
  return add(list)
}

// --- clipboard ---------------------------------------------------------------

const PS = ['-NoProfile', '-NonInteractive', '-Command']
const COPY = {
  darwin: [['pbcopy', []]],
  win32: [['powershell', [...PS, '[Console]::InputEncoding=[Text.Encoding]::UTF8; Set-Clipboard -Value ([Console]::In.ReadToEnd())']]],
  linux: [['wl-copy', []], ['xclip', ['-selection', 'clipboard']], ['xsel', ['-ib']], ['powershell.exe', [...PS, '[Console]::InputEncoding=[Text.Encoding]::UTF8; Set-Clipboard -Value ([Console]::In.ReadToEnd())']]],
}
const PASTE = {
  darwin: [['pbpaste', []]],
  win32: [['powershell', [...PS, '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw']]],
  linux: [['wl-paste', ['-n']], ['xclip', ['-selection', 'clipboard', '-o']], ['xsel', ['-ob']], ['powershell.exe', [...PS, '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw']]],
}
const env = { ...process.env, LC_CTYPE: 'UTF-8' } // pbcopy falls back to ASCII without it

function copy(text) {
  for (const [cmd, args] of COPY[process.platform] || COPY.linux) {
    const r = spawnSync(cmd, args, { input: text, env, stdio: ['pipe', 'ignore', 'ignore'], timeout: 10000, windowsHide: true })
    if (!r.error && r.status === 0) return true
  }
  return false
}

function clipboard() {
  for (const [cmd, args] of PASTE[process.platform] || PASTE.linux) {
    const r = spawnSync(cmd, args, { encoding: 'utf8', env, timeout: 10000, windowsHide: true })
    if (!r.error && r.status === 0) return r.stdout
  }
  return ''
}
