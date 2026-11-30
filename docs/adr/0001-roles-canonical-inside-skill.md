---
status: accepted
---

# Role files are canonical inside the skill and rendered per harness

Every harness has its own agent definition format: Claude markdown, Codex TOML, Copilot `.agent.md` and Pi markdown (for pi-subagents), each with different model and tool fields. So each role is written once, in `skills/crew/roles/<role>.md`. That file has shared `name`, `description` and prompt, plus one block of native fields per harness, and a generator renders it for each harness. The role files live inside the skill rather than in a root `agents/` folder because skills.sh copies only skill folders. The skill must still be able to read the role briefs and fall back to generic sub-agents when the rendered agents were never installed.

## Considered Options

- Hand-written files per harness: the prompt is duplicated and drifts.
- Abstract fields (`tier: fast`) mapped by the generator: a lossy mapping table to maintain.
- A root `agents/` folder, with copies placed in the skill: two sources of truth.
