// Route every Workers AI call through Cloudflare AI Gateway.
//
// The Workers AI REST endpoint (api.cloudflare.com/.../ai/v1) is itself an
// AI Gateway surface: requests carrying a `cf-aig-gateway-id` header are
// logged, cached, and rate-limited by that gateway. We re-register the
// built-in `cloudflare-workers-ai` provider with that header stamped on
// every model, so the agent code and model string stay unchanged.
//
// `flue run` loads only the agent module (never app.ts), so the agent file
// imports this module to make the registration happen under the CLI too.

import { setProvider } from '@flue/runtime';
import { cloudflareWorkersAIProvider } from '@earendil-works/pi-ai/providers/cloudflare-workers-ai';

// The "default" gateway is created automatically on your first request.
// Point CLOUDFLARE_GATEWAY_ID at a named gateway to keep webinar traffic
// separate in the dashboard.
const gatewayId = process.env.CLOUDFLARE_GATEWAY_ID?.trim() || 'default';

const builtIn = cloudflareWorkersAIProvider();

function viaGateway<T extends { headers?: Record<string, string> }>(model: T): T {
  return { ...model, headers: { ...model.headers, 'cf-aig-gateway-id': gatewayId } };
}

setProvider({
  ...builtIn,
  getModels: () => builtIn.getModels().map(viaGateway),
  getAllModels: () => (builtIn.getAllModels?.() ?? []).map(viaGateway),
});
