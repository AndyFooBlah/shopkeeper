import { afterEach, describe, expect, it } from 'vitest'
import { checkAuth, isPublicPath } from '../auth'

const basic = (u: string, p: string) => `Basic ${Buffer.from(`${u}:${p}`).toString('base64')}`

afterEach(() => {
  delete process.env.PLAYTEST_USER
  delete process.env.PLAYTEST_PASSWORD
})

describe('the playtest gate', () => {
  it('is open when no password is configured', () => {
    expect(checkAuth(undefined).ok).toBe(true)
    expect(checkAuth('Basic nonsense').ok).toBe(true)
  })

  it('challenges when configured and nothing is offered', () => {
    process.env.PLAYTEST_PASSWORD = 'two-bits'
    const r = checkAuth(undefined)
    expect(r.ok).toBe(false)
    expect(r.challenge).toBe(true)
  })

  it('lets the right credentials through', () => {
    process.env.PLAYTEST_USER = 'player'
    process.env.PLAYTEST_PASSWORD = 'two-bits'
    expect(checkAuth(basic('player', 'two-bits')).ok).toBe(true)
  })

  it('refuses a wrong password, a wrong user, and near misses', () => {
    process.env.PLAYTEST_USER = 'player'
    process.env.PLAYTEST_PASSWORD = 'two-bits'
    expect(checkAuth(basic('player', 'two-bit')).ok).toBe(false)
    expect(checkAuth(basic('player', 'two-bits ')).ok).toBe(false)
    expect(checkAuth(basic('Player', 'two-bits')).ok).toBe(false)
    expect(checkAuth(basic('', 'two-bits')).ok).toBe(false)
  })

  it('does not fall over on malformed headers', () => {
    process.env.PLAYTEST_PASSWORD = 'two-bits'
    for (const header of ['Basic', 'Basic !!!!', 'Bearer abc', 'Basic ' + 'x'.repeat(5000), '']) {
      expect(() => checkAuth(header)).not.toThrow()
      expect(checkAuth(header).ok).toBe(false)
    }
  })

  it('defaults the user when only a password is set', () => {
    process.env.PLAYTEST_PASSWORD = 'two-bits'
    expect(checkAuth(basic('player', 'two-bits')).ok).toBe(true)
    expect(checkAuth(basic('someone', 'two-bits')).ok).toBe(false)
  })
})

describe('the one public page', () => {
  it('lets the child-safety statement out, and nothing else', () => {
    expect(isPublicPath('/child-safety.md')).toBe(true)
    expect(isPublicPath('/child-safety.md?from=title')).toBe(true)

    for (const shut of [
      '/',
      '/index.html',
      '/api/health',
      '/api/converse',
      '/assets/index-abc123.js',
      '/child-safety.md/../index.html',
      '/child-safety.mdx',
      '/a/child-safety.md',
      '',
      undefined,
    ]) {
      expect(isPublicPath(shut), `${shut} should still be gated`).toBe(false)
    }
  })
})
