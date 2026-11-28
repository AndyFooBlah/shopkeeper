import type { Plugin } from 'vite'
import { handle } from './handler.ts'

/**
 * Mounts the API on the Vite dev server so `npm run dev` just works, with the
 * key staying in the Node process and never reaching the browser bundle.
 */
export function apiPlugin(): Plugin {
  return {
    name: 'shopkeeper-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()

        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const raw = Buffer.concat(chunks).toString('utf8')

        let body: unknown
        try {
          body = raw ? JSON.parse(raw) : undefined
        } catch {
          res.statusCode = 400
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ error: 'bad json' }))
          return
        }

        const result = await handle({ method: req.method, url: req.url, body })
        res.statusCode = result.status
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify(result.body))
      })
    },
  }
}
