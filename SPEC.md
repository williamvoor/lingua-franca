# SPEC: restructure into `lingua-franca`, a harness-neutral skills repo

> **Design log.** This file is the working spec and change history of the repo, kept as written; earlier sections can lag the code, and later revisions override them. For how things work today, read the [README](README.md) and [AGENTS.md](AGENTS.md).

Status: built, revision 3. Amended during the build (see "Build amendments"). Revisions 4–13 are specified at the end.

## Goal

Skills and agent definitions are written once. The skills install into Claude Code, Codex and Copilot CLI. Gemini CLI, Cursor and OpenCode should pick them up from the shared skills directory [UNVERIFIED, see Known unknowns]. Agent definitions are rendered for Claude Code, Codex and Copilot CLI only (Pi was added later). The repo is public on GitHub as `lingua-franca`. Only macOS and Linux are supported.

## Step 0 (before any change)

Commit the current tree as the baseline. The repo has no commits yet, and the plan deletes `plugins/`.

## Files

| Path | Change |
|---|---|
| `plugins/`, `.claude-plugin/` | Remove after step 0. The content of `plugins/crew/README.md` (usage, role table) moves into the root README |
| `skills/{grilling,grill-with-docs,domain-modeling}/` | Move here from `plugins/grilling/skills/*`, keeping their `agents/openai.yaml` |
| `skills/crew/` | Move here from `plugins/crew/skills/crew/`. Add `agents/openai.yaml` with `policy.allow_implicit_invocation: false` to match `disable-model-invocation: true` (both reversed in Revision 9) |
| `skills/crew/roles/{scout,researcher,refuter,debugger}.md` | Canonical role files. Their content comes from `plugins/crew/agents/*.md`, reshaped as in Behavior 3. Claude tools, model aliases and other fields stay unchanged |
| `skills/crew/SKILL.md` | Add the missing-agents fallback (Behavior 8). Drop "ship with this plugin". Make the wording harness-neutral (no `SendMessage` and no `~/.claude` paths). The role table names model tiers per harness honestly |
| `skills/{crew-handoff,crew-takeover}/` | Session handoff pair, an alternative to compaction. `crew-handoff` writes `.handoff/YYYYMMDD-N.md` (self-ignored via `.handoff/.gitignore`); `crew-takeover` reads the latest, checks drift against git, asks which item to start (always offering "Nothing for now"), and starts it with `crew`. Both have `disable-model-invocation: true` and `allow_implicit_invocation: false` |
| `skills/{grilling,grill-with-docs,domain-modeling}/NOTICE.md` | Per-folder notice with Matt Pocock's MIT copyright and permission text, plus the file's own modifications (see Licence) |
| `NOTICE.md` (root) | Lists every derived file and its real modifications. States that the root `LICENSE` covers everything else |
| `bin/lingua-franca.mjs`, `src/*.mjs`, `package.json` | Node CLI. `package.json` declares `bin`, `files` (`bin`, `src`, `skills`, `NOTICE.md`), `engines.node >= 22`, and the `yaml` dependency |
| `test/*.test.mjs` | `node:test` suites |
| `AGENTS.md` | The repo guide, adapted from today's `CLAUDE.md`. Plugin-only lessons are removed. The licence/NOTICE/README-credit lesson and "use model aliases" are kept |
| `CLAUDE.md` | Contains only `@AGENTS.md` |
| `README.md` | Per-harness install, credit to mattpocock/skills, supported platforms, the role table, and the tool-restriction caveat. Each install claim is gated on its Known-unknown being settled |
| `.gitignore` | Add `dist/` and `node_modules/` |
| `CONTEXT.md`, `docs/adr/0001-*.md`, `docs/adr/0002-*.md` | Already written. Align terms (Role and Agent definition) |

## Behavior

1. **Skill layout.** Each skill lives at `skills/<name>/SKILL.md`, with its reference files and its `NOTICE.md` beside it.
2. **Public skills install:** `npx skills add williamvoor/lingua-franca -g`. Our CLI does not install skills for public users.
3. **Role file.** YAML frontmatter with `name` and `description` (required), then optional `claude:`, `codex:` and `copilot:` maps of native fields. The body is the prompt. Parsing and emitting use the `yaml` package.
4. **Rendering.** Each role renders to three files:
   - `claude/<name>.md`: YAML frontmatter with `name`, `description` and the `claude:` fields, then the body.
   - `codex/<name>.toml`: `name`, `description` and `developer_instructions` (the body) first, then the scalar `codex:` fields, then any table-valued `codex:` fields.
   - `copilot/<name>.agent.md`: YAML frontmatter with `name`, `description` and the `copilot:` fields, then the body.

   Fields absent from a harness block are not emitted. `build` writes to `./dist/`. `install-agents` renders into a fresh temporary directory, so an `npx` run never writes to the user's working directory.
5. **Tool restriction across harnesses.**
   - Claude roles keep their existing `tools:` lists.
   - Copilot roles get `tools:` lists that match Claude's, using Copilot aliases. For example, scout gets `[read, execute]` and researcher gets `[read, search, execute, web]`. Read-only roles never get `edit`.
   - Codex cannot restrict an agent's tools or sandbox per agent, so Codex roles inherit the parent session. This limitation is documented in SKILL.md and the README.
   - On Copilot, any role that keeps `execute` can still write files through the shell. This is also documented.
6. **`lingua-franca install-agents [--link] [--harness claude,codex,copilot] [--dry-run]`.**
   - Writes to `~/.claude/agents`, `~/.codex/agents` and `~/.copilot/agents`.
   - If `--harness` is omitted, a harness is installed only when its config directory (`~/.claude`, `~/.codex` or `~/.copilot`) already exists. The `agents/` subdirectory is created if it is missing.
   - `--link` runs `build` into the clone's `./dist/` and symlinks to those files, instead of using the temporary render. It refuses to run unless the package root is a git clone.
   - `--dry-run` prints planned actions and changes nothing.
