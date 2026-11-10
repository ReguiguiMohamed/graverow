import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'"

let out = ''
let html = ''
let assets: string[] = []

beforeAll(async () => {
  // Under vitest NODE_ENV is "test", and Vite then keeps a dev-only message with a URL in the bundle.
  process.env.NODE_ENV = 'production'
  out = mkdtempSync(join(tmpdir(), 'mdb-rescue-build-'))
  await build({ mode: 'production', logLevel: 'silent', build: { outDir: out, emptyOutDir: true } })
  html = readFileSync(join(out, 'index.html'), 'utf8')
  assets = readdirSync(join(out, 'assets'))
}, 120_000)

afterAll(() => rmSync(out, { recursive: true, force: true }))

describe('built page', () => {
  it('carries the Content-Security-Policy tag', () => {
    expect(html).toContain('http-equiv="Content-Security-Policy"')
    expect(html.replace(/\s+/g, ' ')).toContain(`content="${CSP}"`)
  })

  it('emits the sql.js wasm file as a local asset', () => {
    expect(assets.some((f) => /^sql-wasm.*\.wasm$/.test(f))).toBe(true)
  })

  it('loads only local files', () => {
    const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(ref).toMatch(/^\/(?!\/)/)
  })

  it('has no outside address in any script', () => {
    for (const file of assets.filter((f) => f.endsWith('.js'))) {
      const text = readFileSync(join(out, 'assets', file), 'utf8')
      expect(text, file).not.toMatch(/https?:\/\//)
    }
  })
})
