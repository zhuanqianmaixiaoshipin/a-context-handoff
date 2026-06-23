# context-handoff for Codex

Codex supports reusable workflows through skills. Install the project skill from:

```text
integrations/codex/skills/context-handoff/SKILL.md
```

```bash
mkdir -p ~/.agents/skills/context-handoff
cp integrations/codex/skills/context-handoff/SKILL.md ~/.agents/skills/context-handoff/SKILL.md
```

Usage in Codex:

```text
$context-handoff
```

or select it from `/skills`.

Optional legacy slash prompt:

```bash
mkdir -p ~/.codex/prompts
cp integrations/codex/prompts/context-handoff.md ~/.codex/prompts/context-handoff.md
```

Then invoke:

```text
/prompts:context-handoff
```

Expected result:

```text
context-handoff-prompt.md
```

The file is written to the current working directory and can be pasted into a fresh Codex session.
