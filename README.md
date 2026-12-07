# Flue Invoice Support Agent

A TypeScript/Flue demo for the edge-native AI webinar. It uses synthetic invoice tickets to show what belongs in an agent harness and which tasks can move out of the general-purpose LLM.

## Branches

- `main`: project overview.
- `dev`: evolving Flue agent at `src/agents/invoice-support.ts`.
- `checkpoint-0`: first hands-on snapshot. See that branch’s README for run instructions.

Start each milestone on a checkpoint branch from `dev`. When it’s verified, merge it back into `dev` and leave the checkpoint branch as a demo snapshot.

## Run locally on `dev`

The agent runs in Node.js and calls `@cf/openai/gpt-oss-20b` through the Workers AI REST API. No Worker deployment or AI Gateway is required.

1. In the [Workers AI dashboard](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), select **Use REST API**, create a **Workers AI API Token**, and copy the account ID. Use a scoped token, not your Global API Key.
2. If you don’t already have a `.env`, copy `.env.example` to `.env`. Set `CLOUDFLARE_ACCOUNT_ID` and put the API token in `CLOUDFLARE_API_KEY`. `.env` is ignored by Git.
3. Run:

   ```sh
   npm ci
   npm run agent -- --message "Hello, I need help with an invoice."
   ```

To use Anthropic instead, set `AGENT_MODEL=anthropic/claude-haiku-4-5` and `ANTHROPIC_API_KEY` in `.env`.