7. **`lingua-franca link-skills [--dry-run]`** (dev only). Symlinks each `skills/<name>` into `~/.agents/skills/<name>`, then `~/.claude/skills/<name>`, in that order. It refuses to run unless the package root is a git clone, and refuses if either destination directory is itself a symlink into the repo.
8. **Missing agents.** When a named agent is not available, `crew` reads `roles/<role>.md` and starts a generic sub-agent with the role body as its brief (the frontmatter is ignored). If the harness has no sub-agents, the role runs inline.
9. **Target classification.** Uses `lstat`, and resolves symlinks fully before comparing paths. Each target falls into one of four cases:
   - **Absent:** create it.
   - **Ours and current:** skip, with no backup. "Ours and current" means a symlink whose one-hop `readlink` target is the expected absolute repo path, or a regular file byte-identical to the render. A chained symlink counts as differing, even if it resolves into the repo.
   - **Foreign or differing:** a real file or directory, a symlink resolving elsewhere, or a broken symlink. Move it to `~/.lingua-franca-backup/<ISO timestamp + pid>/<destination dir with / replaced by _>/<name>`, then create the new target.
   - **Name not owned by this repo:** never touched.
10. **Home directory.** It is resolved once from `HOME` and passed to all install code as a parameter. `CLAUDE_CONFIG_DIR` and `CODEX_HOME` are ignored for now, and this is documented.
11. **Running without npm:** `npx github:williamvoor/lingua-franca <command>[#vX.Y.Z]`.

## Licence

`grilling`, `grill-with-docs` and `domain-modeling` (including `CONTEXT-FORMAT.md`, renamed from upstream `GLOSSARY-FORMAT.md`, and the three `openai.yaml` files) derive from mattpocock/skills (MIT). Each derived folder ships its own NOTICE, because skills.sh copies only skill folders. Known modifications:

- `grilling`: the AskUserQuestion paragraph was added, and "with a fresh context window" was removed.
- `domain-modeling`: GLOSSARY was renamed to CONTEXT, the description changed, and the format file was renamed.

Before release, check this list by hand with a one-off diff against upstream (`../skills`). There is no automated test for it.

## Migrating this machine (manual, after build)

1. Run `link-skills --dry-run` and `install-agents --link --dry-run` and review the output.
2. The real directories in `~/.agents/skills` (`grilling`, `grill-with-docs`, `domain-modeling`, from mattpocock via skills.sh) get backed up. Remove those three entries from `~/.agents/.skill-lock.json` so `npx skills update` doesn't restore or write through them.
3. `~/.claude/skills/{grilling,grill-with-docs,domain-modeling}` are symlinks into `~/.agents/skills`. They resolve into the repo only after step 2, but they are still replaced with direct repo links.
4. `~/.claude/skills/crew` (a real directory that differs from the repo) and `~/.claude/agents/{scout,researcher,refuter,debugger}.md` (pinned model IDs) are backed up. The repo's aliases win.
5. `find-skills`, `implement`, `to-spec`, `wayfinder`, `general-purpose.md`, `tb-mutator.md`, `testbender`, and the stray `~/.claude/agents/.agents` and `.claude` directories are not touched.

## Criteria → tests

