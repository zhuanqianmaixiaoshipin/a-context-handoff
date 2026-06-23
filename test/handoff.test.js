import test from 'node:test';
import assert from 'node:assert/strict';
import { generateHandoffPrompt } from '../src/handoff.js';

test('generates a target-specific handoff prompt', () => {
  const prompt = generateHandoffPrompt([
    '$ pnpm dev',
    'vite v5.2.0 ready',
    'Failed to load url /src/App.tsx',
    'Error: ENOENT: no such file or directory, open "./src/App.tsx"',
    '之前尝试修改 vite.config.ts，但没有解决。'
  ].join('\n'), {
    target: 'deepseek',
    maxEvidence: 10
  });

  assert.match(prompt, /DeepSeek/);
  assert.match(prompt, /## 已识别命令/);
  assert.match(prompt, /pnpm dev/);
  assert.match(prompt, /## 关键报错/);
  assert.match(prompt, /ENOENT/);
  assert.match(prompt, /## 请你继续做的事/);
});

test('beginner mode adds beginner guidance', () => {
  const prompt = generateHandoffPrompt('Error: Cannot find module react', {
    mode: 'beginner'
  });

  assert.match(prompt, /初学者/);
});
