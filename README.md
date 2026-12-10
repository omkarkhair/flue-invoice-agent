# Flue Invoice Support Agent

A TypeScript/Flue demo for the edge-native AI webinar. It uses synthetic invoice tickets to show what belongs in an agent harness and which tasks can move out of the general-purpose LLM.

## Branches

- `main`: project overview.
- `checkpoint-0`: the minimal Flue agent template — a model, a prompt, and conversation memory, **no tools**.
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

Expected behavior: the agent is polite and on-topic, and it remembers `INV-1042` from the earlier turn — but with no tools and no guardrails it may improvise or claim things it cannot know. That's the point of this checkpoint: an entire agent in eight lines, showing what you get from the harness alone and what's missing. `checkpoint-1` adds the first missing piece.

## Test locally

All of these run the agent in plain Node, calling Workers AI over the REST API.

**One message from the CLI.** `flue run` sends one message, prints the reply, and exits:

```sh
npm run agent -- --message "I think I was charged twice. Can you check?"
```

(Always put `--` after `npm run agent` so the flags reach Flue.)

**Multi-turn conversation.** Pass the same `--id` to continue a conversation. History persists between runs in `node_modules/.cache/flue/run.db`; use a fresh `--id` to start over:

```sh
npm run agent -- --id dup-01 --message "I think I was charged twice. Can you check?"
npm run agent -- --id dup-01 --message "The invoice ID is INV-1042."
```

**Browser chat.** Start the dev server and open the static test page served by `app.ts`:

```sh
npm run dev
# → http://localhost:5173  (chat page, conversation id in the header)
```

**Headless HTTP.** With the dev server running, talk to the same agent routes the page uses:

```sh
curl -X POST 'http://localhost:5173/agents/invoice-support/dup-01' \
  -H 'Content-Type: application/json' \
  -d '{"kind": "user", "body": "I think I was charged twice. Can you check?"}'
# → 202 { "streamUrl": "...", "submissionId": "..." }

curl 'http://localhost:5173/agents/invoice-support/dup-01'   # read the conversation
```

**Smoke test.** `npm run eval` runs the five tickets in `eval/tickets.json` through the agent, printing each question, response, and tokens spent.

## AI Gateway

Every model call already routes through your account's AI Gateway: `src/models/via-ai-gateway.ts` re-registers the Workers AI provider with a `cf-aig-gateway-id` header, and the endpoint logs each turn. Open **AI Gateway → Logs** in the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/ai/ai-gateway/logs) and you'll see this conversation's requests with tokens, cost, and latency.

The `default` gateway is created automatically on your first request. To keep webinar traffic separate, create a named gateway in the dashboard and set `CLOUDFLARE_GATEWAY_ID` in `.env`.

Flue surfaces the per-turn gateway log ID on the Workers binding path; for local REST runs, correlate by time in the dashboard.

To use Anthropic instead, set `AGENT_MODEL=anthropic/claude-haiku-4-5` and `ANTHROPIC_API_KEY` in `.env`. Flue stores local conversation history in `node_modules/.cache/flue/run.db` by default; use a fresh `--id` for a new conversation.

This is a local demo, not a production billing integration. There is no tool, MCP connection, shell access, or public HTTP endpoint in this checkpoint.
