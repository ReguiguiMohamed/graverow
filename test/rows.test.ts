import { describe, expect, it } from 'vitest'
import { compareRows } from './rows'

const pairs = [
  { name: 'id', ai: 0, ji: 0, norm: (v: unknown) => v },
  { name: 'text', ai: 1, ji: 1, norm: (v: unknown) => v },
]

describe('compareRows', () => {
  it('matches the same rows in a different order', () => {
    const a = [[1, 'a'], [2, null], [3, 'c']]
    const j = [[3, 'c'], [1, 'a'], [2, null]]
    expect(compareRows(a, j, pairs)).toEqual([])
  })

  it('keeps duplicate counts', () => {
    const a = [[1, 'a'], [1, 'a'], [2, 'b']]
    const j = [[1, 'a'], [2, 'b'], [2, 'b']]
    expect(compareRows(a, j, pairs).length).toBeGreaterThan(0)
  })

  it('reports a changed cell', () => {
    const a = [[1, 'a'], [2, 'b']]
    const j = [[2, 'x'], [1, 'a']]
    expect(compareRows(a, j, pairs)).toEqual([{ row: 1, column: 'text', app: 'b', jackcess: 'x' }])
  })

  it('reports a missing row', () => {
    const a = [[1, 'a'], [2, 'b']]
    const j = [[2, 'b']]
    expect(compareRows(a, j, pairs)).toEqual([{ row: null, column: null, app: 2, jackcess: 1 }])
  })
})
