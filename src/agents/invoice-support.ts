'use agent';

import '../models/via-ai-gateway.ts';
import { useModel, usePersistentState, useResponseFinish, useTool } from '@flue/runtime';
import * as v from 'valibot';
import { createListInvoicesTool } from '../tools/list-invoices.ts';
import { createListPaymentsTool } from '../tools/list-payments.ts';
import { createLookupInvoiceTool } from '../tools/lookup-invoice.ts';

// The local demo always uses a synthetic account, never a model-selected customer ID.
const listInvoices = createListInvoicesTool('demo-customer');
const lookupInvoice = createLookupInvoiceTool('demo-customer');
const listPayments = createListPaymentsTool('demo-customer');

export function InvoiceSupport() {
  useModel(process.env.AGENT_MODEL?.trim() || 'cloudflare-workers-ai/@cf/openai/gpt-oss-20b');

  // Memory: durable for the life of the conversation, across turns and restarts.
  // Kept out of the prompt on purpose: a prompt that changes mid-turn makes Flue
  // insert a "System instructions updated" signal, which derails small models.
  const [, setDetails] = usePersistentState<Record<string, string>>('details', {});
  const [billingTicket, setBillingTicket] = usePersistentState<string | null>('billingTicket', null);

  useTool(listInvoices);
  useTool(lookupInvoice);
  useTool(listPayments);

  useTool({
    name: 'remember',
    description: 'Save a detail the customer gave you, so you never ask for it twice.',
    input: v.object({
      key: v.picklist(['request_type', 'billing_month', 'amount', 'charge_date', 'card_last4']),
      value: v.string(),
    }),
    run({ data }) {
      let known = {};
      setDetails((d) => (known = { ...d, [data.key]: data.value }));
      return { output: { saved: true, known } };
    },
  });

  useTool({
    name: 'escalate_to_billing',
    description: 'Open a billing ticket for a confirmed duplicate charge. Returns the ticket ID.',
    run() {
      const ticketId = billingTicket ?? `TKT-${Date.now().toString(36).toUpperCase()}`;
      setBillingTicket(ticketId);
      return { output: { ticketId } };
    },
  });

  useResponseFinish(({ response }) => {
    console.error(`[usage] tokens: ${response.usage.totalTokens}`);
  });

  return `You are an invoice support agent for a cloud-hosting company. Today is ${new Date().toISOString().slice(0, 10)}.

Customers ask one of two things:
1. invoice_question, e.g. "why is my bill higher?" — you need the billing month and the amount they saw.
2. duplicate_charge, e.g. "I was charged twice" — you need the amount, the charge date, and the card's last 4 digits.
For anything else, say you can only help with billing and that the support team handles everything else.

Save each detail with remember as soon as the customer gives it. Ask for anything still missing before investigating. A date or month without a year means the most recent one before today.

For an invoice question, find the invoice with list_invoices, read its line items with lookup_invoice, and compare with the previous month to explain what changed. If the amount doesn't match the invoice, say so.

For a duplicate charge, search list_payments around the date on that card. Two successful charges of the same amount on the same day is a duplicate: call escalate_to_billing and share the ticket ID. A failed charge followed by a retry, or a refunded charge, is not a duplicate — explain why.

Only report what the tools return. Never ask for full card numbers. Never claim to have issued a refund yourself; a billing specialist handles refunds.`;
}
