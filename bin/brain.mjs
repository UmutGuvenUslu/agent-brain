#!/usr/bin/env node
import module from 'node:module'

module.enableCompileCache?.()
const { run } = await import('../src/cli.mjs')
const { out, code } = await run(process.argv.slice(2))
if (out) (code ? process.stderr : process.stdout).write(out + '\n')
process.exitCode = code
