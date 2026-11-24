# Spec Format

A spec is the contract the builder implements and the refuter grades. Size it to the
change. A large or load-bearing change gets a spec file. A small one gets a short spec
in the refuter's brief: Goal, Criteria → tests and Done when in full, Files, Behavior
and Decisions in a line each, and no empty sections.

## Where specs live

A convention the repo already has (named in `AGENTS.md`, `CLAUDE.md` or the README, or
visible in existing files) wins. Otherwise:

- **`docs/SPEC.md` describes the whole app** as it stands: goal, architecture, main
  behaviour and the decisions that still hold. It is not a change log. Create it with the
  first change spec.
- **Each change gets `docs/specs/<slug>.md`**, a few kebab-case words naming the change
  (e.g. `docs/specs/sql-timeout.md`). Its Goal links to the parts of `docs/SPEC.md` it
  changes.
- **When a change ships**, update `docs/SPEC.md` in place and add the change spec to its
  list. Don't paste the change spec in.
- **Amend rather than add.** A follow-up, fix or extension amends the existing change
  spec, even after it shipped (see Revisions). A new file is only for a change no
  existing spec covers.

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

- D1 {An ambiguity already resolved, and the choice made.}
- Not done: {an explicit non-goal}.

## Done when

- Every criterion has a test that fails without the change and passes with it.
- `{full test command}` exits 0. {What passing output looks like, e.g. "N pass, 0 fail".}
- {Any other proving check, with its command and expected result: build, lint, a CLI run.}
```

## IDs

- **One ID space per spec:** `C<n>` criterion, `D<n>` decision, `Q<n>` open question,
  `M<n>` milestone. Nothing else takes a prefix: no topic, section or per-round letters.
  A criterion's milestone goes in the Milestones table, not in its ID.
- **Numbers continue** across milestones and revisions. Never renumber or reuse an ID; a
  dropped item keeps its ID, marked "(dropped)". Revisions are dated, without IDs.
- **Older specs** keep their existing IDs; new items use this scheme.

## Rules

- **Each criterion names one test and what it expects.** If it can't be tested, say how
  it will be checked. A criterion without a test or an expected result gets flagged.
- **Done when gives evidence:** commands and what passing output looks like. "All tests
  pass" with no command doesn't count.
- **Decisions are binding.** The builder follows them; the refuter doesn't question
  them. Anything unresolved goes under Open questions.

## Optional sections

Include these only when they help.

- **Milestones.** Split only when each part can be built, refuted and verified on its
  own, and one holds: the user asks; a later part depends on what an earlier one finds
  out (a probe, a measurement, a user decision); or the change is too big for one
  builder pass and one review (well past the builder threshold, e.g. several new modules
  or about 1,500+ lines). Otherwise don't split. Order by dependency, then riskiest
  first. Milestones are sections of one spec, not separate files:

  ```md
  ## Milestones

  | M | Scope | Criteria | Done when |
  |---|---|---|---|
  | M1 | {what it delivers} | C1–C6 | {checks beyond the spec-wide Done when, or "—"} |
  ```

  Each criterion belongs to exactly one milestone. Goal, Files and Decisions cover the
  whole change. Only the next milestone needs finished criteria; later ones may be scope
  only, and get their criteria before they are built.
- **Open questions:** `Q<n>`, each with what would settle it. Resolve them, or code
  defensively around them, before building; wherever the spec depends on one still
  open, mark it unverified.
- **Revisions:** when the spec changes after it was written, before or after it ships
  (the build forced a change of plan, the refuter raised a spec issue, the request
  changed, or a follow-up extends it), update the affected sections in place and add a
  dated entry:

  ```md
  ## Revisions

  - {YYYY-MM-DD}: {what changed} because {why}. IDs added or changed: C7, C8, D3.
  ```
