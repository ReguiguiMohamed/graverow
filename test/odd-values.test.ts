import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import initSqlJs from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadTable } from '../src/codepage'
import { exportZip } from '../src/export'
import { openDatabase } from '../src/read'

beforeAll(() => loadTable(1252))

describe('dates Jet cannot hold', () => {
  it('exports the stored number, NULL for NaN, and keeps other dates as text', async () => {
    const SQL = await initSqlJs()
    const mdb = new Uint8Array(readFileSync(new URL('./fixtures/bad-date.mdb', import.meta.url)))
    const files = unzipSync(exportZip(openDatabase(mdb), 1252, SQL))
    const sqlite = new SQL.Database(files['database.sqlite'])
    try {
      const result = sqlite.exec('SELECT ID, Moment FROM Ghosts WHERE ID IN (1, 2, 3) ORDER BY ID')
      expect(result[0].values).toEqual([
        [1, null],
        [2, 1000000000],
        [3, '2000-01-04T00:00:00.000'],
      ])
    } finally {
      sqlite.close()
    }
  })
})
