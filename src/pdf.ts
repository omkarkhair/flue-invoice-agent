import { getSandbox } from '@cloudflare/sandbox';
import { env } from 'cloudflare:workers';

// Render Markdown to a PDF inside this conversation's Cloudflare Sandbox: a
// Linux container (see Dockerfile) with pandoc and weasyprint, native tools
// that can't run in a Worker. Returns the PDF as base64.
export async function renderPdf(conversationId: string, markdown: string): Promise<string> {
  const sandbox = getSandbox(env.Sandbox, conversationId);
  await sandbox.writeFile('/workspace/invoice.md', markdown);
  const result = await sandbox.exec(
    'pandoc invoice.md -s -o invoice.pdf --pdf-engine=weasyprint --css /opt/invoice.css --metadata pagetitle=Invoice',
    { cwd: '/workspace' },
  );
  if (!result.success) throw new Error(`PDF rendering failed: ${result.stderr}`);
  const { content } = await sandbox.readFile('/workspace/invoice.pdf', { encoding: 'base64' });
  return content;
}
