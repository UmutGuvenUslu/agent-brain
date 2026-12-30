---
name: release
description: Ship a version safely. Use when deploying or publishing.
metadata:
  tr: sürümü güvenle yayına alır
---

1. brain find release deploy: use the project's own steps.
2. Clean work tree, right branch, all tests green, version raised, changes listed in the words of users.
3. Check what can not be undone: migrations, deleted data, emails, published packages. Know the way back first.
4. Ask the user before the step that makes it public.
5. Deploy, then verify the real thing: open it, use the changed part, read the logs.
6. If something is wrong, go back first and investigate later.
7. brain add what was surprising; brain now 'version X is live; next: ...'.
