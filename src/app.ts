import { createAgentRouter } from '@flue/runtime/routing';
import { Hono } from 'hono';
import { InvoiceSupport } from './agents/invoice-support.ts';
import tickets from '../eval/tickets.json?raw';
import chatPage from './chat.html?raw';

// The Worker's HTTP surface: the static test chat at "/" and the agent's
// routes under /agents/invoice-support.
const app = new Hono();

// The eval tickets plus one PDF request, offered as one-click prompts.
const prompts = JSON.parse(tickets);
prompts.tickets.push({
  id: 'invoice-pdf',
  messages: ['I need a PDF of my November invoice for my expense report.', 'Please address it to Acme Ltd.'],
});

app.get('/', (c) => c.html(chatPage));
app.get('/api/ping', (c) => c.text('pong'));
app.get('/api/tickets', (c) => c.json(prompts));
app.route('/agents/invoice-support', createAgentRouter(InvoiceSupport));

export default app;
