---
name: security
description: Check code for security holes. Use before a release, or for login, payments, uploads, admin pages and public APIs.
metadata:
  tr: güvenlik açıklarını arar
---

Follow untrusted input from where it enters to where it is used.
- Access: is every endpoint checked on the server, for this user and this record?
- Injection: SQL, shell, HTML, paths, templates, server side requests to user given URLs.
- Login: password hashing, session expiry, rate limits, reset links, cookie flags.
- Secrets: in code, history, logs, error messages, client bundles.
- Uploads: type, size, name, where they are stored and served.
- Dependencies: run the project's audit command.
- Data: what is logged, who can export it, what is encrypted.
Report only what you can explain with a concrete attack: who, how, what they gain, the fix. Worst first. Never test against systems the user does not own.
