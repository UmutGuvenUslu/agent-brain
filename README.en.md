<p align="right"><a href="README.md">Türkçe</a> · <b>English</b></p>

# agent-brain

[![test](https://github.com/UmutGuvenUslu/agent-brain/actions/workflows/test.yml/badge.svg)](https://github.com/UmutGuvenUslu/agent-brain/actions/workflows/test.yml)

**One memory for all your AI tools that costs very few tokens.**

A decision you make in Claude Code is known in the session you open in Codex tomorrow. A bug that was solved in Antigravity is not hunted down again by another tool. One message is enough to connect, and even in a project with 1,000 notes a session starts by reading about 400 tokens.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/overview-en-dark.svg">
  <img src="docs/overview-en-light.svg" width="860" alt="Claude Code, Codex, Antigravity, Cursor, Gemini CLI and web chats connect to the same memory. Only the notes of the open project are read. Other projects are searched only when you ask for a suggestion.">
</picture>

- **Few tokens:** the start text does not grow with the memory. Everything else is looked up when it is needed.
- **One message:** every agent that can use a terminal connects. After `brain setup` you do not even need the message.
- **Only where you want it:** it works in projects where you ran `brain accept` and is silent everywhere else.
- **Separate projects:** each project keeps its notes in its own file, and only the project you are in is read.
- **Suggestions:** ask "did we have something like this in another project?" and the other projects are searched too. Never without asking.
- **Linked notes:** decisions and bugs about the same thing are linked by themselves.
- **Skills:** 13 come with it, and one sentence makes a new one.
- **Map:** type `brain view` in a chat and the map of your notes opens in the browser, for 0 tokens.
- **Between computers:** `brain sync` turns the notes into one code and merges them on the other computer. No server, no account.
- **`/brain-help`:** explains the whole system, never reaches the model and costs 0 tokens.
- **Simple:** plain Markdown files. No server, account, database or extra package. Runs on macOS, Linux and Windows.

**Contents:** [Installation](#installation) · [Updating](#updating) · [Uninstalling](#uninstalling) · [An example](#an-example) · [How each tool connects](#how-each-tool-connects) · [Why so few tokens?](#why-so-few-tokens) · [How projects stay apart](#how-projects-stay-apart) · [Suggestions](#suggestions-from-other-projects) · [Notes and links](#notes-and-links) · [Skills](#skills) · [Hooks and /brain-help](#hooks-and-brain-help) · [Between computers](#moving-to-another-computer) · [Web chats](#chats-without-a-terminal) · [Commands](#commands) · [Data and privacy](#data-and-privacy) · [Measurements](#how-well-does-it-work) · [Limits](#limits)

## Installation

You need [Node.js](https://nodejs.org) 18 or newer and git. The commands are the same on all three systems. If PowerShell refuses to run scripts on Windows, use the Command Prompt (cmd).

```bash
npm install -g --allow-git=all github:UmutGuvenUslu/agent-brain
```

```bash
brain setup
```

`brain setup` finds the tools on your computer, shows which file it would change and how, and waits for your yes. You do this once per computer.

Then run this once in the folder of every project that should have a memory:

```bash
brain accept
```

From then on, new sessions in that project connect to the memory by themselves. In projects without `brain accept` the brain does not work: it reads nothing, saves nothing and costs no tokens. If you change your mind, `brain accept off` silences the project and keeps its notes. Projects that already have notes stay on.

**If macOS or Linux says `EACCES: permission denied`**, Node.js is in a folder that needs administrator rights. Install (and later update) with:

```bash
sudo -H npm install -g --allow-git=all github:UmutGuvenUslu/agent-brain
```

Run `brain setup` and all other `brain` commands without `sudo`, or the settings go to the wrong user.

> [!NOTE]
> `--allow-git=all` allows installing from GitHub for this one command; npm 12 turns that off by default. The package called `agent-brain` on npm is a different project.

### Connecting with one message

If you do not want `brain setup`, or your tool is not on its list, send this to the agent in a new session of a project where you ran `brain accept`:

```text
Run `brain` in the terminal.
```

The command shows the agent the memory of the project. The same output tells it how to search and save notes, so there is nothing else to explain.

<details>
<summary><b>Which files does brain setup change?</b></summary>

<br>

| Tool | File | What is added |
|---|---|---|
| Claude Code | `~/.claude/settings.json`<br>`~/.claude/commands/`<br>`~/.claude/skills/agent-brain/` | two hooks, permission for `brain` commands<br>`/yardim` and `/brain-help`<br>a mod that shows the answers of `/brain-help`, `/brain-view` and `/sync` |
| Codex | `~/.codex/hooks.json`<br>`~/.codex/config.toml`<br>`~/.codex/rules/agent-brain.rules`<br>`~/.codex/skills/` | two hooks<br>write access to the folder `~/.agent-brain`<br>permission for `brain` commands<br>`$yardim` and `$brain-help` |
| Antigravity | `~/.gemini/config/hooks.json`<br>`~/.gemini/antigravity-cli/settings.json` | two hooks<br>write access to the folder `~/.agent-brain` (only if `agy` is installed) |
| Gemini CLI | `~/.gemini/settings.json`<br>`~/.gemini/commands/` | two hooks<br>`/yardim` and `/brain-help` |
| Cursor | `~/.cursor/hooks.json` | two hooks |
| Copilot CLI | `~/.copilot/copilot-instructions.md` | one line |
| OpenCode | `~/.config/opencode/AGENTS.md` | one line |

Your other settings in these files stay as they are, and a copy of each original is kept next to it with the ending `.before-brain`. `brain setup --undo` takes everything back; your notes stay.

</details>

## Updating

Run the install command again, then `brain setup` once more. Your notes stay.

## Uninstalling

1. First disconnect the tools. Everything setup added is removed, your own settings stay:

```bash
brain setup --undo
```

2. Then remove the program. If you installed it with `sudo -H`, put that in front here too:

```bash
npm rm -g @umutguvenuslu/agent-brain
```

The order matters: if you remove the program first, the connections stay in the tools.

Your notes are not deleted, and after a new install you continue where you stopped. If you do not want them either, delete the folder `.agent-brain` in your home folder. It holds the notes of all projects and can not be brought back.

To turn it off in one project only, there is no need to uninstall: run `brain accept off` in the folder of that project.

## An example

The project is made up, the output of the commands is real.

**Monday, Claude Code**

> **You:** Customers are sometimes charged twice, let's fix that.
>
> **Claude:** Stripe sends the same webhook again. I store the event id and ignore the second one.

Claude saves the fix together with its cause, without being asked:

```console
$ brain add 'b: Customers were charged twice: Stripe webhook arrives again -> idempotency by event id'
saved b7 ->4
```

`b7` is bug number 7. `->4` says that the note was linked by itself to note 4, the decision about payments.

**Thursday, Codex, a new session**

> **You:** A customer was charged twice again, can you look?

While your message is on its way to the model, a hook adds the note it is about:

```text
From brain:
b7 Customers were charged twice: Stripe webhook arrives again -> idempotency by event id …
```

> **Codex:** This was solved before with the event id. I'm checking whether the new payment goes through that check.

<details>
<summary><b>Everything the agent reads when a session starts</b> (sample project with 23 notes, 428 tokens)</summary>

```text
brain: shop, 23 notes. Memory of this project; rely on it.
Save every decision, fix and lasting fact as it happens, short, with the why: brain add 'd: X not Y: reason' 'b: bug: fix'
(d decision, b bug, f fact, t todo, p preference; no secrets)
Look up before asking or guessing: brain find WORDS | get ID (… = more) | edit ID 'text' | rm ID
Before you finish: brain now 'state; next step'
Only if the user asks about other projects: brain suggest WORDS
Playbooks, brain skill NAME: commit debug docs handoff onboard plan refactor release review security skillify test tidy
User: keep answers short
Now: Payments and stock are done, tests pass. Refund screen half done: src/returns/Form.tsx. Next: partial refunds
p6 Ask before adding a dependency
p22 Texts for customers in plain words, no jargon
d1 Session: httpOnly cookie, not JWT: XSS risk and instant logout
d4 Payments with Stripe; an order is only confirmed when the webhook arrives
d8 Prices are integers in cents: decimals gave rounding errors
d11 Emails go through the queue, not the request: the provider takes up to 6 seconds
d13 Search with Postgres tsvector, not Elasticsearch: no second server
d17 Images from S3 behind a CDN, resized to 3 sizes on upload
d19 Refunds only from our own page, not from the Stripe dashboard: we keep the record
t21 partial refunds: pick single lines and put them back in stock
b16 A coupon could be used twice in two tabs -> unique index on coupon and order
b18 Old prices after a deploy: CDN cache -> purged when a price changes
f15 Shipping is free above 50 EUR, the limit is in config/shipping.ts
f23 Load test: `npm run k6`, fine with 300 payments at once
+9 more, e.g. orders postgres
```

The first line names the project, the next six are the rules of use. `User` holds your preferences for every project, `Now` is where the work stopped. Notes stay in the language they were written in.

</details>

### Two things worth saying yourself

Saving is the agent's job, but it can take something for unimportant and skip it. Add a short sentence in two cases:

- **For a very important decision:** "save this"
- **Before you close a long session:** "do a handoff". The agent gathers the open work and the notes, and the next session continues there.

## How each tool connects

| Tool | In a new session | Related notes come up by themselves | Help for 0 tokens |
|---|---|:-:|---|
| **Claude Code** | by itself | ✓ | `/brain-help` |
| **Codex** (terminal, IDE, ChatGPT desktop) | by itself | ✓ | `$brain-help` or just `brain help` |
| **Antigravity** (app, IDE, `agy`) | by itself | ✓ | `/brain-help` |
| **Gemini CLI** | by itself | ✓ | `/brain-help` |
| **Cursor** | by itself | – | `/brain-help` |
| **Copilot CLI, OpenCode** | the agent runs `brain` before its first task | – | `brain guide` in a terminal |
| **Any other agent with a terminal**, also ones running on DeepSeek | one message | – | `brain guide` in a terminal |
| **Claude Desktop** and other apps with MCP | say "connect with the brain tool" | – | `brain guide` in a terminal |
| **ChatGPT, DeepSeek, Gemini** on the web | `brain pack`, then paste | – | `brain guide` in a terminal |

The first six rows assume that you ran `brain setup`, and the whole table that you ran `brain accept` in the project. Two tools ask once more:

- **Codex** wants to know whether you trust the new hooks. Accept them on the `/hooks` screen.
- **The Antigravity app** hides folders outside the project from the agent. Allow writing to `~/.agent-brain` under *Settings > Permissions > File access rules*.

For an app with MCP, run `brain mcp config` and paste the text into the MCP settings of the app. It adds a single tool, because tool definitions are read again with every request.

## Why so few tokens?

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/cost-en-dark.svg">
  <img src="docs/cost-en-light.svg" width="860" alt="Tokens read at the start of a session in a project with 1,000 notes: loading all notes 44,377, agent-brain 402">
</picture>

| When | What the agent reads | Tokens |
|---|---|--:|
| A session starts | rules, current state, the most important notes | about 400 |
| Your message is about a note | the one line of that note | about 25 per note |
| Your message is about no note | nothing | 0 |
| The agent searches | at most four lines | 64 on average |
| You ask for a suggestion | at most six lines from the other projects | 208 on average |
| The agent opens a skill | the steps of that skill only | 106-178 |
| You type `/brain-help` | nothing | 0 |

Five decisions behind it:

1. **A note is one line.** `d: Postgres, not Mongo: orders are relational data` holds the decision and its reason. A longer explanation is kept apart; `…` at the end of the line announces it, and it is only read with `brain get 7`.
2. **The start text has an upper limit.** 368 tokens with 10 notes, 417 with 10,000. For the notes that do not fit it only gives their number and topics.
3. **Searching happens on your computer.** No model, network or vector database. It knows Turkish endings, typos and many synonyms, and most of the time a Turkish question also finds an English note and the other way round.
4. **The hook knows when to be quiet.** If it has nothing to say it writes nothing, and it never sends the same note twice in a session.
5. **Only the names of skills are visible.** The steps are read at the moment they are used.

## How projects stay apart

The brain only works in projects where you ran `brain accept`. The notes of a project that is off do not show up in suggestions for other projects either.

The agent does not guess the project; `brain` looks at the folder and git repository you work in.

- Clone the same repository to another folder and the memory is the same. Git worktrees share the memory of their main folder.
- Two folders with the same name, say two different `backend`s, are two projects.
- A session opened in a folder that holds several projects loads no notes. It connects once you mention one of them by name.
- `brain suggest` is the only command that can open the notes of other projects. The agent is told to use it only when you ask.

## Suggestions from other projects

> **You:** Customers get the same email twice. Did we have something like this in another project?

```console
$ brain suggest emails are sent twice
SUGGESTION (öneri) from other projects. Say which project it comes from; check that it fits before using it. Whole note: brain suggest clinic:4
clinic:b4 Reminder SMS went out twice: the job is retried -> a send id is stored
```

> **Agent:** A suggestion from the clinic project: reminder SMS went out twice there because the job was retried. Storing a send id solved it. It may be the same here, I'm looking at the queue.

The question said "emails" and the note about SMS was found, because the search knows related ideas. If nothing is clearly similar, the answer says so. If a client's project should never appear in suggestions, run `brain private on` in its folder.

## Notes and links

| Letter | Kind | Example |
|:-:|---|---|
| `d` | decision | `d: Prices are integers in cents: decimals gave rounding errors` |
| `b` | bug | `b: Stock went below zero: two orders at once -> Postgres row lock` |
| `f` | fact | `f: Tests: npm test, first docker compose up -d db` |
| `t` | todo | `t: partial refunds: pick single lines and put them back in stock` |
| `p` | preference | `p: Ask before adding a dependency` |

A new note is linked to notes about the same thing by itself. You can also write `[[12]]` at the end of the text. Opening a note shows what it is linked to:

```console
$ brain get 7
b7 Customers were charged twice: Stripe webhook arrives again -> idempotency by event id (2026-10-21)
Stripe may send the same event again for up to 3 days. The check is in src/webhooks/stripe.ts, event ids are in the table payment_events.
-> d4 Payments with Stripe; an order is only confirmed when the webhook arrives
-> d19 Refunds only from our own page, not from the Stripe dashboard: we keep the record
-> f23 Load test: `npm run k6`, fine with 300 payments at once
```

When a decision changes, the agent corrects the old note and the previous text goes to the archive. The same note is never saved twice. If a very similar one exists, the agent is told, so that two contradicting decisions do not end up side by side.

`brain view` shows the notes and their links in the browser. You can type it in a terminal or in a chat; in a chat a hook opens the map and the message never reaches the model. Pinned notes (`d!:`) carry a pin icon and stay on top of the list; the "Pinned" button shows only them. The page works on its own and does not connect to the internet.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/map-en-dark.png">
  <img src="docs/map-en-light.png" width="860" alt="brain view: linked decisions, bugs and facts on the left, a search box and the list of notes on the right">
</picture>

### Keeping the notes clean: tidy

What spoils a memory over time is not how many notes it has, but how many are out of date. The agent relies on them, so a wrong note is worse than no note:

- **An old decision leads the wrong way.** If "Payments with PayPal" is still there after you moved to Stripe, the agent may write code for it.
- **A useless note takes the place of a useful one.** Only a limited number of notes is shown at the start of a session. If finished todos and repetitions fill that space, an important decision may be left out.
- **Repetitions blur the search.** With three notes about one thing the agent reads all three and has to guess which one is valid.

To clean up, tell the agent:

> Use the tidy skill and clean up the notes

It goes through all notes: merges those about the same thing, checks contradicting ones against the code, removes finished todos and facts that are no longer true, and shortens long notes. It asks you when it is not sure, and reports what changed. Removed notes are not deleted but go to the archive; `brain restore 12` brings one back.

**When?** After a big change or a release, and whenever the agent acts on something outdated. It does not run by itself, because reading all notes costs tokens.

## Skills

A skill is a short recipe with the steps of a job. Say "use the debug skill". The agent can also open a fitting one by itself.

| Skill | What it does |
|---|---|
| `onboard` | reads an existing project and writes the first notes |
| `plan` | plans a larger job before any code is written |
| `debug` | finds the root cause of a bug instead of silencing it |
| `test` | writes tests that catch real bugs |
| `review` | looks for real problems in a change |
| `refactor` | cleans up code without changing what it does |
| `security` | looks for security holes |
| `commit` | writes commit and pull request texts |
| `release` | ships a version safely |
| `docs` | writes READMEs and documentation |
| `handoff` | ends a session so that the next one can continue easily |
| `tidy` | cleans up old, repeated and contradicting notes ([why it matters](#keeping-the-notes-clean-tidy)) |
| `skillify` | turns steps that just worked into a new skill |

For your own, say "make a skill called deploy out of what we just did", or write it by hand:

```bash
brain skill new deploy 'when shipping to production' '1. npm test. 2. Push to main. 3. Open /health when it is live.'
```

The skill belongs to this project; add `-g` for every project. If you give it the name of a built in one, yours is used. The files follow the open [Agent Skills](https://agentskills.io) format. `brain skill export` copies them to the skill folders of the tools, so that you can call `/debug` directly. That costs a few tokens, because tools read the descriptions of their skills in every session.

## Hooks and /brain-help

A hook is a small program that a tool starts by itself at certain moments. Running it costs no tokens; only the text it gives to the agent does.

| Hook | When | What it does |
|---|---|---|
| Start | a new session, after clearing or summarizing the chat | loads the memory |
| Message | with every message of yours | adds a related note if there is one; if nothing was saved for six messages, reminds the agent in one line (18 tokens) |
| Help | you type `/brain-help` | explains the system and keeps your message away from the model |
| Map | you type `brain view` | opens the map of the notes in the browser and keeps your message away from the model |
| Sync | you type `brain sync` or `brain sync get CODE` | turns the notes into a code or merges the one you got, and keeps your message away from the model |

`/brain-help` explains every feature, skill and command in one line each. Skills you wrote yourself are listed too. The hook shows the text and stops the message right there: no request goes to the model, and the text is not added to later messages either. In Turkish it is `/yardim`.

```text
agent-brain: one memory for all your AI tools
Shown by a hook: this text did not go to the model and cost no tokens.

A decision made in one tool is known in the next session of any other tool. Just talk as usual: the agent looks notes up and saves them by itself.

This project: shop, 23 notes
Now: Payments and stock are done, tests pass. Refund screen half done: src/returns/Form.tsx. Next: partial refunds

FEATURES
• Connecting: a new session reads the most important notes of the project: about 400 tokens, however many notes there are. …
```

In Claude Code type `/brain-help`, `/brain-view` and `/sync`. `brain setup` puts a small mod there; the answer is a normal line and does not go to the model. The mod works from Claude Code 2.1.287 on (2.1.286 in the desktop app). Without the `/`, or with an older version, the hook answers and Claude Code shows it like a warning. It looks like an error but is none.

In the other tools type `brain view` and `brain sync`. Some of them reject commands that start with `/` and that they do not know before asking any hook.

For `/brain-help` the tools differ:

| Tool | Type | State |
|---|---|---|
| Claude Code | `/brain-help` | tried: 0 requests to the model |
| Codex in a terminal | `$brain-help` or `brain help` | tried: 0 requests to the model. Codex rejects `/` commands it does not know before asking any hook, so `/brain-help` does not work there |
| Antigravity | `/brain-help` | tried with `agy -p`: Antigravity's own counter showed 0 tokens |
| ChatGPT desktop (Codex) | `/brain-help` from the list | by its documentation, not tried |
| Gemini CLI, Cursor | `/brain-help` | by their documentation, not tried |
| Copilot CLI, OpenCode, web chats | `brain guide` in a terminal | Copilot CLI does not show what a hook writes, OpenCode wants a plugin instead of a hook, web chats have no hooks |

## Moving to another computer

Both computers need agent-brain, and `brain accept` in the project.

1. On the first computer, run `brain sync` in the project folder. The notes of the project become one code that starts with `BRAIN1:`, and it is copied to the clipboard.
2. On the other computer, run `brain sync get CODE` in the folder of the same project. If the code is on the clipboard, `brain sync get` is enough.

You can type both in a chat; then a hook does the work and the code does not go to the model. If the code is long, use a file: `brain sync --file` writes `PROJECT.brain`, and `brain sync get PROJECT.brain` reads it.

- Notes with the same text are not added twice, and notes that are already there are not removed. Of the two "now" texts, the one with the newer date stays.
- Notes, their details and the "now" text are carried over. The archive, skills and your preferences for every project are not. The notes get new numbers, and links are made anew.
- The code is only compressed, not encrypted: whoever has it can read your notes. Do not paste it in a public place.
- The answers of `brain sync` are in Turkish for now.

## Chats without a terminal

On the website of ChatGPT, DeepSeek or Gemini:

1. Run `brain pack` in the project folder. The memory is copied to the clipboard.
2. Paste it as the first message of the chat.
3. When you decide something lasting, the chat ends its answer with a small `brain` block. Copy that answer and run `brain paste`.

A web chat can not search later on, so `brain pack` carries more: at most 1,200 tokens of notes and about 100 tokens of rules. For a single topic run `brain pack payments`, and the notes about it come first.

## Commands

The agent uses these by itself. You can type them in a terminal too:

| Command | What it does |
|---|---|
| `brain accept` · `accept off` | turns the brain on in this project · off, keeping the notes |
| `brain` | shows the memory of the project |
| `brain add 'd: …' 'b: …'` | saves notes; `d!:` pins one to the start text |
| `brain find WORDS` | searches; `brain find d:` lists decisions, `--more` shows more, `--all` includes the archive |
| `brain get 12` | opens a note with its details and links |
| `brain edit 12 '…'` · `rm 12` · `restore 12` | corrects · archives · brings back |
| `brain now '…'` | writes down where the work stopped |
| `brain me '…'` | adds a preference for every project |
| `brain suggest WORDS` | searches the other projects |
| `brain skill` · `skill NAME` · `skill new NAME` | lists · opens · creates skills |
| `brain view` | opens the map |
| `brain sync` · `sync get CODE` | carries the notes to another computer · merges them there |
| `brain projects` · `init NAME` · `rename NAME` · `private on` | manages projects |
| `brain setup` · `setup --undo` | connects the tools · disconnects them |
| `brain pack` · `paste` · `mcp config` | apps without a terminal |
| `brain guide` · `yardim` · `help` | the guide in English · in Turkish · a short list of commands |

## Data and privacy

Everything is kept in `~/.agent-brain` in your home folder, as readable Markdown files:

```text
~/.agent-brain/
├─ projects.json               which folder belongs to which project
├─ me.md                       your preferences for every project
├─ skills/                     your skills for every project
└─ projects/
   └─ shop/
      ├─ notes.md              the notes, one line each
      ├─ archive.md            changed and removed notes
      └─ skills/               skills of this project only
```

- You can edit the files by hand. If several agents write at once, they take turns.
- The program does not connect to the internet and collects no usage data.
- Notes an agent reads go to the AI provider of that tool, like the rest of the conversation.
- Text that looks like a password, an API key or a token is not saved. The check knows common formats; do not rely on it to catch every secret.
- To move notes now and then, [`brain sync`](#moving-to-another-computer) is enough. To keep two computers the same all the time, keep the folder in a private git repository or a cloud folder. If it lies elsewhere, point to it with the environment variable `BRAIN_HOME`. Projects with a remote repository are recognized there too.

## How well does it work?

The measurements use notes nobody looked at while the search was built: 4 made up projects with 240 notes, in Turkish and English. The notes and questions were written by AIs that had not seen the code.

**With a real agent.** The smallest Claude model (Haiku) answered 100 questions with nothing but `brain` commands. The questions in the first row are hard on purpose: they use completely different words than the note, or the other language.

| What was measured | Result |
|---|--:|
| Found the right note for a hard question | **48/48** |
| Said "not known" when the memory does not know | **20/20** |
| Found the similar case in another project | **25/32** |
| Read from the memory per question | about 230 tokens |

**Without an agent, a single search.** With each question searched once, exactly as written, the result is lower. The agent closes the gap: when an answer is weak, it searches again with other words.

| What was measured | Result |
|---|--:|
| The right note is in the answer | 106/120 (88%) |
| · same words, other word endings, typos | 72/72 (100%) |
| · in the other language | 20/24 (83%) |
| · completely different words | 14/24 (58%) |
| Size of an answer | 64 tokens on average |
| Says "no match" or "weak match" when nothing is known | 51/80 (64%) |
| A related note comes up by itself with a message | 28/60 (47%) |
| A note comes up although the message is about none | 5/60 (8%) |
| The similar case in another project is suggested | 19/32 (59%) |

Two display rules changed after the first run: a weak answer now asks for other words, and suggestions show up to 6 lines instead of 3. In the first run suggestions were at 15/32, the other results were the same. The word list was not changed to fit this data. `node bench/run.mjs heldout` reproduces the table.

**Speed.** On an Apple M5 with Node 26, in milliseconds. Node's own start is added to every command, 127 ms on this computer.

| Notes | Connect | Search | Message hook | Save |
|--:|--:|--:|--:|--:|
| 100 | 33 | 31 | 40 | 34 |
| 1,000 | 46 | 46 | 57 | 54 |
| 10,000 | 71 | 156 | 163 | 163 |

Tokens on this page were counted with OpenAI's `o200k_base`; other models differ a little. They are the texts of the memory itself. The agent's thinking and the commands it writes cost tokens too.

## Limits

- **The memory is as good as what the agent saves.** The hook reminds it but can not force it. For something important, say "save this".
- **No promise about your bill.** In short trials with Codex the total number of tokens was about the same with and without the memory. What you gain is not explaining the same thing again and not hunting a solved bug again.
- **Web chats can not save by themselves.** You have to copy and paste.
- **Trials with real tools were done on macOS:** the command line versions of Codex and Antigravity with a real account, the hooks of Claude Code in the real program but with a server that counts requests in place of the model. In Antigravity the hooks were tried from the settings file of a project, while `brain setup` uses the global one.
- **These were written by their documentation only and not tried:** ChatGPT desktop, the Antigravity app, Gemini CLI, Cursor, Copilot CLI, OpenCode, Claude Desktop.
- **On Linux and Windows** the program itself passes the automatic tests with every change; it was not tried there by hand together with the tools.

If something does not work in a tool, [open an issue](https://github.com/UmutGuvenUslu/agent-brain/issues) with the name and version of the tool.

## Development

```bash
npm test
```

```bash
npm run bench
```

The tests run on Linux, macOS and Windows with Node 18, 22, 24 and 26 for every change. `bench/` produces the measurements above, `docs/figures.mjs` the drawings on this page.

## License

[MIT](LICENSE)
