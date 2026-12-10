'use agent';

import '../models/via-ai-gateway.ts';
import { useModel, usePersistentState, useResponseFinish, useSubagent, useTool } from '@flue/runtime';
import * as v from 'valibot';
import { invoiceExplainer } from '../subagents/invoice-explainer.ts';
import { paymentInvestigator } from '../subagents/payment-investigator.ts';

export function InvoiceSupport() {
  useModel(process.env.AGENT_MODEL?.trim() || 'cloudflare-workers-ai/@cf/openai/gpt-oss-20b');

  // Memory: durable for the life of the conversation, across turns and restarts.
  // Kept out of the prompt on purpose: a prompt that changes mid-turn makes Flue
  // insert a "System instructions updated" signal, which derails small models.
  const [, setDetails] = usePersistentState<Record<string, string>>('details', {});
  const [billingTicket, setBillingTicket] = usePersistentState<string | null>('billingTicket', null);

  // Specialists: each runs in its own fresh context with its own tools, and
  // only its short final answer comes back into this conversation.
  useSubagent(invoiceExplainer);
  useSubagent(paymentInvestigator);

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

You don't look up billing data yourself. Once you have the details, delegate with the task tool, giving the specialist every detail in the prompt — it cannot see this conversation:
- invoice_question → invoice_explainer, with the billing month (YYYY-MM) and the amount the customer saw.
- duplicate_charge → payment_investigator, with the amount, the charge date or dates (YYYY-MM-DD), and the card's last 4 digits.

Turn the specialist's findings into a short, friendly reply. If the payment investigator reports a DUPLICATE, call escalate_to_billing and share the ticket ID. If it is not a duplicate, explain why.

Only report what the specialists found. Never ask for full card numbers. Never claim to have issued a refund yourself; a billing specialist handles refunds.`;
}
