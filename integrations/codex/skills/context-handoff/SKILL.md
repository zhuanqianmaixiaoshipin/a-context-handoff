---
name: context-handoff
description: Generate a context handoff prompt file for a fresh AI session from the current Codex context or from provided log/conversation files. Use when a debugging session is too long, logs are noisy, or the user wants to continue in a new chat.
---

# Context Handoff

Create a handoff prompt for a fresh AI session and write it to `context-handoff-prompt.md` in the current working directory.

## Behavior

If the user provides one or more input files:

1. Prefer the installed CLI:

   ```bash
   context-handoff --target codex --out context-handoff-prompt.md <input files>
   ```

2. If this repository is the current working directory and the command is not installed globally, run:

   ```bash
   node ./bin/context-handoff.js --target codex --out context-handoff-prompt.md <input files>
   ```

3. Read the generated file and confirm it is usable.

If the user does not provide an input file:

1. Use the current conversation context, project facts, tool results, commands, errors, and attempted fixes.
2. Write `context-handoff-prompt.md` directly.
3. Include these sections:
   - 项目背景
   - 当前目标
   - 当前问题
   - 已知环境
   - 已尝试操作
   - 关键报错和日志
   - 已排除方向
   - 信息缺口
   - 需要新对话继续做的事
4. Preserve exact commands, file paths, versions, and error lines.
5. Mask likely secrets such as API keys, tokens, cookies, private keys, and passwords.
6. Avoid repeated logs and unrelated chat filler.

After writing the file, report the path and the most important next step for the new session.
