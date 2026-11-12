import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadTable } from '../src/codepage'
import { openDatabase } from '../src/read'

beforeAll(() => loadTable(1252))

describe('memo that spans many rows', () => {
  it('reads every character of a valid long memo', () => {
    const bytes = new Uint8Array(readFileSync(new URL('./fixtures/memo-70000.mdb', import.meta.url)))
    const rows = openDatabase(bytes).rows('Types', 1252)
    const notes = rows.map((r) => r.Note)
    expect(notes[0]).toBe('memo1')
    expect(notes[1]).toBe('memo2')
    expect(notes[2]).toBe('M'.repeat(70000))
    expect(notes[3]).toBe('M'.repeat(70000))
  })
})
