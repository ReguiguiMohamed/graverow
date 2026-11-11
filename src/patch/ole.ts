interface PageRows {
  findPageRow(pageRow: number): Buffer
}

const THIS_PAGE = 0x80
const OTHER_PAGE = 0x40
const OTHER_PAGES = 0x00

// mdb-reader follows the chain of long value pages until a zero link. A damaged file can link
// the pages in a loop or end the chain early, so those throw instead of returning partial bytes.
export function readOLE(buffer: Buffer, _column: unknown, database: PageRows): Buffer {
  const length = buffer.readUIntLE(0, 3)
  const type = buffer.readUInt8(3)
  switch (type) {
    case THIS_PAGE:
      return buffer.subarray(12, 12 + length)
    case OTHER_PAGE:
      return database.findPageRow(buffer.readUInt32LE(4)).subarray(0, length)
    case OTHER_PAGES: {
      let pageRow = buffer.readInt32LE(4)
      const result = Buffer.alloc(length)
      const seen = new Set<number>()
      let offset = 0
      while (pageRow !== 0 && offset < length) {
        if (seen.has(pageRow)) throw new Error('OLE page chain is damaged')
        seen.add(pageRow)
        const rowBuffer = database.findPageRow(pageRow)
        if (rowBuffer.length <= 4) throw new Error('OLE page chain is damaged')
        pageRow = rowBuffer.readUInt32LE(0)
        const chunk = rowBuffer.subarray(4)
        chunk.copy(result, offset)
        offset += chunk.length
      }
      if (offset < length) throw new Error('OLE page chain is damaged')
      return result
    }
    default:
      throw new Error(`Unknown OLE type ${type}`)
  }
}
