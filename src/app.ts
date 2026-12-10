import { createAgentRouter } from '@flue/runtime/routing';
import { Hono } from 'hono';
import { InvoiceSupport } from './agents/invoice-support.ts';
import chatPage from './chat.html?raw';

// Node-target dev server: `npm run dev` (vite dev). Serves the static test
// chat at "/" and mounts the agent at its HTTP surface. This checkpoint is
// intentionally NOT deployable to Cloudflare — no wrangler config, no
// Workers AI binding; the cloudflare-deploy branch adds that.
const app = new Hono();

app.get('/', (c) => c.html(chatPage));
app.get('/api/ping', (c) => c.text('pong'));
app.route('/agents/invoice-support', createAgentRouter(InvoiceSupport));

export default app;
