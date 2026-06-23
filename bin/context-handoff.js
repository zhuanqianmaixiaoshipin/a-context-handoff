#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'node:fs';
import { stdin, stdout, stderr, argv, exit } from 'node:process';
import { generateHandoffPrompt } from '../src/handoff.js';

const VALID_TARGETS = ['codex', 'claude', 'doubao', 'deepseek', 'generic'];
const VALID_MODES = ['compact', 'full', 'beginner'];

const helpText = `context-handoff

Turn long debugging chats, terminal errors, and server logs into a compact handoff prompt.

Usage:
  context-handoff [options] <file...>
  context-handoff [options] < old-conversation.txt

Options:
  --target <name>       Output style: codex, claude, doubao, deepseek, generic.
                        Default: generic
  --mode <name>         Detail level: compact, full, beginner. Default: full
  --max-evidence <n>    Maximum key evidence lines. Default: 30
  --out <file>          Write output to a file instead of stdout.
  --no-sanitize         Do not mask likely secrets.
  -h, --help            Show help.
  -v, --version         Show version.

Examples:
  context-handoff ./logs/error.log
  context-handoff --target codex ./debug-notes.txt
  context-handoff --target deepseek < old-conversation.txt
`;

function readPackageVersion() {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  return pkg.version;
}

function parseArgs(args) {
  const options = {
    target: 'generic',
    mode: 'full',
    maxEvidence: 30,
    sanitize: true,
    out: null,
    files: []
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];

    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--version' || arg === '-v') {
      options.version = true;
    } else if (arg === '--target') {
      options.target = requireValue(args, i, arg);
      i += 1;
    } else if (arg.startsWith('--target=')) {
      options.target = arg.slice('--target='.length);
    } else if (arg === '--mode') {
      options.mode = requireValue(args, i, arg);
      i += 1;
    } else if (arg.startsWith('--mode=')) {
      options.mode = arg.slice('--mode='.length);
    } else if (arg === '--max-evidence') {
      options.maxEvidence = Number.parseInt(requireValue(args, i, arg), 10);
      i += 1;
    } else if (arg.startsWith('--max-evidence=')) {
      options.maxEvidence = Number.parseInt(arg.slice('--max-evidence='.length), 10);
    } else if (arg === '--out') {
      options.out = requireValue(args, i, arg);
      i += 1;
    } else if (arg.startsWith('--out=')) {
      options.out = arg.slice('--out='.length);
    } else if (arg === '--no-sanitize') {
      options.sanitize = false;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      options.files.push(arg);
    }
  }

  if (!Number.isFinite(options.maxEvidence) || options.maxEvidence < 5) {
    throw new Error('--max-evidence must be a number greater than or equal to 5.');
  }
  if (!VALID_TARGETS.includes(String(options.target).toLowerCase())) {
    throw new Error(`--target must be one of: ${VALID_TARGETS.join(', ')}.`);
  }
  if (!VALID_MODES.includes(String(options.mode).toLowerCase())) {
    throw new Error(`--mode must be one of: ${VALID_MODES.join(', ')}.`);
  }

  return options;
}

function requireValue(args, index, optionName) {
  const value = args[index + 1];
  if (!value || value.startsWith('-')) {
    throw new Error(`${optionName} requires a value.`);
  }
  return value;
}

function readInput(files) {
  if (files.length > 0) {
    return files.map((file) => {
      const body = readFileSync(file, 'utf8');
      return `===== ${file} =====\n${body}`;
    }).join('\n\n');
  }

  if (!stdin.isTTY) {
    const pipedInput = readFileSync(0, 'utf8');
    if (pipedInput.trim()) {
      return pipedInput;
    }
  }

  throw new Error('No input found. Pass a file or pipe text through stdin.');
}

try {
  const options = parseArgs(argv.slice(2));

  if (options.help) {
    stdout.write(helpText);
    exit(0);
  }

  if (options.version) {
    stdout.write(`${readPackageVersion()}\n`);
    exit(0);
  }

  const input = readInput(options.files);
  const output = generateHandoffPrompt(input, options);

  if (options.out) {
    writeFileSync(options.out, output, 'utf8');
  } else {
    stdout.write(output);
    if (!output.endsWith('\n')) {
      stdout.write('\n');
    }
  }
} catch (error) {
  stderr.write(`context-handoff: ${error.message}\n\n`);
  stderr.write(helpText);
  exit(1);
}
