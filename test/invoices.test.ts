import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as v from 'valibot';
import { createLookupInvoiceTool } from '../src/tools/lookup-invoice.ts';
import { lookupInvoice } from '../src/invoices.ts';

const tool = createLookupInvoiceTool('demo-customer');

test('finds a scoped invoice and returns only invoice details', () => {
  assert.deepEqual(lookupInvoice('demo-customer', ' inv-1042 '), {
    id: 'INV-1042',
    amountInCents: 4900,
    currency: 'USD',
    issuedOn: '2026-11-18',
    status: 'paid',
  });
});

test('another customer’s invoice and a missing invoice return the same result', () => {
  assert.equal(lookupInvoice('demo-customer', 'INV-2099'), null);
  assert.equal(lookupInvoice('demo-customer', 'INV-9999'), null);
});

test('the model can supply an invoice ID but cannot select a customer', () => {
  assert.equal(v.safeParse(tool.input, { invoiceId: 'inv-1042' }).success, true);
  assert.equal(v.safeParse(tool.input, { invoiceId: '1042' }).success, false);
  assert.equal(v.safeParse(tool.input, {
    invoiceId: 'INV-2099', customerId: 'another-demo-customer',
  }).success, false);
});
