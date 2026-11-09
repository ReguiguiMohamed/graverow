import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { CODE_PAGES, labelFor, recode } from '../src/codepage'
import { decodeWindows1252 } from '../src/latin1'

describe('recode', () => {
  it('matches TextDecoder for any bytes and any code page', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 64 }),
        fc.constantFrom(...CODE_PAGES),
        (bytes, label) => {
          const text = decodeWindows1252(Buffer.from(bytes))
          expect(recode(text, label)).toBe(new TextDecoder(label).decode(bytes))
        },
      ),
    )
  })

  it('decodes bytes 81 8D 8F 90 as Persian letters in windows-1256', () => {
    const text = decodeWindows1252(Buffer.from([0x81, 0x8d, 0x8f, 0x90]))
    expect(recode(text, 'windows-1256')).toBe('پچڈگ')
  })
})

describe('labelFor', () => {
  it('maps known code pages and falls back to windows-1252', () => {
    expect(labelFor(1256)).toBe('windows-1256')
    expect(labelFor(932)).toBe('shift_jis')
    expect(labelFor(12345)).toBe('windows-1252')
  })
})
