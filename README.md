# Flue Invoice Support Agent

A TypeScript/Flue demo for the edge-native AI webinar. It uses synthetic invoice tickets to show what belongs in an agent harness and which tasks can move out of the general-purpose LLM.

## Branches

- `main`: project overview.
- `checkpoint-0`: the minimal Flue agent template — a model, a prompt, and conversation history, **no tools**.
- `checkpoint-1`: adds **tools** (read-only invoice and payment lookups, a billing escalation) and **memory** (`usePersistentState`).
- `checkpoint-2`: moves the lookups into two **subagents**, each with its own fresh context.
- `checkpoint-3`: **Clef and Clairic** take over the routing, extraction, and decisions; code does the lookups; the LLM only writes the reply.
- `dev`: evolving agent, kept level with the newest checkpoint.

Each checkpoint branches from the previous one, so `git diff checkpoint-2 checkpoint-3` shows exactly one lesson.

## Run checkpoint 3

Requires Node.js 22.19+. The local agent calls `@cf/openai/gpt-oss-20b`, `@cf/cloudflare/clef`, and `@cf/cloudflare/clairic` through the Workers AI REST API, routed through AI Gateway. No Worker deployment is required.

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

Expected: the agent asks for the month and amount, then explains the $36 increase — two seats added on Nov 3, plus proration.

**I was charged twice.** Needs the amount, the charge date, and the card’s last 4 digits.

```sh
npm run agent -- --id dup-01 --message "I think I was charged twice."
npm run agent -- --id dup-01 --message "It was \$49 on October 18, card ending 4242."
```

Expected: the agent confirms the duplicate $49 charge on Oct 18 and shares a billing ticket ID. Ask about the Sep 18 and Sep 20 charges instead and it explains that a declined charge followed by a retry is not a duplicate.

Watch the `[usage]` lines: Clef and Clairic log their own, and the main model makes one call per message.

## What this checkpoint adds

In checkpoints 1 and 2 the LLM decided everything: what kind of request it was, whether it had enough details, which lookups to run, and whether to escalate. Each decision cost model rounds. Now those decisions run in `useAgentStart`, before the main model reads the message (`src/agents/invoice-support.ts`):

1. **Clef classifies** the request — `invoice_question`, `duplicate_charge`, or `other` — with a probability for each.
2. **Clairic extracts** the details from the message — billing month, amount, charge date, card last 4 — with confidence scores. Code keeps the ones Clairic is sure of and merges them into memory.
3. **Code checks** what’s still missing. If anything is, the model is told to ask for exactly that.
4. **Code investigates** once everything is there. The details are exact, so no model needs to plan the lookup: code fetches that month’s and the previous month’s invoices, or the card’s payments around the charge date.
5. **Clef decides the duplicate verdict** from those payments: duplicate, failed-then-retried, refunded, or not found.
6. **Code escalates** on a duplicate — the hand-off is a code decision now, guarded by `billingTicket` so it happens once.

The outcome reaches the model as a **case brief**: a signal appended to the conversation with what to say and the facts to say it with. The main model has a short static prompt, no tools, and no subagents — it writes one reply. `src/system-one.ts` holds the three Clef/Clairic calls.

**Two things learned building it.**

- *Tell the model through a signal, not the prompt.* The model’s first call in a turn uses the render from before `useAgentStart` ran, so instructions computed from fresh state arrive a turn late. Flue’s documented intake pattern is to announce what was loaded with a signal (`ctx.append`), which the model reads in the same turn.
- *Read the confidence scores.* Clairic’s `date` type always guesses a date, so “Card ending 4242” would get one. Asking for `null` when no date is mentioned fixes charge dates; billing months use a `text` field (“November”) that code turns into `2026-11`.

**Results** (gpt-oss-20b, `npm run eval`, same five tickets, all answered correctly; checkpoint 3 includes Clef and Clairic tokens):

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| checkpoint 1 — one agent, all tools | 36,836 | 37,149 | |
| checkpoint 2 — subagents | 17,296 | 17,215 | 13,828 |
| checkpoint 3 — Clef, Clairic, code | 10,922 | 10,977 | 11,172 |

About 70% fewer tokens than checkpoint 1 — and steady from run to run, because code now decides the steps instead of the model. Roughly half of checkpoint 3’s tokens are Clef and Clairic, which bill input tokens only.

A first version kept checkpoint 2’s subagents and put Clef and Clairic in front of them. Routing became deterministic, but tokens didn’t drop: the subagents’ tool loops were the expensive part, and Clef and Clairic weren’t replacing them.

## Earlier checkpoints

**Checkpoint 2 — subagents.** The parent delegated lookups to `invoice_explainer` and `payment_investigator` through Flue’s `task` tool; each ran in a fresh context and returned only a short answer. Lesson kept here: `useResponseFinish` doesn’t include subagent tokens, so token metering uses the runtime `observe()` — one `[usage]` line per model call.

**Checkpoint 1 — tools and memory.** `src/invoices.ts` holds the synthetic data as plain literals: six months of invoices and ten payments, with a real duplicate, a declined-then-retried charge, a refund, and a bill that went up. `usePersistentState` holds the memory — the customer’s `details`, and `billingTicket` as the escalation guard. Both survive turns and restarts for the life of the conversation.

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

**Smoke test.** `npm run eval` runs the five tickets in `eval/tickets.json` — two bill questions, two duplicate-charge claims (one real, one a retry), one off-topic — printing each question, response, and tokens spent (every model call included, Clef and Clairic too). `npm test` covers the data and the month parsing without calling a model.

## AI Gateway

Every model call already routes through your account's AI Gateway: `src/models/via-ai-gateway.ts` re-registers the Workers AI provider with a `cf-aig-gateway-id` header, and `src/system-one.ts` sends the same header on its Clef and Clairic calls. Open **AI Gateway → Logs** in the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/ai/ai-gateway/logs) and you'll see each model round as its own request, with tokens, cost, and latency.

The `default` gateway is created automatically on your first request. To keep webinar traffic separate, create a named gateway in the dashboard and set `CLOUDFLARE_GATEWAY_ID` in `.env`.

This is a local demo, not a production billing integration: synthetic data, no MCP connections, no shell tool, and no public HTTP endpoint. To use Anthropic instead of Workers AI, set `AGENT_MODEL=anthropic/claude-haiku-4-5` and `ANTHROPIC_API_KEY` in `.env`.
