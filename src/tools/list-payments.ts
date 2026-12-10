import { defineTool } from '@flue/runtime';
import * as v from 'valibot';
import { listPayments } from '../invoices.ts';

export function createListPaymentsTool(customerId: string) {
  return defineTool({
    name: 'list_payments',
    description: 'List card payments for this account (date, amount, card last 4, status). Optionally filter by date range (YYYY-MM-DD) and card last 4.',
    input: v.strictObject({
      from: v.optional(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/))),
      to: v.optional(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/))),
      cardLast4: v.optional(v.pipe(v.string(), v.regex(/^\d{4}$/))),
    }),
    run({ data }) {
      return { output: listPayments(customerId, data) };
    },
  });
}
