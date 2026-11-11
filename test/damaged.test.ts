import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DAMAGED, openDatabase } from '../src/read'

const dir = new URL('./fixtures/damaged/', import.meta.url)

describe('damaged catalog names', () => {
  for (const name of readdirSync(dir)) {
    it(`${name} gives the damaged-file error`, () => {
      const bytes = new Uint8Array(readFileSync(new URL(name, dir)))
      expect(() => openDatabase(bytes)).toThrow(DAMAGED)
    })
  }
})
