---
name: crew-handoff
description: Hand off the current session, as an alternative to compacting the context. Writes .handoff/YYYYMMDD-N.md with repo state, a summary, decisions, user preferences, verification, gotchas, key files and an ordered handover, so a fresh session can continue with crew-takeover.
disable-model-invocation: true
---

# crew-handoff

Hand off this session: write what a fresh agent needs to continue, to a new file in `.handoff/`. This replaces compacting the context; a fresh session picks it up with `crew-takeover`.

## Instructions

1. Work **from the current conversation context**; do not re-read files. The one exception is repo state: in a git repo, run `git branch --show-current`, `git log -1 --format='%h %s'` and `git status --short`, so claims like "uncommitted" are true when written.
2. Write the file in the format below. Use absolute dates.
3. Path: `.handoff/YYYYMMDD-N.md` at the repo root (`git rev-parse --show-toplevel`), else in the working directory. `N` is one past the highest existing N for today, compared as a number, or `1`.
4. Create `.handoff/` if needed. If `.handoff/.gitignore` is missing, write it with the single line `*`. Then write the file and tell the user its path.

**Keep it lean.** The next session already loads CLAUDE.md and AGENTS.md, and `crew-takeover` re-runs `git status`. Write each fact once, in one section. Leave out what those already hold, finished work that doesn't affect what comes next, and the story of how the session got here. Keep the detail that would cost a search or a wrong turn to rediscover.

## Format

```markdown
# Handoff — YYYY-MM-DD

## Repo state

- Branch: <branch>
- HEAD: <short sha> <subject>
- Status: <clean, or changed paths grouped compactly, e.g. `src/{a,b}.ts`; mark changes that are not from this session>

## Summary

<150 words or less: the goal, where it stands now, and anything a later section can't express.>

## Decisions

- <What was decided>, because <why>. Rejected: <alternative and why>.

## User preferences

- <Preferences stated this session that CLAUDE.md and AGENTS.md don't already hold.>

## Verification

- `<exact test command>`: <result, e.g. 40 pass, 0 fail>.
- Not verified: <what was not checked or run>.

## Gotchas

- <Non-obvious traps or techniques found in this session.>

## Key files

- `<path>:<line>`: <why the next agent needs it, or how it changed>.

## Handover

1. [ready | blocked | needs-user] <task>. Recommended next step first.

Open questions:

- User decides: <question>
- Agent can settle: <question>
```

Rules:

- **Repo state**: outside a git repo, write `Not a git repo` and omit the three lines. Detached HEAD: `Branch: (detached)`; no commits: `HEAD: (no commits)`. Keep the `Branch:` label exactly; `crew-takeover` matches on it.
- Omit **User preferences**, **Gotchas** or **Open questions** when empty.
- **Key files**: only those the next agent needs, not ones read for background. Add line numbers where they save a search.
- **Handover**: pending items only. `blocked` names what it waits on; `needs-user` names the decision.
