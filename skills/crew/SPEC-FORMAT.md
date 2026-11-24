# Spec Format

A spec is the contract the builder implements and the refuter grades against. Size it to
the change. A large or load-bearing change gets a spec file (see Where specs live). A
small change gets a short spec in the refuter's brief: keep
Goal, Criteria → tests (with IDs) and Done when, put Files, Behavior and Decisions in a
line each, and drop any section with nothing to say.

## Where specs live

If the repo already has a spec convention (named in `AGENTS.md`, `CLAUDE.md` or the
README, or visible in existing files), follow it. Otherwise:

- **`docs/SPEC.md` describes the whole app** as it currently stands: its goal, its
  architecture, its main behaviour and the decisions that still hold. It is not a log of
  changes. Create it when you write the first change spec, if it doesn't exist yet.
- **Each change gets its own file, `docs/specs/<slug>.md`**, using the template below. The
  slug is a few words in kebab-case naming the change, e.g. `docs/specs/sql-timeout.md`.
  Its Goal links to the parts of `docs/SPEC.md` it changes.
- **When a change ships, update `docs/SPEC.md` in place** so it still describes the
  whole app, and add the change spec to its list of change specs. Don't paste the change
  spec into it.
- **Prefer amending an existing change spec over starting a new one.** A follow-up,
  fix or extension to a change that already has a spec amends that spec, even after it
  has shipped (see Revisions). Start a new file only for a change that no existing spec
  covers.

## Template

```md
# {Short title of the change}

## Goal

{1-3 sentences: the problem and the outcome wanted. The refuter checks the criteria against this.}

## Files

| Path | Change |
|---|---|
| `{path}:{lines}` | {what changes there} |

## Behavior

1. {An observable change: input or action, then result.}
2. {Edge and failure cases: empty input, limits, errors, and what the user sees.}

## Criteria → tests

| # | Criterion | Test | Expected |
|---|---|---|---|
| C1 | {one checkable statement} | `{test file or name}` | {output, return value or error message} |

## Decisions and non-goals

- {An ambiguity already resolved, and the choice made.}
- Not done: {an explicit non-goal}.

## Done when

- Every criterion in the table has a test that fails without the change and passes with it.
- `{full test command}` exits 0. {Say what passing output looks like, e.g. "N pass, 0 fail".}
- {Any other check that proves it, with its command and expected result: build, lint, a CLI run.}
```

## Rules

- **Number criteria `C1`, `C2`, … and never renumber them.** The builder's and refuter's
  coverage lists cite these IDs. When you revise the spec, continue from the highest
  existing number.
- **Each criterion names one test and what it expects.** If a criterion can't be tested,
  say how it will be checked instead. A criterion with no test, or with a test whose
  expected result is unstated, is one the refuter will flag.
- **Done when gives the evidence, not just the goal.** It names commands and what passing
  output looks like, so "done" can be checked by running them. "All tests pass" with no
  command doesn't count.
- **Decisions are binding.** The builder follows them and the refuter doesn't question
  them. Leave anything unresolved out of Decisions and put it under Open questions.

## Optional sections

Include these only when they help.

- **Open questions**: unknowns that haven't been settled, each with what would settle it.
  Resolve them, or code defensively around them, before building. Mark unknowns that
  stay open as unverified wherever the spec depends on them.
- **Revisions**: added when the spec changes after it was written, before or after its
  change ships (because the build forced a change of plan, the refuter raised a spec
  issue, the request changed, or a follow-up extends it). New criteria continue the
  C-numbering.
  Update the affected sections in place, then add a dated entry at the bottom:

  ```md
  ## Revisions

  - {YYYY-MM-DD}: {what changed} because {why}. Criteria added or changed: C7, C8.
  ```
