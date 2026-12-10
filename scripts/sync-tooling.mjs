// npm run sync-tooling -- <source-ref> — copy eval/ and scripts/sync-tooling.mjs
// from the given branch (default: dev) onto every checkpoint branch, one
// commit per branch. Path-checkout keeps history clean and never conflicts.
// package.json script entries must be kept in sync by hand (they differ per
// branch, e.g. checkpoint-1 adds the test script).

import { execSync } from 'node:child_process';

const source = process.argv[2] ?? 'dev';
const branches = execSync("git for-each-ref --format='%(refname:short)' 'refs/heads/checkpoint-*'")
  .toString()
  .trim()
  .split('\n')
  .filter(Boolean);

if (branches.length === 0) {
  console.log('No checkpoint-* branches found.');
  process.exit(0);
}

const current = execSync('git rev-parse --abbrev-ref HEAD').toString().trim();
for (const branch of branches) {
  execSync(`git checkout ${branch} --quiet`);
  execSync(`git checkout ${source} -- eval/ scripts/sync-tooling.mjs`);
  const status = execSync('git status --porcelain').toString().trim();
  if (!status) {
    console.log(`${branch}: already in sync`);
    continue;
  }
  execSync('git add eval/ scripts/sync-tooling.mjs');
  execSync(`git commit -m "Sync eval tooling from ${source}" --quiet`);
  console.log(`${branch}: updated`);
}
execSync(`git checkout ${current} --quiet`);
console.log(`Done. Back on ${current}.`);
