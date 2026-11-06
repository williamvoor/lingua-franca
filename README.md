# claude-skills

Claude Code plugins for the way I work with coding agents.

| Plugin | What it does |
|---|---|
| [agent-delegation](plugins/agent-delegation) | Multi-agent pipeline for code changes: scout, researcher, refuter, debugger |
| [grilling](plugins/grilling) | Design interviews (`grilling`), plus ADRs and glossary as you go (`grill-with-docs`, `domain-modeling`). Derived from mattpocock/skills, see NOTICE |

## Install

In Claude Code:

```
/plugin marketplace add wvoorsluys/claude-skills
/plugin install agent-delegation@wvoorsluys-skills
/plugin install grilling@wvoorsluys-skills
```

Restart Claude Code, then run `/agent-delegation`.

Update later with `/plugin marketplace update wvoorsluys-skills`.

### Without the plugin system

Copy the files into your user config:

```sh
git clone https://github.com/wvoorsluys/claude-skills
cp -R claude-skills/plugins/agent-delegation/skills/* ~/.claude/skills/
cp claude-skills/plugins/agent-delegation/agents/*.md ~/.claude/agents/
```

## Adding a plugin

1. Create `plugins/<name>/` with `.claude-plugin/plugin.json`, plus `skills/` and/or `agents/`.
2. Add an entry to `.claude-plugin/marketplace.json`.
3. Run `claude plugin validate .`
4. Bump `version` in `plugin.json` on every release.

## License

MIT
