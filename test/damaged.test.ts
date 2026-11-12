import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DAMAGED, openDatabase } from '../src/read'

const dir = new URL('./fixtures/damaged/', import.meta.url)

describe('memo chain that loops', () => {
  it('gives the damaged-file error in under 2 seconds', () => {
    const bytes = new Uint8Array(readFileSync(new URL('memo-loop.mdb', dir)))
    const start = Date.now()
    const readAll = () => {
      const db = openDatabase(bytes)
      for (const t of db.tables) db.rows(t.name, 1252)
    }
    expect(readAll).toThrow(DAMAGED)
    expect(Date.now() - start).toBeLessThan(2000)
  }, 5000)
})

describe('damaged catalog names', () => {
  for (const name of readdirSync(dir)) {
    it(`${name} gives the damaged-file error`, () => {
      const bytes = new Uint8Array(readFileSync(new URL(name, dir)))
      // Some damage only shows when the rows are read.
      const readAll = () => {
        const db = openDatabase(bytes)
        for (const t of db.tables) db.rows(t.name, 1252)
      }
      expect(readAll).toThrow(DAMAGED)
    })
  }
})
