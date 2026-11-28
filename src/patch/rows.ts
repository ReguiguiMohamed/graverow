interface DataPageFormat {
  pageSize: number
  dataPage: { recordCountOffset: number; record: { countOffset: number } }
}

type Slot = [page: Uint8Array, start: number, end: number]

const OFFSET_MASK = 0x1fff
const OVERFLOW = 0x4000
const SKIP = 0x8000

// mdb-reader skips overflow pointers and reads the moved row in place on its own page, which
// puts moved rows out of order. This follows each pointer so rows come back in slot order.
export function rowSlots(
  first: Uint8Array,
  format: DataPageFormat,
  getDataPage: (page: number) => Uint8Array,
): Slot[] {
  const slots: Slot[] = []
  const count = (page: Uint8Array) => readU16(page, format.dataPage.recordCountOffset)
  const slotAt = (page: Uint8Array, row: number) =>
    readU16(page, format.dataPage.record.countOffset + 2 + row * 2)
  const bounds = (page: Uint8Array, row: number): [number, number] => {
    const start = slotAt(page, row) & OFFSET_MASK
    const next =
      row === 0 ? format.pageSize : readU16(page, format.dataPage.record.countOffset + row * 2) & OFFSET_MASK
    return [start, next - 1]
  }

  for (let row = 0; row < count(first); row++) {
    let flags = slotAt(first, row)
    if (flags & SKIP) continue
    let page = first
    let at = row
    const seen = new Set<string>()
    while (flags & OVERFLOW) {
      const [start] = bounds(page, at)
      const pointer = readU32(page, start)
      at = pointer & 0xff
      const key = String(pointer)
      if (seen.has(key)) throw new Error('Overflow pointers form a loop')
      seen.add(key)
      page = getDataPage(pointer >>> 8)
      if (at >= count(page)) throw new Error('Overflow pointer is outside its page')
      flags = slotAt(page, at)
    }
    const [start, end] = bounds(page, at)
    slots.push([page, start, end])
  }
  return slots
}

// A deleted slot has both bits set. Its row is readable only when it is longer than a 4 byte
// pointer. Shorter ones are counted in `deleted` and left out of `slots`.
export function ghostSlots(
  page: Uint8Array,
  format: DataPageFormat,
): { deleted: number; slots: [number, number][] } {
  const slots: [number, number][] = []
  let deleted = 0
  const countOffset = format.dataPage.record.countOffset
  const count = readU16(page, format.dataPage.recordCountOffset)
  for (let row = 0; row < count; row++) {
    const flags = readU16(page, countOffset + 2 + row * 2)
    if ((flags & (SKIP | OVERFLOW)) !== (SKIP | OVERFLOW)) continue
    deleted++
    const start = flags & OFFSET_MASK
    const end = (row === 0 ? format.pageSize : readU16(page, countOffset + row * 2) & OFFSET_MASK) - 1
    if (end - start + 1 > 4) slots.push([start, end])
  }
  return { deleted, slots }
}

// A damaged count or offset can point past the page. Throw as Buffer.readUInt16LE does instead
// of reading undefined as 0.
function readU16(page: Uint8Array, at: number): number {
  if (at < 0 || at + 2 > page.length) throw new RangeError(`Offset ${at} is outside the page`)
  return page[at] | (page[at + 1] << 8)
}

function readU32(page: Uint8Array, at: number): number {
  return (readU16(page, at) | (readU16(page, at + 2) << 16)) >>> 0
}
