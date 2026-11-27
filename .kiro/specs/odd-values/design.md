# Design: odd values

## `src/patch/datetime.ts`

`export function readDateTime(buffer: Uint8Array): Date | number`

It returns the stored double when no valid date can be built: the double is NaN or infinite, or the `Date` built from it has a NaN time. Otherwise it returns the same `Date` as today.

## `src/main.ts` and `src/export.ts`

Both format a cell with `value instanceof Date`. A number is not a `Date`, so it already falls through to the number branch in each. The grid shows it with `String`, and the export passes it to sql.js unchanged. Neither file needs a new branch, but each is checked so a date cell cannot reach a call such as `toISOString` as a non-Date.

sql.js binds NaN as NULL. Infinity and values outside the Date range stay numbers.

## Testing

`test/odd-values.test.ts` exports the `Ghosts` table of a fixture with two bad dates and reads it back with sql.js. `test/dates.test.ts` expects the numbers back. `test/roundtrip.test.ts` holds a property over every mapped column type. The `odd-values` agent runs all three after every write.
