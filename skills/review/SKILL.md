---
name: review
description: Review a diff or pull request for real problems. Use before merging or when asked to check code.
metadata:
  tr: değişikliklerde gerçek sorunları arar
---

Read the whole diff first, then the code around it.
Look for, in this order:
1. Wrong results: edge cases, empty and null, off by one, time zones, rounding, concurrency, error paths.
2. Broken promises: API or data format changes, migrations, old clients, notes in brain find.
3. Security: untrusted input, missing permission checks, secrets, injection.
4. Missing or meaningless tests.
5. Only then: naming, duplication, simpler ways.
Check every finding against the code before reporting it. For each: file:line, what goes wrong with which input, the fix. Most serious first. Leave out matters of taste. If it is fine, say so in one line.
