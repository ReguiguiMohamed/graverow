import { readFileSync } from 'node:fs'
import fc from 'fast-check'
import { beforeAll, describe, expect, it } from 'vitest'
import { CODE_PAGES, decode, loadTable, recode } from '../src/codepage'
import { decodeWindows1252 } from '../src/latin1'

interface Sample {
  hex: string
  codepoints: number[]
}

beforeAll(async () => {
  for (const { cp } of CODE_PAGES) await loadTable(cp)
})

describe('CODE_PAGES', () => {
  it('names the encoding that decodes the same as the table', () => {
    const name = CODE_PAGES.find((c) => c.cp === 1256)!.name
    const bytes = Uint8Array.of(0x81, 0x8d, 0x8f, 0x90)
    expect(new TextDecoder(name).decode(bytes)).toBe(decode(bytes, 1256))
  })
})

describe('decode', () => {
  for (const { cp, name } of CODE_PAGES) {
    it(`decodes every string of ${name} to its code points`, () => {
      const samples: Sample[] = JSON.parse(
        readFileSync(new URL(`./fixtures/strings/${cp}.json`, import.meta.url), 'utf8'),
      )
      expect(samples.length).toBeGreaterThan(0)
      for (const s of samples) {
        const bytes = Uint8Array.from(Buffer.from(s.hex, 'hex'))
        expect(Array.from(decode(bytes, cp), (c) => c.codePointAt(0))).toEqual(s.codepoints)
      }
    })
  }

  it('decodes bytes 81 8D 8F 90 as Persian letters in 1256', () => {
    expect(decode(Uint8Array.of(0x81, 0x8d, 0x8f, 0x90), 1256)).toBe('پچڈگ')
  })

  it('keeps every character of input longer than one 8192 point chunk', () => {
    const bytes = new Uint8Array(20000)
    for (let i = 0; i < bytes.length; i++) bytes[i] = 0x41 + (i % 26)
    const expected = Array.from(bytes, (b) => String.fromCharCode(b)).join('')
    const out = decode(bytes, 1252)
    expect(out.length).toBe(20000)
    expect(out).toBe(expected)
  })

  it('throws for a table that is not loaded', () => {
    expect(() => decode(Uint8Array.of(0x41), 1)).toThrow()
  })
})

describe('recode', () => {
  it('equals decode of the same bytes for any bytes and any code page', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 64 }),
        fc.constantFrom(...CODE_PAGES.map((c) => c.cp)),
        (bytes, cp) => {
          const text = decodeWindows1252(Buffer.from(bytes))
          expect(recode(text, cp)).toBe(decode(bytes, cp))
        },
      ),
    )
  })

  it('turns Latin-1 text from mdb-reader into Persian in 1256', () => {
    const text = decodeWindows1252(Buffer.from([0x81, 0x8d, 0x8f, 0x90]))
    expect(recode(text, 1256)).toBe('پچڈگ')
  })
})
