import { cloudflare } from '@cloudflare/vite-plugin';
import { flue, flueWorkerConfig } from '@flue/vite';
import { defineConfig } from 'vite';

// flue() must come before cloudflare(): it prepares the generated Worker
// entry and the merged wrangler config that the Cloudflare plugin consumes.
// Local `vite dev` uses the remote AI binding; behind Cloudflare Access it
// needs CLOUDFLARE_ACCESS_CLIENT_ID and CLOUDFLARE_ACCESS_CLIENT_SECRET set.
export default defineConfig({
  plugins: [flue(), cloudflare({ config: flueWorkerConfig() })],
});
