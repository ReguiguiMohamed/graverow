// mdb-reader flips the bytes of its page buffer in place for negative values. This reads without writing.
export function readCurrency(buffer: Uint8Array): string {
  // The view ends with the field, so a short field throws instead of reading the bytes after it.
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  const value = view.getBigInt64(0, true)
  const digits = (value < 0n ? -value : value).toString().padStart(5, '0')
  return `${value < 0n ? '-' : ''}${digits.slice(0, -4)}.${digits.slice(-4)}`
}
