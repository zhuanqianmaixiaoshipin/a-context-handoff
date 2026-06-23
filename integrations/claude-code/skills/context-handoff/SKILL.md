---
name: context-handoff
description: Generate a context handoff prompt file for a fresh AI session from the current Claude Code conversation or from provided log/conversation files. Use when a debugging session is too long, logs are noisy, or the user wants to continue in a new chat.
argument-hint: "[INPUT_FILE ...]"
disable-model-invocation: true
arguments: [input_files]
allowed-tools: Read Write Bash
---

# Context Handoff

Create a handoff prompt for a fresh AI session and write it to `context-handoff-prompt.md` in the current working directory.

## Behavior

If the user passes one or more file paths as arguments:

1. Run the local CLI if available:

   ```bash
   context-handoff --target claude --out context-handoff-prompt.md $ARGUMENTS
   ```

2. If `context-handoff` is not installed globally but this repository is the current working directory, run:

   ```bash
   node ./bin/context-handoff.js --target claude --out context-handoff-prompt.md $ARGUMENTS
   ```

3. Read `context-handoff-prompt.md` and verify that it contains a usable prompt.

If the user does not pass a file path:

1. Use the current visible conversation context, tool results, errors, commands, and project facts.
2. Write `context-handoff-prompt.md` yourself with this structure:

   ```text
   你将接手一个已经进行过多轮调试的项目。请先阅读以下上下文，不要从零假设。

   ## 项目背景
   ...

   ## 当前目标
   ...

   ## 当前问题
   ...

   ## 已知环境
   ...

   ## 已尝试操作
   ...

   ## 关键报错和日志
   ...

   ## 已排除方向
   ...

   ## 信息缺口
   ...

   ## 需要你继续做的事
   ...
   ```

3. Preserve commands, file paths, exact error lines, versions, and attempted fixes.
4. Mask likely secrets such as API keys, tokens, cookies, private keys, and passwords.
5. Do not include unrelated chat filler or repeated logs.

After writing the file, respond with the file path and a one-sentence summary of what was captured.