| # | Criterion | Test |
|---|---|---|
| C1 | Frontmatter parses. Missing `name` or `description` is rejected. Nested maps and lists parse | `frontmatter.test.mjs` |
| C2 | The Claude render keeps only `claude:` fields, the body is verbatim, and the YAML is safe for descriptions containing `: `, `"`, `#` and long text (round-tripped) | `render.test.mjs` |
| C3 | The Codex render is valid TOML, round-tripped with a devDep parser. The body escapes `"""` and `\`. `developer_instructions` stays top-level when `codex:` contains a table | `render.test.mjs` |
| C4 | The Copilot render is `<name>.agent.md` with the `copilot:` fields (including a `tools` list), round-tripped | `render.test.mjs` |
| C5 | Omitted fields are not emitted | `render.test.mjs` |
| C6 | Classification and backup: absent, ours-current (no new backup on rerun), real directory, foreign symlink, broken symlink, chained symlink (backed up and replaced by a direct link), non-owned name untouched; destination order in `link-skills` | `install.test.mjs` |
| C7 | `--link` creates symlinks that resolve into the repo. It refuses when the package root is not a git clone | `install.test.mjs` |
| C8 | `--dry-run` changes nothing on disk | `install.test.mjs` (snapshot the tree before and after) |
| C9 | Harness detection: a missing `~/.codex` skips Codex unless `--harness codex` is given | `install.test.mjs` |
| C10 | Install code writes only under the injected home. A guard asserts that every target path is under the temporary root | `install.test.mjs` |
| C11 | Each skill: SKILL.md `name` equals the directory name. `disable-model-invocation` matches `openai.yaml` `allow_implicit_invocation` | `skills.test.mjs` |
| C12 | Each derived skill folder has a NOTICE with the upstream copyright line | `skills.test.mjs` |
| C13 | SKILL.md references `roles/<role>.md` for each role, each role file exists and parses, and the real roles render for all three harnesses with Claude `tools`/`model` equal to hard-coded expected values (copied from the pre-migration agent files) | `roles.test.mjs` |
| C14 | `crew/SKILL.md` contains no `SendMessage` and no `~/.claude` | `skills.test.mjs` |
| C15 | `build` writes `dist/{claude,codex,copilot}`. An unknown command exits non-zero | `cli.test.mjs` |

## Decisions and non-goals

- No Claude plugin and no marketplace (ADR 0002).
- Agent definitions are rendered only for Claude, Codex and Copilot.
- Model aliases (`opus`, `sonnet`, `haiku`) for Claude. Codex and Copilot models are unset, so they inherit.
- Codex agents cannot be restricted per agent. This is accepted and documented.
- `grilling` keeps its `AskUserQuestion` paragraph.
- Releases are git tags only. No npm publish and no changesets.
- `crew` has no `ADR-FORMAT.md` of its own; it points at `domain-modeling`'s.
- Windows is not supported.
- The GitHub rename and the local directory move are manual steps.

## Known unknowns (settle before the README claims them)

- [UNVERIFIED] `npx github:owner/repo` runs the `bin`. Settle by testing against the pushed repo.
- [UNVERIFIED] Whether skills.sh copies `roles/` and `NOTICE.md` inside a skill folder, and how it handles an existing target. Settle with a scratch-`HOME` run.
- [UNVERIFIED] Gemini CLI, Cursor and OpenCode read `~/.agents/skills`. Docs only; none of them is installed here.
- [UNVERIFIED] Copilot follows symlinked skill and agent files. Copilot treats `tools: [read, search]` as having no write path. Settle by hand after install.
- [UNVERIFIED] How the model locates its skill folder to read `roles/`, and how it tells that a named agent is missing, in each harness. Settle by hand on each harness.
- [Settled from docs, not by a run] Codex agent files cannot set `sandbox_mode`: learn.chatgpt.com/docs/agent-configuration/subagents says `sandbox_mode`, `approval_policy` and others do not override the parent. The README states the limitation. Codex `codex:` blocks stay empty.
- [UNVERIFIED] Codex `features.shell_tool = false` leaves no file-write path. Not used yet.
- [UNVERIFIED] Codex agent TOML fields (`name`, `description`, `developer_instructions`) are verified from docs only, not by a real run.
- Duplicate risk: skills.sh's Copilot target is `~/.copilot/skills`, and Copilot also reads `~/.agents/skills`. Some harnesses also read `~/.claude/skills`. `link-skills` writes to both `~/.agents/skills` and `~/.claude/skills`, so duplicates are possible. Settle with a `/skills` listing per harness.
- [UNVERIFIED] Whether `npx skills update` writes through a symlink that points into the repo.

## Build amendments

- `codex:` blocks are empty for all four roles, so Codex agents inherit everything (see the settled `sandbox_mode` item).
- Copilot `tools`: scout `[read, execute]`, researcher `[read, search, execute, web]`, refuter `[read, search, execute]`, debugger `[read, edit, search, execute]`.
- A `codex:` block may not set `name`, `description` or `developer_instructions`; rendering throws.
- `build` writes to `./dist/` of the current directory. `install-agents --link` builds into the clone's `dist/`, except under `--dry-run`, which builds nothing.
- `skills/domain-modeling/ADR-FORMAT.md` is also derived (unmodified) and is listed in the NOTICEs. Diffing against `../skills` showed `grilling` also replaces upstream's "Word each question so \"yes\" accepts your recommended answer." with the AskUserQuestion paragraph.
- The CLI's `main()` takes `home` and `root` as parameters and returns an exit code, so tests run it against a temporary home and a fake package root.
- `apply` reclassifies each target immediately before acting on it, so aliased destination directories (`~/.claude/skills` → `~/.agents/skills`) work in one run. A broken destination-directory symlink is refused with a clear message.
- Policy: directory symlinks inside home that point outside it (dotfile managers) are followed. The guard in Behavior 10 and C10 is lexical, on the target path under `HOME`. This is deliberate.
- Restored `builder` (2026-11-09) from `~/.Trash/builder.md` (22 Oct). It implements a spec and runs its tests; the orchestrator no longer builds by default, and crew's Build step, fix round and refuter hand-off now name the builder. Claude: `model: opus`, `effort: low`, tools as debugger. Copilot `[read, edit, search, execute]`. Pi `[read, bash, edit, write, grep, find, ls]`, model unset. Codex block empty. The original pinned `claude-sonnet-5-5`, replaced by an alias per AGENTS.md. The role count is now five (the "four roles" and "all four rendered files" notes above predate it).
- Refuter no longer reruns tests (2026-11-12); the builder already runs them. Removed from its description, the "Non-negotiable" section, re-review mode, the report's `Test rerun` block, and "the suite does not run" as a BLOCKER (it can no longer observe that). Kept Bash for `git diff` and verifying suspicions. To keep one independent run, crew's verification rules now have the orchestrator rerun the full suite on the final commit when the builder–refuter–builder loop ends.
- Deferred (refuter MINORs): empty frontmatter gives a "missing frontmatter" message; C10 has no full-CLI outside-home test; cross-volume backup `rename` (EXDEV) is untested.
- Added Pi (2026-11-07). Skills: Pi reads `~/.agents/skills` natively (docs). Agents: `pi:` role block rendered to `pi/<name>.md` and installed into `~/.pi/agent/agents`, detected by `~/.pi/agent`. Target reader is `pi-subagents` (v0.86.0, read from its installed source and docs); Pi's example subagent extension reads the same files. Models stay unset to inherit. Tools: scout and refuter `[read, bash, grep, find, ls]`; debugger adds `edit, write`; researcher adds `web_search, fetch_content` (from pi-web-access) and sets `async: true`, because pi-subagents loads extensions only into background children. Decided: crew's `scout` and `researcher` shadow pi-subagents' builtins of the same name. Verified: pi-subagents' own frontmatter parser reads all four rendered files with the right name, description, tools and body. `PI_CODING_AGENT_DIR` is ignored. [UNVERIFIED] not exercised in a real Pi run.

## Test command

`npm test`, which runs `node --test "test/**/*.test.mjs"`.

## Revision 4: keeping `dist/` fresh

`install-agents --link` points every harness's agent files at `dist/`, which only `build` regenerates. Rebuilding stays manual. Revision 4 only makes `build` prune stale files, resolving the deferred "stale files in `dist/`" finding. Behaviors 13 to 16 and C17, C19, C20 (check, watch, git hooks) were removed during the build at the user's request; the numbers are kept so references stay stable.

### Files

| Path | Change |
|---|---|
| `src/cli.mjs` | `build` prunes; `main()` takes `cwd` |
| `test/dist.test.mjs` | New tests C16, C18 |
| `README.md`, `AGENTS.md` | Document that rebuilding is manual |

### Behavior

12. **Pruning.** `build` deletes every file in `dist/<harness>/` that the current roles do not produce. It never touches anything outside `dist/<harness>/` for the four harness names.
17. `main()` takes `cwd` (default `process.cwd()`), and `build` resolves `dist/` against it.

### Criteria → tests

| # | Criterion | Test |
|---|---|---|
| C16 | `build` removes a file in `dist/<h>/` that no role produces, and leaves `dist/other/` alone | `dist.test.mjs` |
| C18 | `build` rejects any option and writes nothing | `dist.test.mjs` |

### Decisions and non-goals

- Rebuilding is manual: after a role edit, pull or branch switch, run `build`. Git hooks and a `build --watch` mode were built and then removed at the user's request; the user prefers manual installation.
- No `build --check`: a plain `build` is as cheap as a check and also fixes the drift, and `dist/` is gitignored so CI has nothing to check.
- `build` prunes `./dist/{claude,codex,copilot,pi}/` in whatever directory it runs. It is meant for the clone; running it in another project with its own `dist/claude/` would prune there. Accepted.

## Revision 5: choosing harnesses at install time

`install-agents` used to install into every detected harness without asking. Now it asks. Skills come from skills.sh, which a repo cannot configure. skills.sh 1.9.0 already shows a picker when it detects two or more agents, preselecting only the user's previous choice. With exactly one detected it installs there without asking, and when run inside an AI agent it skips the prompt.

### Files

| Path | Change |
|---|---|
| `src/cli.mjs` | Harness picker; `main()` takes `ask` |
| `test/install.test.mjs`, `test/helpers.mjs` | New tests C21; `run()` passes `ask: null` unless the test overrides it |
| `README.md` | Corrects the skills.sh description; documents the picker |

### Behavior

18. **Picker.** If `--harness` is omitted, stdin and stdout are both TTYs and `CI` is unset, `install-agents` lists the detected harnesses, numbered, and asks which to install into. Answers are numbers or names, separated by commas or spaces, or `all` (anywhere in the list selects every detected harness). Repeats are harmless. Nothing is preselected: an empty answer or EOF installs nothing and exits 0. An unknown or undetected choice re-asks. It asks even when only one harness is detected, and under `--dry-run` too. With no harness detected, it doesn't ask.
19. **No TTY, or `CI` set.** It installs into every detected harness, as before, and logs which ones.
20. `main()` takes `ask(question) → string | null` (default: a synchronous TTY line reader when both stdin and stdout are TTYs and `CI` is unset, else `null`). `main` stays synchronous. An empty `--harness` list (`--harness ,`) is rejected.

### Criteria → tests

| # | Criterion | Test |
|---|---|---|
| C21 | Lists only detected harnesses; installs the chosen subset; accepts names and `all`; empty or EOF installs nothing; one detected harness still asks; invalid answers re-ask; `--harness` skips the picker; no TTY installs all detected; none detected never asks; `--dry-run` asks and writes nothing | `install.test.mjs` |

### Decisions and non-goals

- Only detected harnesses are offered, with none ticked (user's choice). Undetected harnesses still need `--harness`.
- Without a TTY the old behavior stays, so scripts and agents keep working (user's choice).
- No arrow-key multi-select: it would need raw-mode handling or a dependency. A numbered prompt is enough for four entries.
- The skills.sh side is documented, not changed.
- No agent detection, unlike skills.sh. An agent running the CLI under a pseudo-terminal waits at the prompt; the README tells it to pass `--harness`. `ttyAsk` has no automated test; it was checked by hand under `script(1)`.

## Revision 6: one command for skills and agents

skills.sh 1.9.0 has no post-install hook (checked in its source: `add` copies skill folders and runs nothing from the source repo), so `npx skills add` cannot install the agents. Instead, the CLI gets an `install` command that runs skills.sh and then installs the agents.

### Files

| Path | Change |
|---|---|
| `src/cli.mjs` | `install` command; harness resolution split out of `install-agents`; `main()` takes `exec` |
| `test/install.test.mjs` | New tests C27 |
| `README.md`, `AGENTS.md` | Document `install` |

### Behavior

21. **`install [--harness …] [--dry-run]`.** Resolves the harnesses once, exactly as `install-agents` does (Behaviors 18–19). Then it runs `npx --yes skills@1 add williamvoor/lingua-franca -g -y --skill '*'` with one `-a` per harness (claude → `claude-code`, codex → `codex`, copilot → `github-copilot`, pi → `pi`), and then installs the agents into the same harnesses. With no harness selected or detected, it runs nothing.
22. If skills.sh exits non-zero, `install` exits 1 and installs no agents.
23. `--dry-run` prints the skills.sh command instead of running it, and dry-runs the agents. `--link` is rejected.
24. `main()` takes `exec(cmd, args) → status` (default: `spawnSync` with inherited stdio).

### Criteria → tests

| # | Criterion | Test |
|---|---|---|
| C27 | Mapped `-a` agents and the same harnesses for agents; one prompt; no TTY uses all detected; skills.sh failure stops before agents; nothing selected or detected runs nothing; `--dry-run` prints and writes nothing; `--link` rejected | `install.test.mjs` |

### Decisions and non-goals

- The skills source is the GitHub repo, not the package's local path: under `npx` the package lives in npx's cache, and skills.sh symlinks would point into it.
- skills.sh is pinned to major version 1, the version whose flags were checked.
- Not pinned: the skills ref. `npx github:…#vX.Y.Z` pins the agents, but the skills come from the default branch. Accepted for now; no release tags exist yet.
- `spawnExec` has no automated test; the tests inject `exec`.

