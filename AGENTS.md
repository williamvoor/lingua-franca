# AGENTS.md

Guidance for coding agents working in this repository.

## What this repo is

`lingua-franca`: skills and agent definitions for coding agents, written once and installed into any harness. Read `CONTEXT.md` for the vocabulary (Harness, Skill, Role, Agent definition, Shared skills directory), `SPEC.md` for the current plan and `docs/adr/` for decisions.

- `skills/<name>/SKILL.md`: one folder per skill, with its reference files and its `NOTICE.md` beside it.
- `skills/crew/roles/<role>.md`: the canonical role files. Frontmatter holds `name`, `description` and one block of native fields per harness (`claude:`, `codex:`, `copilot:`, `pi:`); the body is the prompt.
- `bin/`, `src/`: the Node CLI that renders roles into agent definitions and installs them.

## Commands

```sh
npm install
npm test                                            # node --test "test/**/*.test.mjs"
node bin/lingua-franca.mjs build                    # render agents into ./dist/ (prunes stale files)
node bin/lingua-franca.mjs install --dry-run        # skills via skills.sh, then agents
node bin/lingua-franca.mjs install-agents --dry-run
node bin/lingua-franca.mjs link-skills --dry-run    # dev: symlink skills into ~/.agents/skills and ~/.claude/skills
```

Run `npm test` after any change to skills, roles or the CLI.

## Lessons

- **Use model aliases for Claude** (`opus`, `sonnet`, `haiku`), never exact model IDs. Leave Codex, Copilot and Pi models unset so they inherit.
- **A field absent from a harness block is not emitted.** Add a field only where that harness supports it.
- **Codex cannot restrict an agent's tools or sandbox.** Its agent files ignore `sandbox_mode`; agents inherit the parent session. Don't pretend otherwise in docs.
- **Don't point skills at user paths** like `~/.claude/agents/`; other harnesses and other users won't have them. Refer to files relative to the skill folder.
- **Respect upstream licences.** Several skills derive from `mattpocock/skills` (MIT). Each derived skill folder keeps its own `NOTICE.md`, because skill installers copy only skill folders, and the root `NOTICE.md` lists every derived file and its modifications. Keep the credit in the README. Check the licence of any third-party skill before adding it.
- **Pi has no core sub-agents.** `~/.pi/agent/agents/*.md` is read by the `pi-subagents` package (the target) and by Pi's example subagent extension. pi-subagents parses frontmatter with its own simplified YAML parser, so keep Pi blocks to plain scalars and block lists. Its `tools` is a strict allowlist, and extension tools load only in background children (`async: true`). Same-named user agents replace its builtins (`scout`, `researcher`). Pi reads skills from `~/.agents/skills` itself.
- **`agents/openai.yaml` is OpenAI Codex metadata.** Keep `policy.allow_implicit_invocation` in step with `disable-model-invocation` in `SKILL.md` (a test checks this).
- **`ADR-FORMAT.md` lives only in `domain-modeling`.** `crew` refers to it by skill name; don't copy it back.
- **`AskUserQuestion` fits only discrete choices** (at most 4 questions per call, 2–4 options each). Keep a markdown fallback for open-ended questions and harnesses without the tool.
- **Releases are git tags** (`vX.Y.Z`), matching `version` in `package.json`. No npm publish.
- **`dist/` is generated; never hand-edit it.** Rebuilding is manual by choice. `install-agents` copies agent files into each harness by default, so after role changes run `build` then `install-agents`. Only `install-agents --link` symlinks them to `dist/`, where `build` alone is enough.
- **macOS and Linux only.**
