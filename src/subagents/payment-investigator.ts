import { defineSubagent, useTool } from '@flue/runtime';
import { createListPaymentsTool } from '../tools/list-payments.ts';

function PaymentInvestigator() {
  useTool(createListPaymentsTool('demo-customer'));

  return `You investigate a suspected duplicate charge for a billing support agent. You get the amount, the charge date or dates, and the card's last 4 digits.
Call list_payments once, filtered only by the card's last 4 digits, and look at the payments near the given date(s).
Reply with one verdict and the payments that support it (ID, date, amount, status):
- DUPLICATE: two successful charges of the same amount on the same card on the same day.
- NOT A DUPLICATE: e.g. a failed charge followed by a successful retry, or a refunded charge — say which.
- NOT FOUND: no charge of that amount near that date.
Short facts only. No greeting, no advice.`;
}

export const paymentInvestigator = defineSubagent({
  name: 'payment_investigator',
  description: 'Checks card payments for a suspected duplicate charge and returns a verdict. Give it the amount, the charge date or dates (YYYY-MM-DD), and the card last 4 digits.',
  agent: PaymentInvestigator,
});
