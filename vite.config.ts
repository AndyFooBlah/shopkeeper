import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { apiPlugin } from './server/vite-plugin'

// Portable static build: no host-specific coupling (see docs/design.md 14.2).
export default defineConfig(({ mode }) => {
  /**
   * Load .env into the Node process so the API proxy can read the key.
   *
   * Vite only exposes VITE_-prefixed variables to the browser, and this code
   * runs in the dev server's own process, so ANTHROPIC_API_KEY stays server-side.
   * The secret-leak test builds with a canary value and reads every emitted
   * file back, which is what actually guarantees it.
   */
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of ['ANTHROPIC_API_KEY', 'SHOPKEEPER_MODEL']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }

  return {
    plugins: [react(), apiPlugin()],
    base: './',
    build: { outDir: 'dist', sourcemap: true },
  }
})
