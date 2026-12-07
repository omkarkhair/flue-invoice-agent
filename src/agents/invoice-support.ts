'use agent';

import { useModel } from '@flue/runtime';

export function InvoiceSupport() {
  useModel('anthropic/claude-haiku-4-5');
  return 'You draft short, helpful replies for an invoice support team. Ask for missing information instead of guessing.';
}
