---
status: proposed
---

# Drop the Claude plugin and distribute through skills.sh plus our own agents CLI

The goal is one set of skills for every harness. A Claude plugin would be a second install path, which risks duplicate installs. It would also namespace skill names (`grilling:grilling`). This might break bare-name references between skills, but that is unverified, and mattpocock/skills ships a plugin that uses bare names. Skills are installed through skills.sh, which already targets every harness. Agent definitions, which skills.sh does not handle, are installed by `npx github:williamvoor/lingua-franca`. This differs from mattpocock/skills, which ships plugins as well.

## Consequences

Claude users lose plugin auto-update and must rerun `npx skills update`. Agent definitions installed by the CLI are not updated by skills.sh, so they can drift from the skills until the CLI is run again.
