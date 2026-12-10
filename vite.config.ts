import { flue } from '@flue/vite';
import { defineConfig } from 'vite';

// Node target only: `vite dev` runs the app in src/app.ts (Hono) in plain
// Node, and the agent keeps calling Workers AI over the REST API.
export default defineConfig({
  plugins: [flue()],
});