## Revision 7: skills.sh's own prompt on a terminal

On a terminal, `install` used to ask once and pass `-a` to skills.sh, so skills.sh never showed its own prompt. Now skills.sh asks first, and the CLI asks again for the agents.

### Behavior

25. **On a terminal, without `--harness`:** `install` runs `npx --yes skills@1 add williamvoor/lingua-franca -g --skill '*'` (no `-y`, no `-a`), so skills.sh shows its own prompt. When it succeeds, `install` asks which harnesses get the agents, exactly as `install-agents` does (Behavior 18). Choosing none installs only the skills. If skills.sh fails, nothing is asked. This replaces Behavior 21's single prompt.
26. With `--harness`, or without a terminal, Behavior 21 is unchanged, except that `-y` now comes after `--skill '*'`.

### Criteria → tests

| # | Criterion | Test |
|---|---|---|
| C28 | On a terminal: skills.sh runs without `-y`/`-a` before our prompt; agents go into the answer; an empty answer installs only skills; a skills.sh failure asks nothing. `--harness` on a terminal does not prompt | `install.test.mjs` (C27 tests, updated) |

### Decisions and non-goals

- Not done: reading back what was picked in skills.sh. skills.sh 1.9.0 saves `lastSelectedAgents` in `~/.agents/.skill-lock.json` (or under `$XDG_STATE_HOME/skills/`), but (a) it locks Codex, Copilot and Pi as "always included" and leaves them out of that list, (b) it writes the list only when its picker is shown (at least two agents detected, no `-y`), so the list may be left over from an earlier run, and (c) the field is undocumented. A second prompt is more reliable than guessing.

