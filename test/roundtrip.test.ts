import { unzipSync } from 'fflate'
import fc from 'fast-check'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { exportZip } from '../src/export'

let SQL: SqlJsStatic

beforeAll(async () => {
  SQL = await initSqlJs()
})

const TYPES = [
  'byte',
  'integer',
  'long',
  'bigint',
  'boolean',
  'float',
  'double',
  'binary',
  'text',
  'datetime',
  'oddDate',
  'bigintFull',
  'currency',
  'numeric',
  'memo',
  'repid',
  'datetimextended',
  'ole',
]
const COLUMN_TYPE: Record<string, string> = { oddDate: 'datetime', bigintFull: 'bigint' }

const wall = (d: Date) => d.toISOString().slice(0, -1)

const lenString = (s: string) => {
  const b = new Uint8Array(4 + s.length + 1)
  new DataView(b.buffer).setUint32(0, s.length + 1, true)
  b.set(Buffer.from(s, 'latin1'), 4)
  return b
}

const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0)
  return out
}

// Padding bytes stay below 0x40 so no image signature or 0x15 0x1c header appears by chance.
const padding = fc.uint8Array({ maxLength: 8, min: 0x20, max: 0x3f })
const tail = fc.uint8Array({ maxLength: 40 })
const SIGNATURES = [
  { ext: 'png', sig: [0x89, 0x50, 0x4e, 0x47] },
  { ext: 'jpg', sig: [0xff, 0xd8, 0xff] },
  { ext: 'gif', sig: [0x47, 0x49, 0x46, 0x38] },
]

type Ole = { bytes: Uint8Array; value: string; file?: { path: string; data: Uint8Array } }

const oleCase = fc.oneof(
  fc.tuple(fc.constantFrom(...SIGNATURES), padding, tail).map(([s, pad, rest]): Ole => {
    const data = Uint8Array.from([...s.sig, ...rest])
    return { bytes: Uint8Array.from([...pad, ...data]), value: s.ext, file: { path: s.ext, data } }
  }),
  fc.uint8Array({ minLength: 1, maxLength: 40, min: 0x20, max: 0x3f }).map(
    (bytes): Ole => ({ bytes, value: 'bin', file: { path: 'bin', data: bytes } }),
  ),
  fc.array(fc.integer({ min: 1, max: 255 }), { minLength: 1, maxLength: 30 }).map((codes): Ole => {
    const path = String.fromCharCode(...codes)
    const bytes = concat([
      Uint8Array.from([0x15, 0x1c, 4, 0, 0, 0, 0, 0, 1, 0, 0, 0]),
      lenString('StaticDib'),
      lenString(''),
      lenString(''),
      lenString(path),
    ])
    return { bytes, value: `linked: ${path}` }
  }),
)

const row = fc.record({
  ole: oleCase,
  bigintFull: fc.bigInt({ min: -(2n ** 63n), max: 2n ** 63n - 1n }),
  currency: fc.stringMatching(/^-?\d{1,19}\.\d{4}$/),
  numeric: fc.stringMatching(/^-?\d{1,28}(\.\d{1,10})?$/),
  memo: fc.string({ maxLength: 2000 }),
  repid: fc.uuid().chain((id) => fc.constantFrom(id, id.toUpperCase())),
  datetimextended: fc.string(),
  byte: fc.integer({ min: 0, max: 255 }),
  integer: fc.integer({ min: -32768, max: 32767 }),
  long: fc.integer({ min: -2147483648, max: 2147483647 }),
  bigint: fc.bigInt({ min: BigInt(Number.MIN_SAFE_INTEGER), max: BigInt(Number.MAX_SAFE_INTEGER) }),
  boolean: fc.boolean(),
  float: fc.double({ noNaN: true, noDefaultInfinity: true }),
  double: fc.double({ noNaN: true, noDefaultInfinity: true }),
  binary: fc.uint8Array({ minLength: 1 }),
  text: fc.string(),
  datetime: fc.date({ min: new Date('1000-01-01T00:00:00Z'), max: new Date('9999-12-31T23:59:59Z'), noInvalidDate: true }),
  oddDate: fc.oneof(
    fc.constant(NaN),
    fc.constant(Infinity),
    fc.constant(-Infinity),
    fc.double({ min: 1e16, max: 1e300, noNaN: true }),
    fc.double({ min: -1e300, max: -1e16, noNaN: true }),
  ),
})

describe('export round trip', () => {
  it('keeps the value of every column type', () => {
    fc.assert(
      fc.property(fc.array(row, { minLength: 1, maxLength: 5 }), (rows) => {
        const db = {
          tables: [
            {
              name: 'T',
              rowCount: rows.length,
              columns: TYPES.map((name) => ({ name, type: COLUMN_TYPE[name] ?? name })),
            },
          ],
          label: (name: string) => name,
          rows: () => rows.map((r) => ({ ...r, ole: r.ole.bytes })),
          ghosts: () => ({ deleted: 0, rows: [] }),
        } as unknown as Parameters<typeof exportZip>[0]
        const zip = unzipSync(exportZip(db, 1252, SQL))
        const sqlite = new SQL.Database(zip['database.sqlite'])
        try {
          const imagePath = (i: number, ext: string) => `images/T/${i + 1}_ole.${ext}`
          const images = rows.flatMap((r, i) => (r.ole.file ? [[imagePath(i, r.ole.file.path), r.ole.file.data] as const] : []))
          expect(Object.keys(zip).sort()).toEqual(['database.sqlite', ...images.map(([p]) => p)].sort())
          for (const [path, data] of images) expect(zip[path]).toEqual(data)
          // CAST to TEXT keeps the 64-bit value exact, which a JavaScript number read back would round.
          const select = TYPES.map((t) => (t === 'bigintFull' ? 'CAST("bigintFull" AS TEXT)' : `"${t}"`))
          const kinds = ['bigintFull', 'currency', 'numeric'].map((t) => `typeof("${t}")`)
          const got = sqlite.exec(`SELECT ${[...select, ...kinds].join(', ')} FROM T`)[0].values
          expect(got).toHaveLength(rows.length)
          rows.forEach((want, i) => {
            const [byte, integer, long, bigint, boolean, float, double, binary, text, datetime, oddDate, bigintFull, currency, numeric, memo, repid, datetimextended, ole, ...kinds] = got[i]
            expect(byte).toBe(want.byte)
            expect(integer).toBe(want.integer)
            expect(long).toBe(want.long)
            expect(bigint).toBe(Number(want.bigint))
            expect(boolean).toBe(want.boolean ? 1 : 0)
            expect(float === want.float).toBe(true)
            expect(double === want.double).toBe(true)
            expect(binary).toEqual(want.binary)
            expect(text).toBe(want.text)
            expect(datetime).toBe(wall(want.datetime))
            expect(oddDate).toBe(Number.isNaN(want.oddDate) ? null : want.oddDate)
            expect(bigintFull).toBe(String(want.bigintFull))
            expect(currency).toBe(want.currency)
            expect(numeric).toBe(want.numeric)
            expect(kinds).toEqual(['integer', 'text', 'text'])
            expect(memo).toBe(want.memo)
            expect(repid).toBe(`{${want.repid.toUpperCase()}}`)
            expect(datetimextended).toBe(want.datetimextended)
            const image = want.ole.file && imagePath(i, want.ole.file.path)
            expect(ole).toBe(image ?? want.ole.value)
          })
        } finally {
          sqlite.close()
        }
      }),
    )
    // Alone this takes under a second. Beside the other files' properties it can pass 5 seconds.
  }, 30_000)
})
