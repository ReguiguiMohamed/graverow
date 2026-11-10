// mdb-reader flips the bytes of its page buffer in place for negative values. This reads without writing.
export function readCurrency(buffer: Uint8Array): string {
  const view = new DataView(buffer.buffer, buffer.byteOffset, 8)
  const value = view.getBigInt64(0, true)
  const digits = (value < 0n ? -value : value).toString().padStart(5, '0')
  return `${value < 0n ? '-' : ''}${digits.slice(0, -4)}.${digits.slice(-4)}`
}
