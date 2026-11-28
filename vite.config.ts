import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { apiPlugin } from './server/vite-plugin.ts'

/**
 * Serve docs/child-safety.md at /child-safety.md.
 *
 * The AI disclosure links to it, so it has to be there in every build. It
 * lives in docs/ because that is where this project's documents live and
 * because GitHub renders it; it is emitted here rather than copied into
 * public/ so there is exactly one copy to keep true.
 *
 * It was briefly a symlink from public/, which worked everywhere except
 * inside the Docker build, where .dockerignore excludes docs/ and the link
 * dangled. CI caught it; the Cloud Run build did not, because that path uses
 * .gcloudignore and had the directory.
 */
function childSafetyDoc(): Plugin {
  const SOURCE = 'docs/child-safety.md'
  return {
    name: 'shopkeeper:child-safety-doc',
    generateBundle() {
      let source: string
      try {
        source = readFileSync(SOURCE, 'utf8')
      } catch {
        // Loud, because the alternative is a build that quietly ships a game
        // for children whose AI disclosure links to a 404.
        throw new Error(
          `${SOURCE} is missing. The AI disclosure links to it and the build ` +
            'emits it; if this is a container build, check .dockerignore.',
        )
      }
      this.emitFile({ type: 'asset', fileName: 'child-safety.md', source })
    },
    configureServer(server) {
      // The dev server has no public/ copy to fall back on.
      server.middlewares.use('/child-safety.md', (_req, res) => {
        res.setHeader('content-type', 'text/plain; charset=utf-8')
        res.end(readFileSync(SOURCE, 'utf8'))
      })
    },
  }
}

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
    plugins: [react(), apiPlugin(), childSafetyDoc()],
    base: './',
    build: { outDir: 'dist', sourcemap: true },
  }
})
