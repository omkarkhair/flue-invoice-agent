type Invoice = Readonly<{
  id: string;
  amountInCents: number;
  currency: 'USD';
  issuedOn: string;
  status: 'paid' | 'open';
}>;

const fixtures = [
  {
    customerId: 'demo-customer',
    invoice: { id: 'INV-1042', amountInCents: 4900, currency: 'USD', issuedOn: '2026-11-18', status: 'paid' },
  },
  {
    customerId: 'another-demo-customer',
    invoice: { id: 'INV-2099', amountInCents: 7900, currency: 'USD', issuedOn: '2026-11-20', status: 'open' },
  },
] as const satisfies readonly { customerId: string; invoice: Invoice }[];

export function lookupInvoice(customerId: string, invoiceId: string): Invoice | null {
  const id = invoiceId.trim().toUpperCase();
  const match = fixtures.find((row) => row.customerId === customerId && row.invoice.id === id);
  return match ? { ...match.invoice } : null;
}
