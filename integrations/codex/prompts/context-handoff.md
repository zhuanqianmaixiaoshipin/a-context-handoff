---
description: Generate a context handoff prompt file for a fresh AI session
argument-hint: "[INPUT_FILE ...]"
---

Create `context-handoff-prompt.md` in the current working directory.

If arguments are provided, treat them as input files:

```bash
context-handoff --target codex --out context-handoff-prompt.md $ARGUMENTS
```

If `context-handoff` is unavailable and this repository is the current directory, use:

```bash
node ./bin/context-handoff.js --target codex --out context-handoff-prompt.md $ARGUMENTS
```

If no arguments are provided, use the current conversation context and write the handoff prompt directly.

The file must help a fresh Codex conversation continue the same debugging task. Include project background, current goal, current problem, known environment, attempted fixes, key errors/logs, ruled-out directions, information gaps, and the next actions.

Mask likely secrets before writing the file.
