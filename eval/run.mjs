// npm run eval — run the five demo tickets in eval/tickets.json through the
// agent on this branch, one fresh conversation each. Prints the question, the
// response, and the tokens spent (per-response usage the agent logs via its
// useResponseFinish hook). No grading — eyeball the transcripts live.

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const FLUE = `${ROOT}node_modules/.bin/flue`;
const { tickets } = JSON.parse(readFileSync(new URL('./tickets.json', import.meta.url), 'utf8'));

function runTurn(conversationId, message) {
  return new Promise((resolve, reject) => {
    const child = spawn(FLUE, ['run', 'src/agents/invoice-support.ts', '--id', conversationId, '--message', message, '--json'], { cwd: ROOT });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`flue run exited ${code}`));
        return;
      }
      try {
        const reply = JSON.parse(stdout.trim().split('\n').pop()).message;
        const tokens = [...stderr.matchAll(/\[usage\] tokens: (\d+)/g)].reduce((sum, m) => sum + Number(m[1]), 0);
        resolve({ reply, tokens });
      } catch {
        reject(new Error(`unparseable flue output: ${stdout.slice(0, 200)}`));
      }
    });
  });
}

let total = 0;
for (const ticket of tickets) {
  const conversationId = `eval-${ticket.id}-${Date.now().toString(36)}`;
  console.log(`── ${ticket.id} ${'─'.repeat(Math.max(0, 46 - ticket.id.length))}`);
  let ticketTokens = 0;
  try {
    for (const message of ticket.messages) {
      const { reply, tokens } = await runTurn(conversationId, message);
      ticketTokens += tokens;
      console.log(`Q: ${message}`);
      console.log(`A: ${reply}\n`);
    }
  } catch (err) {
    console.log(`   (run failed: ${err.message})\n`);
    continue;
  }
  total += ticketTokens;
  console.log(`   tokens: ${ticketTokens}\n`);
}

console.log(`Total tokens across ${tickets.length} tickets: ${total}`);
