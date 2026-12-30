---
name: refactor
description: Improve structure without changing behaviour. Use for cleanup, splitting, renaming and removing duplication.
metadata:
  tr: davranışı değiştirmeden kodu toparlar
---

1. Say what gets easier afterwards. No clear gain, no refactoring.
2. Make sure tests cover the behaviour; if not, write them first.
3. Go in small steps. Tests pass after each one.
4. Never mix it with new features or fixes; report bugs you find instead.
5. Prefer deleting to adding. An abstraction needs three real uses.
6. Search all callers, also in strings, config, docs and other packages.
7. At the end: same tests, same behaviour, smaller or clearer code.
