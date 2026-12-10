import { defineSubagent, useTool } from '@flue/runtime';
import { createListInvoicesTool } from '../tools/list-invoices.ts';
import { createLookupInvoiceTool } from '../tools/lookup-invoice.ts';

function InvoiceExplainer() {
  useTool(createListInvoicesTool('demo-customer'));
  useTool(createLookupInvoiceTool('demo-customer'));

  return `You explain one invoice for a billing support agent. You get a billing month (YYYY-MM) and the amount the customer saw.
Find the invoice with list_invoices, read its line items with lookup_invoice, and do the same for the previous month.
Reply with short facts only, copied exactly from the tool results:
- both invoices: ID, month, total, and every line item with its amount;
- whether the total matches the amount the customer saw;
- the difference between the two totals.
No greeting, no advice.`;
}

export const invoiceExplainer = defineSubagent({
  name: 'invoice_explainer',
  description: 'Looks up the invoice for a billing month and explains what changed from the previous month. Give it the billing month (YYYY-MM) and the amount the customer saw.',
  agent: InvoiceExplainer,
});
