// A map of one project's notes for people. Local file, no network, no server.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { refs } from './search.mjs'
import { load, write } from './store.mjs'

export function view({ home, project, args, ctx }) {
  const doc = load(home, project.name)
  if (!doc.notes.length) return `${project.name} has no notes yet`
  const data = {
    name: project.name,
    now: doc.now?.text || '',
    notes: doc.notes.map(n => ({ id: n.id, type: n.type, pin: n.pin, text: n.text, detail: n.detail, date: n.date, links: refs(n) })),
  }
  const html = fs.readFileSync(new URL('./view.html', import.meta.url), 'utf8')
  // Escaped, so that no note can break out of the script.
  const json = JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
  const file = path.join(home, 'projects', project.name, 'view.html')
  write(file, html.replace('/*DATA*/null', () => json))
  if (args.includes('--no-open')) return file
  const [cmd, list] = process.platform === 'darwin' ? ['open', [file]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', `"${file}"`]] : ['xdg-open', [file]]
  try { spawn(cmd, list, { detached: true, stdio: 'ignore', windowsVerbatimArguments: true, windowsHide: true }).on('error', () => {}).unref() } catch {}
  return `opened ${file}`
}
