// Serverless, account-free project memory sync between any two devices via
// a compressed BRAIN1:... code (or .brain file). Smart-merges without duplicates.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { register } from './project.mjs'
import { Index } from './search.mjs'
import { BrainError, TYPES, change, load, today } from './store.mjs'
import { fold, secret, tidy } from './text.mjs'

const PREFIX = 'BRAIN1:'
const VALID_TYPES = new Set(Array.isArray(TYPES) ? TYPES : Object.keys(TYPES))

function copyClip(text, env = process.env) {
  if (env.BRAIN_NO_CLIP) return false
  const [cmd, args] =
    process.platform === 'darwin' ? ['pbcopy', []] :
    process.platform === 'win32' ? ['clip', []] :
    ['sh', ['-c', 'wl-copy 2>/dev/null || xclip -selection clipboard 2>/dev/null || xsel --clipboard --input 2>/dev/null']]
  try {
    return spawnSync(cmd, args, { input: text, encoding: 'utf8', timeout: 2000 }).status === 0
  } catch {
    return false
  }
}

function readClip(env = process.env) {
  if (env.BRAIN_NO_CLIP) return ''
  const [cmd, args] =
    process.platform === 'darwin' ? ['pbpaste', []] :
    process.platform === 'win32' ? ['powershell', ['-NoProfile', '-Command', 'Get-Clipboard']] :
    ['sh', ['-c', 'wl-paste 2>/dev/null || xclip -selection clipboard -o 2>/dev/null || xsel --clipboard --output 2>/dev/null']]
  try {
    const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 2000 })
    return r.status === 0 ? (r.stdout || '').trim() : ''
  } catch {
    return ''
  }
}

export function encodeSyncPayload(projectName, doc, dateStr) {
  const payload = {
    v: 1,
    project: projectName,
    exported: dateStr,
    now: doc.now ? { text: doc.now.text, date: doc.now.date || dateStr } : null,
    notes: doc.notes.map(n => ({
      type: n.type,
      pin: !!n.pin,
      text: n.text,
      detail: Array.isArray(n.detail) ? n.detail : [],
      date: n.date || dateStr,
    })),
  }
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(payload), 'utf8'), { level: 9 })
  return PREFIX + gz.toString('base64url')
}

export function decodeSyncPayload(raw) {
  const match = /BRAIN1:[A-Za-z0-9_-]+/.exec(String(raw || ''))
  if (!match) throw new BrainError('Geçersiz sync kodu. Kod "BRAIN1:..." ile başlamalıdır.')
  const b64 = match[0].slice(PREFIX.length)
  let parsed
  try {
    const buf = zlib.gunzipSync(Buffer.from(b64, 'base64url'))
    parsed = JSON.parse(buf.toString('utf8'))
  } catch {
    throw new BrainError('Sync kodu çözülemedi veya bozuk.')
  }
  if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.notes)) {
    throw new BrainError('Desteklenmeyen sync formatı.')
  }
  return parsed
}

export function syncExport({ home, project, args = [], ctx = {} }) {
  const doc = load(home, project.name)
  if (!doc.notes.length && !doc.now) {
    return { empty: true, project: project.name, count: 0, code: '', copied: false, file: '' }
  }
  const code = encodeSyncPayload(project.name, doc, today(ctx.env || process.env))
  const fileIdx = args.findIndex(a => a === '--file' || a === '-f')
  if (fileIdx >= 0) {
    const custom = args[fileIdx + 1] && !args[fileIdx + 1].startsWith('-') ? args[fileIdx + 1] : ''
    const outPath = path.resolve(ctx.cwd || process.cwd(), custom || `${project.name}.brain`)
    fs.writeFileSync(outPath, code + '\n', 'utf8')
    return { empty: false, project: project.name, count: doc.notes.length, code, copied: false, file: outPath }
  }
  const copied = copyClip(code, ctx.env || process.env)
  return { empty: false, project: project.name, count: doc.notes.length, code, copied, file: '' }
}

