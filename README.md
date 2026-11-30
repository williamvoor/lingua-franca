# lingua-franca

Skills and agent definitions for coding agents, written once and installed into any harness: Claude Code, Codex, Copilot CLI, [Pi](https://github.com/badlogic/pi-mono), and others that read `~/.agents/skills`.

Every harness wants its sub-agents in its own format: Claude markdown, Codex TOML, Copilot `.agent.md`, Pi markdown with different fields. Keeping one copy per harness means the prompts drift. Here each role is written once and rendered for every harness, and the skills install through [skills.sh](https://skills.sh). The main skill is `crew`: the agent orchestrates cheap scouts, researchers, a builder and an adversarial refuter around a written spec, instead of doing everything in one context.

Agent definitions are rendered for Claude Code, Codex, Copilot CLI and Pi. Other harnesses that read `~/.agents/skills` get the skills only.

| Skill | What it does |
|---|---|
| `crew` | Multi-agent pipeline for code changes: you orchestrate; scout, researcher, builder, refuter and debugger do the rest |
| `grilling` | A relentless design interview, one round of questions at a time |
| `grill-with-docs` | `grilling` plus `domain-modeling`: writes ADRs and a glossary as you go |
| `domain-modeling` | Build and sharpen a project's domain model (`CONTEXT.md`, ADRs) |
| `crew-handoff` | Hand off a session instead of compacting: writes repo state, decisions, verification, key files and an ordered handover to `.handoff/YYYYMMDD-N.md` (git-ignored) |
| `crew-takeover` | Take over in a fresh session: reads the latest handoff, checks it against the repo, asks which pending item to start (or none), and starts it with `crew` |

`grilling`, `grill-with-docs` and `domain-modeling` are derived from [mattpocock/skills](https://github.com/mattpocock/skills) by Matt Pocock (MIT). See [NOTICE.md](NOTICE.md).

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

## Install

Supported platforms: macOS and Linux. Requires Node 22 or later.

### Skills and agents in one command

```sh
npx github:williamvoor/lingua-franca install --dry-run   # see what would change
npx github:williamvoor/lingua-franca install
```

`install` runs skills.sh to install the skills, then installs the agent definitions:

- **On a terminal, without `--harness`:** skills.sh shows its own harness prompt, then `install` asks again which harnesses get the agent definitions (skills.sh doesn't report what was picked). In skills.sh's prompt, Codex, Copilot and Pi are always included; only Claude Code is optional.
- **With `--harness`, or without a terminal:** the harnesses are picked once, from `--harness` or every detected harness, and passed to skills.sh.
- **If skills.sh fails,** no agents are installed.
- **Versions:** skills.sh is pinned to an exact version, and the skills come from the git tag matching the CLI's version (`v` + `version` in `package.json`), so pinning the CLI with `#vX.Y.Z` pins the skills too.

`npx skills add` on its own installs only the skills; skills.sh has no post-install hook.

The two steps can also be run separately:

### Skills

```sh
npx skills add williamvoor/lingua-franca -g
```

This uses [skills.sh](https://skills.sh). When it detects two or more harnesses it asks which to install into. With only one detected, or when run from inside an agent, it installs without asking. To choose up front, pass `-a`, for example `-a claude-code codex github-copilot pi`.

skills.sh copies each skill's whole folder, including `crew/roles/` and `NOTICE.md`. With `-g`, it installs into `~/.agents/skills` (read by Codex, Pi and others), and links into `~/.claude/skills` for Claude Code and `~/.copilot/skills` for Copilot CLI.

### Agent definitions (for `crew`)

```sh
npx github:williamvoor/lingua-franca install-agents --dry-run   # see what would change
npx github:williamvoor/lingua-franca install-agents
```

This renders the five roles for Claude Code, Codex, Copilot CLI and Pi (`~/.claude/agents`, `~/.codex/agents`, `~/.copilot/agents`, `~/.pi/agent/agents`). On a terminal, it lists the harnesses whose config directory already exists and asks which to install into, even if only one is found and under `--dry-run`; nothing is selected by default. Without a terminal (a pipe, most agent shells) or with `CI` set, it installs into all detected harnesses. An agent whose shell is a pseudo-terminal should pass `--harness`, or it will wait at the prompt. Use `--harness claude,codex,copilot,pi` to skip the question, or to install into a harness that wasn't detected. Pin a version with `github:williamvoor/lingua-franca#vX.Y.Z`.

Files this tool owns that already exist and differ are moved to `~/.lingua-franca-backup/<timestamp>-<pid>/` before being replaced; restore them by hand. Files with other names are never touched. `CLAUDE_CONFIG_DIR`, `CODEX_HOME` and `PI_CODING_AGENT_DIR` are ignored; everything goes under `$HOME`.

**Pi.** Pi reads skills from `~/.agents/skills` natively. It has no built-in sub-agents; install [pi-subagents](https://github.com/nicobailon/pi-subagents) (`pi install npm:pi-subagents`) to use the agent files. Crew's `scout` and `researcher` replace pi-subagents' builtins of the same name; delete `~/.pi/agent/agents/{scout,researcher}.md` to get those back. `researcher` needs [pi-web-access](https://github.com/nicobailon/pi-web-access) (`pi install npm:pi-web-access`) for `web_search` and `fetch_content`, and runs in the background (`async: true`) because pi-subagents loads extensions only into background children. Without pi-web-access, researcher runs fail.

Without the agent definitions, `crew` still works: it reads the role files in its own folder and briefs a generic sub-agent, or runs the role inline. How reliably each harness's model finds the skill's folder, and notices that a named agent is missing, has not been checked on every harness.

### Uninstall

```sh
npx skills remove --global crew crew-handoff crew-takeover grilling grill-with-docs domain-modeling
rm -f ~/.claude/agents/{scout,researcher,builder,refuter,debugger}.md
rm -f ~/.codex/agents/{scout,researcher,builder,refuter,debugger}.toml
rm -f ~/.copilot/agents/{scout,researcher,builder,refuter,debugger}.agent.md
rm -f ~/.pi/agent/agents/{scout,researcher,builder,refuter,debugger}.md
rm -rf ~/.lingua-franca-backup   # only once you no longer need the backups
```

## Contributing

Issues and pull requests are welcome. Read [AGENTS.md](AGENTS.md) first: it explains the layout, the commands and the lessons learned. Run `npm test` before sending a change. Skills derived from upstream projects keep their own `NOTICE.md`; check the licence of any third-party skill before adding it.

To work on the repo:

```sh
git clone https://github.com/williamvoor/lingua-franca
cd lingua-franca
npm install
npm test
node bin/lingua-franca.mjs link-skills --dry-run          # use the clone's skills: symlink them into ~/.agents/skills and ~/.claude/skills
node bin/lingua-franca.mjs install-agents --link --dry-run  # use the clone's agents: symlink them to ./dist/
```

Agents installed with `--link` point at `./dist/`, which is generated. After editing a role, pulling or switching branches, run `node bin/lingua-franca.mjs build` to update them.

Drop `--dry-run` to apply. Both refuse to run outside a git clone.

## License

MIT. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
