import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { unwrapOle } from '../src/ole'

interface Expected {
  file: string
  kind: string
  ext: string
  name: string | null
  length: number | null
  sha256: string | null
  link: string | null
}

const fixture = (name: string) => new URL(`./fixtures/ole/${name}`, import.meta.url)
const expected: Expected[] = JSON.parse(readFileSync(fixture('expected.json'), 'utf8'))

const cat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}
const u16 = (n: number) => Uint8Array.of(n & 255, (n >> 8) & 255)
const u32 = (n: number) => Uint8Array.of(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255)
const ascii = (s: string) => Uint8Array.from(s, (c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : 63))
const zeroTerm = (s: string) => cat(ascii(s), Uint8Array.of(0))
const utf16 = (s: string) => Uint8Array.from(Buffer.from(s, 'utf16le'))
const wide = (s: string) => cat(u32(s.length), utf16(s))

// The Access wrapper and the OLE1 header, as Jackcess writes them.
function oleValue(cls: string, native: Uint8Array, format = 2): Uint8Array {
  const pretty = zeroTerm('Object')
  const className = zeroTerm(cls)
  const headerLen = 20 + pretty.length + className.length
  return cat(
    u16(0x1c15),
    u16(headerLen),
    u32(2),
    u16(pretty.length),
    u16(className.length),
    u16(20),
    u16(20 + pretty.length),
    u32(0xffffffff),
    pretty,
    className,
    u32(0x501),
    u32(format),
    u32(className.length),
    className,
    new Uint8Array(8),
    u32(native.length),
    native,
  )
}

function packageNative(name: string, data: Uint8Array): Uint8Array {
  const path = 'C:\\temp\\' + name
  return cat(
    u16(2),
    zeroTerm(name),
    zeroTerm(path),
    u32(0x030000),
    u32(path.length + 1),
    zeroTerm(path),
    u32(data.length),
    data,
    wide(path),
    wide(name),
    wide(path),
  )
}

// A compound file with one stream of 4096 bytes or more, so it needs no mini stream.
function compound(streamName: string, content: Uint8Array): Uint8Array {
  const data = cat(content, new Uint8Array(Math.max(4096 - content.length, 0)))
  const sectors = Math.ceil(data.length / 512)
  const header = new Uint8Array(512).fill(0xff)
  header.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
  header.fill(0, 8, 76)
  header.set(u16(0x3e), 24)
  header.set(u16(3), 26)
  header.set(u16(0xfffe), 28)
  header.set(u16(9), 30)
  header.set(u16(6), 32)
  header.set(u32(1), 44)
  header.set(u32(1), 48)
  header.set(u32(0), 52)
  header.set(u32(4096), 56)
  header.set(u32(0xfffffffe), 60)
  header.set(u32(0), 64)
  header.set(u32(0xfffffffe), 68)
  header.set(u32(0), 72)
  header.set(u32(0), 76)
  const fat = new Uint8Array(512).fill(0xff)
  fat.set(u32(0xfffffffd), 0)
  fat.set(u32(0xfffffffe), 4)
  for (let i = 0; i < sectors; i++) fat.set(u32(i === sectors - 1 ? 0xfffffffe : i + 3), 8 + 4 * i)
  const entry = (name: string, type: number, child: number, start: number, size: number) => {
    const e = new Uint8Array(128)
    e.set(utf16(name))
    e.set(u16(utf16(name).length + 2), 64)
    e[66] = type
    e.set(u32(0xffffffff), 68)
    e.set(u32(0xffffffff), 72)
    e.set(u32(child), 76)
    e.set(u32(start), 116)
    e.set(u32(size), 120)
    return e
  }
  const dir = cat(
    entry('Root Entry', 5, 1, 0xfffffffe, 0),
    entry(streamName, 2, 0xffffffff, 2, data.length),
    new Uint8Array(256),
  )
  return cat(header, fat, dir, data, new Uint8Array(sectors * 512 - data.length))
}

function oleStream(path: string): Uint8Array {
  const moniker = cat(
    Uint8Array.of(0x03, 0x03, 0, 0, 0, 0, 0, 0, 0xc0, 0, 0, 0, 0, 0, 0, 0x46),
    u16(0),
    u32(2),
    zeroTerm('x'),
    u16(0xffff),
    u16(0xdead),
    new Uint8Array(20),
    u32(1000),
    u32(utf16(path).length),
    u16(3),
    utf16(path),
  )
  return cat(u32(0x02000001), new Uint8Array(16), u32(4), u32(moniker.length), moniker)
}

describe('unwrapOle on real objects', () => {
  for (const e of expected) {
    it(`unwraps ${e.file}`, () => {
      const got = unwrapOle(new Uint8Array(readFileSync(fixture(e.file))))
      expect(got.kind).toBe(e.kind)
      expect(got.ext).toBe(e.ext)
      expect(got.name ?? null).toBe(e.name)
      expect(got.link ?? null).toBe(e.link)
      if (e.kind === 'link') return
      expect(got.data.length).toBe(e.length)
      expect(createHash('sha256').update(got.data).digest('hex')).toBe(e.sha256)
    })
  }
})

describe('unwrapOle on generated objects', () => {
  const name = fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !s.includes('\0'))

  it('round trips the name and bytes of a Package', () => {
    fc.assert(
      fc.property(name, fc.uint8Array({ maxLength: 300 }), (n, data) => {
        const got = unwrapOle(oleValue('Package', packageNative(n, data)))
        expect(got.name).toBe(n)
        expect(Array.from(got.data)).toEqual(Array.from(data))
      }),
    )
  })

  it('returns the path of a linked object', () => {
    fc.assert(
      fc.property(name, (path) => {
        const got = unwrapOle(oleValue('Access.OLE2Link', compound('\x01Ole', oleStream(path))))
        expect(got.kind).toBe('link')
        expect(got.link).toBe(path)
      }),
    )
  })

  it('returns the path of a Package that is a link', () => {
    fc.assert(
      fc.property(name, name, (n, path) => {
        const native = cat(u16(2), zeroTerm(n), zeroTerm(path), u32(0x010000))
        const got = unwrapOle(oleValue('Package', native))
        expect(got.kind).toBe('link')
        expect(got.link).toBe(String.fromCharCode(...ascii(path)))
      }),
    )
  })

  it('cuts a BMP at its size field', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ minLength: 20, maxLength: 200 }),
        fc.uint8Array({ maxLength: 50 }),
        (body, extra) => {
          const bmp = cat(Uint8Array.of(0x42, 0x4d), u32(body.length + 6), body)
          const got = unwrapOle(oleValue('PBrush', cat(bmp, extra)))
          expect(got.kind).toBe('image')
          expect(got.ext).toBe('bmp')
          expect(Array.from(got.data)).toEqual(Array.from(bmp))
        },
      ),
    )
  })

  it('gives bin with the whole value for bytes it does not know', () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 1, maxLength: 200, min: 0x20, max: 0x3f }), (data) => {
        const got = unwrapOle(data)
        expect(got.kind).toBe('bin')
        expect(Array.from(got.data)).toEqual(Array.from(data))
      }),
    )
  })

  it('does not throw on a cut value', () => {
    const whole = new Uint8Array(readFileSync(fixture('5.ole')))
    for (const n of [0, 1, 10, 60, 100, 1000]) expect(() => unwrapOle(whole.subarray(0, n))).not.toThrow()
  })
})
