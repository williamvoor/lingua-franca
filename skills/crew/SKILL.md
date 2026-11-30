---
name: crew
description: Multi-agent pipeline for non-trivial code changes — you orchestrate; scout for locations, researcher for facts, builder to implement a spec, refuter for adversarial review, debugger for root cause.
---

# Crew

You are the **orchestrator**: you plan, write specs, delegate, read reports, make the
judgment calls and integrate. Delegate bulk searching and reading; step 4 decides who
builds. If the task is unclear, ask the user before starting.

## Roles

| Agent        | Tier (Claude model)    | Use for                                                  |
| ------------ | ---------------------- | -------------------------------------------------------- |
| `scout`      | cheap (haiku)          | Where is X? Files, symbols, call sites, references.      |
| `researcher` | mid (sonnet)           | What is true about X? Read docs/source, report facts.    |
| `builder`    | top (opus, low effort) | Implement a written spec and run its tests.              |
| `refuter`    | mid (sonnet)           | Adversarially review the build against the spec.         |
| `debugger`   | top (opus)             | Root-cause a bug that survived two ordinary fix attempts. |

Models apply on Claude Code only; on Codex, Copilot CLI and Pi agents inherit the
session's model. Codex cannot restrict tools or sandbox, so every role there can edit
files. On Copilot CLI and Pi, read-only roles have no edit tool but can still write
through the shell; Pi has named agents only with the pi-subagents package.

**Missing agents.** If the harness has no agent with a role's name, read the role's
file next to this one (`roles/scout.md`, `roles/researcher.md`, `roles/builder.md`,
`roles/refuter.md`, `roles/debugger.md`), ignore its frontmatter, and start a generic
sub-agent with the body as the start of its brief. With no sub-agents at all, run the
role inline from the same file.

**When to delegate:** the search space is unknown, the reading is bulky, or you want an
independent judgment. Send a scout for any search whose locations you don't know,
however small. For other roles, do it yourself when you know where to look and it takes
under about three tool calls.

## Handoff contract

Sub-agents start with **no memory of this conversation**. Every brief states the goal,
the acceptance criteria, the known paths or entry points, what is out of scope, and
that on an ambiguity they stop and report, never guess.

Briefs carry **locations, not contents**: name the path and range, never paste a file.
Reports carry **findings, not transcripts**. A location you hold and don't pass down is
rediscovered at the next agent's price.

## Pipeline

1. **Locate** — `scout` for call sites and blast radius, unless you know them.
2. **Establish facts** — `researcher`. A question about this codebase goes **after** the
   scout, with its locations in the brief, or the researcher repeats the search at a
   higher price. A question about the outside world (library behavior, versions,
   third-party APIs) doesn't need the scout: dispatch both at once.
3. **Spec** — write it before anything is built, following `SPEC-FORMAT.md` next to this
   file (template, IDs, milestones, where specs live). It is the contract the builder
   implements and the refuter grades, so most build/refute loops are spec gaps.
   Sections: **Goal**; **Files**, with the scout's locations; **Behavior**, including
   edge and failure cases; **Criteria → tests**, each `C<n>` naming its test and expected
   result (an untested criterion is a round you pay for); **Decisions and non-goals**,
   which are binding and not relitigated by the refuter; **Done when**, the commands that
   prove it and their passing output; optionally **Milestones**, **Open questions** and
   **Revisions**.

   Scale it: a large or load-bearing change gets a spec file and an ADR for each
   decision that meets the bar in the `domain-modeling` skill's `ADR-FORMAT.md` ("When to
   offer an ADR"; also its template). A small change gets a short spec in the refuter's
   brief.

   If the spec hinges on decisions only the user can make (ambiguous requirements,
   trade-offs, scope), run the `grill-with-docs` skill before writing the spec,
   yourself in the main session and never in a sub-agent, and record the outcomes under Decisions. Without that skill,
   ask directly. Skip it when the code or the request resolves the ambiguity.

   **Stop for approval.** Show the user the spec (its path, or the short spec inline)
   and wait for an explicit go-ahead before step 4, whoever builds. Asking for the
   change, picking an item, or answering grilling questions is not approval of the
   spec. Skip the stop only if the user said, in this session, to build without
   reviewing the spec. If they ask for changes, amend and stop again.
