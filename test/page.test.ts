import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const html = readFileSync('index.html', 'utf8')
const main = readFileSync('src/main.ts', 'utf8')

describe('index.html', () => {
  it('sets the page language', () => {
    expect(html).toMatch(/<html[^>]*\slang="en"/)
  })

  it('carries the Content-Security-Policy tag', () => {
    expect(html).toContain('http-equiv="Content-Security-Policy"')
    expect(html).toContain("connect-src 'self'")
  })

  it('labels the file input and the code page select', () => {
    expect(html).toMatch(/<label[^>]*for="file"/)
    expect(html).toMatch(/<label[^>]*for="codepage"/)
    expect(html).toMatch(/<input[^>]*id="file"/)
    expect(html).toMatch(/<select[^>]*id="codepage"/)
  })

  it('has a status region', () => {
    expect(html).toMatch(/role="status"/)
  })

  it('makes the drop zone reachable with Tab', () => {
    expect(html).toMatch(/<div[^>]*id="drop"[^>]*tabindex="0"/)
  })
})

describe('main.ts', () => {
  it('marks header cells as column headers', () => {
    expect(main).toContain(`'scope', 'col'`)
  })

  it('lets text cells pick their direction', () => {
    expect(main).toContain(`'dir', 'auto'`)
  })

  it('gives thumbnails alt text', () => {
    expect(main).toMatch(/img\.alt\s*=/)
  })
})
