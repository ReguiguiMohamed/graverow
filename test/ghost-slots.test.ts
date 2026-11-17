import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { ghostSlots, rowSlots } from '../src/patch/rows'

const PAGE_SIZE = 4096
const format = { pageSize: PAGE_SIZE, dataPage: { recordCountOffset: 8, record: { countOffset: 8 } } }

type Kind = 'live' | 'ghost' | 'ghost0' | 'ghost4' | 'moved' | 'pointer'

const FLAGS: Record<Kind, number> = {
  live: 0,
  ghost: 0xc000,
  ghost0: 0xc000,
  ghost4: 0xc000,
  moved: 0x8000,
  pointer: 0x4000,
}

const slotKind = fc
  .tuple(
    fc.constantFrom<Kind>('live', 'ghost', 'ghost0', 'ghost4', 'moved', 'pointer'),
    fc.integer({ min: 5, max: 40 }),
  )
  .map(([kind, extra]): [Kind, number] => {
    const length = { live: extra, ghost: extra, ghost0: 0, ghost4: 4, moved: extra % 8, pointer: 4 }[kind]
    return [kind, length]
  })

// Row 0 is always live so a pointer to page 1, row 0 resolves on the same page.
const slotList = fc
  .array(slotKind, { maxLength: 30 })
  .map((rest): [Kind, number][] => [['live', 6], ...rest])

function buildPage(slots: [Kind, number][]): Uint8Array {
  const page = new Uint8Array(PAGE_SIZE)
  const view = new DataView(page.buffer)
  view.setUint16(format.dataPage.recordCountOffset, slots.length, true)
  let start = PAGE_SIZE
  slots.forEach(([kind, length], row) => {
    start -= length
    view.setUint16(8 + 2 + row * 2, start | FLAGS[kind], true)
    if (kind === 'pointer') page.set([0, 1, 0, 0], start)
  })
  return page
}

describe('ghostSlots', () => {
  it('finds exactly the deleted slots that hold a row', () => {
    fc.assert(
      fc.property(slotList, (slots) => {
        const page = buildPage(slots)
        const found = ghostSlots(page, format)

        const ends: number[] = []
        let start = PAGE_SIZE
        const expected: [number, number][] = []
        slots.forEach(([kind, length]) => {
          ends.push(start - 1)
          start -= length
          if (kind === 'ghost') expected.push([start, ends[ends.length - 1]])
        })

        expect(found.slots).toEqual(expected)
        expect(found.deleted).toBe(slots.filter(([k]) => k === 'ghost' || k === 'ghost0' || k === 'ghost4').length)
        for (const [s, e] of found.slots) {
          expect(s).toBeGreaterThanOrEqual(0)
          expect(e).toBeLessThan(PAGE_SIZE)
          expect(e - s + 1).toBeGreaterThan(4)
        }

        const live = new Set(rowSlots(page, format, () => page).map(([, s, e]) => `${s}:${e}`))
        for (const [s, e] of found.slots) expect(live.has(`${s}:${e}`)).toBe(false)
      }),
    )
  })

  it('counts a deleted slot with the overflow bit as deleted, not as a pointer', () => {
    const page = buildPage([['live', 6], ['ghost4', 4]])
    expect(ghostSlots(page, format)).toEqual({ deleted: 1, slots: [] })
    expect(rowSlots(page, format, () => page)).toHaveLength(1)
  })
})
