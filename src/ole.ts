export interface Ole {
  kind: 'image' | 'file' | 'link' | 'bin'
  ext: string
  mime: string | null
  data: Uint8Array
  name?: string
  link?: string
}

const CFB_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
const END = 0xfffffffe

const IMAGES = [
  { ext: 'jpg', mime: 'image/jpeg', sig: [0xff, 0xd8, 0xff] },
  { ext: 'png', mime: 'image/png', sig: [0x89, 0x50, 0x4e, 0x47] },
  { ext: 'gif', mime: 'image/gif', sig: [0x47, 0x49, 0x46, 0x38] },
  { ext: 'tif', mime: 'image/tiff', sig: [0x49, 0x49, 0x2a, 0x00] },
  { ext: 'tif', mime: 'image/tiff', sig: [0x4d, 0x4d, 0x00, 0x2a] },
  { ext: 'wmf', mime: 'image/wmf', sig: [0xd7, 0xcd, 0xc6, 0x9a] },
]

const COMPOUND_EXT: Record<string, string> = {
  'word.document.12': 'docx',
  'word.document.8': 'doc',
  'excel.sheet.12': 'xlsx',
  'excel.sheet.8': 'xls',
  'powerpoint.show.12': 'pptx',
  'powerpoint.show.8': 'ppt',
}

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength)
const latin1 = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('')
const utf16 = (b: Uint8Array) => new TextDecoder('utf-16le').decode(b)
const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((c, i) => b[at + i] === c)
const noNul = (s: string) => s.replace(/\0+$/, '')

const bin = (data: Uint8Array): Ole => ({ kind: 'bin', ext: 'bin', mime: null, data })
const link = (path: string): Ole => ({
  kind: 'link',
  ext: 'link',
  mime: null,
  data: new Uint8Array(0),
  link: path,
})

function imageAt(b: Uint8Array, i: number): Ole | null {
  if (b[i] === 0x42 && b[i + 1] === 0x4d && i + 6 <= b.length) {
    const size = view(b).getUint32(i + 2, true)
    if (size >= 26 && i + size <= b.length) {
      return { kind: 'image', ext: 'bmp', mime: 'image/bmp', data: b.subarray(i, i + size) }
    }
    return null
  }
  const hit = IMAGES.find((m) => startsWith(b, m.sig, i))
  return hit ? { kind: 'image', ext: hit.ext, mime: hit.mime, data: b.subarray(i) } : null
}

function scan(b: Uint8Array, whole: Uint8Array): Ole {
  for (let i = 0; i < b.length; i++) {
    const found = imageAt(b, i)
    if (found) return found
  }
  return bin(whole)
}

// Follows a chain of sectors. The seen set stops a loop in a damaged file.
function chain(start: number, table: number[], read: (n: number) => Uint8Array): Uint8Array {
  const parts: Uint8Array[] = []
  const seen = new Set<number>()
  for (let n = start; n !== END; n = table[n]) {
    if (seen.has(n) || n >= table.length) throw new Error('bad chain')
    seen.add(n)
    parts.push(read(n))
  }
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

const u32s = (b: Uint8Array) => {
  const v = view(b)
  return Array.from({ length: b.length >> 2 }, (_, i) => v.getUint32(i * 4, true))
}

function readCompound(b: Uint8Array): Map<string, Uint8Array> {
  const v = view(b)
  const size = 1 << v.getUint16(30, true)
  const miniSize = 1 << v.getUint16(32, true)
  if ((size !== 512 && size !== 4096) || miniSize !== 64) throw new Error('bad sector size')
  const sector = (n: number) => {
    const at = (n + 1) * size
    if (at + size > b.length) throw new Error('sector outside file')
    return b.subarray(at, at + size)
  }
  const fat: number[] = []
  for (let i = 0; i < Math.min(v.getUint32(44, true), 109); i++) {
    fat.push(...u32s(sector(v.getUint32(76 + 4 * i, true))))
  }
  const dir = chain(v.getUint32(48, true), fat, sector)
  const dv = view(dir)
  const entries: { name: string; type: number; start: number; size: number }[] = []
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const type = dir[o + 66]
    if (!type) continue
    const nameLen = dv.getUint16(o + 64, true)
    entries.push({
      name: utf16(dir.subarray(o, o + Math.max(nameLen - 2, 0))),
      type,
      start: dv.getUint32(o + 116, true),
      size: dv.getUint32(o + 120, true),
    })
  }
  if (entries[0]?.type !== 5) throw new Error('no root entry')
  const root = entries[0]
  const ministream = root.size ? chain(root.start, fat, sector).subarray(0, root.size) : new Uint8Array(0)
  const miniFatStart = v.getUint32(60, true)
  const minifat = v.getUint32(64, true) ? u32s(chain(miniFatStart, fat, sector)) : []
  const mini = (n: number) => {
    if (n * miniSize + miniSize > ministream.length) throw new Error('mini sector outside stream')
    return ministream.subarray(n * miniSize, (n + 1) * miniSize)
  }
  const cutoff = v.getUint32(56, true)
  const streams = new Map<string, Uint8Array>()
  for (const e of entries) {
    if (e.type !== 2 || streams.has(e.name)) continue
    const data = e.size < cutoff ? chain(e.start, minifat, mini) : chain(e.start, fat, sector)
    if (data.length < e.size) throw new Error('truncated stream')
    streams.set(e.name, data.subarray(0, e.size))
  }
  return streams
}

