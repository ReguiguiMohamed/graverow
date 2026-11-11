import { describe, expect, it } from 'vitest'
import { readOLE } from '../src/patch/ole'

function header(length: number, type: number, link: number): Buffer {
  const b = Buffer.alloc(12)
  b.writeUIntLE(length, 0, 3)
  b.writeUInt8(type, 3)
  b.writeUInt32LE(link, 4)
  return b
}

function row(next: number, payload: number[]): Buffer {
  const b = Buffer.alloc(4 + payload.length)
  b.writeUInt32LE(next, 0)
  Buffer.from(payload).copy(b, 4)
  return b
}

// Throws after a bounded number of reads, so code that loops forever fails instead of hanging.
function pages(rows: Record<number, Buffer>) {
  let reads = 0
  return {
    findPageRow(pageRow: number): Buffer {
      if (++reads > 1000) throw new Error('read too many pages')
      return rows[pageRow]
    },
  }
}

describe('readOLE on damaged page chains', () => {
  it('reads a normal chain', () => {
    const db = pages({ 256: row(512, [1, 2, 3]), 512: row(0, [4, 5]) })
    expect([...readOLE(header(5, 0x00, 256), null, db)]).toEqual([1, 2, 3, 4, 5])
  })

  it('rejects a page that links to itself before the length is filled', () => {
    const db = pages({ 256: row(256, [1, 2, 3]) })
    expect(() => readOLE(header(1_000_000, 0x00, 256), null, db)).toThrow('damaged')
  })

  it('rejects two pages that link to each other', () => {
    const db = pages({ 256: row(512, [1]), 512: row(256, [2]) })
    expect(() => readOLE(header(1_000_000, 0x00, 256), null, db)).toThrow('damaged')
  })

  it('rejects a chain that ends before the length is filled', () => {
    const db = pages({ 256: row(0, [1, 2]) })
    expect(() => readOLE(header(5, 0x00, 256), null, db)).toThrow('damaged')
  })

  it('rejects a page row with no data', () => {
    const db = pages({ 256: row(0, []) })
    expect(() => readOLE(header(5, 0x00, 256), null, db)).toThrow('damaged')
  })

  it('stops reading once the length is filled', () => {
    const db = pages({ 256: row(256, [1, 2, 3, 4]) })
    expect([...readOLE(header(4, 0x00, 256), null, db)]).toEqual([1, 2, 3, 4])
  })
})
