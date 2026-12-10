#!/usr/bin/env node
// Webinar helper: replace the code in this folder with a checkpoint's code.
//
//   node scripts/checkpoint.mjs 2
//
// Writes checkpoint-2's files into the working tree, deletes files that
// checkpoint doesn't have, and runs `npm install` when dependencies changed.
// It only *reads* from git: no commits, no staging, no branch switches — what
// you commit is up to you. Untracked files such as .env and node_modules are
// left alone, and this script never deletes itself.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SELF = 'scripts/checkpoint.mjs';
const read = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const lines = (text) => text.split('\n').filter(Boolean);
const fail = (message) => {
  console.error(`✗ ${message}`);
  process.exit(1);
};

const [step] = process.argv.slice(2);
if (!/^\d+$/.test(step ?? '')) fail('Usage: node scripts/checkpoint.mjs <number>');

const root = read('rev-parse', '--show-toplevel');
const checkpoints = lines(read('for-each-ref', '--format=%(refname:short)', 'refs/heads/checkpoint-*'));
const source = `checkpoint-${step}`;
if (!checkpoints.includes(source)) fail(`No branch ${source}. Available: ${checkpoints.join(', ')}`);

const filesIn = (ref) => lines(read('ls-tree', '-r', '--name-only', ref));
const target = new Set(filesIn(source));
const known = new Set(checkpoints.flatMap(filesIn)); // every file any checkpoint has
const contents = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file)) : null);
const before = new Map([...known].map((file) => [file, contents(file)]));

// Delete files that belong to other checkpoints but not this one.
for (const file of known) {
  if (target.has(file) || file === SELF || before.get(file) === null) continue;
  rmSync(join(root, file));
  for (let dir = dirname(join(root, file)); dir !== root && readdirSync(dir).length === 0; dir = dirname(dir)) {
    rmdirSync(dir);
  }
}

// Write this checkpoint's files (overwriting what's there).
const archive = execFileSync('git', ['archive', '--format=tar', source], { maxBuffer: 1 << 28 });
execFileSync('tar', ['-x', '-C', root], { input: archive });

const summary = { added: [], changed: [], deleted: [] };
for (const file of known) {
  const was = before.get(file);
  const now = contents(file);
  if (was === null && now !== null) summary.added.push(file);
  else if (was !== null && now === null) summary.deleted.push(file);
  else if (was !== null && now !== null && !was.equals(now)) summary.changed.push(file);
}

console.log(`✓ Code is now at ${source}: ${read('log', '-1', '--format=%s', source)}`);
for (const [kind, files] of Object.entries(summary)) {
  for (const file of files) console.log(`  ${kind.padEnd(7)} ${file}`);
}
if (!summary.added.length && !summary.changed.length && !summary.deleted.length) console.log('  (no changes)');

if (['package.json', 'package-lock.json'].some((file) => summary.changed.includes(file) || summary.added.includes(file))) {
  console.log('\nDependencies changed, running npm install…');
  execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit' });
  console.log('Restart `npm run dev` if it is running.');
}
