import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const html = readFileSync('index.html', 'utf8')
const main = readFileSync('src/main.ts', 'utf8')

describe('table heading', () => {
  it('starts hidden so an empty heading is not in the accessibility tree', () => {
    expect(html).toMatch(/<h2 id="table-title"[^>]*\shidden[\s>]/)
  })

  it('is shown only when a table has a title, and hidden again on a new file', () => {
    expect(main).toContain('tableTitle.hidden = !tableLabel')
    expect(main).toMatch(/tableTitle\.textContent = ''\s*\n\s*tableTitle\.hidden = true/)
  })
})
