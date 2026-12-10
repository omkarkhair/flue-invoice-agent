# Flue Invoice Support Agent

A TypeScript/Flue demo for the edge-native AI webinar. It uses synthetic invoice tickets to show what belongs in an agent harness and which tasks can move out of the general-purpose LLM.

## Branches

- `main`: project overview.
- `checkpoint-0`: the minimal Flue agent template — a model, a prompt, and conversation memory, **no tools**.
- `checkpoint-1`: the same agent plus one read-only `lookup_invoice` tool. See that branch’s README for the before/after demo.
- `dev`: evolving agent, kept level with the newest checkpoint.

Each checkpoint branches from the previous one, so `git diff checkpoint-0 checkpoint-1` shows exactly one lesson: the tool. Never rebase or advance a finished checkpoint branch.

## Run checkpoint 1

Requires Node.js 22.19+. The local agent calls `@cf/openai/gpt-oss-20b` through the Workers AI REST API, routed through AI Gateway. No Worker deployment is required.

In the [Workers AI dashboard](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), select **Use REST API**, create a scoped **Workers AI API Token** (not your Global API Key), and copy the account ID. If you don’t already have a `.env`, copy `.env.example` to `.env`. Set `CLOUDFLARE_ACCOUNT_ID` and put the token in `CLOUDFLARE_API_KEY`.

```sh
npm ci
npm run check
npm test
```

Then run the same two-turn conversation as checkpoint 0:

```sh
npm run agent -- --id dup-01 --message "I think I was charged twice. Can you check?"
npm run agent -- --id dup-01 --message "The invoice ID is INV-1042."
```

Expected behavior: in the first turn the agent asks for the invoice ID. In the second it calls `lookup_invoice` and reports that the synthetic $49.00 invoice is paid, without claiming to have verified a duplicate payment. Compare that with checkpoint 0, whose bare template claims to "pull up the details" but cannot — that improv is the setup for this checkpoint.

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

**Smoke test.** `npm run eval` runs the five tickets in `eval/tickets.json` through the agent, printing each question, response, and tokens spent. `npm test` covers the tool's input validation and account scoping without calling a model.

## AI Gateway

Every model call already routes through your account's AI Gateway: `src/models/via-ai-gateway.ts` re-registers the Workers AI provider with a `cf-aig-gateway-id` header, and the endpoint logs each turn. Open **AI Gateway → Logs** in the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/ai/ai-gateway/logs) and you'll see this conversation's requests with tokens, cost, and latency.

The `default` gateway is created automatically on your first request. To keep webinar traffic separate, create a named gateway in the dashboard and set `CLOUDFLARE_GATEWAY_ID` in `.env`.

Flue surfaces the per-turn gateway log ID on the Workers binding path; for local REST runs, correlate by time in the dashboard.

## What the tool changes

`lookup_invoice` is read-only and fixed to one synthetic account (`demo-customer`). The model can supply an invoice ID, but application code chooses the account; the model cannot look at another customer. The input schema only accepts `invoiceId` in `INV-####` form. Tests cover fixture scope and tool input validation; they don’t call a model.

One rule is still prompt-only in this checkpoint: “ask for the ID before looking it up” is enforced by the instruction, not by application code. Watch for that in the live demo — and expect later checkpoints to move the gate into code.

This is a local demo, not a production billing integration. It uses synthetic invoice data, no MCP connections, no shell tool, and no public HTTP endpoint. Flue stores local conversation history in `node_modules/.cache/flue/run.db` by default; use a fresh `--id` for a new conversation. To use Anthropic instead of Workers AI, set `AGENT_MODEL=anthropic/claude-haiku-4-5` and `ANTHROPIC_API_KEY` in `.env`.
