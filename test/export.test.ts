import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadTable } from '../src/codepage'
import { exportZip, nameMaker } from '../src/export'
import { DAMAGED, openDatabase } from '../src/read'

const fixture = (name: string) => new URL(`./fixtures/${name}`, import.meta.url)
const raw = JSON.parse(readFileSync(fixture('hard-names-raw.json'), 'utf8')) as {
  tables: { name: string; rows: unknown[][] }[]
}

let SQL: SqlJsStatic
let zip: Record<string, Uint8Array>

beforeAll(async () => {
  await loadTable(1252)
  SQL = await initSqlJs()
  const db = openDatabase(new Uint8Array(readFileSync(fixture('hard-names.mdb'))))
  zip = unzipSync(exportZip(db, 1252, SQL))
})

describe('hard names export', () => {
  it('holds 128 files under images/', () => {
    expect(Object.keys(zip).filter((p) => p.startsWith('images/'))).toHaveLength(128)
  })

  it('uses safe, distinct paths', () => {
    const paths = Object.keys(zip).filter((p) => p !== 'database.sqlite')
    for (const path of paths) {
      const parts = path.split('/')
      expect(parts).toHaveLength(3)
      expect(parts[0]).toBe('images')
      expect(path).not.toMatch(/[<>:"\\|?*\u0000-\u001f]/)
      for (const part of parts) {
        expect(part).not.toMatch(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i)
        expect(part).not.toMatch(/[. ]$/)
      }
    }
    expect(new Set(paths.map((p) => p.toLowerCase())).size).toBe(paths.length)
  })

  it('writes a SQLite file with the table names of the raw file', () => {
    const sqlite = new SQL.Database(zip['database.sqlite'])
    const names = sqlite.exec("SELECT name FROM sqlite_master WHERE type = 'table'")[0].values.map((r) => r[0] as string)
    sqlite.close()
    expect([...names].sort()).toEqual(raw.tables.map((t) => t.name).sort())
  })

  it('keeps currency and numeric exact as TEXT', () => {
    const sqlite = new SQL.Database(zip['database.sqlite'])
    const got = sqlite.exec('SELECT ID, typeof(Amount), Amount FROM Money ORDER BY ID')[0].values
    sqlite.close()
    const want = raw.tables.find((t) => t.name === 'Money')!.rows
    expect(got.map((r) => r[1])).toEqual(want.map(() => 'text'))
    expect(got.map((r) => r[2])).toEqual(want.map((r) => r[1]))
  })
})

describe('deleted rows export', () => {
  it('writes the deleted rows of a table to "<table> (deleted)"', () => {
    const db = openDatabase(new Uint8Array(readFileSync(fixture('ghost-jackcess.mdb'))))
    const sqlite = new SQL.Database(unzipSync(exportZip(db, 1252, SQL))['database.sqlite'])
    const count = (t: string) => sqlite.exec(`SELECT COUNT(*) FROM "${t}"`)[0].values[0][0]
    const got = [count('Ghosts (deleted)'), count('Ghosts')]
    sqlite.close()
    expect(got).toEqual([100, 200])
  })
})

describe('replication ID export', () => {
  it('writes upper case GUIDs with braces', () => {
    const db = {
      tables: [{ name: 'T', rowCount: 1, columns: [{ name: 'G', type: 'repid' }] }],
      label: (name: string) => name,
      rows: () => [{ G: '8e39276a-bca8-4ac4-891e-49911d8438dd' }],
      ghosts: () => ({ deleted: 0, rows: [] }),
    } as unknown as Parameters<typeof exportZip>[0]
    const sqlite = new SQL.Database(unzipSync(exportZip(db, 1252, SQL))['database.sqlite'])
    const got = sqlite.exec('SELECT G FROM T')[0].values[0][0]
    sqlite.close()
    expect(got).toBe('{8E39276A-BCA8-4AC4-891E-49911D8438DD}')
  })
})

describe('boolean export', () => {
  it('writes true as 1 and false as 0', () => {
    const db = {
      tables: [{ name: 'T', rowCount: 2, columns: [{ name: 'B', type: 'boolean' }] }],
      label: (name: string) => name,
      rows: () => [{ B: true }, { B: false }],
      ghosts: () => ({ deleted: 0, rows: [] }),
    } as unknown as Parameters<typeof exportZip>[0]
    const sqlite = new SQL.Database(unzipSync(exportZip(db, 1252, SQL))['database.sqlite'])
    const got = sqlite.exec('SELECT B FROM T')[0].values.map((r) => r[0])
    sqlite.close()
    expect(got).toEqual([1, 0])
  })
})

describe('linked OLE export', () => {
  it('writes the link path with a "linked: " prefix and no image file', () => {
    const str = (s: string) => {
      const b = new Uint8Array(4 + s.length + 1)
      new DataView(b.buffer).setUint32(0, s.length + 1, true)
      b.set(Buffer.from(s, 'latin1'), 4)
      return b
    }
    const parts = [
      Uint8Array.from([0x15, 0x1c, 4, 0, 0, 0, 0, 0, 1, 0, 0, 0]),
      str('StaticDib'),
      str(''),
      str(''),
      str('C:\\pics\\a.bmp'),
    ]
    const ole = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
    parts.reduce((at, p) => (ole.set(p, at), at + p.length), 0)
    const db = {
      tables: [{ name: 'T', rowCount: 1, columns: [{ name: 'O', type: 'ole' }] }],
      label: (name: string) => name,
      rows: () => [{ O: ole }],
      ghosts: () => ({ deleted: 0, rows: [] }),
    } as unknown as Parameters<typeof exportZip>[0]
    const out = unzipSync(exportZip(db, 1252, SQL))
    const sqlite = new SQL.Database(out['database.sqlite'])
    const got = sqlite.exec('SELECT O FROM T')[0].values[0][0]
    sqlite.close()
    expect(got).toBe('linked: C:\\pics\\a.bmp')
    expect(Object.keys(out)).toEqual(['database.sqlite'])
  })
})

describe('nameMaker', () => {
  it('gives x, X and x~2 three distinct names', () => {
    const make = nameMaker()
    const names = ['x', 'X', 'x~2'].map(make)
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(3)
  })

  it('numbers case-insensitive duplicates with a tilde suffix', () => {
    const make = nameMaker()
    expect(['x', 'X', 'x', 'a', 'A'].map(make)).toEqual(['x', 'X~2', 'x~3', 'a', 'A~2'])
  })

  it('replaces bad characters and reserved names', () => {
    const make = nameMaker()
    expect(make('a:b')).toBe('a_b')
    expect(make('con')).toBe('_con')
    expect(make('end. ')).toBe('end')
    expect(make('..')).toBe('_')
  })
})

describe('damaged names', () => {
  const stub = (name: string) =>
    ({
      tables: [{ name, columns: [{ name: 'ID', type: 'long' }] }],
      label: (n: string) => n,
      rows: () => [],
      ghosts: () => ({ deleted: 0, rows: [] }),
    }) as unknown as Parameters<typeof exportZip>[0]

  it('reports a damaged file for a table name holding a NUL', () => {
    expect(() => exportZip(stub('ID\u0004Name\u00ff\u00ff\u0000x'), 1252, SQL)).toThrow(DAMAGED)
  })

  it('reports a damaged file when table names repeat, even in ASCII case', () => {
    const db = (names: string[]) =>
      ({
        tables: names.map((name) => ({ name, rowCount: 1, columns: [{ name: 'ID', type: 'long' }] })),
        label: (n: string) => n,
        rows: () => [{ ID: 1 }],
        ghosts: () => ({ deleted: 0, rows: [] }),
      }) as unknown as Parameters<typeof exportZip>[0]
    expect(() => exportZip(db(['aXb', 'aXb']), 1252, SQL)).toThrow(DAMAGED)
    expect(() => exportZip(db(['aXb', 'AXB']), 1252, SQL)).toThrow(DAMAGED)
  })

  it('reports a damaged file when column names repeat in one table', () => {
    const db = {
      tables: [{ name: 'T', rowCount: 1, columns: [{ name: 'v', type: 'long' }, { name: 'V', type: 'long' }] }],
      label: (n: string) => n,
      rows: () => [{ v: 1, V: 2 }],
      ghosts: () => ({ deleted: 0, rows: [] }),
    } as unknown as Parameters<typeof exportZip>[0]
    expect(() => exportZip(db, 1252, SQL)).toThrow(DAMAGED)
  })

  it('keeps names that SQLite treats as distinct unchanged', () => {
    const db = {
      tables: [
        { name: 'é', rowCount: 1, columns: [{ name: 'ID', type: 'long' }] },
        { name: 'É', rowCount: 1, columns: [{ name: 'ID', type: 'long' }] },
        { name: 'Orders', rowCount: 1, columns: [{ name: 'ID', type: 'long' }] },
      ],
      label: (n: string) => n,
      rows: () => [{ ID: 1 }],
      ghosts: () => ({ deleted: 0, rows: [] }),
    } as unknown as Parameters<typeof exportZip>[0]
    const sqlite = new SQL.Database(unzipSync(exportZip(db, 1252, SQL))['database.sqlite'])
    const names = sqlite.exec("SELECT name FROM sqlite_master WHERE type = 'table'")[0].values.map((r) => r[0])
    sqlite.close()
    expect(names).toEqual(['é', 'É', 'Orders'])
  })

  it('still exports a valid name', () => {
    expect(() => exportZip(stub('Orders'), 1252, SQL)).not.toThrow()
  })
})
