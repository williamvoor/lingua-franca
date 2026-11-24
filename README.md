# lingua-franca

Skills and agent definitions for coding agents, written once and installed into any harness: Claude Code, Codex, Copilot CLI, [Pi](https://github.com/badlogic/pi-mono), and others that read `~/.agents/skills`.

| Skill | What it does |
|---|---|
| `crew` | Multi-agent pipeline for code changes: you orchestrate; scout, researcher, builder, refuter and debugger do the rest |
| `grilling` | A relentless design interview, one round of questions at a time |
| `grill-with-docs` | `grilling` plus `domain-modeling`: writes ADRs and a glossary as you go |
| `domain-modeling` | Build and sharpen a project's domain model (`CONTEXT.md`, ADRs) |
| `crew-handoff` | Hand off a session instead of compacting: writes repo state, decisions, verification, key files and an ordered handover to `.handoff/YYYYMMDD-N.md` (git-ignored) |
| `crew-takeover` | Take over in a fresh session: reads the latest handoff, checks it against the repo, asks which pending item to start (or none), and starts it with `crew` |

`grilling`, `grill-with-docs` and `domain-modeling` are derived from [mattpocock/skills](https://github.com/mattpocock/skills) by Matt Pocock (MIT). See [NOTICE.md](NOTICE.md).

## Install

Supported platforms: macOS and Linux. Requires Node 22 or later.

### Skills and agents in one command

```sh
npx github:williamvoor/lingua-franca install --dry-run   # see what would change
npx github:williamvoor/lingua-franca install
```

On a terminal without `--harness`, this runs `npx --yes skills@1 add williamvoor/lingua-franca -g --skill '*'` so skills.sh shows its own agent prompt, then asks again (the same prompt as `install-agents` below) which harnesses get the agent definitions. skills.sh doesn't report what was picked, so the second question can't be skipped. In skills.sh's prompt, Codex, Copilot and Pi are always included; only Claude Code is optional. With `--harness`, or without a terminal, the harnesses are picked once (from `--harness` or every detected harness) and passed to skills.sh as `-y` plus the matching `-a` agents. If skills.sh fails, no agents are installed. skills.sh has no post-install hook, so `npx skills add` on its own installs only the skills. The skills always come from the default branch, even if you pin the CLI with `#vX.Y.Z`.

The two steps can also be run separately:

### Skills

```sh
npx skills add williamvoor/lingua-franca -g
```

This uses [skills.sh](https://skills.sh). When it detects two or more harnesses it asks which to install into. With only one detected, or when run from inside an agent, it installs without asking. To choose up front, pass `-a`, for example `-a claude-code codex github-copilot pi`.

> Not yet verified: whether skills.sh copies each skill's `roles/` folder and `NOTICE.md`, and which harnesses besides Claude Code, Codex and Copilot CLI read the shared `~/.agents/skills` directory.

### Agent definitions (for `crew`)

```sh
npx github:williamvoor/lingua-franca install-agents --dry-run   # see what would change
npx github:williamvoor/lingua-franca install-agents
```

This renders the five roles for Claude Code, Codex, Copilot CLI and Pi (`~/.claude/agents`, `~/.codex/agents`, `~/.copilot/agents`, `~/.pi/agent/agents`). On a terminal, it lists the harnesses whose config directory already exists and asks which to install into, even if only one is found and under `--dry-run`; nothing is selected by default. Without a terminal (a pipe, most agent shells) or with `CI` set, it installs into all detected harnesses. An agent whose shell is a pseudo-terminal should pass `--harness`, or it will wait at the prompt. Use `--harness claude,codex,copilot,pi` to skip the question, or to install into a harness that wasn't detected. Pin a version with `github:williamvoor/lingua-franca#vX.Y.Z`.

> Not yet verified: that `npx github:` runs the package's `bin`. If it doesn't, clone the repo and run `node bin/lingua-franca.mjs install` (or `install-agents`).

Files this tool owns that already exist and differ are moved to `~/.lingua-franca-backup/<timestamp>/` before being replaced; restore them by hand. Files with other names are never touched. `CLAUDE_CONFIG_DIR`, `CODEX_HOME` and `PI_CODING_AGENT_DIR` are ignored; everything goes under `$HOME`.

**Pi.** Pi reads skills from `~/.agents/skills` natively. It has no built-in sub-agents; install [pi-subagents](https://github.com/nicobailon/pi-subagents) (`pi install npm:pi-subagents`) to use the agent files. Crew's `scout` and `researcher` replace pi-subagents' builtins of the same name; delete `~/.pi/agent/agents/{scout,researcher}.md` to get those back. `researcher` needs [pi-web-access](https://github.com/nicobailon/pi-web-access) (`pi install npm:pi-web-access`) for `web_search` and `fetch_content`, and runs in the background (`async: true`) because pi-subagents loads extensions only into background children. Without pi-web-access, researcher runs fail.

Without the agent definitions, `crew` still works: it reads the role files in its own folder and briefs a generic sub-agent, or runs the role inline.

> Not yet verified on each harness: how the model finds the skill's folder, and how it notices that a named agent is missing.

## Roles

| Agent | Claude model | Copilot tools | Pi tools | Use for |
|---|---|---|---|---|
| `scout` | haiku | read, execute | read, bash, grep, find, ls | Finds files, symbols, call sites. Reports `file:line`, never contents |
| `researcher` | sonnet | read, search, execute, web | read, bash, grep, find, ls, web_search, fetch_content | Establishes facts from docs and source, tagged VERIFIED/UNVERIFIED |
| `builder` | opus (low effort) | read, edit, search, execute | read, bash, edit, write, grep, find, ls | Implements a written spec and runs its tests; reports deviations and assumptions |
| `refuter` | sonnet | read, search, execute | read, bash, grep, find, ls | Adversarial review of the diff against the spec |
| `debugger` | opus | read, edit, search, execute | read, bash, edit, write, grep, find, ls | Root-causes bugs that survived two fix attempts |

Pipeline: locate → establish facts → write spec (`SPEC.md` + ADRs) → build → refute → triage. The target is one review and at most one fix round. The agent can start it on its own for a non-trivial change, or you can invoke it directly, for example `/crew implement rate limiting on the upload endpoint`.

**Tool restriction caveats.**
- On Codex, Copilot CLI and Pi, agents inherit the session's model.
- Codex agent files cannot restrict tools or the sandbox, so every role can edit files there.
- On Copilot CLI, read-only roles have no `edit` tool, but `execute` still allows writing through the shell.
- On Pi, the same holds for `bash`.

## Development

```sh
git clone https://github.com/williamvoor/lingua-franca
cd lingua-franca
npm install
npm test
node bin/lingua-franca.mjs link-skills --dry-run          # symlink skills into ~/.agents/skills and ~/.claude/skills
node bin/lingua-franca.mjs install-agents --link --dry-run  # symlink agents to ./dist/
```

Agents installed with `--link` point at `./dist/`, which is generated. After editing a role, pulling or switching branches, run `node bin/lingua-franca.mjs build` to update them.

Drop `--dry-run` to apply. Both refuse to run outside a git clone. See [AGENTS.md](AGENTS.md).

## License

MIT. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
