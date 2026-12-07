'use agent';

import { useModel } from '@flue/runtime';

export function InvoiceSupport() {
  useModel(process.env.AGENT_MODEL?.trim() || 'cloudflare-workers-ai/@cf/openai/gpt-oss-20b');
  return 'You draft short, helpful replies for an invoice support team. Ask for missing information instead of guessing.';
}
