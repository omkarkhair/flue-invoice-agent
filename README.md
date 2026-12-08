# Flue Invoice Support Agent

A TypeScript/Flue demo for the edge-native AI webinar. It uses synthetic invoice tickets to show what belongs in an agent harness and which tasks can move out of the general-purpose LLM.

## Branches

- `main`: project overview.
- `checkpoint-0`: a Flue agent on Workers AI with conversation memory, but **no tools**.
- `checkpoint-1`: the same agent plus one read-only `lookup_invoice` tool. See that branch’s README for the before/after demo.
- `dev`: evolving agent, kept level with the newest checkpoint.

Each checkpoint branches from the previous one, so `git diff checkpoint-0 checkpoint-1` shows exactly one lesson. Never rebase or advance a finished checkpoint branch.

## Run checkpoint 0

Requires Node.js 22.19+. The local agent calls `@cf/openai/gpt-oss-20b` through the Workers AI REST API. No Worker deployment or AI Gateway is required.

In the [Workers AI dashboard](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), select **Use REST API**, create a scoped **Workers AI API Token** (not your Global API Key), and copy the account ID. If you don’t already have a `.env`, copy `.env.example` to `.env`. Set `CLOUDFLARE_ACCOUNT_ID` and put the token in `CLOUDFLARE_API_KEY`.

```sh
npm ci
npm run check
npm run agent -- --id dup-01 --message "I think I was charged twice. Can you check?"
npm run agent -- --id dup-01 --message "The invoice ID is INV-1042."
```

Expected behavior: in the first turn the agent asks for details instead of guessing. In the second it remembers `INV-1042` from the earlier turn, but it cannot verify the invoice, so it says so and suggests human billing review. Any invoice status, amount, or date it states out of nowhere is a hallucination.

To use Anthropic instead, set `AGENT_MODEL=anthropic/claude-haiku-4-5` and `ANTHROPIC_API_KEY` in `.env`. Flue stores local conversation history in `node_modules/.cache/flue/run.db` by default; use a fresh `--id` for a new conversation.

This is a local demo, not a production billing integration. There is no tool, MCP connection, shell access, or public HTTP endpoint in this checkpoint.
