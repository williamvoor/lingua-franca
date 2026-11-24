---
name: crew-takeover
description: Take over from a previous session by reading the latest handoff in .handoff/ (written by crew-handoff), checking it against the repo as it is now, asking which pending item to start (or none), and starting it with crew.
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
5. **Ask which to start.** Recommend one item: the first marked `ready`, or, if none is, the first `needs-user` item, since answering it unblocks work. Always offer a last option, **Nothing for now**: stop and return to the prompt. Use the `AskUserQuestion` tool if the harness has it, with the recommended item first and "(Recommended)" at the end of its label, and "Nothing for now" last. The tool takes two to four options, so:
   - With more than three items, offer the recommended item and the next two in handover order, then "Nothing for now", and list the rest in your message; the user can name one through the tool's free-text answer.
   - With no items, say the handoff has no pending work, skip the tool and ask in plain text what to do next, saying that they can also leave it there.
   - Open questions marked "User decides" may go in the same call as extra questions, if they have discrete answers.

   Without the tool, ask in markdown as a numbered list, with "Nothing for now" as the last entry.
6. **Start the chosen item with `crew`.**
   - If the user picks "Nothing for now", stop: do nothing more and return to the prompt.
   - Otherwise, invoke the `crew` skill with the chosen item as the task, plus the decisions, user preferences, gotchas and key files from the handoff that bear on it. If the item was `needs-user`, include the user's answer. If the harness won't invoke `crew` for you (it is user-invoked only), read `../crew/SKILL.md`, relative to this skill's folder, and follow it. If that file isn't there either, say so and ask the user to run `crew` themselves.
   - Do this even for small items; `crew` itself decides whether to delegate.
7. Do not modify the handoff file.