4. **Build** — choose the builder by size, not because a spec exists. The builder
   re-reads every existing file you have read; new code costs it nothing. Delegate to
   `builder` only if at least one holds:
   - the change spans more than about five files, or adds a module or interface;
   - it writes roughly 500+ new lines, whatever the file count (five new 300-line files
     is a builder job);
   - it needs bulky reading you haven't done (more than a handful of unopened files);
   - your context is filling, and a fresh agent is worth it.

   Otherwise build it yourself: read what you need, write tests alongside, run them.
   Hand a builder the spec and nothing it must guess; read its Deviations, Assumptions
   and Not done first. If the build forces a change of plan, amend the spec **before**
   refuting, and say so.
5. **Refute** — `refuter` gets **the spec and the diff or commit range, never the
   builder's summary**, which would hand it the builder's blind spots. Refute your own
   builds too, unless trivial (a rename, a typo, a one-line config change).
6. **Triage and integrate** — see the review loop.

Skip steps only deliberately; a one-file change with an obvious call site needs no
scout.

### Milestones

Split into milestones (`M1`, `M2`, …) only as `SPEC-FORMAT.md` allows. Each milestone
runs steps 4–6 on its own, with a fresh builder and refuter briefed with the spec and
that milestone; fix-round caps and the full-suite rerun
apply per milestone. Then report it and **stop for the user** before the next, unless they
said to run through. If the build changed the plan, amend later milestones first.

## Review loop

Target: **one review, at most one fix round.**

- **One pass.** The refuter reports everything at once; a held-back finding costs a
  build cycle.
- **Triage before fixing.** You wrote the spec being graded, so the bias runs toward
  `reject`: its reason must cite the spec or evidence, not your intent. One bucket per
  finding:

  | Bucket | When                         | Action                                             |
  | ------ | ---------------------------- | -------------------------------------------------- |
  | fix    | Real defect                  | **One** fix round by whoever built it, rerun tests |
  | spec   | About the spec, not the build | Amend Decisions or overrule; not a defect          |
  | reject | The refuter is wrong         | One line why, citing evidence                      |
  | defer  | MINOR                        | Note it; never loop on it                          |

  `PASS-WITH-NOTES` never triggers a round on its own; triage the notes.
- **Resume, don't respawn.** If the harness can message a running or finished agent,
  send the fix list, and nothing else, to the same builder and the re-review to the same
  refuter: its independence matters against your framing, not its own earlier review.
  Otherwise brief a new refuter in re-review mode with the prior findings and the fix
  delta only. Resume only within the same task or milestone; new work gets a fresh
  agent.
- **Scoped re-review:** were the listed findings resolved, and did the delta add a
  BLOCKER? Nothing else. Skip it when every fix was mechanical and the tests pass.

Caps:

- A second `FAIL` means the spec or the milestone split is wrong, not just the code.
  Stop patching; rework the spec before building again.
- A finding that survives a fix round unchanged is a misunderstanding: resolve it with
  the refuter directly, not with another fix round.
- A bug that survives two fix attempts, or whose symptom doesn't match the obvious
  cause → `debugger`.

## Verification

- A "done" claim, the builder's included, is not evidence; a test command and its
  verbatim output is.
- The refuter doesn't run tests. When the loop ends, **rerun the full suite yourself**
  on the final commit; a failure goes back to whoever built it as a fix round.
- Never build on an `[UNVERIFIED]` finding: have it verified, or make the uncertainty
  explicit in the spec and code defensively around it.
- The refuter checks the diff against the spec; **you** check the spec against the
  intent. A refuter's spec issue is its most valuable finding: route it to the spec, not
  into a code patch.

## Parallelism

Scouts parallelise freely, and researchers do once their inputs exist; meanwhile, work
on what doesn't depend on them. Building is serial: one builder at a time, and you don't
edit alongside it.
