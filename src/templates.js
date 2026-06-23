const TARGET_NOTES = {
  generic: '请把下面内容当作一次调试任务交接。先基于已有事实继续推进，不要要求用户重复粘贴完整日志。',
  codex: '你在 Codex 环境中接手这个项目。请优先结合仓库文件、命令输出和错误路径继续定位，必要时运行最小验证命令。',
  claude: '你在 Claude Code CLI 中接手这个会话。请保留已有尝试结论，先验证关键假设，再提出下一步修改。',
  doubao: '你在豆包新对话中接手这个问题。请用清晰中文解释判断依据，避免让用户重复提供长日志。',
  deepseek: '你在 DeepSeek 新对话中接手这个问题。请优先利用技术事实、错误链路和已排除方向继续推理。'
};

export function renderPrompt(analysis, options = {}) {
  const target = analysis.target;
  const mode = analysis.mode;
  const facts = analysis.facts;

  const sections = [
    '你将接手一个已经进行过多轮调试的项目。请先阅读以下上下文，不要从零假设。',
    '',
    TARGET_NOTES[target],
    '',
    '## 当前交接目标',
    '帮助用户从旧对话迁移到新对话，在保留关键技术事实的前提下继续定位问题。',
    '',
    '## 当前判断',
    analysis.diagnosis,
    '',
    renderList('## 已识别命令', facts.commands, '未可靠识别到触发问题的命令。'),
    '',
    renderList('## 关键报错', facts.errors, '未可靠识别到明确报错。'),
    '',
    renderOptionalSection('## 警告和次要异常', facts.warnings, mode !== 'compact'),
    renderList('## 已尝试操作', facts.attempts, '未可靠识别到已经尝试过的修复方案。'),
    '',
    renderList('## 环境和版本线索', [...facts.environment, ...facts.versions], '未可靠识别到运行环境或版本信息。'),
    '',
    renderList('## 相关文件和路径', facts.paths, '未可靠识别到相关文件路径。'),
    '',
    renderList('## 关键证据摘录', facts.evidence, '没有提取到足够稳定的证据摘录。'),
    '',
    renderList('## 信息缺口', analysis.gaps, '暂未发现明显信息缺口。'),
    '',
    '## 请你继续做的事',
    ...nextStepsFor(target, mode),
    '',
    renderFooter(analysis)
  ];

  return sections.filter((section) => section !== null && section !== undefined).join('\n');
}

function renderList(title, items, emptyText) {
  const uniqueItems = unique(items);

  if (uniqueItems.length === 0) {
    return `${title}\n- ${emptyText}`;
  }

  return `${title}\n${uniqueItems.map((item) => `- ${item}`).join('\n')}`;
}

function renderOptionalSection(title, items, enabled) {
  if (!enabled || items.length === 0) {
    return null;
  }
  return `${renderList(title, items, '')}\n`;
}

function nextStepsFor(target, mode) {
  const shared = [
    '- 先确认“触发命令 -> 报错 -> 相关文件/配置”的链路是否完整。',
    '- 不要要求用户重新粘贴完整日志；只有在关键证据不足时才要求补充最小片段。',
    '- 明确区分已经确认的事实、合理推测、还需要验证的假设。',
    '- 给出下一步最小可验证操作，并说明预期看到什么结果。'
  ];

  const targetSpecific = {
    codex: [
      '- 如果可以访问仓库，请先检查报错中出现的文件和项目配置。',
      '- 修改前先说明将验证哪个假设，修改后运行对应测试或启动命令。'
    ],
    claude: [
      '- 优先延续旧会话已经排除的方向，不要重复走同一轮排查。',
      '- 如果需要编辑文件，请把改动范围控制在直接相关模块。'
    ],
    doubao: [
      '- 用中文给用户解释为什么这些日志指向当前方向。',
      '- 避免一次性给太多分支方案，先收敛到最可能的两个方向。'
    ],
    deepseek: [
      '- 优先从错误栈、版本冲突、路径解析和配置加载顺序建立推理链。',
      '- 输出结论时标注证据来自哪条命令或哪段报错。'
    ],
    generic: []
  };

  const beginner = mode === 'beginner'
    ? ['- 用户可能是初学者，请解释必要术语，但不要牺牲定位效率。']
    : [];

  return [...shared, ...(targetSpecific[target] ?? []), ...beginner];
}

function renderFooter(analysis) {
  const sanitizeNote = analysis.inputStats.sanitized
    ? '已尝试自动脱敏；如果原文包含 Token、Cookie、私钥或密码，继续处理前仍应人工确认。'
    : '本次按用户参数未自动脱敏。';

  return [
    '## 生成说明',
    `- 原始输入约 ${analysis.inputStats.originalLines} 行，清理后参与分析约 ${analysis.inputStats.keptLines} 行。`,
    `- ${sanitizeNote}`
  ].join('\n');
}

function unique(items) {
  const seen = new Set();
  const output = [];

  for (const item of items) {
    const value = String(item ?? '').trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) {
      continue;
    }
    seen.add(key);
    output.push(value);
  }

  return output;
}
