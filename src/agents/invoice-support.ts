'use agent';

import { observe, useAgentStart, useDelivery, useModel, usePersistentState } from '@flue/runtime';
import { listInvoices, listPayments, lookupInvoice } from '../invoices.ts';
import { type Details, type RequestType, classify, extract, judgeDuplicate } from '../system-one.ts';

// Token meter: one line per model call. (Clef and Clairic log their own
// usage in system-one.ts.)
observe((event) => {
  if (event.type === 'turn' && event.response.usage) {
    console.error(`[usage] tokens: ${event.response.usage.totalTokens}`);
  }
});

const CUSTOMER_ID = 'demo-customer';

// What each request type needs before anyone looks anything up.
const REQUIRED = {
  invoice_question: ['billing_month', 'amount'],
  duplicate_charge: ['amount', 'charge_date', 'card_last4'],
} as const;

const LABELS: Record<keyof Details, string> = {
  billing_month: 'the billing month',
  amount: 'the amount',
  charge_date: 'the date of the charge',
  card_last4: "the card's last 4 digits",
};

function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function InvoiceSupport() {
  // On the Cloudflare target, `cloudflare/...` runs through the Workers AI
  // binding (env.AI) and AI Gateway by default — no API keys.
  useModel('cloudflare/@cf/openai/gpt-oss-20b');
  const today = new Date().toISOString().slice(0, 10);
  const delivery = useDelivery();

  // Memory, written by code.
  const [requestType, setRequestType] = usePersistentState<RequestType | null>('requestType', null);
  const [details, setDetails] = usePersistentState<Details>('details', {});
  const [billingTicket, setBillingTicket] = usePersistentState<string | null>('billingTicket', null);

  // Intake, before the main model reads each message. Clef classifies the
  // request, Clairic extracts the details, and code does the investigation
  // with exact filters. The model gets the outcome as a case brief.
  useAgentStart(async ({ append }) => {
    if (delivery.kind !== 'user') return;
    const [type, found] = await Promise.all([
      requestType && requestType !== 'other' ? requestType : classify(delivery.body),
      extract(delivery.body, today),
    ]);
    const known = { ...details, ...found };
    setRequestType(type);
    setDetails(known);

    const brief = (body: string) => append({ kind: 'signal', type: 'case-brief', body });

    if (type === 'other') {
      return brief('Not a billing request. Say you can only help with billing and that the support team handles everything else.');
    }

    const missing = REQUIRED[type].filter((key) => !known[key]);
    if (missing.length) {
      return brief(`${type}. Ask the customer for ${missing.map((key) => LABELS[key]).join(' and ')}. Don't answer yet.`);
    }

    if (type === 'invoice_question') {
      const month = known.billing_month!;
      const [summary] = listInvoices(CUSTOMER_ID, month);
      const [previous] = listInvoices(CUSTOMER_ID, shiftDate(`${month}-15`, -30).slice(0, 7));
      if (!summary) return brief(`invoice_question. There is no invoice for ${month}. Tell the customer.`);
      const facts = {
        invoice: lookupInvoice(CUSTOMER_ID, summary.id),
        previousInvoice: previous ? lookupInvoice(CUSTOMER_ID, previous.id) : null,
        customerSawAmount: Number(known.amount),
        amountMatches: Number(known.amount) === summary.total,
      };
      return brief(`invoice_question. Explain what changed from the previous invoice and why. If the amount doesn't match, say so. Facts: ${JSON.stringify(facts)}`);
    }

    // duplicate_charge
    const payments = listPayments(CUSTOMER_ID, {
      cardLast4: known.card_last4,
      from: shiftDate(known.charge_date!, -3),
      to: shiftDate(known.charge_date!, 3),
    });
    const verdict = await judgeDuplicate(known, payments);
    if (verdict === 'duplicate') {
      // Code decides the hand-off; the guard makes it happen once.
      const ticketId = billingTicket ?? `TKT-${Date.now().toString(36).toUpperCase()}`;
      setBillingTicket(ticketId);
      return brief(`duplicate_charge. Verdict: duplicate. A billing ticket is open: ${ticketId}. Share the ticket ID; a billing specialist will handle the refund. Payments: ${JSON.stringify(payments)}`);
    }
    const outcome = {
      failed_then_retried: 'Not a duplicate: the first charge failed and the retry succeeded, so the customer was charged once.',
      refunded: 'Not a duplicate: one of the charges was refunded.',
      not_found: 'No matching charge on that card near that date. Ask the customer to double-check the details.',
    }[verdict];
    return brief(`duplicate_charge. ${outcome} Payments: ${JSON.stringify(payments)}`);
  });

  return `You are an invoice support agent for a cloud-hosting company. Today is ${today}.

Each customer message comes with a case brief from intake. Write a short, friendly reply that does what the brief says, using only the facts in it. Don't mention the brief.

Never ask for full card numbers. Never claim to have issued a refund yourself; a billing specialist handles refunds.`;
}
