import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/style.css', 'utf8')

describe('grid cell width', () => {
  it('keeps cells wide enough that the grid scrolls instead of shrinking to one character', () => {
    const rules = [...css.matchAll(/^td \{([^}]*)\}/gm)].map((m) => m[1]).join('')
    expect(rules).toMatch(/min-width:\s*\d/)
    expect(rules).toMatch(/overflow-wrap:\s*break-word/)
  })
})
