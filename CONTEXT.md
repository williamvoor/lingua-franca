# lingua-franca

Skills and agent definitions, written once and installed into several coding-agent harnesses.

## Language

**Harness**:
A coding-agent program that loads skills and agent definitions (Claude Code, Codex, Copilot CLI, Pi, and others that read the shared skills directory).
_Avoid_: tool, client, IDE

**Skill**:
A folder holding a `SKILL.md` in the open Agent Skills format, plus its reference files. It is the same for every harness.
_Avoid_: plugin, command

**Role**:
The single canonical description of a sub-agent: its prompt, plus native settings for each harness.
_Avoid_: persona, agent file

**Agent definition**:
A role rendered into one harness's own sub-agent format.
_Avoid_: subagent file

**Shared skills directory**:
`~/.agents/skills`, where skills.sh installs global skills. Codex and Pi read it directly; Claude Code and Copilot CLI get links in `~/.claude/skills` and `~/.copilot/skills`.
_Avoid_: common folder
