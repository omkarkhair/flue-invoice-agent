# Flue Invoice Support Agent

A TypeScript/Flue demo for the edge-native AI webinar. It uses synthetic invoice tickets to show what belongs in an agent harness and which tasks can move out of the general-purpose LLM.

## Branches

- `main`: project overview.
- `checkpoint-0`: the minimal Flue agent template — a model, a prompt, and conversation history, **no tools**.
- `checkpoint-1`: adds **tools** (read-only invoice and payment lookups, a billing escalation) and **memory** (`usePersistentState`).
- `checkpoint-2`: moves the lookups into two **subagents**, each with its own fresh context.
- `dev`: evolving agent, kept level with the newest checkpoint.

Each checkpoint branches from the previous one, so `git diff checkpoint-1 checkpoint-2` shows exactly one lesson.

## Run checkpoint 2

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

Expected: the agent asks for the month and amount, hands the lookup to the `invoice_explainer` subagent, and explains the $36 increase — two seats added on Nov 3, plus proration.

**I was charged twice.** Needs the amount, the charge date, and the card’s last 4 digits.

```sh
npm run agent -- --id dup-01 --message "I think I was charged twice."
npm run agent -- --id dup-01 --message "It was \$49 on October 18, card ending 4242."
```

Expected: the `payment_investigator` subagent finds two successful $49 charges on Oct 18, the agent calls `escalate_to_billing` once and shares the ticket ID. Ask about the Sep 18 and Sep 20 charges instead and it explains that a declined charge followed by a retry is not a duplicate.

## What this checkpoint adds

**Subagents.** In checkpoint 1, one model did everything: every invoice list and payment search landed in the conversation, and every later round re-sent all of it. Now the parent keeps the conversation, the memory, and the escalation, and delegates the lookups with Flue’s built-in `task` tool:

- `invoice_explainer` (`src/subagents/invoice-explainer.ts`) — `list_invoices` + `lookup_invoice`; returns both months’ line items and the difference.
- `payment_investigator` (`src/subagents/payment-investigator.ts`) — `list_payments`; returns a verdict (duplicate, not a duplicate, not found) with the supporting payments.

Each subagent starts from a fresh context with only its own instructions and tools, and only its short final answer comes back to the parent. It sees none of the parent’s conversation or memory, so the parent must put every detail in the task prompt. Side effects stay in the parent, where the escalation guard lives.

**Counting subagent tokens.** `useResponseFinish` only reports the parent’s own model calls — it would hide everything the subagents spend. So this checkpoint meters with Flue’s runtime `observe()` instead: one `[usage]` line per model call, parent and subagent alike, which `npm run eval` adds up.

**Results** (gpt-oss-20b, `npm run eval`, same five tickets, all answered correctly):

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| checkpoint 1 — one agent, all tools | 36,836 | 37,149 | |
| checkpoint 2 — subagents | 17,296 | 17,215 | 13,828 |

Roughly half the tokens. Part of that is context isolation; part is that each specialist gets a short, focused prompt and only the tools it needs. Runs vary — the model decides how many tool rounds to take — so compare several.

**Still prompt-only.** The parent model still decides the request type, when it has enough details, and which subagent to call. Checkpoint 3 moves those decisions to Clef and Clairic.

## What checkpoint 1 added

**Tools.** Three read-only lookups — `list_invoices`, `lookup_invoice`, `list_payments` (now mounted by the subagents) — fixed to one synthetic account (`demo-customer`). The model can filter, but application code chooses the account, and each input schema rejects anything else. `src/invoices.ts` holds the data as plain literals: six months of invoices and ten payments, with a real duplicate, a declined-then-retried charge, a refund, and a bill that went up.

**Memory.** Flue already keeps the conversation history durably. `usePersistentState` adds memory your code can read and act on:

- `details` — what the customer told us (request type, month, amount, date, card last 4), saved through the `remember` tool.
- `billingTicket` — the escalation guard: `escalate_to_billing` returns the existing ticket ID instead of filing a second one.

Both survive turns and restarts for the life of the conversation.

**One gotcha.** The remembered details are deliberately *not* interpolated into the prompt. Flue re-renders the agent before every model call; if the instructions change mid-turn, it inserts a `System instructions updated` signal, and a small model treats that as a new message and drops its task. Instead `remember` returns everything known so far as its tool result.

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
