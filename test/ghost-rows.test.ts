import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { openDatabase } from '../src/read'

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)))
const truth: Record<string, unknown>[] = JSON.parse(
  readFileSync(new URL('./fixtures/ghost-jackcess.json', import.meta.url), 'utf8'),
)

describe('deleted rows', () => {
  it('reads the deleted rows of a Jackcess file and keeps them out of the live rows', () => {
    const db = openDatabase(fixture('ghost-jackcess.mdb'))
    const { deleted, rows } = db.ghosts('Ghosts', 1252)
    expect(deleted).toBe(100)
    expect(rows).toHaveLength(100)

    const byId = new Map(rows.map((r) => [Number(r.ID), r]))
    expect(byId.size).toBe(100)
    for (const want of truth) {
      const got = byId.get(Number(want.ID))
      expect(got, `ID ${want.ID}`).toBeDefined()
      for (const [column, value] of Object.entries(want)) {
        const actual = got![column]
        if (column === 'Amount') expect(Number(actual)).toBe(Number(value))
        else if (column === 'Moment') expect((actual as Date).toISOString().slice(0, 10)).toBe(value)
        else expect(actual, `ID ${want.ID} ${column}`).toEqual(value)
      }
    }

    const live = db.rows('Ghosts', 1252)
    expect(live).toHaveLength(200)
    expect(live.some((r) => byId.has(Number(r.ID)))).toBe(false)
  })

  it('counts the deleted rows of a Jet 3 file and reads none', () => {
    const { deleted, rows } = openDatabase(fixture('ghost-jet3.mdb')).ghosts('Ghosts', 1252)
    expect(deleted).toBe(100)
    expect(rows).toHaveLength(0)
  })
})
