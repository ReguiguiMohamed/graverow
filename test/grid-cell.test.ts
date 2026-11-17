import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/style.css', 'utf8')
const rule = (selector: string) =>
  [...css.matchAll(new RegExp(`^${selector} \\{([^}]*)\\}`, 'gm'))].map((m) => m[1]).join('')

describe('grid cell width', () => {
  it('caps cell width and table width so long memos wrap and the grid stays short', () => {
    const td = rule('td')
    expect(td).toMatch(/max-width:\s*24rem/)
    expect(td).toMatch(/overflow-wrap:\s*anywhere/)
    expect(td).not.toMatch(/min-width/)
    expect(rule('table')).toMatch(/width:\s*max-content/)
    expect(rule('#grid,\\r?\\n#ghost-grid')).toMatch(/max-height:\s*70vh/)
  })
})
