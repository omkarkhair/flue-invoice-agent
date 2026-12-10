# Flue Invoice Support Agent

A TypeScript/Flue demo for the edge-native AI webinar. It uses synthetic invoice tickets to show what belongs in an agent harness and which tasks can move out of the general-purpose LLM.

## Branches

- `main`: project overview.
- `checkpoint-0`: the minimal Flue agent template — a model, a prompt, and conversation history, **no tools**.
- `checkpoint-1`: adds **tools** (read-only invoice and payment lookups, a billing escalation) and **memory** (`usePersistentState`).
- `dev`: evolving agent, kept level with the newest checkpoint.

Each checkpoint branches from the previous one, so `git diff checkpoint-0 checkpoint-1` shows exactly one lesson.

## Run checkpoint 1

Requires Node.js 22.19+. The local agent calls `@cf/openai/gpt-oss-20b` through the Workers AI REST API, routed through AI Gateway. No Worker deployment is required.

In the [Workers AI dashboard](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), select **Use REST API**, create a scoped **Workers AI API Token** (not your Global API Key), and copy the account ID. If you don’t already have a `.env`, copy `.env.example` to `.env`. Set `CLOUDFLARE_ACCOUNT_ID` and put the token in `CLOUDFLARE_API_KEY`.

```sh
npm ci
npm run check
npm test
```

The agent handles two kinds of request. Each needs a few details from the customer, usually collected over several turns.

**Why is my bill higher?** Needs the billing month and the amount the customer saw.

```sh
npm run agent -- --id bill-01 --message "Why is my bill higher this month?"
npm run agent -- --id bill-01 --message "It was my November bill, \$85."
```

Expected: the agent asks for the month and amount, then lists invoices, reads November’s and October’s line items, and explains the $36 increase — two seats added on Nov 3, plus proration.

**I was charged twice.** Needs the amount, the charge date, and the card’s last 4 digits.

```sh
npm run agent -- --id dup-01 --message "I think I was charged twice."
npm run agent -- --id dup-01 --message "It was \$49 on October 18, card ending 4242."
```

Expected: the agent finds two successful $49 charges on Oct 18, calls `escalate_to_billing` once, and shares the ticket ID. Ask about the Sep 18 and Sep 20 charges instead and it explains that a declined charge followed by a retry is not a duplicate.

Watch the tool calls in the output: a single answer often takes 4–6 model rounds (list, look up, compare), and each round re-sends the whole conversation. That’s the token bill later checkpoints cut.

## What this checkpoint adds

**Tools.** Three read-only lookups — `list_invoices`, `lookup_invoice`, `list_payments` — fixed to one synthetic account (`demo-customer`). The model can filter, but application code chooses the account, and each input schema rejects anything else. `src/invoices.ts` holds the data as plain literals: six months of invoices and ten payments, with a real duplicate, a declined-then-retried charge, a refund, and a bill that went up.

**Memory.** Flue already keeps the conversation history durably. `usePersistentState` adds memory your code can read and act on:

- `details` — what the customer told us (request type, month, amount, date, card last 4), saved through the `remember` tool.
- `billingTicket` — the escalation guard: `escalate_to_billing` returns the existing ticket ID instead of filing a second one.

Both survive turns and restarts for the life of the conversation.

**One gotcha.** The remembered details are deliberately *not* interpolated into the prompt. Flue re-renders the agent before every model call; if the instructions change mid-turn, it inserts a `System instructions updated` signal, and a small model treats that as a new message and drops its task. Instead `remember` returns everything known so far as its tool result.

**Still prompt-only.** Which details each request type needs, asking before investigating, and calling `remember` at all are instructions, not code — and the model doesn’t always follow them. Later checkpoints move those decisions out of the big model.

## Test locally

All of these run the agent in plain Node, calling Workers AI over the REST API.

**One message from the CLI.** `flue run` sends one message, prints the reply, and exits:

```sh
npm run agent -- --message "I think I was charged twice."
```

(Always put `--` after `npm run agent` so the flags reach Flue.)

**Multi-turn conversation.** Pass the same `--id` to continue a conversation. History and memory persist between runs in `node_modules/.cache/flue/run.db`; use a fresh `--id` to start over.

**Browser chat.** Start the dev server and open the static test page served by `app.ts`:

```sh
npm run dev
# → http://localhost:5173  (chat page, conversation id in the header)
```

**Headless HTTP.** With the dev server running, talk to the same agent routes the page uses:

```sh
curl -X POST 'http://localhost:5173/agents/invoice-support/dup-01' \
  -H 'Content-Type: application/json' \
  -d '{"kind": "user", "body": "I think I was charged twice."}'
# → 202 { "streamUrl": "...", "submissionId": "..." }

curl 'http://localhost:5173/agents/invoice-support/dup-01'   # read the conversation
```

**Smoke test.** `npm run eval` runs the five tickets in `eval/tickets.json` — two bill questions, two duplicate-charge claims (one real, one a retry), one off-topic — printing each question, response, and tokens spent (all model rounds included). `npm test` covers the data and the tools’ input validation without calling a model.

## AI Gateway

Every model call already routes through your account's AI Gateway: `src/models/via-ai-gateway.ts` re-registers the Workers AI provider with a `cf-aig-gateway-id` header, and the endpoint logs each turn. Open **AI Gateway → Logs** in the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/ai/ai-gateway/logs) and you'll see each model round as its own request, with tokens, cost, and latency.

The `default` gateway is created automatically on your first request. To keep webinar traffic separate, create a named gateway in the dashboard and set `CLOUDFLARE_GATEWAY_ID` in `.env`.

This is a local demo, not a production billing integration: synthetic data, no MCP connections, no shell tool, and no public HTTP endpoint. To use Anthropic instead of Workers AI, set `AGENT_MODEL=anthropic/claude-haiku-4-5` and `ANTHROPIC_API_KEY` in `.env`.
