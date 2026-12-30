// MCP server over stdio for apps without a terminal (Claude Desktop, IDEs).
// One tool instead of ten: tool definitions are paid for in every request.
import fs from 'node:fs'
import os from 'node:os'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { run } from './cli.mjs'
import { argv } from './text.mjs'
import { VERSION } from './version.mjs'

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']

export const TOOL = {
  name: 'brain',
  description: 'Project memory. Call once with no cmd at the start; the reply explains the commands.',
  inputSchema: { type: 'object', properties: { cmd: { type: 'string' }, dir: { type: 'string', description: 'project folder' } } },
}

export async function serve({ env = process.env, ...rest }) {
  const ctx = { env, ...rest }
  const input = ctx.input || process.stdin
  const output = ctx.output || process.stdout
  const send = m => output.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n')
  let root = ''
  let roots = false

  const call = async args => {
    const words = argv(String(args.cmd ?? ''))
    if (/^(?:agent-)?brain$/.test(words[0] || '')) words.shift()
    // Commands that need a terminal or change other apps stay with the user.
    if (/^(?:setup|kur|mcp|hook|view|harita)$/i.test(words[0] || '')) return { out: `run this in a terminal: brain ${words.join(' ')}`, code: 1 }
    const at = { ...ctx, env: { ...ctx.env, BRAIN_CMD: 'brain' }, stdin: '' } // what the texts tell the model to send
    const dir = String(args.dir || '').replace(/^~(?=$|[\\/])/, () => ctx.userHome || os.homedir())
    if (!dir || fs.existsSync(dir)) return run(words, { ...at, cwd: dir || root || ctx.cwd })
    // Models also send the name of a project. A wrong path must not start a new one.
    return /[\\/]/.test(dir) ? { out: `no such folder: ${dir}`, code: 1 } : run(words, { ...at, project: dir })
  }

  const handle = async m => {
    if (m.id === 'roots') { try { root = fileURLToPath(m.result.roots[0].uri) } catch {} return }
    switch (m.method) {
      case 'initialize':
        roots = !!m.params?.capabilities?.roots
        return { protocolVersion: VERSIONS.includes(m.params?.protocolVersion) ? m.params.protocolVersion : VERSIONS[0], capabilities: { tools: {}, prompts: {} }, serverInfo: { name: 'agent-brain', version: VERSION } }
      case 'notifications/initialized': case 'notifications/roots/list_changed':
        if (roots) send({ id: 'roots', method: 'roots/list' })
        return
      case 'ping': return {}
      case 'tools/list': return { tools: [TOOL] }
      case 'tools/call': {
        if (m.params?.name !== TOOL.name) throw { code: -32602, message: `unknown tool ${m.params?.name}` }
        const r = await call(m.params.arguments || {})
        return { content: [{ type: 'text', text: r.out }], ...(r.code ? { isError: true } : {}) }
      }
      // Shown to the user as a slash command; costs the model nothing until used.
      case 'prompts/list': return { prompts: [{ name: 'connect', description: 'Load the memory of this project' }] }
      case 'prompts/get': return { messages: [{ role: 'user', content: { type: 'text', text: (await call({})).out } }] }
      default: if (m.id !== undefined) throw { code: -32601, message: `unknown method ${m.method}` }
    }
  }

  for await (const raw of readline.createInterface({ input, crlfDelay: Infinity })) {
    if (!raw.trim()) continue
    let m
    try { m = JSON.parse(raw) } catch { send({ id: null, error: { code: -32700, message: 'not JSON' } }); continue }
    try {
      const result = await handle(m)
      if (m.method && m.id !== undefined) send({ id: m.id, result: result ?? {} })
    } catch (e) {
      if (m.id !== undefined) send({ id: m.id, error: { code: e.code < 0 ? e.code : -32603, message: e.message } })
    }
  }
  return ''
}
