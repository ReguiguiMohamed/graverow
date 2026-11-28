import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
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

  it('emits both sample files as local assets', () => {
    expect(assets.some((f) => /^golpar-1998.*\.mdb$/.test(f))).toBe(true)
    expect(assets.some((f) => /^ghost-jackcess.*\.mdb$/.test(f))).toBe(true)
  })

  it('loads only local files', () => {
    const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(ref).toMatch(/^(?:\.\/|\/(?!\/))/)
  })

  it('names an icon file that exists, so the browser does not ask for /favicon.ico', () => {
    const href = /<link[^>]*rel="icon"[^>]*href="(?:\.\/|\/)([^"]+)"/.exec(html)?.[1]
    expect(href).toBeDefined()
    expect(readdirSync(out)).toContain(href)
  })

  // Every DOM lookup returns a stand-in that accepts any use, so only a startup error can fail.
  // fetch serves the built files from disk and records what was asked for.
  function start(after: string) {
    const entry = /<script[^>]*\bsrc="(?:\.\/|\/)([^"]+)"/.exec(html)![1]
    const script = `
      const { readFileSync } = await import('node:fs')
      const { fileURLToPath } = await import('node:url')
      const any = new Proxy(function () {}, {
        get: (_, k) => (k === Symbol.toPrimitive ? () => '' : any),
        apply: () => any,
        construct: () => any,
        set: () => true,
      })
      globalThis.document = any
      globalThis.Option = any
      globalThis.window = globalThis
      globalThis.location = { href: 'http://localhost/' }
      const asked = []
      globalThis.fetch = async (url) => {
        asked.push(String(url))
        const body = readFileSync(fileURLToPath(String(url)))
        return new Response(body, { headers: { 'content-type': 'application/wasm' } })
      }
      delete globalThis.process
      await import(${JSON.stringify(pathToFileURL(join(out, entry)).href)})
      ${after}
    `
    return spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' })
  }

  it('starts without a process global', () => {
    const run = start("console.log('started')")
    expect(run.stderr).not.toMatch(/ReferenceError/)
    expect(run.stdout).toContain('started')
  })

  it('fetches the wasm file before the page has finished starting', () => {
    const run = start("console.log(asked.some((u) => u.endsWith('.wasm')) ? 'asked' : 'not asked')")
    expect(run.stdout.trim()).toBe('asked')
  })

  it('has no outside address in any script', () => {
    for (const file of assets.filter((f) => f.endsWith('.js'))) {
      const text = readFileSync(join(out, 'assets', file), 'utf8')
      expect(text, file).not.toMatch(/https?:\/\//)
    }
  })
})
