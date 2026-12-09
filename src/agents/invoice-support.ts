'use agent';

import '../models/via-ai-gateway.ts';
import { useModel, useResponseFinish } from '@flue/runtime';

export function InvoiceSupport() {
  useModel(process.env.AGENT_MODEL?.trim() || 'cloudflare-workers-ai/@cf/openai/gpt-oss-20b');
  useResponseFinish(({ response }) => {
    console.error(`[usage] tokens: ${response.usage.totalTokens}`);
  });
  return `You draft short customer-facing replies for an invoice support team.`;
}
