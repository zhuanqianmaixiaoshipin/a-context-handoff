const COMMAND_START_RE = /^(?:npm|pnpm|yarn|bun|node|npx|python|python3|pip|pip3|uv|poetry|git|cargo|go|rustc|docker|docker-compose|kubectl|helm|terraform|make|cmake|gradle|mvn|java|tsc|vite|next|nuxt|astro|rails|php|composer)\b[^\n]*/i;
const ERROR_RE = /\b(error|failed|failure|exception|traceback|fatal|panic|crash|cannot|can't|could not|unable|timeout|timed out|denied|refused|not found|undefined|null|errno|e[a-z0-9_]+)\b|错误|异常|报错|找不到|无法|拒绝|超时|崩溃/i;
const WARNING_RE = /\b(warn|warning|deprecated|deprecation)\b|警告|废弃/i;
const ATTEMPT_RE = /尝试|试过|执行|运行|修改|改了|删除|重装|安装|升级|降级|回滚|配置|定位|检查|tried|changed|updated|removed|reinstalled|installed|ran|executed/i;
const ENV_RE = /\b(windows|macos|linux|ubuntu|debian|centos|node(?:\.js)?\s*v?\d+|npm\s*\d+|pnpm\s*\d+|yarn\s*\d+|python\s*\d+|java\s*\d+|go\s*\d+|rustc\s*\d+|vite\s*\d+|next\.js|react|vue|svelte|docker)\b/i;
const VERSION_RE = /\b(?:node(?:\.js)?|npm|pnpm|yarn|python|pip|java|go|rustc|cargo|vite|react|vue|next|typescript|tsc|webpack|rollup|docker)\s*v?\d+(?:\.\d+){0,3}\b|@[0-9]+\.[0-9]+(?:\.[0-9]+)?\b/gi;
const PATH_RE = /(?:[A-Za-z]:\\[^\s"'<>:|?*]+|(?:\.{1,2}[\\/])?[A-Za-z0-9_.@-]+(?:[\\/][A-Za-z0-9_.@ -]+)+\.[A-Za-z0-9]+|[A-Za-z0-9_.@-]+\.(?:js|jsx|ts|tsx|mjs|cjs|json|md|yml|yaml|toml|rs|go|py|java|kt|php|rb|cs|cpp|c|h|hpp|css|scss|html|vue|svelte|env))/g;

const SECRET_PATTERNS = [
  {
    re: /\b[A-Z0-9_]*(?:API[_-]?KEY|TOKEN|SECRET|PASSWORD|PASSWD|PWD|PRIVATE[_-]?KEY|ACCESS[_-]?KEY|REFRESH[_-]?TOKEN)\b\s*[:=]\s*["']?[^"'\s]+/gi,
    replace: (value) => value.replace(/[:=]\s*["']?[^"'\s]+$/, '= [REDACTED]')
  },
  {
    re: /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi,
    replace: 'Bearer [REDACTED]'
  },
  {
    re: /\bsk-[A-Za-z0-9_-]{16,}\b/g,
    replace: 'sk-[REDACTED]'
  },
  {
    re: /\bAKIA[0-9A-Z]{16}\b/g,
    replace: '[AWS_ACCESS_KEY_REDACTED]'
  },
  {
    re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    replace: '[PRIVATE_KEY_REDACTED]'
  }
];

export function analyzeInput(input, options = {}) {
  const source = String(input ?? '');
  const sanitized = options.sanitize === false ? source : sanitizeSecrets(source);
  const normalized = normalizeText(sanitized);
  const rawLines = normalized.split('\n');
  const lines = compactLines(rawLines);
  const maxEvidence = options.maxEvidence ?? 30;

  const facts = {
    commands: [],
    errors: [],
    warnings: [],
    attempts: [],
    environment: [],
    paths: [],
    versions: [],
    evidence: []
  };

  const evidenceCandidates = [];

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return;
    }

    const command = extractCommand(trimmed);
    if (command) {
      facts.commands.push(command);
    }

    if (!isFileMarker(trimmed) && ERROR_RE.test(trimmed)) {
      facts.errors.push(trimmed);
      pushWithContext(evidenceCandidates, lines, index, 3);
    } else if (WARNING_RE.test(trimmed)) {
      facts.warnings.push(trimmed);
      pushScored(evidenceCandidates, trimmed, 4);
    }

    if (ATTEMPT_RE.test(trimmed)) {
      facts.attempts.push(trimmed);
    }

    if (ENV_RE.test(trimmed)) {
      facts.environment.push(trimmed);
    }

    const paths = trimmed.match(PATH_RE);
    if (paths) {
      facts.paths.push(...paths.filter(isLikelyPath));
      pushScored(evidenceCandidates, trimmed, 3);
    }

    const versions = trimmed.match(VERSION_RE);
    if (versions) {
      facts.versions.push(...versions.filter(isUsefulVersion));
      pushScored(evidenceCandidates, trimmed, 2);
    }
  });

  facts.commands = unique(facts.commands).slice(0, 16);
  facts.errors = unique(facts.errors).slice(0, 20);
  facts.warnings = unique(facts.warnings).slice(0, 10);
  facts.attempts = unique(facts.attempts).slice(0, 16);
  facts.environment = unique(facts.environment).slice(0, 12);
  facts.paths = unique(facts.paths).slice(0, 20);
  facts.versions = unique(facts.versions).slice(0, 16);
  facts.evidence = rankEvidence(evidenceCandidates, maxEvidence);

  return {
    inputStats: {
      originalLines: rawLines.length,
      keptLines: lines.length,
      characters: normalized.length,
      sanitized: options.sanitize !== false
    },
    facts,
    diagnosis: buildDiagnosis(facts),
    gaps: buildGaps(facts),
    target: normalizeTarget(options.target),
    mode: normalizeMode(options.mode)
  };
}

export function sanitizeSecrets(text) {
  let output = text;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern.re, pattern.replace);
  }
  return output;
}

function normalizeText(text) {
  return text.replace(/\r\n?/g, '\n').replace(/\u001b\[[0-9;]*m/g, '');
}

function compactLines(lines) {
  const seen = new Map();
  const output = [];

  for (const line of lines) {
    const trimmed = line.trimEnd();
    if (!trimmed.trim()) {
      continue;
    }

    if (isNoiseLine(trimmed)) {
      continue;
    }

    const key = normalizeForDedupe(trimmed);
    const count = seen.get(key) ?? 0;
    if (count >= 2) {
      continue;
    }

    seen.set(key, count + 1);
    output.push(trimmed);
  }

  return output;
}

function isNoiseLine(line) {
  const trimmed = line.trim();
  return /^[-=]{8,}$/.test(trimmed)
    || /^[.]{3,}$/.test(trimmed)
    || /^\d+%$/.test(trimmed)
    || /^(\[[=>\s.-]+\])\s*\d+%?$/.test(trimmed)
    || /^added \d+ packages?,?/.test(trimmed)
    || /^found \d+ vulnerabilities?/i.test(trimmed);
}

function isFileMarker(line) {
  return /^={3,}\s+.+\s+={3,}$/.test(line.trim());
}

function normalizeForDedupe(line) {
  return line
    .replace(/\b\d{2}:\d{2}:\d{2}(?:\.\d+)?\b/g, '<time>')
    .replace(/\b\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/g, '<datetime>')
    .replace(/\b\d+\b/g, '<n>')
    .trim()
    .toLowerCase();
}

function extractCommand(line) {
  const hadPrompt = /^PS\s+[^\n>]*>\s*/.test(line)
    || /^[$#]\s*/.test(line)
    || /^(\w+@[\w.-]+:[^\n$]+)\$\s*/.test(line);
  const promptStripped = line
    .replace(/^PS\s+[^\n>]*>\s*/, '')
    .replace(/^[$#]\s*/, '')
    .replace(/^(\w+@[\w.-]+:[^\n$]+)\$\s*/, '');

  if (/^(?:node(?:\.js)?|vite|npm|pnpm|yarn|bun)\s+v?\d+(?:\.\d+){0,3}\b/i.test(promptStripped)) {
    return null;
  }

  if (/\bready in \d+/i.test(promptStripped)) {
    return null;
  }

  const match = promptStripped.match(COMMAND_START_RE);
  if (!match) {
    return null;
  }

  const command = match[0].trim();
  if (!hadPrompt && command.split(/\s+/).length === 1 && command.length < 5) {
    return null;
  }

  return command;
}

function isLikelyPath(path) {
  return !/^(?:node|deno|bun)\.js$/i.test(path);
}

function isUsefulVersion(version) {
  return !/^@\d+\.\d+(?:\.\d+)?$/.test(version);
}

function pushWithContext(candidates, lines, index, score) {
  const start = Math.max(0, index - 1);
  const end = Math.min(lines.length - 1, index + 1);
  for (let i = start; i <= end; i += 1) {
    pushScored(candidates, lines[i].trim(), score + (i === index ? 2 : 0));
  }
}

function pushScored(candidates, line, score) {
  if (!line || line.length < 3) {
    return;
  }
  candidates.push({ line: clampLine(line), score });
}

function rankEvidence(candidates, maxEvidence) {
  const bestByLine = new Map();

  for (const candidate of candidates) {
    const existing = bestByLine.get(candidate.line);
    if (!existing || candidate.score > existing.score) {
      bestByLine.set(candidate.line, candidate);
    }
  }

  return [...bestByLine.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, maxEvidence)
    .map((item) => item.line);
}

function unique(items) {
  const seen = new Set();
  const output = [];

  for (const item of items) {
    const clean = clampLine(String(item).trim());
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) {
      continue;
    }
    seen.add(key);
    output.push(clean);
  }

  return output;
}

function clampLine(line, maxLength = 260) {
  if (line.length <= maxLength) {
    return line;
  }
  return `${line.slice(0, maxLength - 15)} ...[truncated]`;
}

function buildDiagnosis(facts) {
  if (facts.errors.length === 0 && facts.commands.length === 0) {
    return '输入中没有稳定识别到明确命令或报错。需要先让新对话确认项目目标和当前失败现象。';
  }

  if (facts.errors.length === 0) {
    return '输入中识别到了操作命令，但没有明确报错。下一步应要求用户补充失败现象或最新输出。';
  }

  if (facts.commands.length === 0) {
    return '输入中识别到了报错，但没有明确触发命令。下一步应先确认报错由哪个命令或操作触发。';
  }

  return '当前上下文包含触发命令和关键报错，适合让新对话沿着命令、错误、相关文件路径继续定位。';
}

function buildGaps(facts) {
  const gaps = [];

  if (facts.commands.length === 0) {
    gaps.push('缺少触发问题的明确命令。');
  }
  if (facts.errors.length === 0) {
    gaps.push('缺少最新的核心报错行。');
  }
  if (facts.environment.length === 0 && facts.versions.length === 0) {
    gaps.push('缺少运行环境和关键依赖版本。');
  }
  if (facts.paths.length === 0) {
    gaps.push('缺少报错指向的文件路径或配置文件名。');
  }
  if (facts.attempts.length === 0) {
    gaps.push('缺少已经尝试过的修复方案。');
  }

  return gaps;
}

function normalizeTarget(target) {
  const value = String(target ?? 'generic').toLowerCase();
  if (['codex', 'claude', 'doubao', 'deepseek', 'generic'].includes(value)) {
    return value;
  }
  return 'generic';
}

function normalizeMode(mode) {
  const value = String(mode ?? 'full').toLowerCase();
  if (['compact', 'full', 'beginner'].includes(value)) {
    return value;
  }
  return 'full';
}
