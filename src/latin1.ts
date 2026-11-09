// Each byte becomes the character with the same code, so recode() can get the bytes back.
export function decodeWindows1252(buffer: Buffer): string {
  return buffer.toString('latin1')
}
