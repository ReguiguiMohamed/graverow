// Same text as mdb-reader's reader, without the in place byte swaps.
export function readRepID(buffer: Uint8Array): string {
  const hex = (...at: number[]) => at.map((i) => buffer[i].toString(16).padStart(2, '0')).join('')
  return [hex(3, 2, 1, 0), hex(5, 4), hex(7, 6), hex(8, 9), hex(10, 11, 12, 13, 14, 15)].join('-')
}
