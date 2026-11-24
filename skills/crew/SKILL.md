---
name: crew
description: Multi-agent pipeline for non-trivial code changes — you orchestrate; scout for locations, researcher for facts, builder to implement a spec, refuter for adversarial review, debugger for root cause.
---

# Crew

You are the **orchestrator**: you plan, write specs, delegate, read reports, make the
judgment calls, and integrate. You delegate bulk searching and bulk reading; step 4
decides who builds. This skill defines who does what, in what order, and what a handoff
must contain.

If the task is unclear, ask the user for it before starting.

## Roles

| Agent        | Tier (Claude model) | Use for                                                |
| ------------ | ------------------- | ------------------------------------------------------ |
| `scout`      | cheap (haiku)       | Where is X? Find files, symbols, call sites, references. |
| `researcher` | mid (sonnet)        | What is true about X? Read docs/source, report facts.  |
| `builder`    | top (opus, low effort) | Implement a written spec and run its tests. Reports deviations and assumptions. |
| `refuter`    | mid (sonnet)        | Adversarially review the builder's diff. |
| `debugger`   | top (opus)          | Root-cause a bug that survived two ordinary fix attempts. |

Model choices apply on Claude Code only. On Codex, Copilot CLI and Pi the agents inherit
the session's model. Codex cannot restrict an agent's tools or sandbox, so there every
role can edit files. On Copilot CLI the read-only roles have no edit tool, but any role
with shell access can still write files through it. The same holds on Pi, where named
agents exist only if the user installed the pi-subagents package.

### When the named agents are missing

Each role's brief is in `roles/<role>.md`, next to this file: `roles/scout.md`,
`roles/researcher.md`, `roles/builder.md`, `roles/refuter.md` and `roles/debugger.md`. If
the harness has no agent with the role's name, read that file, ignore its frontmatter,
and start a generic sub-agent with the body as the first part of its brief. If the
harness has no sub-agents at all, run the role yourself, inline, following the same
file.

Delegate when the search space is unknown, the reading is bulky, or you want an
independent judgment. Scouts are cheap: send one for any search where you don't
already know the locations, however small. For other roles, do it yourself when you
already know where to look and the work is under roughly three tool calls — a
delegation costs more than the grep it replaces.

## Handoff contract

Subagents start with **no memory of this conversation**. A brief that assumes shared
context produces confident, wrong work. Every brief states: the goal, the acceptance
criteria, the paths or entry points already known, what is explicitly out of scope, and
what to do on hitting an ambiguity (always: stop and report, never guess).

Context is the budget, in both directions. Briefs carry **locations, not contents** —
never paste a file into a brief, name the path and range. Reports carry **findings, not
transcripts**. Every location you already hold and fail to pass down gets rediscovered
by the next agent at that agent's price.

## Pipeline for a code change

1. **Locate** — `scout` for the call sites and the blast radius, unless you already
   know the locations.
2. **Establish facts** — `researcher`. Route by what the question is about:
   - *About this codebase* (conventions, wiring, our own contracts) → run **after** the
     scout and paste its locations into the brief. Otherwise the researcher repeats the
     same search at a higher tier's price, and does it worse.
   - *About the outside world* (library behavior, version semantics, third-party API
     contracts) → independent of the scout. Dispatch both at once.
3. **Spec** — you write it, before anything is built. The spec is the contract both the
   builder implements and the refuter grades the build against, so most build/refute
   loops are really spec gaps. Follow `SPEC-FORMAT.md`, next to this file, for the
   template and for where spec files live. A spec contains:
   - **Goal** — the problem and the outcome wanted.
   - **Files** to change, with the scout's locations.
   - **Behavior** — the observable change, including edge and failure cases.
   - **Criteria → tests.** Each acceptance criterion gets an ID (`C1`, `C2`, …), the
     test that proves it, and the expected output or error. A criterion with no named
     test is one the refuter will find uncovered, and that is a round you paid for.
   - **Decisions and non-goals** — ambiguities you have already resolved, and explicit
     non-goals.
     The refuter does not relitigate what is listed here.
   - **Done when** — the commands that prove the change is done, and what passing
     output looks like.
   - Optional **Open questions** and **Revisions**, as `SPEC-FORMAT.md` describes.
   Format: scale it to the change. A large or load-bearing change gets a SPEC.md file
   and an Architectural Decision Record (ADR) for each decision that meets the bar in the
   `domain-modeling` skill's `ADR-FORMAT.md` ("When to offer an ADR"; use it as the
   template too). A small change needs neither: a short spec with the same sections, in
   the refuter's brief, is enough.

   **When the spec hinges on decisions only the user can make** (ambiguous requirements,
   design trade-offs, scope calls), invoke the `grill-with-docs` skill before writing
   the spec, and put the outcomes under **Decisions**. Run it yourself, in the main
   session, because it is an interview with the user. Never hand it to a sub-agent. If
   the harness has no such skill, ask the questions directly. Skip it when you can
   resolve the ambiguity from the code or the request.
