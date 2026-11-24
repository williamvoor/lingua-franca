---
name: crew-handoff
description: Hand off the current session, as an alternative to compacting the context. Writes .handoff/YYYYMMDD-N.md with repo state, a summary, decisions, user preferences, verification, gotchas, key files and an ordered handover, so a fresh session can continue with crew-takeover.
disable-model-invocation: true
---

# crew-handoff

Hand off this session: write what a fresh agent needs to continue, to a new file in `.handoff/`. This replaces compacting the context; a fresh session picks it up with `crew-takeover`.

## Instructions

1. Work **from the current conversation context**. Do not re-read files that were already read in this session; the point is to capture what is already known, cheaply. The one exception is repo state: if the working directory is a git repo, run `git branch --show-current`, `git log -1 --format='%h %s'` and `git status --short`, so that claims like "committed" or "uncommitted" are true when written.
2. Write the file in the format below. The summary is **300 words or less**; every other section is terse bullets, uncapped, because the detail is the point. Use absolute dates, never "today" or "yesterday".
3. Determine the filename: `.handoff/YYYYMMDD-N.md`, where `.handoff/` is at the repo root (`git rev-parse --show-toplevel`) in a git repo, else in the working directory, `YYYYMMDD` is today's date, and `N` is the next unused sequence number for that date. Check `.handoff/` for existing `<today>-*.md` files and increment past the highest, compared as a number; use `1` if there are none.
4. Create `.handoff/` if it does not exist. If `.handoff/.gitignore` does not exist, write it with the single line `*`, so git ignores the whole folder without touching the project's own `.gitignore`. Then write the file.
5. Tell the user the path you wrote.

## Format

```markdown
# Handoff — YYYY-MM-DD

## Repo state

- Branch: <branch>
- HEAD: <short sha> <subject>
- Status: <git status --short, or "clean">

## Summary

<300 words or less: what this session set out to do and what happened.>

## Decisions

- <What was decided>, because <why>. Rejected: <alternative and why>.

## User preferences

- <Constraints or preferences the user stated, e.g. "commit only on request".>

## Verification

- `<exact test command>`: <result, e.g. 40 pass, 0 fail>.
- Not verified: <what was not checked or run>.

## Gotchas

- <Non-obvious traps or techniques found in this session.>

## Key files

- `<path>:<line>`: <why the next agent needs it, or how it changed (created / changed / deleted)>.

## Handover

1. [ready | blocked | needs-user] <task>. Put the recommended next step first.

Open questions:

- User decides: <question>
- Agent can settle: <question>
```

Rules for the sections:

- **Repo state**: outside a git repo, write `Not a git repo` and omit the three lines. On a detached HEAD write `Branch: (detached)`; in a repo with no commits write `HEAD: (no commits)`. Keep the `Branch:` label exactly as shown; `crew-takeover` matches on it.
- **Gotchas**: omit the section when there are none.
- **Key files**: only the files the next agent needs. Leave out files read only as a format reference or for background. Add line numbers where they save a search.
- **Handover**: every item gets one status. `blocked` names what it waits on; `needs-user` names the decision.
