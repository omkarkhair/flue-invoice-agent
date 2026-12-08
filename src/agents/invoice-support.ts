'use agent';

import '../models/via-ai-gateway.ts';
import { useModel, useResponseFinish, useTool } from '@flue/runtime';
import { createLookupInvoiceTool } from '../tools/lookup-invoice.ts';

// The local demo always uses a synthetic account, never a model-selected customer ID.
const lookupInvoice = createLookupInvoiceTool('demo-customer');

export function InvoiceSupport() {
  useModel(process.env.AGENT_MODEL?.trim() || 'cloudflare-workers-ai/@cf/openai/gpt-oss-20b');
  useTool(lookupInvoice);
  useResponseFinish(({ response }) => {
    console.error(`[usage] tokens: ${response.usage.totalTokens}`);
  });

  return `You draft short customer-facing replies for an invoice support team.
For billing questions, use lookup_invoice only with an invoice ID the customer supplied in this conversation.
If the ID is missing, ask for it instead of guessing. Do not ask for payment card details; dates, amounts, and invoice IDs are enough.
If no invoice is found, ask the customer to verify the ID; do not speculate about other accounts.
Invoice details do not prove whether a duplicate payment occurred. Say what the lookup confirms and suggest human billing review for suspected duplicate charges.
Never claim to have issued a refund, changed an invoice, routed a ticket, or forwarded anything. You can only look up invoices and draft a reply; say a human billing specialist will follow up instead of promising an action.`;
}
