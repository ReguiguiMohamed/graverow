import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DAMAGED, openDatabase } from '../src/read'

const fixture = (path: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${path}`, import.meta.url)))

describe('rows that Access moved', () => {
  it('come back in slot order', () => {
    const rows = openDatabase(fixture('jackcess-019.mdb')).rows('Table1', 1252)
    expect(rows.map((r) => r.data1)).toEqual(['row1col1', 'row2col1', null, 'row4col1', null, null, 'row7col1'])
    expect(rows.map((r) => r.data3)).toEqual([null, 'row2col3', 'row3col3', 'row4col2', 'row5col2', 'row6col2', null])
  })

  it('a loop of overflow pointers gives the damaged-file error quickly', () => {
    const start = Date.now()
    const read = () => {
      const db = openDatabase(fixture('damaged/overflow-loop.mdb'))
      for (const t of db.tables) db.rows(t.name, 1252)
    }
    expect(read).toThrow(DAMAGED)
    expect(Date.now() - start).toBeLessThan(2000)
  })
})
