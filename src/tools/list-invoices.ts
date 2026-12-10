import { defineTool } from '@flue/runtime';
import * as v from 'valibot';
import { listInvoices } from '../invoices.ts';

export function createListInvoicesTool(customerId: string) {
  return defineTool({
    name: 'list_invoices',
    description: 'List invoice summaries for this account (id, month, total, status). Optionally filter by month, e.g. "2026-11".',
    input: v.strictObject({
      month: v.optional(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}$/))),
    }),
    run({ data }) {
      return { output: listInvoices(customerId, data.month) };
    },
  });
}