## Revision 8: takeover hands off to `crew`

`crew-takeover` used to stop after the user picked an item. Now it starts the item with `crew`, and every question offers a way out.

### Behavior

27. **Way out.** The question always ends with "Nothing for now", which stops and returns to the prompt. Since that option takes a slot, the tool shows the recommended item and the next two (not three); one item is enough to use the tool. With no items, the question is plain text.
28. **Start with `crew`.** After the user picks an item, `crew-takeover` invokes the `crew` skill with that item and the handoff context that bears on it. `crew` is user-invoked only (`disable-model-invocation: true`), so where the harness refuses, the agent reads `../crew/SKILL.md` relative to the takeover skill's folder and follows it.

### Criteria → tests

| # | Criterion | Test |
|---|---|---|
| C29 | Takeover offers "Nothing for now" and returns to the prompt on it; otherwise runs `crew`, with the `../crew/SKILL.md` fallback | None: skill wording, checked by review (test removed in Revision 10) |

### Decisions and non-goals

- `crew` keeps `disable-model-invocation: true`; the file fallback avoids making it model-invocable everywhere.
- The fallback assumes both skills were installed side by side, as skills.sh does.

## Revision 9: `crew` is model-invocable

`crew` used to run only when the user typed it. Now the agent may start it on its own, so it can pick `crew` for a non-trivial change without being asked. This reverses Revision 8's decision to keep `disable-model-invocation: true`.

### Behavior

29. `skills/crew/SKILL.md` has no `disable-model-invocation`, and `skills/crew/agents/openai.yaml` sets `policy.allow_implicit_invocation: true`.
30. `crew-takeover` still falls back to `../crew/SKILL.md`, now only for when the harness can't find or invoke `crew`.

### Criteria → tests

| # | Criterion | Test |
|---|---|---|
| C30 | `crew` is model-invocable in SKILL.md and `openai.yaml` | `skills.test.mjs` |

### Decisions and non-goals

- `crew-handoff`, `crew-takeover` and `grill-with-docs` stay user-invoked only.

## Revision 10: a spec format for `crew`

`crew` listed a spec's sections but gave no template. Now `skills/crew/SPEC-FORMAT.md` holds one, drawn from GitHub Spec Kit, OpenAI's ExecPlans, Anthropic's Claude Code best practices and Addy Osmani's guidance on specs for agents.

### Behavior

31. `SPEC-FORMAT.md` gives a template with Goal, Files, Behavior, Criteria → tests (IDs `C1`… plus expected output), Decisions and non-goals, and **Done when** (the commands that prove the change and what passing output looks like). Open questions and Revisions are optional sections.
32. `SKILL.md` step 3 points to it and lists the same sections. **Done when** replaces the old **Test command**.
33. The builder's and refuter's coverage lists cite criterion IDs, and the builder runs the commands in **Done when**.
34. **Where specs live.** A repo's existing convention wins. Otherwise `docs/SPEC.md` describes the whole app and is updated in place when a change ships, and each change gets `docs/specs/<slug>.md`. Follow-ups amend the existing change spec, even after it ships: sections are updated in place, a dated Revisions entry is added, and C-numbering continues. A new file is only for a change no existing spec covers. This came from glassline (one 3,681-line `SPEC.md` with dated amendments alongside 30 `specs/<slug>/SPEC.md` folders, and no rule for choosing) and vident (flat `docs/SPEC-<NAME>.md`).

### Criteria → tests

| # | Criterion | Test | Expected |
|---|---|---|---|
| C31 | `SPEC-FORMAT.md` has the sections and the location rule; `SKILL.md` refers to it, lists the same sections and no longer lists Test command | None: skill wording, checked by review | refuter finds no gap |
| C32 | Builder and refuter coverage lists cite criterion IDs; the builder reports every Done-when command; the refuter does not flag Open questions | None: skill wording, checked by review | refuter finds no gap |

### Decisions and non-goals

- One file sized to the change, not Spec Kit's or Kiro's separate requirements, design and tasks files.
- EARS phrasing is not required.
- The builder still stops and reports instead of editing the spec as it goes, unlike OpenAI's ExecPlans.
- This repo keeps its root `SPEC.md` with Revision sections, because that's its existing convention. Moving it is not part of this change.
- Tests that only grep a skill's wording were removed (C23, C24, C26, C29 and the draft C31/C32 tests). Tests stay for frontmatter and config, licence notices, and the no-user-paths rule.
- No NOTICE: `SPEC-FORMAT.md` is original wording; it borrows ideas, not text.

### Done when

- `npm test` exits 0.
- A refuter pass over the skill and role wording finds no gap in C31 and C32.
- `node bin/lingua-franca.mjs build` succeeds, so `dist/` carries the role changes.

## Revision 11: milestones, one ID scheme, and a briefer `crew`

`crew` never said when or how to split a change, and it gave IDs only to criteria. In glassline, vident, gambiarra and fish-project, orchestrators split work under six names (milestone, slice, phase, stage, batch, part) and made up ID prefixes as they went. glassline's `glimmer-tune/SPEC.md` uses 14 prefixes, and `D1` there is a criterion, a fact and a decision. In `explorer/SPEC.md`, `O1` is a criterion, while in `sql-tab/SPEC.md` it is a decision. One unit was "slice 4" in one file and "phase 3" in another. Only gambiarra was consistent, with milestones and `C`/`A` IDs, because its `AGENTS.md` and its build prompt defined them. `crew` also used "task, stage, or batch" and "task split" without defining them, and the fish single-prompt run named its units "stage A/B".

