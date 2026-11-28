const DAY_MS = 86400000n
const EPOCH_DAYS = 25569 // 1899-12-30 to 1970-01-01

// Jet stores the day as the whole part and the time of day as the absolute fraction, so -1.25 is
// 06:00 on the day before 1899-12-30. The fraction is rounded to a millisecond half up in
// integers, on the exact value of the double. The Date holds the wall clock in its UTC fields.
// A double that gives no valid Date is returned as the number, so one bad cell stays readable.
export function readDateTime(buffer: Uint8Array): Date | number {
  // The view ends with the field, so a short field throws instead of reading the bytes after it.
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  const d = view.getFloat64(0, true)
  if (!Number.isFinite(d)) return d

  const bits = view.getBigUint64(0, true)
  const biased = Number((bits >> 52n) & 0x7ffn)
  const fraction = bits & ((1n << 52n) - 1n)
  const mantissa = biased === 0 ? fraction : fraction | (1n << 52n)
  const shift = (biased === 0 ? 1 : biased) - 1075

  let days: bigint
  let ms = 0n
  if (shift >= 0) {
    days = mantissa << BigInt(shift)
  } else {
    const denominator = 1n << BigInt(-shift)
    days = mantissa >> BigInt(-shift)
    const rest = mantissa & (denominator - 1n)
    ms = (rest * DAY_MS * 2n + denominator) / (denominator * 2n)
  }

  let whole = bits >> 63n ? -days : days
  if (ms === DAY_MS) {
    whole += 1n
    ms = 0n
  }
  const date = new Date((Number(whole) - EPOCH_DAYS) * 86400000 + Number(ms))
  return Number.isNaN(date.getTime()) ? d : date
}
