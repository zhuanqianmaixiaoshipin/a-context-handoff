import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cliPath = fileURLToPath(new URL('../bin/context-handoff.js', import.meta.url));

function runCli(args, options = {}) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    encoding: 'utf8',
    ...options
  });
}

test('CLI writes a handoff prompt from an input file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'context-handoff-'));
  const inputPath = join(dir, 'debug-log.txt');
  const outputPath = join(dir, 'handoff.md');

  writeFileSync(inputPath, [
    'PS D:\\demo-app> npm run dev',
    'Node.js v20.11.1',
    'Error: Cannot find module "./src/main.ts"',
    'OPENAI_API_KEY=sk-abcdefghijklmnopqrstuvwxyz123456'
  ].join('\n'), 'utf8');

  const result = runCli(['--target', 'codex', '--out', outputPath, inputPath]);

  assert.equal(result.status, 0, result.stderr);
  const output = readFileSync(outputPath, 'utf8');
  assert.match(output, /Codex/);
  assert.match(output, /npm run dev/);
  assert.match(output, /Cannot find module/);
  assert.doesNotMatch(output, /abcdefghijklmnopqrstuvwxyz123456/);
});

test('CLI reads from stdin when no files are passed', () => {
  const result = runCli(['--target=deepseek'], {
    input: [
      '$ pnpm test',
      'Error: expected 200 but received 500'
    ].join('\n')
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /DeepSeek/);
  assert.match(result.stdout, /pnpm test/);
  assert.match(result.stdout, /expected 200/);
});

test('CLI prints version', () => {
  const result = runCli(['--version']);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^\d+\.\d+\.\d+\n$/);
});

test('CLI exits non-zero for unknown options', () => {
  const result = runCli(['--definitely-unknown']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown option/);
  assert.match(result.stderr, /Usage:/);
});

test('CLI exits non-zero when stdin is empty and no files are passed', () => {
  const result = runCli([], {
    input: ''
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No input found/);
});

test('CLI exits non-zero for invalid option values', () => {
  const targetResult = runCli(['--target', 'codxe'], {
    input: 'Error: failed to start'
  });
  const modeResult = runCli(['--mode', 'verbose'], {
    input: 'Error: failed to start'
  });

  assert.notEqual(targetResult.status, 0);
  assert.match(targetResult.stderr, /--target must be one of/);
  assert.notEqual(modeResult.status, 0);
  assert.match(modeResult.stderr, /--mode must be one of/);
});
