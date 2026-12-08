import { defineTool } from '@flue/runtime';
import * as v from 'valibot';
import { lookupInvoice } from '../invoices.ts';

export function createLookupInvoiceTool(customerId: string) {
  return defineTool({
    name: 'lookup_invoice',
    description: 'Look up one invoice for this account. Use only an invoice ID the customer supplied in this conversation. Returns invoice status and amount, not payment transactions.',
    input: v.strictObject({
      invoiceId: v.pipe(v.string(), v.trim(), v.regex(/^INV-[0-9]{4,12}$/i)),
    }),
    run({ data }) {
      const invoice = lookupInvoice(customerId, data.invoiceId);
      return { output: invoice ? { found: true, invoice } : { found: false } };
    },
  });
}
