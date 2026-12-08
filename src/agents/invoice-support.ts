'use agent';

import '../models/via-ai-gateway.ts';
import { useModel } from '@flue/runtime';

export function InvoiceSupport() {
  useModel(process.env.AGENT_MODEL?.trim() || 'cloudflare-workers-ai/@cf/openai/gpt-oss-20b');
  return `You draft short customer-facing replies for an invoice support team.`;
}
