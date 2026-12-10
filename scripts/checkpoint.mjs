#!/usr/bin/env node
// Webinar helper: move this branch's code to a checkpoint, one step at a time.
//
//   node scripts/checkpoint.mjs 2           copy checkpoint-2 here and commit it
//   node scripts/checkpoint.mjs 2 --force   same, discarding uncommitted edits
//
// Copies the checkpoint's files over the working tree (including deletions),
// commits the result as "Checkpoint N" so `git diff HEAD~1` shows the step,
// and runs `npm install` when dependencies changed. Never switches branches;
// leaves untracked files such as .env and node_modules alone. This script
// excludes itself, since the checkpoint branches don't contain it.

import { execFileSync } from 'node:child_process';

const SELF = 'scripts/checkpoint.mjs';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const fail = (message) => {
  console.error(`✗ ${message}`);
  process.exit(1);
};

const [step] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const force = process.argv.includes('--force');
if (!/^\d+$/.test(step ?? '')) fail('Usage: node scripts/checkpoint.mjs <number> [--force]');

const source = `checkpoint-${step}`;
try {
  git('rev-parse', '--verify', '--quiet', `refs/heads/${source}`);
} catch {
  const available = git('for-each-ref', '--format=%(refname:short)', 'refs/heads/checkpoint-*');
  fail(`No branch ${source}. Available:\n${available}`);
}

if (git('status', '--porcelain', '--untracked-files=no') && !force) {
  fail('You have uncommitted changes. Commit them, or re-run with --force to discard them.');
}

const changed = (path) => git('diff', '--name-only', 'HEAD', source, '--', path) !== '';
const depsChanged = changed('package.json') || changed('package-lock.json');

// No-overlay restore: files that don't exist in the checkpoint are deleted.
git('restore', `--source=${source}`, '--staged', '--worktree', '--', '.', `:(exclude)${SELF}`);

if (!git('diff', '--cached', '--name-only')) {
  console.log(`Already at ${source}; nothing to change.`);
  process.exit(0);
}

git('commit', '--quiet', '-m', `Checkpoint ${step}`);
console.log(`✓ Now at ${source}: ${git('log', '-1', '--format=%s', source)}\n`);
console.log(git('diff', '--stat', 'HEAD~1', 'HEAD'));

if (depsChanged) {
  console.log('\nDependencies changed, running npm install…');
  execFileSync('npm', ['install', '--no-audit', '--no-fund'], { stdio: 'inherit' });
  console.log('Restart `npm run dev` if it is running.');
}

console.log(`\nShow the step:  git diff HEAD~1 -- src/`);
