import { describe, expect, it, vi } from 'vitest'

describe('loadAllTables', () => {
  it('makes every code page ready to decode', async () => {
    vi.resetModules()
    const { CODE_PAGES, decode, loadAllTables } = await import('../src/codepage')
    expect(() => decode(Uint8Array.of(0x41), 1252)).toThrow()
    await loadAllTables()
    for (const { cp } of CODE_PAGES) expect(decode(Uint8Array.of(0x41), cp)).toBe('A')
  })
})
