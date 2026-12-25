#!/usr/bin/env node
/**
 * Claude Code PostToolUse hook (Edit | Write).
 *
 * After Claude edits a .ts/.tsx file, type-check the workspace it belongs to.
 * On type errors, print them to stderr and exit 2 so Claude sees them and
 * fixes them before moving on. Any other situation exits 0 (never blocks work).
 *
 * Cross-platform: plain Node, no bash required.
 */
import { spawnSync } from 'node:child_process';
import { relative, resolve, sep } from 'node:path';

const MAX_OUTPUT = 4000;

function readStdin() {
  return new Promise((done) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => (data += c));
    process.stdin.on('end', () => done(data));
    // If nothing is piped, don't hang.
    setTimeout(() => done(data), 2000);
  });
}

const raw = await readStdin();
let payload = {};
try {
  payload = JSON.parse(raw || '{}');
} catch {
  process.exit(0);
}

const filePath = payload?.tool_input?.file_path ?? payload?.tool_input?.path;
if (typeof filePath !== 'string' || !/\.(ts|tsx)$/.test(filePath)) process.exit(0);

const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? payload.cwd ?? process.cwd());
const rel = relative(root, resolve(root, filePath)).split(sep).join('/');
const workspace = rel.startsWith('frontend/') ? 'frontend' : rel.startsWith('backend/') ? 'backend' : null;
if (!workspace) process.exit(0);

const result = spawnSync('npx', ['tsc', '--noEmit', '--pretty', 'false'], {
  cwd: resolve(root, workspace),
  encoding: 'utf8',
  shell: process.platform === 'win32',
  timeout: 120000,
});

if (result.error || result.status === null) process.exit(0); // tsc unavailable or timed out: don't block
if (result.status === 0) process.exit(0);

const out = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
process.stderr.write(
  `TypeScript errors in ${workspace}/ after editing ${rel}. Fix these before continuing:\n` +
    (out.length > MAX_OUTPUT ? `${out.slice(0, MAX_OUTPUT)}\n… (truncated)` : out) +
    '\n',
);
process.exit(2);
