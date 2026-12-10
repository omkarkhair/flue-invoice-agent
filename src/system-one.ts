// Clef (decides) and Clairic (extracts): Cloudflare's System One models on
// Workers AI. Called over the REST API through the same AI Gateway as the
// main model. They read text and return typed answers with confidence
// scores — no generated prose, so they cost input tokens only.

export type RequestType = 'invoice_question' | 'duplicate_charge' | 'other';
export type Details = { billing_month?: string; amount?: string; charge_date?: string; card_last4?: string };

async function run(model: 'clef' | 'clairic', body: object) {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/cloudflare/${model}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.CLOUDFLARE_API_KEY}`,
        'cf-aig-gateway-id': process.env.CLOUDFLARE_GATEWAY_ID?.trim() || 'default',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model, ...body }),
    },
  );
  if (!res.ok) throw new Error(`${model} failed: ${res.status} ${await res.text()}`);
  const { result } = await res.json();
  console.error(`[usage] tokens: ${result.usage.input_tokens} (${model})`);
  return result.answers;
}

// Clef: what kind of request is this?
export async function classify(message: string): Promise<RequestType> {
  const answers = await run('clef', {
    state: message,
    questions: {
      request_type: {
        type: 'choice',
        instructions: 'What is the customer asking for?',
        criteria: {
          invoice_question: 'A question about a bill or invoice, e.g. why it is higher or what it contains',
          duplicate_charge: 'The customer believes they were charged twice',
          other: 'Anything else',
        },
      },
    },
  });
  return answers.request_type.choice;
}

// Clef: do these payment records show a duplicate charge?
export type Verdict = 'duplicate' | 'failed_then_retried' | 'refunded' | 'not_found';

export async function judgeDuplicate(claim: Details, payments: object[]): Promise<Verdict> {
  const answers = await run('clef', {
    state: { customer_claim: claim, payments },
    questions: {
      verdict: {
        type: 'choice',
        instructions: 'Do these card payments show that the customer was charged twice?',
        criteria: {
          duplicate: 'Two successful charges of the same amount on the same day',
          failed_then_retried: 'A failed charge followed by a successful retry, so only one charge went through',
          refunded: 'One of the charges was refunded',
          not_found: 'No charge matches the claim',
        },
      },
    },
  });
  return answers.verdict.choice;
}

// Clairic: pull the case details out of one customer message.
export async function extract(message: string, today: string): Promise<Details> {
  const answers = await run('clairic', {
    state: message,
    reference_date: today,
    fields: {
      billing_month: { type: 'text', instructions: 'The billing month the customer names' },
      amount: { type: 'number', decimals: 2, unit: 'USD', instructions: 'The amount the customer saw or was charged' },
      charge_date: { type: 'date', instructions: 'The date of the charge the customer names. Null if no date is mentioned.' },
      card_last4: { type: 'text', instructions: 'The last 4 digits of the card' },
    },
  });
  // Keep an answer only when Clairic found it. Dates come back null when
  // absent; text and numbers carry a confidence score.
  const found = (key: string) => {
    const a = answers[key];
    return a?.value != null && (a.type === 'date' || a.confidence >= 0.5) ? String(a.value) : undefined;
  };
  const month = found('billing_month');
  const details: Details = {
    billing_month: month && monthOf(month, today),
    amount: found('amount'),
    charge_date: found('charge_date'),
    card_last4: found('card_last4'),
  };
  return Object.fromEntries(Object.entries(details).filter(([, v]) => v !== undefined));
}

// "November" → "2026-11": the most recent such month, up to today.
export function monthOf(name: string, today: string): string | undefined {
  const month = new Date(`${name} 1, 2000`).getMonth() + 1;
  if (!month) return undefined;
  const year = Number(today.slice(0, 4)) - (month > Number(today.slice(5, 7)) ? 1 : 0);
  return `${year}-${String(month).padStart(2, '0')}`;
}
