# Tasks: odd values

- [ ] 1. Bad dates
  - Files: `src/patch/datetime.ts`, the `src/` files that format a date cell (`src/main.ts`, `src/export.ts`), `test/dates.test.ts`, `test/odd-values.test.ts`, `test/fixtures/bad-date.mdb`, `test/fixtures/bad-date.json`, `test/fixtures/NOTICE.md`.
  - Copy `C:\Users\ahmed\OpenSourceContributions\kiroween\oracle\bad-date\bad-date.mdb` and `bad-date.json` byte for byte.
  - NOTICE.md gets one section saying the file is a copy of `ghost-jackcess.mdb` with the Moment of rows ID 1 and 2 set to NaN and 1e9 by the project's own script, released under the MIT license.
  - The test exports `Ghosts` and reads it back with sql.js. It asserts: ID 1 Moment is NULL, ID 2 Moment is 1000000000, ID 3 Moment is `2000-01-04T00:00:00.000`.
  - The only existing test that may change is "does not throw on values that are not dates" in `test/dates.test.ts`, which now expects the numbers back.
  - Requirements 1 and 2.

- [ ] 2. Round trip property
  - Files: `test/roundtrip.test.ts`.
  - A fast-check property builds a fake db like the one in `test/export.test.ts` with one column of each type the export maps, random values, exports it and reads it back with sql.js.
  - It asserts each value per type: integers and floats equal, booleans as 0 or 1, text equal, binary equal byte for byte, dates as the wall clock string, odd dates as the number or NULL.
  - Requirement 3.

- [ ] 3. README line
  - Files: `README.md`.
  - One sentence under Limits that says what happens to a date Jet cannot hold.
  - Requirement 4.
