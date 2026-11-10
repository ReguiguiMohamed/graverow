import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadTable } from '../src/codepage'
import { exportZip } from '../src/export'
import { unwrapOle } from '../src/ole'
import { openDatabase, type Rescued } from '../src/read'

const fixture = (name: string) => new URL(`./fixtures/${name}`, import.meta.url)

interface Demo {
  Products: { ID: number; Name: string; Description: string; Photo: string | null; PhotoLength: number | null }[]
  Orders: { Customer: string }[]
}
const demo = JSON.parse(readFileSync(fixture('demo.json'), 'utf8')) as Demo

let SQL: SqlJsStatic
let db: Rescued

beforeAll(async () => {
  await loadTable(1252)
  await loadTable(1256)
  SQL = await initSqlJs()
  db = openDatabase(new Uint8Array(readFileSync(fixture('golpar-1998.mdb'))))
})

describe.skipIf(!process.env.NWIND_MDB)('Northwind', () => {
  it('opens and reads every table', () => {
    const nwind = openDatabase(new Uint8Array(readFileSync(process.env.NWIND_MDB!)))
    expect(nwind.jet3).toBe(true)
    expect(nwind.tables.length).toBeGreaterThan(0)
    for (const table of nwind.tables) {
      expect(nwind.rows(table.name, 1252)).toHaveLength(table.rowCount)
    }
  })
})

describe('golpar-1998.mdb', () => {
  it('opens as Jet 3 with header page 1256 and lists both tables', () => {
    expect(db.jet3).toBe(true)
    expect(db.codePageFromHeader).toBe(1256)
    expect(db.tables.map((t) => [t.name, t.rowCount])).toEqual([
      ['Products', 12],
      ['Orders', 20],
    ])
  })

  it('decodes Name, Description and Customer with 1256', () => {
    const products = db.rows('Products', 1256)
    expect(products.map((r) => r.Name)).toEqual(demo.Products.map((p) => p.Name))
    expect(products.map((r) => r.Description)).toEqual(demo.Products.map((p) => p.Description))
    expect(db.rows('Orders', 1256).map((r) => r.Customer)).toEqual(demo.Orders.map((o) => o.Customer))
  })

  it('does not decode Products.Name row 1 with 1252', () => {
    expect(db.rows('Products', 1252)[0].Name).not.toBe(demo.Products[0].Name)
  })

  it('unwraps photos 1 to 8 to bmp and leaves rows 9 to 12 empty', () => {
    const products = db.rows('Products', 1256)
    demo.Products.forEach((expected, i) => {
      const photo = products[i].Photo
      if (i < 8) {
        // PhotoLength is the length of the whole OLE value, wrapper included.
        const value = photo as Uint8Array
        expect(value.length).toBe(expected.PhotoLength)
        const ole = unwrapOle(value)
        expect(ole.ext).toBe('bmp')
        expect(new DataView(ole.data.buffer, ole.data.byteOffset).getUint32(2, true)).toBe(ole.data.length)
      } else {
        expect(photo).toBeNull()
      }
    })
  })

  it('exports images/Products/1_Photo.bmp to 8_Photo.bmp', () => {
    const zip = unzipSync(exportZip(db, 1256, SQL))
    const images = Object.keys(zip).filter((p) => p.startsWith('images/'))
    expect(images.sort()).toEqual(Array.from({ length: 8 }, (_, i) => `images/Products/${i + 1}_Photo.bmp`).sort())
  })
})
