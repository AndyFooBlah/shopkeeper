import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { handle } from './handler'
import { CHALLENGE_HEADERS, checkAuth, isPublicPath } from './auth'

/**
 * Production server: one Node process serving the static bundle and the API.
 *
 * Deliberately framework-free and host-agnostic. It runs the same handler the
 * Vite dev server mounts, so there is one code path for the proxy, and it
 * reads PORT from the environment, which is what Cloud Run, Fly, Render and a
 * plain VM all expect. Deployment target stays unfixed (design.md 14.2).
 *
 * The API key lives in this process and nowhere else.
 */
const PORT = Number(process.env.PORT ?? 8080)
const ROOT = join(import.meta.dirname, '..', 'dist')

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  /**
   * text/plain, so the browser SHOWS the child-safety statement rather than
   * downloading it. It is linked from the AI disclosure as "what this means
   * for your privacy"; a file that lands in a parent's Downloads folder has
   * not been read by anyone.
   */
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
}

createServer(async (req, res) => {
  try {
    // The gate covers everything, static files included: a half-built
    // children's game should not be readable by anyone who finds the URL.
    // The single exception is the child-safety statement, which is required
    // to be public and is linked from the AI disclosure -- see auth.ts.
    const auth = isPublicPath(req.url) ? { ok: true } : checkAuth(req.headers.authorization)
    if (!auth.ok) {
      res.writeHead(401, CHALLENGE_HEADERS)
      res.end('This shop is not open to the public yet.')
      return
    }

    if (req.url?.startsWith('/api/')) {
      const chunks: Buffer[] = []
      for await (const chunk of req) chunks.push(chunk as Buffer)
      const raw = Buffer.concat(chunks).toString('utf8')
      let body: unknown
      try {
        body = raw ? JSON.parse(raw) : undefined
      } catch {
        res.writeHead(400, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ error: 'bad json' }))
        return
      }
      const result = await handle({ method: req.method, url: req.url, body })
      res.writeHead(result.status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(result.body))
      return
    }

    // Static files, with any unknown path falling back to the app shell.
    const url = (req.url ?? '/').split('?')[0]!
    const rel = normalize(decodeURIComponent(url)).replace(/^(\.\.[/\\])+/, '')
    let file = join(ROOT, rel === '/' ? 'index.html' : rel)
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    } catch {
      file = join(ROOT, 'index.html')
    }
    if (!file.startsWith(ROOT)) {
      res.writeHead(403)
      res.end()
      return
    }

    const data = await readFile(file)
    const type = TYPES[extname(file)] ?? 'application/octet-stream'
    const immutable = /-[A-Za-z0-9_-]{8,}\./.test(file)
    res.writeHead(200, {
      'content-type': type,
      'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    res.end(data)
  } catch (err) {
    console.error('[server]', err instanceof Error ? err.message : err)
    res.writeHead(500, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ error: 'server error' }))
  }
}).listen(PORT, () => {
  console.log(`shopkeeper listening on ${PORT}`)
  console.log(`conversation layer: ${process.env.ANTHROPIC_API_KEY ? 'configured' : 'NOT configured (scripted fallback only)'}`)
  console.log(`playtest gate: ${process.env.PLAYTEST_PASSWORD ? 'on' : 'OPEN (no password set)'}`)
})
