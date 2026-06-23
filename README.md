# a-context-handoff

![a-context-handoff logo](docs/logo.png)

把冗长的 AI 调试对话、终端报错和服务器日志，整理成一份可以交给新对话继续接手的 prompt。

## 背景

初学者在调试项目时，经常需要把命令行报错、构建输出、服务器日志、配置片段发给大模型。这些内容通常很长、重复且夹杂噪声，但其中又确实包含关键线索。

当一次对话被长日志撑满后，模型会变慢，回答质量下降，用户只能新开对话。但新对话不了解之前的项目背景、已尝试方案和关键错误，于是用户又要重新解释一遍。

`a-context-handoff` 解决的就是这个交接问题：从混乱上下文中提取命令、报错、路径、版本、已尝试操作和下一步任务，生成一份新的 handoff prompt。

## 特性

- 支持 Codex、Claude Code CLI、豆包、DeepSeek 输出风格。
- 从文件或标准输入读取长对话、日志、报错。
- 提取命令、关键错误、文件路径、版本号和已尝试操作。
- 去除重复日志和常见噪声。
- 默认尝试脱敏 API Key、Token、密码、私钥等敏感信息。
- 零运行时依赖，Node.js 18+ 即可运行。

## 安装 CLI

从源码安装到本机：

```bash
npm link
```

验证：

```bash
context-handoff --target codex --out context-handoff-prompt.md ./examples/noisy-debug-log.txt
```

## 快速开始

### Claude Code CLI

个人安装：

```bash
mkdir -p ~/.claude/skills/context-handoff && cp integrations/claude-code/skills/context-handoff/SKILL.md ~/.claude/skills/context-handoff/SKILL.md
```

Windows PowerShell：

```powershell
New-Item -ItemType Directory -Force $HOME\.claude\skills\context-handoff; Copy-Item integrations\claude-code\skills\context-handoff\SKILL.md $HOME\.claude\skills\context-handoff\SKILL.md
```

使用：

```text
/context-handoff
```

输出：

```text
context-handoff-prompt.md
```

如果旧对话或日志已经保存成文件：

```text
/context-handoff old-conversation.txt
```

#### Claude Code 使用截图

不传文件时，`/context-handoff` 会根据当前 Claude Code 会话中可见的上下文生成交接文件。

![Claude Code 对话上下文](docs/使用截图1.png)

![在 Claude Code 中运行 context-handoff](docs/使用截图2.png)

![Claude Code 写入 context-handoff-prompt.md](docs/使用截图3.png)

![预览生成的 context-handoff-prompt.md](docs/使用截图4.png)

### Codex

个人安装：

```bash
mkdir -p ~/.agents/skills/context-handoff && cp integrations/codex/skills/context-handoff/SKILL.md ~/.agents/skills/context-handoff/SKILL.md
```

Windows PowerShell：

```powershell
New-Item -ItemType Directory -Force $HOME\.agents\skills\context-handoff; Copy-Item integrations\codex\skills\context-handoff\SKILL.md $HOME\.agents\skills\context-handoff\SKILL.md
```

使用：

```text
$context-handoff
```

也可以从 `/skills` 里选择 `context-handoff`。

输出：

```text
context-handoff-prompt.md
```

如果旧对话或日志已经保存成文件：

```text
$context-handoff old-conversation.txt
```

### 豆包

生成适合复制到豆包新对话的 prompt：

```bash
context-handoff --target doubao --out context-handoff-prompt.md old-conversation.txt
```

新手解释模式：

```bash
context-handoff --target doubao --mode beginner --out context-handoff-prompt.md debug-log.txt
```

### DeepSeek

生成适合复制到 DeepSeek 新对话的 prompt：

```bash
context-handoff --target deepseek --out context-handoff-prompt.md old-conversation.txt
```

新手解释模式：

```bash
context-handoff --target deepseek --mode beginner --out context-handoff-prompt.md debug-log.txt
```

## CLI 用法

```bash
context-handoff [options] <file...>
context-handoff [options] < old-conversation.txt
```

常用参数：

```bash
context-handoff --target codex ./debug-notes.txt
context-handoff --target claude ./debug-notes.txt
context-handoff --target doubao ./debug-notes.txt
context-handoff --target deepseek ./debug-notes.txt
context-handoff --mode compact ./debug-notes.txt
context-handoff --mode beginner ./debug-notes.txt
context-handoff --out context-handoff-prompt.md ./debug-notes.txt
```

`--target` 控制输出风格：

- `codex`：强调项目文件、命令和可执行下一步。
- `claude`：强调会话交接、已尝试方案和待验证假设。
- `doubao`：强调中文表达清晰，适合复制到聊天窗口。
- `deepseek`：强调技术事实、错误链路和推理起点。
- `generic`：通用输出。

`--mode` 控制详细程度：

- `compact`：更短，适合快速搬运。
- `full`：默认模式，保留主要调试线索。
- `beginner`：保留更多给新手看的解释要求。

## 输出格式

生成的 prompt 会尽量包含这些部分：

```text
你将接手一个已经进行过多轮调试的项目。请先阅读以下上下文，不要从零假设。

## 当前交接目标
...

## 当前判断
...

## 已识别命令
...

## 关键报错
...

## 已尝试操作
...

## 环境和版本线索
...

## 相关文件和路径
...

## 关键证据摘录
...

## 信息缺口
...

## 请你继续做的事
...
```

## 示例

输入：

```text
PS D:\demo-app> npm run dev
Node.js v20.11.1
Error: Cannot find module './src/main.ts'
Require stack:
- D:\demo-app\vite.config.ts

我之前尝试删除 node_modules 后重新 npm install，还是失败。
我也修改过 vite.config.ts，把 alias 暂时删掉了，但没有变化。
```

命令：

```bash
context-handoff --target codex --out context-handoff-prompt.md debug-log.txt
```

输出摘要：

```text
## 已识别命令
- npm run dev

## 关键报错
- Error: Cannot find module './src/main.ts'

## 已尝试操作
- 删除 node_modules 后重新 npm install，仍然失败。
- 修改 vite.config.ts 并删除 alias，仍然没有变化。
```

## 开发

运行测试：

```bash
npm test
```

运行示例：

```bash
npm run demo
```