export function syncImport({ home, project, rawInput = '', ctx = {} }) {
  let source = String(rawInput || '').trim()
  if (!source) source = readClip(ctx.env || process.env)
  if (!source) {
    throw new BrainError('Sync kodu bulunamadı. Örnek: brain sync get BRAIN1:... veya kodu kopyalayıp brain sync get yazın.')
  }
  if (!source.includes(PREFIX) && fs.existsSync(path.resolve(ctx.cwd || process.cwd(), source))) {
    source = fs.readFileSync(path.resolve(ctx.cwd || process.cwd(), source), 'utf8').trim()
  }

  const data = decodeSyncPayload(source)
  let added = 0
  let skipped = 0
  let rejected = 0
  let nowUpdated = false

  change(home, register(home, project), (doc, io) => {
    const existingKeys = new Set(doc.notes.map(n => fold(n.text)))
    const index = new Index(doc.notes)
    let id = io.nextId()
    const dateNow = today(ctx.env || process.env)

    for (const item of data.notes) {
      const text = tidy(String(item.text || ''))
      if (!text) continue
      const detail = Array.isArray(item.detail) ? item.detail.map(d => tidy(String(d || ''))).filter(Boolean) : []
      if (secret(text) || detail.some(d => secret(d))) {
        rejected++
        continue
      }
      const key = fold(text)
      if (existingKeys.has(key)) {
        skipped++
        continue
      }
      existingKeys.add(key)
      const type = VALID_TYPES.has(item.type) ? item.type : 'f'
      const note = {
        id: id++,
        type,
        pin: !!item.pin,
        date: typeof item.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(item.date) ? item.date : dateNow,
        text,
        detail,
        links: [],
        after: [],
      }
      note.links = index.recall(note.text).slice(0, 3).map(h => h.note.id)
      doc.notes.push(note)
      index.add(note)
      added++
    }

    if (data.now && typeof data.now.text === 'string' && tidy(data.now.text)) {
      const nextNow = tidy(data.now.text)
      if (!secret(nextNow)) {
        const incomingDate = data.now.date || ''
        const currentDate = doc.now?.date || ''
        if (!doc.now || incomingDate >= currentDate) {
          doc.now = { text: nextNow, date: incomingDate || dateNow }
          nowUpdated = true
        }
      }
    }
  })

  return {
    added,
    skipped,
    rejected,
    nowUpdated,
    sourceProject: data.project || project.name,
    targetProject: project.name,
  }
}

export function formatSyncExport(res, { hook = false } = {}) {
  if (res.empty) return `**${res.project}** projesinde paylaşılacak not yok.`
  if (res.file) {
    return `${res.project}: ${res.count} not kaydedildi -> ${res.file}\nDiğer cihazda: brain sync get ${path.basename(res.file)}`
  }
  const clipNote = res.copied ? ' (panoya kopyalandı)' : ''
  if (hook) {
    return [
      `**${res.project}** senkronizasyon kodu hazır — ${res.count} not${clipNote} _(hook, 0 token)_.`,
      '',
      'Diğer cihazda sohbete veya terminale şunu yapıştır:',
      '```',
      `brain sync get ${res.code}`,
      '```',
    ].join('\n')
  }
  return [
    `${res.project}: ${res.count} not${clipNote}`,
    res.code,
    `Diğer cihazda: brain sync get ${res.code.slice(0, 24)}...`,
  ].join('\n')
}

export function formatSyncImport(res, { hook = false } = {}) {
  const parts = [`${res.added} yeni not eklendi`]
  if (res.skipped) parts.push(`${res.skipped} zaten mevcuttu`)
  if (res.rejected) parts.push(`${res.rejected} gizli bilgi içerdiği için atlandı`)
  if (res.nowUpdated) parts.push('son durum güncellendi')
  const suffix = hook ? ' _(hook, 0 token)_' : ''
  return `**${res.targetProject}** senkronize edildi${suffix}: ${parts.join(', ')}.`
}
