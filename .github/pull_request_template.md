## What and why

<!-- The problem and the change, in a few sentences. Link the issue (Fixes #n) and the SPEC.md revision, if any. -->

## Behavior changes

<!-- What users of the CLI, skills or agent definitions will notice. Write "None" for internal-only changes. -->

## Testing

<!-- The commands you ran and their result, e.g. `npm test`: 60 pass, 0 fail. Add any manual checks (`install --dry-run`, `build`). -->

## Checklist

- [ ] `npm test` passes
- [ ] New behavior has a test; a bug fix has a regression test that failed before the fix
- [ ] Docs updated where behavior changed (README, AGENTS.md, CONTEXT.md, SKILL.md)
- [ ] No hand edits to `dist/`
- [ ] Role changes: fields added only to harness blocks that support them; Claude models use aliases
- [ ] Skill changes: `agents/openai.yaml` `allow_implicit_invocation` still matches `disable-model-invocation`
- [ ] Third-party content: licence checked; `NOTICE.md` in the skill folder and the root `NOTICE.md` updated

## Not in this PR

<!-- Follow-ups and deliberate omissions. Delete this section if there are none. -->