// Layout of the \x01Ole stream of an Access.OLE2Link object: oracle/ole-real/link-layout.json.
function linkPath(s: Uint8Array): string {
  const v = view(s)
  const moniker = 24 + v.getUint32(20, true)
  const ansiLen = v.getUint32(moniker + 18, true)
  const end = moniker + 22 + ansiLen
  const unicode = end + 24
  if (v.getUint32(unicode, true) > 0) {
    const n = v.getUint32(unicode + 4, true)
    return noNul(utf16(s.subarray(unicode + 10, unicode + 10 + n)))
  }
  return noNul(latin1(s.subarray(moniker + 22, end)))
}

function pack(native: Uint8Array, whole: Uint8Array): Ole {
  const v = view(native)
  if (v.getUint16(0, true) !== 2) return scan(native, whole)
  let p = 2
  const zeroTerm = () => {
    const end = native.indexOf(0, p)
    if (end < 0) throw new Error('unterminated string')
    const s = latin1(native.subarray(p, end))
    p = end + 1
    return s
  }
  let name = zeroTerm()
  const path = zeroTerm()
  const type = v.getUint32(p, true)
  p += 4
  if (type === 0x010000) return link(path)
  if (type !== 0x030000) return scan(native, whole)
  p += 4 + v.getUint32(p, true)
  const dataLen = v.getUint32(p, true)
  const data = native.subarray(p + 4, p + 4 + dataLen)
  p += 4 + dataLen
  // The UTF-16 copies after the data are in the order local path, name, path.
  const wide: string[] = []
  while (p + 4 <= native.length && wide.length < 3) {
    const n = v.getUint32(p, true)
    wide.push(noNul(utf16(native.subarray(p + 4, p + 4 + 2 * n))))
    p += 4 + 2 * n
  }
  if (wide[1]) name = wide[1]
  const image = imageAt(data, 0)
  if (image) return { ...image, name }
  const ext = name.match(/\.([A-Za-z0-9]{1,10})$/)?.[1].toLowerCase() ?? 'bin'
  return { kind: 'file', ext, mime: null, data, name }
}

function parse(b: Uint8Array): Ole {
  if (b[0] !== 0x15 || b[1] !== 0x1c) return scan(b, b)
  const v = view(b)
  let p = v.getUint16(2, true)
  const u32 = () => {
    p += 4
    return v.getUint32(p - 4, true)
  }
  const str = () => {
    const n = u32()
    p += n
    return noNul(latin1(b.subarray(p - n, p)))
  }
  u32()
  const format = u32()
  const cls = str().toLowerCase()
  str()
  str()
  if (format === 1) return link(str())
  const size = u32()
  const native = b.subarray(p, p + size)
  if (cls === 'access.ole2link') return link(linkPath(readCompound(native).get('\x01Ole')!))
  if (cls === 'package') return pack(native, b)
  if (startsWith(native, CFB_SIGNATURE)) {
    const data = readCompound(native).get('Package')
    return data ? { kind: 'file', ext: COMPOUND_EXT[cls] ?? 'bin', mime: null, data } : bin(b)
  }
  return scan(native, b)
}

export function unwrapOle(bytes: Uint8Array): Ole {
  try {
    return parse(bytes)
  } catch {
    return bin(bytes)
  }
}