Now a change can have **milestones**, with one rule for when to split, and every spec uses one ID scheme.

### Files

| Path | Change |
|---|---|
| `skills/crew/SPEC-FORMAT.md` | Add an IDs rule, an optional Milestones section with its template, and the per-milestone Done when |
| `skills/crew/SKILL.md` | Step 3 lists Milestones; a short "Milestones" subsection gives when to split and the per-milestone loop; `:155` "task or batch" and `:164` "task split" use the term |
| `skills/crew/roles/builder.md` | Build only the milestone named in the brief; Coverage cites that milestone's criteria |
| `skills/crew/roles/refuter.md` | Grade only the named milestone; flag IDs outside the scheme as Spec issues |
| `skills/crew/roles/{scout,researcher,debugger}.md` | Brevity pass only (41) |
| `SPEC.md` | This revision |

### Behavior

35. **IDs.** A spec has one ID space. `C<n>` is a criterion, `D<n>` a decision, `Q<n>` an open question and `M<n>` a milestone. Nothing else takes a prefix: no topic, section or per-round letters. Numbers continue across milestones and revisions, and an ID is never renumbered or reused. A dropped item keeps its ID and is marked "(dropped)". Revisions stay dated entries without IDs. When amending a spec written before this rule, keep its existing IDs and use the scheme for new items.
36. **When to split.** Split a change into milestones only when its parts can each be built, refuted and verified on their own, and one of these holds: the user asks; a later part depends on what an earlier part finds out (a probe, a measurement, a user decision); or the change is too big for one builder pass and one review. As a guide, that is well beyond the builder threshold in step 4, for example several new modules or about 1,500+ lines. Otherwise, don't split. Order milestones by dependency first, then by risk, putting the riskiest first.
37. **Milestones in the spec.** Milestones are sections of one change spec, not separate files. A `## Milestones` table has the columns `M`, Scope, Criteria (the C-IDs) and Done when (any check beyond the spec-wide Done when). Each criterion belongs to exactly one milestone. Shared sections (Goal, Files, Decisions) cover the whole change. Only the next milestone needs finished criteria before it is built. Later milestones can be scope only, and they get their criteria before they are built.
38. **Per-milestone loop.** Each milestone goes through build, refute, triage and a rerun of the suite on its own, as a single change would. It gets a fresh builder and refuter, because resuming is for the same milestone only. The fix-round caps count per milestone. When the milestone ends, the orchestrator reports it and **stops for the user** before the next milestone, unless the user has said to run through. A build that changes later milestones amends the spec before the next one starts.
39. **Builder.** The builder is briefed with the spec and one milestone. It builds only that milestone's scope, and its Coverage lists only that milestone's criteria. Work from a later milestone is scope creep. The builder lists it under Noticed and does not build it.
40. **Refuter.** The refuter is briefed with the spec, the milestone and that milestone's diff. It grades only that milestone's criteria. A later milestone's criteria are not NOT COVERED. These are Spec issues: a new ID outside the scheme, one ID used for two things, a renumbered ID, and, when the spec has milestones, a criterion in no milestone or in two. Items 37–40 apply only to a spec with milestones.
41. **Brevity.** `SKILL.md`, `SPEC-FORMAT.md` and the five role bodies are rewritten to use fewer words. Every rule, threshold, report section and fallback stays. Only repetition, explanation that restates a rule, and filler go. Frontmatter is unchanged.

### Criteria → tests

