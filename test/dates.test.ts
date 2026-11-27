import { readFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { readDateTime } from '../src/patch/datetime'

const rows: { double: number; python: string }[] = JSON.parse(
  readFileSync(new URL('./fixtures/dates.json', import.meta.url), 'utf8'),
)

const bytes = (d: number) => {
  const out = new Uint8Array(8)
  new DataView(out.buffer).setFloat64(0, d, true)
  return out
}
const wall = (d: number) => (readDateTime(bytes(d)) as Date).toISOString().slice(0, -1)

describe('dates', () => {
  const zone = process.env.TZ
  afterAll(() => {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  })

  it.each(['UTC', 'Asia/Tehran', 'America/Los_Angeles', 'Pacific/Chatham'])('gives the wall clock under %s', (tz) => {
    process.env.TZ = tz
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(wall(row.double)).toBe(row.python)
  })

  it('reads the time of a negative day forward from midnight', () => {
    expect(wall(-1.25)).toBe('1899-12-29T06:00:00.000')
    expect(wall(-0.5)).toBe('1899-12-30T12:00:00.000')
    expect(wall(0)).toBe('1899-12-30T00:00:00.000')
  })

  it('carries a fraction that rounds up to a whole day', () => {
    expect(wall(1 - 2 ** -40)).toBe('1899-12-31T00:00:00.000')
    expect(wall(-(2 - 2 ** -40))).toBe('1899-12-30T00:00:00.000')
  })

  it('does not throw on values that are not dates', () => {
    expect(readDateTime(bytes(NaN))).toBeNaN()
    expect(readDateTime(bytes(Infinity))).toBe(Infinity)
    expect(readDateTime(bytes(-Infinity))).toBe(-Infinity)
    expect(readDateTime(bytes(1e300))).toBe(1e300)
    expect(readDateTime(bytes(1e9))).toBe(1e9)
  })
})
