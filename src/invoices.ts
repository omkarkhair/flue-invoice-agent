// Synthetic billing data for the demo. Stories hidden in demo-customer's data:
// - November's bill is $85 instead of $49: 2 seats were added on 2026-11-03.
// - 2026-10-18 has a real duplicate: two successful $49 charges on card 4242.
// - 2026-09-18 a charge failed and was retried on 2026-09-20 — not a duplicate.
// - 2026-06-05 a $15 add-on was charged, then refunded on 2026-06-07.

export type Invoice = {
  id: string;
  month: string;
  issuedOn: string;
  status: 'paid' | 'open';
  total: number;
  lineItems: { description: string; amount: number }[];
};

export type Payment = {
  id: string;
  date: string;
  amount: number;
  cardLast4: string;
  status: 'succeeded' | 'failed' | 'refunded';
  note?: string;
};

const plan = { description: 'Pro plan (3 seats included)', amount: 49 };

const invoices: Record<string, Invoice[]> = {
  'demo-customer': [
    { id: 'INV-1037', month: '2026-06', issuedOn: '2026-06-18', status: 'paid', total: 49, lineItems: [plan] },
    { id: 'INV-1038', month: '2026-07', issuedOn: '2026-07-18', status: 'paid', total: 49, lineItems: [plan] },
    { id: 'INV-1039', month: '2026-08', issuedOn: '2026-08-18', status: 'paid', total: 49, lineItems: [plan] },
    { id: 'INV-1040', month: '2026-09', issuedOn: '2026-09-18', status: 'paid', total: 49, lineItems: [plan] },
    { id: 'INV-1041', month: '2026-10', issuedOn: '2026-10-18', status: 'paid', total: 49, lineItems: [plan] },
    {
      id: 'INV-1042', month: '2026-11', issuedOn: '2026-11-18', status: 'paid', total: 85,
      lineItems: [
        plan,
        { description: '2 extra seats × $12 (Nov 18 – Dec 18)', amount: 24 },
        { description: 'Proration: 2 seats added Nov 3, 15 days of the previous cycle', amount: 12 },
      ],
    },
  ],
  'another-demo-customer': [
    { id: 'INV-2099', month: '2026-11', issuedOn: '2026-11-20', status: 'open', total: 79, lineItems: [{ description: 'Business plan', amount: 79 }] },
  ],
};

const payments: Record<string, Payment[]> = {
  'demo-customer': [
    { id: 'PAY-0101', date: '2026-06-05', amount: 15, cardLast4: '4242', status: 'succeeded', note: 'Priority support add-on' },
    { id: 'PAY-0102', date: '2026-06-07', amount: 15, cardLast4: '4242', status: 'refunded', note: 'Refund of PAY-0101' },
    { id: 'PAY-0103', date: '2026-06-18', amount: 49, cardLast4: '4242', status: 'succeeded', note: 'INV-1037' },
    { id: 'PAY-0104', date: '2026-07-18', amount: 49, cardLast4: '4242', status: 'succeeded', note: 'INV-1038' },
    { id: 'PAY-0105', date: '2026-08-18', amount: 49, cardLast4: '4242', status: 'succeeded', note: 'INV-1039' },
    { id: 'PAY-0106', date: '2026-09-18', amount: 49, cardLast4: '4242', status: 'failed', note: 'INV-1040, card declined' },
    { id: 'PAY-0107', date: '2026-09-20', amount: 49, cardLast4: '4242', status: 'succeeded', note: 'INV-1040, retry' },
    { id: 'PAY-0108', date: '2026-10-18', amount: 49, cardLast4: '4242', status: 'succeeded', note: 'INV-1041' },
    { id: 'PAY-0109', date: '2026-10-18', amount: 49, cardLast4: '4242', status: 'succeeded' },
    { id: 'PAY-0110', date: '2026-11-18', amount: 85, cardLast4: '4242', status: 'succeeded', note: 'INV-1042' },
  ],
  'another-demo-customer': [
    { id: 'PAY-9001', date: '2026-11-20', amount: 79, cardLast4: '5555', status: 'succeeded', note: 'INV-2099' },
  ],
};

export function listInvoices(customerId: string, month?: string) {
  return (invoices[customerId] ?? [])
    .filter((i) => !month || i.month === month)
    .map(({ id, month, issuedOn, status, total }) => ({ id, month, issuedOn, status, total }));
}

export function lookupInvoice(customerId: string, invoiceId: string): Invoice | null {
  const id = invoiceId.trim().toUpperCase();
  return (invoices[customerId] ?? []).find((i) => i.id === id) ?? null;
}

export function listPayments(customerId: string, filter: { from?: string; to?: string; cardLast4?: string } = {}) {
  return (payments[customerId] ?? []).filter(
    (p) =>
      (!filter.from || p.date >= filter.from) &&
      (!filter.to || p.date <= filter.to) &&
      (!filter.cardLast4 || p.cardLast4 === filter.cardLast4),
  );
}
