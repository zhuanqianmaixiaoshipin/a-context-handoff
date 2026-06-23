# context-handoff for Claude Code CLI

Claude Code skills can be invoked directly with `/skill-name`. Install the project skill from:

```text
integrations/claude-code/skills/context-handoff/SKILL.md
```

```bash
mkdir -p ~/.claude/skills/context-handoff
cp integrations/claude-code/skills/context-handoff/SKILL.md ~/.claude/skills/context-handoff/SKILL.md
```

Usage:

```text
/context-handoff
```

or with an input file:

```text
/context-handoff old-conversation.txt
```

Expected result:

```text
context-handoff-prompt.md
```

The file is written to the current working directory and can be pasted into a fresh Claude Code session.
