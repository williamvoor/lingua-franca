# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A Claude Code plugin marketplace (`wvoorsluys-skills`) holding several plugins. Each plugin bundles skills and/or subagents. The root `.claude-plugin/marketplace.json` lists every plugin, and each `plugins/<name>/.claude-plugin/plugin.json` describes one.

## Commands

```sh
claude plugin validate .                      # marketplace manifest
claude plugin validate plugins/<name>         # one plugin: manifest, skills, agents
```

Run both after any change to manifests, skills or agents.

To test locally, in Claude Code:

```
/plugin marketplace add ~/IdeaProjects/claude-skills
/plugin install <name>@wvoorsluys-skills
```

## Lessons

- **Bundle what a skill depends on.** A skill that delegates to subagents or calls other skills must ship them in the same plugin (`agent-delegation` ships its 4 agents, and `grill-with-docs` needs `grilling` and `domain-modeling`).
- **Plugin names are probably namespaced.** Skills and agents inside a plugin are likely prefixed with the plugin name (e.g. `grilling:domain-modeling`). Bare-name references, such as `grill-with-docs` calling the Skill tool for `"grilling"`, may break. This is unverified: check the names after a local install and fix the references.
- **Watch for duplicates when testing.** The originals still live in `~/.claude/agents/` and `~/.claude/skills/`. Installing a plugin locally gives two copies of each. Move the originals aside while testing.
- **Use model aliases in agents** (`opus`, `sonnet`, `haiku`), never exact model IDs, so agents keep working across model releases and providers.
- **Don't point skills at user paths** like `~/.claude/agents/`, because plugin users won't have them.
- **Respect upstream licenses.** `plugins/grilling` is derived from `mattpocock/skills` (MIT). Keep `NOTICE.md` with his copyright and licence text, record modifications there, and keep the credit in the root README. Check the license of any third-party skill before adding it.
- **`agents/openai.yaml` is OpenAI Codex metadata.** Claude ignores it.
- **There are two `ADR-FORMAT.md` files** (`agent-delegation` and `domain-modeling`), and they differ. Change them together or merge them on purpose.
- **`AskUserQuestion` fits only discrete choices** (at most 4 questions per call, 2–4 options each, with "Other" added automatically). Keep a markdown fallback for open-ended questions, larger rounds and non-interactive runs.
- **Releasing:** bump `version` in `plugin.json` for each release. `claude plugin tag plugins/<name>` creates a `<name>--v<version>` git tag after checking that `plugin.json` and the marketplace entry agree.

## Adding a plugin

1. Create `plugins/<name>/.claude-plugin/plugin.json` plus `skills/` and/or `agents/`.
2. Add an entry to the root `marketplace.json`, and a row and install line to the root README.
3. Validate both manifests.
