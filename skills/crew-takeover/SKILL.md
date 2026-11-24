---
name: crew-takeover
description: Take over from a previous session by reading the latest handoff in .handoff/ (written by crew-handoff), checking it against the repo as it is now, and asking which pending item to start.
disable-model-invocation: true
---

# crew-takeover

Take over from a previous session. `crew-handoff` writes a handoff to `.handoff/` in place of compacting the context; this skill reads the latest one, checks it against the repo, and turns its handover into an agenda.

## Instructions

1. **Find the handoff.** Look in `.handoff/` at the repo root (`git rev-parse --show-toplevel`) in a git repo, else in the working directory. Consider only files whose names match `^\d{8}-\d+\.md$` (`YYYYMMDD-N.md`); ignore anything else. If there are none, say so and stop. Otherwise pick in this order:
   1. Keep only the files with the latest date.
   2. Among those, keep the ones whose `Branch:` line matches `git branch --show-current`. If no file matches (other branches, detached HEAD, no `Branch:` line, or not a git repo), keep them all.
   3. Take the highest N, compared as a number (so `-10` beats `-9`).

   If other files share the latest date, mention them by path and branch.
2. **Read it.** Read only the handoff. Do not read its key files yet; read them when the chosen task needs them.
3. **Check for drift.** If the handoff records a HEAD sha and this is a git repo, run `git log --oneline <sha>..HEAD` and `git status --short`, and compare them with the handoff's repo state. Report what no longer matches: new commits, files now committed or reverted, a different branch. If the sha is unknown (rebased, or another clone), say so and compare only the status. Skip this step outside a git repo.
   Separately, if the date in the filename is more than 7 days ago, say how old the handoff is.
4. **Present the agenda.** Show, briefly:
   - one line on what the last session did;
   - the decisions and user preferences, which still apply unless the user says otherwise;
   - the handover items with their statuses, updated where the drift check shows an item is already done;
   - the open questions for the user.
5. **Ask which to start.** Recommend one item: the first marked `ready`, or, if none is, the first `needs-user` item, since answering it unblocks work. If there are no items, say the handoff has no pending work and ask what to do next. Use the `AskUserQuestion` tool if the harness has it, with the recommended item first and "(Recommended)" at the end of its label. The tool takes two to four options, so:
   - With fewer than two items, skip the tool and ask in plain text.
   - With more than four items, offer the recommended item and the next three in handover order, and list the rest in your message; the user can name one through the tool's free-text answer.
   - Open questions marked "User decides" may go in the same call as extra questions, if they have discrete answers.

   Without the tool, ask in markdown as a numbered list.
6. Do not modify the handoff file.
