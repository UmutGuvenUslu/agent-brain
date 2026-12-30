// Counts tokens. With the real tokenizer if it is installed, estimated if not:
//   npm install --no-save gpt-tokenizer
// Run directly, it shows how far the built in estimate is off.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { tokens } from '../src/text.mjs'

let encode
try { ({ encode } = await import('gpt-tokenizer/encoding/o200k_base')) } catch {}
export const exact = !!encode
export const count = s => encode ? encode(s).length : tokens(s)
export const data = name => JSON.parse(fs.readFileSync(new URL(`./data/${name}.json`, import.meta.url), 'utf8'))

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!exact) { console.log('real tokenizer missing: npm install --no-save gpt-tokenizer'); process.exit(1) }
  for (const set of ['tuning', 'tuning2', 'heldout']) {
    for (const [name, p] of Object.entries(data(set).projects)) {
      const real = p.notes.reduce((a, n) => a + count(n.text), 0)
      const guess = p.notes.reduce((a, n) => a + tokens(n.text), 0)
      console.log(`${set.padEnd(8)} ${name.padEnd(12)} o200k_base ${String(real).padStart(5)}  estimate ${String(guess).padStart(5)}  ${guess >= real ? '+' : ''}${Math.round((guess / real - 1) * 100)}%`)
    }
  }
}