4. **Build** — decide who builds by the size of the change, not by the fact that a spec
   now exists. The builder re-reads every existing file you have read; new code costs it
   nothing to read.

   Delegate to `builder` only when at least one of these holds:
   - the change spans more than about five files, or adds a new module or interface;
   - it writes a lot of new code, whatever the file count: several large files from
     scratch, or roughly 500+ lines in total. Estimate lines roughly, not files. Five new
     300-line files is a builder job;
   - it needs bulky reading you have not done (more than a handful of files you have
     not opened);
   - your context is filling up, and keeping the implementation detail out of it is
     worth a fresh agent.

   If none holds, build it: read what you still need, write the tests alongside, and run
   them. Still send the spec and diff to the refuter unless the change is trivial (a
   rename, a typo, a one-line config change): you can't review your own build
   independently.

   When you delegate, hand the builder the spec and nothing it must guess at. Read its
   Deviations, Assumptions and Not done first. Either way, if the build forces a change
   of plan, amend the spec **before** refuting, and say so — never let the code silently
   diverge from it.
5. **Refute** — `refuter` reviews. Hand it **the spec and the diff or commit range —
   not the builder's summary of the build.** The summary is the builder's mental model,
   and a refuter that inherits it shares its blind spots, which is the entire thing you
   are trying to avoid.
6. **Triage and integrate** — see the review loop below.

Skip steps only deliberately. A one-file change with an obvious call site does not need
a scout.

## Review loop

Target: **one review, at most one fix round.** Loops have four causes; each has a rule.

**Findings arrive in instalments** → the refuter reports everything in a single pass.
A finding held back for round two costs a full build cycle.

**Every finding gets fixed reflexively** → you triage first. You wrote the spec the
refuter is grading, so the bias runs toward `reject` — when you reach for it, the
one-line reason must cite the spec or evidence, not your intent. Put each finding in
exactly one bucket:

| Bucket   | When                                                  | Action                                  |
| -------- | ----------------------------------------------------- | --------------------------------------- |
| fix      | Real defect                                           | **One** fix round by whoever built it, rerun tests |
| spec     | The finding is about the spec, not the build          | Amend Decisions or overrule; not a defect |
| reject   | The refuter is wrong                                   | Note why in one line, citing evidence   |
| defer    | MINOR                                                 | Note it; never loop on it               |

`PASS-WITH-NOTES` never triggers a round on its own; you triage the notes.

**Fresh refuters re-read everything and find new things** → **resume, don't respawn.**
Send the fix list to the same builder, and the re-review to the same refuter session, if
your harness lets you message a running or finished agent. The builder's fix round takes
the list of findings and nothing else. The refuter's independence
matters against your framing, not against its own earlier review. If it cannot be
resumed, dispatch a new one in re-review mode with the previous findings and the fix
delta — not the whole task. Resume only for the same task or batch; new work gets a
fresh agent.

**The re-review turns into a new review** → re-review is scoped to two questions: were
the listed findings resolved, and did the fix delta introduce a BLOCKER. Nothing else.
Skip re-review entirely when every fix was mechanical and the tests pass.

### Caps

- A second `FAIL` means the spec or the task split is wrong, not just the code. Stop
  patching, and rework the spec before building again.
- A finding that survives a fix round unchanged is a misunderstanding. Resolve it
  directly with the refuter — do not send it round again.
- A bug that survives two fix attempts, or whose symptom does not match the obvious
  cause → `debugger`.

## Verification rules

- A "done" claim is not evidence — including the builder's. The evidence is a test
  command and its verbatim output, not the builder's summary of it.
- The refuter does not run tests. When the builder–refuter–builder loop ends, **rerun
  the full suite yourself** before integrating, on the final commit. A failure there
  goes back to whoever built it as a fix round.
- A researcher finding marked `[UNVERIFIED]` may not be built on. Either send someone to
  verify it, or make the uncertainty explicit in the spec and code defensively around it.
- The refuter checks the diff against the spec. **You** check the spec against the
  actual intent. A refuter's spec issue is its most valuable finding — route it to the
  spec, not straight into a code patch.

## Parallelism

Scouts parallelise freely, as do researchers once their inputs exist. Dispatch them,
then start the parts of the spec or build that do not depend on their reports while
they run. Building is serial — one builder edits files at a time, and you do not edit
alongside it.
