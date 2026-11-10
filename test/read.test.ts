import { readFileSync } from 'node:fs'
import MDBReader from 'mdb-reader'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadTable } from '../src/codepage'
import { readCurrency } from '../src/patch/currency'
import { readRepID } from '../src/patch/repid'
import { DAMAGED, NOT_ACCESS, openDatabase, PASSWORD_NOTE, rc4 } from '../src/read'

const fixture = (name: string) => new URL(`./fixtures/${name}`, import.meta.url)
const mdb = new Uint8Array(readFileSync(fixture('password-jet3.mdb')))
const expected = JSON.parse(readFileSync(fixture('password-jet3.json'), 'utf8')) as {
  tables: Record<string, { columns: string[]; rows: Record<string, unknown>[] }>
}

const points = (s: string) => Array.from(s, (c) => c.codePointAt(0))

beforeAll(() => loadTable(1252))

describe('rc4', () => {
  it('matches the published Key / Plaintext vector', () => {
    const out = rc4(new TextEncoder().encode('Key'), new TextEncoder().encode('Plaintext'))
    expect(Buffer.from(out).toString('hex')).toBe('bbf316e8d940af0ad3')
  })
})

describe('header', () => {
  it('reads the Jet version byte', () => {
    expect(mdb[0x14]).toBe(0)
    expect(openDatabase(mdb).jet3).toBe(true)
  })

  it('reads the code page of a file Jet made', () => {
    expect(openDatabase(mdb).codePageFromHeader).toBe(1252)
  })

  it('reads another code page from the encrypted header', () => {
    const changed = mdb.slice()
    const plain = rc4(Uint8Array.of(0xc7, 0xda, 0x39, 0x6b), changed.subarray(0x18, 0x18 + 126))
    plain[0x3c - 0x18] = 1251 & 255
    plain[0x3c - 0x18 + 1] = 1251 >> 8
    changed.set(rc4(Uint8Array.of(0xc7, 0xda, 0x39, 0x6b), plain), 0x18)
    expect(openDatabase(changed).codePageFromHeader).toBe(1251)
  })
})

describe('tables', () => {
  // Offsets in a Jet 3 MSysObjects record: column count, Id, ParentId, then Type, two dates, Flags.
  const TYPE_AT = 9
  const FLAGS_AT = 27
  function patched(change: (record: Uint8Array) => void): Uint8Array {
    const copy = mdb.slice()
    const at = Buffer.from(copy).indexOf('People')
    const page = copy.subarray(Math.floor(at / 2048) * 2048, Math.floor(at / 2048) * 2048 + 2048)
    const view = new DataView(page.buffer, page.byteOffset, 2048)
    for (let r = 0; r < view.getUint16(8, true); r++) {
      const start = view.getUint16(10 + 2 * r, true) & 0x1fff
      const end = r === 0 ? 2048 : view.getUint16(8 + 2 * r, true) & 0x1fff
      if (Buffer.from(page.subarray(start, end)).includes('People')) change(page.subarray(start, end))
    }
    return copy
  }

  it('lists user tables with their row counts and hides system tables', () => {
    const raw = new MDBReader(Buffer.from(mdb))
    expect(raw.getTableNames({ systemTables: true }).some((n) => n.startsWith('MSys'))).toBe(true)

    const db = openDatabase(mdb)
    expect(db.tables.map((t) => [t.name, t.rowCount])).toEqual([['People', 3]])
    expect(db.skippedLinked).toBe(0)
  })

  it('hides a table by its flags, not by its name', () => {
    const db = openDatabase(patched((r) => (r[FLAGS_AT + 3] = 0x80)))
    expect(db.tables).toEqual([])
    expect(db.skippedLinked).toBe(0)
  })

  it('leaves out linked tables and counts them', () => {
    const db = openDatabase(patched((r) => (r[TYPE_AT] = 6)))
    expect(db.tables).toEqual([])
    expect(db.skippedLinked).toBe(1)
  })
})


describe('password file', () => {
  it('opens without the password and says so', () => {
    const db = openDatabase(mdb)
    expect(db.hasPassword).toBe(true)
    expect(PASSWORD_NOTE).toBe('This database has a password. It was read without it.')
  })

  it('gives the rows in the JSON', () => {
    const db = openDatabase(mdb)
    const want = expected.tables.People
    const got = db.rows('People', 1252)
    expect(got.map((r) => Object.keys(r))).toEqual(got.map(() => want.columns))
    expect(got.map((r) => ({ ...r, Name: points(r.Name as string) }))).toEqual(want.rows)
  })

  it('gives the same rows when read twice', () => {
    const db = openDatabase(mdb)
    expect(db.rows('People', 1252)).toEqual(db.rows('People', 1252))
  })
})

describe('files that are not readable', () => {
  it('says a text file is not an Access database', () => {
    const text = new TextEncoder().encode('Just some text, long enough to look like a file. '.repeat(100))
    expect(() => openDatabase(text)).toThrow(new Error(NOT_ACCESS))
    expect(NOT_ACCESS).toBe('This file is not an Access database.')
  })

  it('says a cut file is damaged', () => {
    expect(() => openDatabase(mdb.slice(0, 2048))).toThrow(new Error(DAMAGED))
    expect(DAMAGED).toBe('This Access database is damaged and cannot be read.')
  })
})

describe('currency', () => {
  const bytesOf = (n: bigint) => {
    const out = new Uint8Array(8)
    new DataView(out.buffer).setBigInt64(0, n, true)
    return out
  }

  it.each([
    [(1n << 63n) - 1n, '922337203685477.5807'],
    [-(1n << 63n), '-922337203685477.5808'],
    [1n, '0.0001'],
    [-1n, '-0.0001'],
    [0n, '0.0000'],
    [123456n, '12.3456'],
  ])('reads %s twice with the same text and the same bytes', (n, text) => {
    const bytes = bytesOf(n)
    const before = bytes.slice()
    expect(readCurrency(bytes)).toBe(text)
    expect(readCurrency(bytes)).toBe(text)
    expect(bytes).toEqual(before)
  })
})

describe('replication id', () => {
  it('reads twice with the same text and the same bytes', () => {
    const bytes = Uint8Array.from({ length: 16 }, (_, i) => i + 1)
    const before = bytes.slice()
    const text = '04030201-0605-0807-090a-0b0c0d0e0f10'
    expect(readRepID(bytes)).toBe(text)
    expect(readRepID(bytes)).toBe(text)
    expect(bytes).toEqual(before)
  })
})
