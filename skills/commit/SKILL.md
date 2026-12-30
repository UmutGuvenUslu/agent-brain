---
name: commit
description: Write commits and pull request texts. Use when committing or opening a pull request.
metadata:
  tr: commit ve pull request metni yazar
---

1. brain find commit: the project's rules come first.
2. Look at the full diff. Leave out debug output, unrelated files and secrets.
3. One logical change per commit. Split when the subject would need "and".
4. Subject: imperative, at most 60 characters, says what changes for whoever uses it.
5. Body only when the reason is not obvious: why, not how.
6. Pull request: what and why in 2 sentences, how it was tested, what to look at, risks.
7. Commit or push only when the user wants it. Never rewrite shared history.
