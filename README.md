# lingua-franca

Skills and agent definitions for coding agents, written once and installed into any harness: Claude Code, Codex, Copilot CLI, and others that read `~/.agents/skills`.

| Skill | What it does |
|---|---|
| `agent-delegation` | Multi-agent pipeline for code changes: you orchestrate and build; scout, researcher, refuter and debugger do the rest |
| `grilling` | A relentless design interview, one round of questions at a time |
| `grill-with-docs` | `grilling` plus `domain-modeling`: writes ADRs and a glossary as you go |
| `domain-modeling` | Build and sharpen a project's domain model (`CONTEXT.md`, ADRs) |

`grilling`, `grill-with-docs` and `domain-modeling` are derived from [mattpocock/skills](https://github.com/mattpocock/skills) by Matt Pocock (MIT). See [NOTICE.md](NOTICE.md).

## Install

Supported platforms: macOS and Linux. Requires Node 22 or later.

### Skills

```sh
npx skills add wvoorsluys/lingua-franca -g
```

This uses [skills.sh](https://skills.sh), which installs into each harness it detects.

> Not yet verified: whether skills.sh copies each skill's `roles/` folder and `NOTICE.md`, and which harnesses besides Claude Code, Codex and Copilot CLI read the shared `~/.agents/skills` directory.

### Agent definitions (for `agent-delegation`)

```sh
npx github:wvoorsluys/lingua-franca install-agents --dry-run   # see what would change
npx github:wvoorsluys/lingua-franca install-agents
```

This renders the four roles and installs them into `~/.claude/agents`, `~/.codex/agents` and `~/.copilot/agents`, for each harness whose config directory already exists. Use `--harness claude,codex,copilot` to choose explicitly. Pin a version with `github:wvoorsluys/lingua-franca#vX.Y.Z`.

> Not yet verified: that `npx github:` runs the package's `bin`. If it doesn't, clone the repo and run `node bin/lingua-franca.mjs install-agents`.

Files this tool owns that already exist and differ are moved to `~/.lingua-franca-backup/<timestamp>/` before being replaced; restore them by hand. Files with other names are never touched. `CLAUDE_CONFIG_DIR` and `CODEX_HOME` are ignored; everything goes under `$HOME`.

Without the agent definitions, `agent-delegation` still works: it reads the role files in its own folder and briefs a generic sub-agent, or runs the role inline.

> Not yet verified on each harness: how the model finds the skill's folder, and how it notices that a named agent is missing.

## Roles

| Agent | Claude model | Copilot tools | Use for |
|---|---|---|---|
| `scout` | haiku | read, execute | Finds files, symbols, call sites. Reports `file:line`, never contents |
| `researcher` | sonnet | read, search, execute, web | Establishes facts from docs and source, tagged VERIFIED/UNVERIFIED |
| `refuter` | sonnet | read, search, execute | Adversarial review of the diff against the spec; reruns tests |
| `debugger` | opus | read, edit, search, execute | Root-causes bugs that survived two fix attempts |

Pipeline: locate → establish facts → write spec (`SPEC.md` + ADRs) → build → refute → triage. The target is one review and at most one fix round. The skill runs only when invoked, for example `/agent-delegation implement rate limiting on the upload endpoint`.

**Tool restriction caveats.**
- On Codex and Copilot CLI, agents inherit the session's model.
- Codex agent files cannot restrict tools or the sandbox, so every role can edit files there.
- On Copilot CLI, read-only roles have no `edit` tool, but `execute` still allows writing through the shell.

## Development

```sh
git clone https://github.com/wvoorsluys/lingua-franca
cd lingua-franca
npm install
npm test
node bin/lingua-franca.mjs link-skills --dry-run          # symlink skills into ~/.agents/skills and ~/.claude/skills
node bin/lingua-franca.mjs install-agents --link --dry-run  # symlink agents to ./dist/
```

Drop `--dry-run` to apply. Both refuse to run outside a git clone. See [AGENTS.md](AGENTS.md).

## License

MIT. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
