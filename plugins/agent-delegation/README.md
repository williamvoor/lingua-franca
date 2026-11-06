# agent-delegation

A multi-agent pipeline for non-trivial code changes. The main session plans, writes the spec, implements and integrates; four bundled subagents do the rest:

| Agent | Model | Role |
|---|---|---|
| `scout` | haiku | Finds files, symbols, call sites. Reports `file:line`, never contents |
| `researcher` | sonnet | Establishes facts from docs and source, tagged VERIFIED/UNVERIFIED |
| `refuter` | sonnet | Adversarial review of the diff against the spec; reruns tests |
| `debugger` | opus | Root-causes bugs that survived two fix attempts |

Pipeline: locate → establish facts → write spec (`SPEC.md` + ADRs) → build → refute → triage. Target is one review and at most one fix round.

## Usage

The skill only runs when you invoke it:

```
/agent-delegation implement rate limiting on the upload endpoint
```

The agents are also available on their own, e.g. ask Claude to "use the refuter agent to review this branch against SPEC.md".

## Install

```
/plugin marketplace add wvoorsluys/claude-skills
/plugin install agent-delegation@wvoorsluys-skills
```
