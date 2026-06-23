import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeInput, sanitizeSecrets } from '../src/analyzer.js';

test('sanitizes common secret shapes', () => {
  const input = [
    'OPENAI_API_KEY=sk-abcdefghijklmnopqrstuvwxyz123456',
    'Authorization: Bearer abcdefghijklmnopqrstuvwxyz',
    'password: hunter2'
  ].join('\n');

  const output = sanitizeSecrets(input);

  assert.doesNotMatch(output, /abcdefghijklmnopqrstuvwxyz123456/);
  assert.doesNotMatch(output, /hunter2/);
  assert.match(output, /\[REDACTED\]/);
});

test('extracts commands, errors, paths, attempts, and versions', () => {
  const input = [
    'PS D:\\app> npm run dev',
    'Node.js v20.11.1',
    '我已经删除 node_modules 并重装依赖，还是失败。',
    'Error: Cannot find module "./src/main.ts"',
    'at loadConfig (D:\\app\\vite.config.ts:12:3)'
  ].join('\n');

  const analysis = analyzeInput(input, { target: 'codex' });

  assert.equal(analysis.target, 'codex');
  assert.ok(analysis.facts.commands.some((item) => item.includes('npm run dev')));
  assert.ok(analysis.facts.errors.some((item) => item.includes('Cannot find module')));
  assert.ok(analysis.facts.paths.some((item) => item.includes('vite.config.ts')));
  assert.ok(analysis.facts.attempts.some((item) => item.includes('重装依赖')));
  assert.ok(analysis.facts.versions.some((item) => item.includes('Node.js v20.11.1')));
});

test('deduplicates repeated noisy lines', () => {
  const input = Array.from({ length: 20 }, () => 'Error: ECONNREFUSED 127.0.0.1:3000').join('\n');
  const analysis = analyzeInput(input);

  assert.equal(analysis.facts.errors.length, 1);
  assert.ok(analysis.inputStats.keptLines < 5);
});

test('does not treat npm script output as typed commands', () => {
  const input = [
    'PS D:\\app> npm run dev',
    '',
    '> demo-app@0.0.0 dev',
    '> vite',
    '',
    'Error: Cannot find module "./src/main.ts"'
  ].join('\n');

  const analysis = analyzeInput(input);

  assert.deepEqual(analysis.facts.commands, ['npm run dev']);
});
