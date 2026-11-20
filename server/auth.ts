import { timingSafeEqual } from 'node:crypto'

/**
 * A shared-password gate for private playtesting.
 *
 * Deliberately modest: this keeps a half-built children's game off the open
 * web while it is being tried out on a phone, and it is not a user system.
 * There are no accounts, nothing is stored about who opened it, and the
 * credentials live in Secret Manager rather than in the image.
 *
 * When the game goes properly public this is replaced, not extended — the
 * content curation pass is the real blocker and a password does not stand in
 * for it. Identity-Aware Proxy is the upgrade path if real accounts are ever
 * wanted.
 *
 * With no password configured the gate is open, which is what the dev server
 * and the tests want.
 */

export interface AuthResult {
  ok: boolean
  /** Set when the caller must be challenged. */
  challenge?: boolean
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  // Compare lengths separately; timingSafeEqual throws on a mismatch.
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}

/**
 * The one path the gate does not cover.
 *
 * docs/child-safety.md says what the AI does, what is sent and what is never
 * kept, and Anthropic's guidelines for products serving minors ask for that
 * to be "clearly stated on the organization's website or similar
 * public-facing documentation". Stated behind a shared password it is stated
 * to nobody, and the title screen links to it as "what this means for your
 * privacy" -- a parent who clicks that and gets a password prompt is worse
 * off than if the link were not there.
 *
 * Owner's decision, 2026-11-20: "The shopkeeper privacy page can be public".
 *
 * Exactly one path, matched exactly. It is a static document with no
 * secrets, no game state and no API surface, so letting it out leaks
 * nothing; the game, /api/* and every asset stay shut. Widening this list is
 * not a small change -- scripts/verify-deploy.sh asserts both halves, that
 * this page answers without credentials and that the game still does not.
 */
const PUBLIC_PATHS: readonly string[] = ['/child-safety.md']

export function isPublicPath(url: string | undefined): boolean {
  // Query and fragment are not part of the match, and nothing else is either:
  // no prefix matching, so /child-safety.md/../index.html cannot slip past.
  const path = (url ?? '').split(/[?#]/)[0]
  return PUBLIC_PATHS.includes(path ?? '')
}

export function checkAuth(header: string | undefined): AuthResult {
  const user = process.env.PLAYTEST_USER
  const pass = process.env.PLAYTEST_PASSWORD
  if (!pass) return { ok: true } // no gate configured

  if (!header?.startsWith('Basic ')) return { ok: false, challenge: true }

  let decoded: string
  try {
    decoded = Buffer.from(header.slice(6), 'base64').toString('utf8')
  } catch {
    return { ok: false, challenge: true }
  }

  const sep = decoded.indexOf(':')
  if (sep < 0) return { ok: false, challenge: true }
  const gotUser = decoded.slice(0, sep)
  const gotPass = decoded.slice(sep + 1)

  // Both compared, both timing-safe, so neither leaks by how long it takes.
  const userOk = safeEqual(gotUser, user ?? 'player')
  const passOk = safeEqual(gotPass, pass)
  return userOk && passOk ? { ok: true } : { ok: false, challenge: true }
}

export const CHALLENGE_HEADERS = {
  'www-authenticate': 'Basic realm="Shopkeeper playtest", charset="UTF-8"',
  'content-type': 'text/plain; charset=utf-8',
}