| # | Criterion | Test | Expected |
|---|---|---|---|
| C33 | `SPEC-FORMAT.md` states the ID scheme, the legacy rule and the dropped-ID rule (35), and the Milestones section with its template, its split rule and the order rule (36, 37) | None: skill wording, checked by review | refuter finds no gap |
| C34 | `SKILL.md` lists Milestones in step 3 and gives the per-milestone loop with the user stop (38). "task or batch" and "task split" use "milestone". No other unit word ("slice", "stage", "phase", "batch") is used for planned work in `skills/crew/` | None: skill wording, checked by review; `grep -rniwE 'slices?\|stages?\|phases?\|batch(es)?' skills/crew` shows no planning use | refuter finds no gap |
| C35 | `builder.md` and `refuter.md` carry 39 and 40, including the four ID Spec issues | None: skill wording, checked by review | refuter finds no gap |
| C36 | A spec with no milestones reads exactly as before, apart from the ID rule. Nothing in the format or the roles requires milestones | None: checked by review | refuter finds no gap |
| C37 | The word count of `skills/crew/` (SKILL.md, SPEC-FORMAT.md, roles/*.md) falls, even with 35–40 added, and no rule from before is lost | `wc -w` before and after; a refuter pass compares the old and new text rule by rule | lower count; refuter finds no dropped rule |

### Decisions and non-goals

- D1 **"Milestone" is the term.** It is the user's own word in gambiarra and vident, and it is the one name that stayed stable.
- D2 **Sections in one spec, not a file per milestone.** This follows "Prefer amending an existing change spec" in `SPEC-FORMAT.md`, and it keeps one ID space. gambiarra's file-per-milestone layout came from its own `AGENTS.md`, which still wins as a repo convention.
- D3 **Stop for the user between milestones by default.** Both repos where the user set the split asked for this (gambiarra `SPEC.md:352`, vident `AGENTS.md:67`).
- D4 **Milestone membership is a column, not part of the ID.** IDs like `A17-M2` (glassline) are what this rule replaces.
- D5 **No ID-checking test.** Following Revision 10, which removed tests that only grep a skill's wording, the refuter checks IDs.
- Not done: migrating specs in other repos, a `scripts/` checker, sub-milestones (M5a), or parallel builders per milestone. Building stays serial.
- This repo's own `SPEC.md` is not renumbered. Its Revision sections are not milestones.

### Done when

- `npm test` exits 0, with the same pass count as before, because no tests are added or removed.
- A refuter pass over the diff in `skills/crew/` finds no gap in C33–C37.
- `wc -w skills/crew/SKILL.md skills/crew/SPEC-FORMAT.md skills/crew/roles/*.md` totals under the 6,112 words before this change.
- `node bin/lingua-franca.mjs build` succeeds, so `dist/` carries the role changes.

## Revision 12: `crew` waits for spec approval

`crew` went from writing a spec straight to building it, including delegating to the builder. Nothing told it to stop, and since Revision 9 it can start without being asked, so a change could be specced and built with no user review.

### Behavior

42. After step 3, the orchestrator shows the user the spec (path or inline short spec) and waits for an explicit go-ahead before step 4, whether it or the builder builds. The request itself, a takeover pick, or grilling answers are not approval. The stop is skipped only when the user said, in the session, to build without reviewing the spec. Requested changes amend the spec, then it stops again.

### Criteria → tests

| # | Criterion | Test | Expected |
|---|---|---|---|
| C38 | `SKILL.md` step 3 ends with the approval stop in 42 | None: skill wording, checked by review (per Revision 10) | refuter finds no gap |

### Decisions and non-goals

- D6 **The stop applies to self-builds too.** The spec is the contract either way; gating only the builder would let a small change skip review.
- D7 The between-milestones stop (38) is unchanged; approving the spec does not approve running through milestones.

## Revision 13: install hardening before going public

A pre-publication review found three risks in the CLI. `install` runs whatever `skills` 1.x is newest (`npx --yes skills@1`), and fetches skills from the default branch even when the CLI is pinned to a tag (`src/cli.mjs:18,183`). Role names are not validated, so a name like `../../.ssh/x` would write outside the agents directory; the only guard is "under `$HOME`" (`src/install.mjs:50`). `build` deletes every file in `./dist/<harness>/` that no role produces, including files it never wrote (`src/cli.mjs:57`).

### Files

| Path | Change |
|---|---|
| `src/cli.mjs:18,176-199` | Exact `skills` version; source `williamvoor/lingua-franca#v<version>`, the version read from the CLI's own `package.json` |
| `src/frontmatter.mjs:17-30` | Validate `name` |
| `src/install.mjs:48-71` | `apply` also asserts each target is directly inside its own directory |
| `src/cli.mjs:44-66` | `build` writes a manifest and prunes only files it lists |
| `test/install.test.mjs`, `test/frontmatter.test.mjs`, `test/dist.test.mjs` | Tests below; update the existing `SKILLS_BASE` and C16 |
| `README.md` | Install section: skills come from the tag matching the CLI version |

### Behavior

43. `install` runs `npx --yes skills@1.9.1 add williamvoor/lingua-franca#v<version> -g --skill '*'` (plus `-y -a …` as before), where `<version>` is `version` from the `package.json` beside `src/`. The dry run prints that command.
44. `parseRole` rejects a `name` that doesn't match `^[a-z0-9][a-z0-9-]*$`, with `<source>: frontmatter field "name" must match ^[a-z0-9][a-z0-9-]*$`. `loadRoles` fails before anything is written.
45. `apply` refuses (throws, before any action) when an action's target is not directly inside its `dir`, whatever `$HOME` allows. This guards callers that skip `parseRole`.
46. `build` writes `dist/.lingua-franca-manifest.json`: a sorted JSON array of the paths it wrote, relative to `dist/`. Before writing, it deletes only files listed in the previous manifest that the current render doesn't produce. With no manifest, it deletes nothing. Files it never wrote, in any `dist/` subdirectory, are never deleted. Manifest entries not shaped `<harness>/<file>`, or not naming a regular file, are ignored, so a hand-edited manifest can't make `build` delete a directory, leave `dist/`, or crash.

### Criteria → tests

| # | Criterion | Test | Expected |
|---|---|---|---|
| C39 | `install --dry-run` prints the pinned version and the tag ref from `package.json` | `test/install.test.mjs` (updated `SKILLS_BASE` and C27) | `would run: npx --yes skills@1.9.1 add williamvoor/lingua-franca#v0.1.0 -g --skill '*' …` |
| C40 | A role named `../x`, `X`, `a/b` or `-a` is rejected; `scout` and `crew-x` pass | `test/frontmatter.test.mjs` "C40 role name is a safe slug" | throws with the message in 44; valid names parse |
| C41 | `apply` with name `../escape.md` throws and writes nothing anywhere | `test/install.test.mjs` "C41 apply refuses a target outside its dir" | throws `refusing to touch`; no file created in the home dir |
| C42 | `build` keeps a foreign `dist/claude/mine.md` and `dist/other/keep.txt` | `test/dist.test.mjs` "C42 build leaves files it didn't write" | both files still exist after build |
| C43 | A file a previous build wrote (listed in the manifest) and no longer rendered is pruned | `test/dist.test.mjs` C16 (rewritten) | the stale file is gone; the manifest lists exactly the current renders |
| C44 | Malformed manifest entries (a directory, `../x`, an absolute path, a non-harness dir, a non-string) are ignored | `test/dist.test.mjs` "C44 build ignores malformed manifest entries" | build exits 0; none of those paths is deleted |

### Decisions and non-goals

- D8 **Skills come from the tag `v<package.json version>`.** The CLI and the skills it installs then always match. Cost: the tag must exist before anyone runs that version, so bump `version` and push the tag together (AGENTS.md: "Releases are git tags"). Running the CLI from a commit whose version is untagged makes skills.sh fail, and `install` stops before agents, as it already does on a skills.sh failure. `v0.1.0` must be tagged before the repo goes public.
- D9 **`skills` is pinned exactly (`1.9.1`)** and bumped by hand. `owner/repo#ref` is parsed by `parseFragmentRef` in skills 1.9.1 (researcher, verified in its source).
- D10 **A manifest, not a refusal,** for `build`. Existing clones have no manifest, so their first build prunes nothing; stale files from before stay until removed by hand. That is preferred over refusing to build.
- Not done: `link-skills` (dev only, installs from the clone), `HOME` validation, backup cleanup, `PI_CODING_AGENT_DIR`.

### Done when

- `npm test` exits 0 with `fail 0`; the pass count rises from 53 by the new tests.
- `node bin/lingua-franca.mjs install --harness claude --dry-run` prints the C39 command.
- `node bin/lingua-franca.mjs build` twice in the repo leaves `dist/.lingua-franca-manifest.json` and the same files.

### Revisions

- 2026-11-30: refuter review. Behavior 46 now ignores malformed manifest entries (they could crash `build` or prune partway), and the Files row for `apply` no longer claims a backup check that Behavior 45 never asked for. IDs added: C44.

## Revision 14: drop Copilot CLI

The user asked to remove Copilot CLI support. After this, agent definitions render for Claude Code, Codex and Pi only, `install` no longer passes `-a github-copilot` to skills.sh, and no live doc claims Copilot support. Earlier sections of this log stay as written.

### Files

| Path | Change |
|---|---|
| `src/frontmatter.mjs:14` | Drop `'copilot'` from `HARNESSES` |
| `src/render.mjs:9,75` | Delete `renderCopilot` and `TARGETS.copilot` |
| `src/cli.mjs:14,17,28,32` | Delete the `copilot` entries in `HARNESS_HOME` and `SKILLS_AGENT`; usage text lists `claude,codex,pi` |
| `skills/crew/roles/{scout,researcher,builder,refuter,debugger}.md` | Delete each `copilot:` block |
| `skills/crew/SKILL.md:22-24` | Harness-caveat prose without Copilot; Pi keeps its own caveats (no edit tool on read-only roles but can write through the shell; named agents need pi-subagents) |
| `test/render.test.mjs`, `test/roles.test.mjs`, `test/install.test.mjs`, `test/cli.test.mjs`, `test/dist.test.mjs` | Remove Copilot fixtures, imports, the C4 Copilot test and `COPILOT_TOOLS`; rewrite C7, C8, C15, C16/C43, C21, C27 without Copilot (substitute `pi` or `.pi` where a third harness is needed to keep the test's point); add C45, C46 |
| `README.md`, `AGENTS.md`, `CONTEXT.md` | Remove Copilot from harness lists, the "Copilot tools" table column, install text and lessons. README Uninstall keeps one `~/.copilot/agents/...agent.md` line, commented as left by v0.1.0 |
| `package.json:9` | Drop the `copilot-cli` keyword |
| `docs/diagrams/crew-architecture.mmd:9,24` | Remove the Copilot label and node. The `.svg` is not regenerated (non-goal) |

### Behavior

47. `HARNESSES` is `['claude', 'codex', 'pi']`. `build` writes only `dist/{claude,codex,pi}`. It does not prune an existing `dist/copilot/`: Behavior 46 ignores manifest entries outside `HARNESSES`, so leftovers are removed by hand (`rm -rf dist/copilot`).
48. `--harness copilot` fails with the existing `unknown harness "copilot"` error, exit non-zero, before anything is written.
49. With `--harness` omitted, an existing `~/.copilot` is ignored: not listed in the picker, nothing written there.
50. `install` never passes `github-copilot` to skills.sh.
51. A role file that still has a `copilot:` block parses without error; the block is ignored like any unknown key (no new strictness).

### Criteria → tests

| # | Criterion | Test | Expected |
|---|---|---|---|
| C45 | `install-agents --harness copilot --dry-run` is rejected | `test/install.test.mjs` "C45 copilot is not a harness" | exit ≠ 0; stderr contains `unknown harness "copilot"`; fake home unchanged |
| C46 | No Copilot in the shipped surface | `test/roles.test.mjs` "C46 no copilot references" | `rg -i copilot` equivalent over `src/`, `bin/`, `skills/`, `package.json` finds nothing |
| C21 (updated) | Picker with `.claude`, `.codex`, `.copilot` present lists only claude and codex | existing C21 test, rewritten | no `copilot` line in picker output; `.copilot` untouched |
| C27 (updated) | skills.sh args map only claude/codex/pi; with `.claude` and `.copilot` present, no `--harness`, no TTY, only claude is detected | existing C27 test plus a detection case | detection case: skills.sh args are exactly `-a claude-code`; `.copilot/agents` not written |
| C47 | A role with a leftover `copilot:` block parses (Behavior 51) | `test/frontmatter.test.mjs` "C47 leftover copilot block is ignored" | `parseRole` returns name and description, no throw |
| C15 (updated) | `build` writes `dist/{claude,codex,pi}` and no `dist/copilot` files | `test/cli.test.mjs` C15 | three dirs with renders; no `*.agent.md` |

### Decisions and non-goals

- D11 **No cleanup of existing Copilot installs.** `install-agents` doesn't touch `~/.copilot`; the README Uninstall line covers files from v0.1.0.
- D12 **SPEC.md history and `docs/adr/0001` are not edited;** this revision supersedes them. The untracked `docs/crew-non-coding-brainstorm-prompt.md` is out of scope.
- Not done: version bump or tag (release is a separate step), regenerating `crew-architecture.svg`, rejecting leftover `copilot:` blocks.

### Done when

- `npm test` exits 0 with `fail 0`.
- `rg -i copilot src bin skills package.json AGENTS.md CONTEXT.md` prints nothing; in `README.md` only the commented Uninstall line matches.
- `node bin/lingua-franca.mjs build` writes nothing under `dist/copilot/`, and the new manifest lists no `copilot/` entry.
- `node bin/lingua-franca.mjs install-agents --harness copilot --dry-run` exits non-zero with `unknown harness "copilot"`.

### Revisions

- 2026-11-30: build found that Behavior 46's manifest guard skips non-harness entries, so `build` can't prune `dist/copilot/`. Behavior 47 and Done when now leave that to a manual `rm -rf dist/copilot`, which keeps the C44 hardening intact. IDs changed: none.
- 2026-11-30: refuter review. C27 with an explicit `--harness` passed on the old code too, so it now names a detection case; C47 covers Behavior 51. IDs added or changed: C27, C47.
