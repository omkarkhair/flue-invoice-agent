import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as v from 'valibot';
import { listInvoices, listPayments, lookupInvoice } from '../src/invoices.ts';
import { createListInvoicesTool } from '../src/tools/list-invoices.ts';
import { createListPaymentsTool } from '../src/tools/list-payments.ts';
import { createLookupInvoiceTool } from '../src/tools/lookup-invoice.ts';

test('November is higher because of added seats', () => {
  const november = lookupInvoice('demo-customer', ' inv-1042 ');
  assert.equal(november?.total, 85);
  assert.equal(november?.lineItems.reduce((sum, li) => sum + li.amount, 0), 85);
  assert.equal(listInvoices('demo-customer', '2026-10')[0].total, 49);
});

test('payments contain one real duplicate and one failed retry', () => {
  const october = listPayments('demo-customer', { from: '2026-10-18', to: '2026-10-18', cardLast4: '4242' });
  assert.deepEqual(october.map((p) => p.status), ['succeeded', 'succeeded']);
  const september = listPayments('demo-customer', { from: '2026-09-15', to: '2026-09-25' });
  assert.deepEqual(september.map((p) => p.status), ['failed', 'succeeded']);
});

test('data is scoped to one customer', () => {
  assert.equal(lookupInvoice('demo-customer', 'INV-2099'), null);
  assert.equal(lookupInvoice('demo-customer', 'INV-9999'), null);
  assert.ok(listPayments('demo-customer').every((p) => p.cardLast4 !== '5555'));
});

test('the model can filter but cannot select a customer', () => {
  const lookup = createLookupInvoiceTool('demo-customer');
  const invoices = createListInvoicesTool('demo-customer');
  const payments = createListPaymentsTool('demo-customer');
  assert.equal(v.safeParse(lookup.input, { invoiceId: 'inv-1042' }).success, true);
  assert.equal(v.safeParse(lookup.input, { invoiceId: '1042' }).success, false);
  assert.equal(v.safeParse(invoices.input, { month: '2026-11' }).success, true);
  assert.equal(v.safeParse(payments.input, { cardLast4: '42' }).success, false);
  for (const tool of [lookup, invoices, payments]) {
    assert.equal(v.safeParse(tool.input, { customerId: 'another-demo-customer' }).success, false);
  }
});
