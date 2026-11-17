# Tasks: ghost rows

- [x] 1. Find the deleted slots
  - Files: `src/patch/rows.ts`, `vite.config.ts`, `test/ghost-slots.test.ts`.
  - A fast-check property builds synthetic pages from a random mix of live slots, `0xC000` slots longer than 4 bytes, `0xC000` slots of 0 and of 4 bytes, `0x8000` alone and `0x4000` pointers.
  - It asserts: the slots are exactly the `0xC000` ones longer than 4 bytes, `deleted` is the count of `0xC000` slots, every slot lies inside the page, and no slot appears in both `rowSlots` and `ghostSlots`.
  - Requirement 2.

- [x] 2. Read them
  - Files: `src/read.ts`, `test/ghost-rows.test.ts`, `test/fixtures/ghost-jackcess.mdb`, `test/fixtures/ghost-jackcess.json`, `test/fixtures/ghost-jet3.mdb`, `test/fixtures/NOTICE.md`.
  - Copy `C:\Users\ahmed\OpenSourceContributions\kiroween\oracle\ghost\jackcess-A.mdb`, its `.truth.json` and `jet3-A.mdb` byte for byte.
  - NOTICE.md gets one section for the Jackcess file (written with Jackcess 5.0.4, Apache 2.0, by the project's own script) and one for the Jet 3 file (written with the Microsoft Jet 4.0 OLE DB provider by the project's own script).
  - The test checks, for `Ghosts` in the Jackcess file: `deleted` is 100, the 100 rows equal the truth file on every field keyed by `ID` (Amount compared as a number, Moment by its date), the live rows are 200 and none has a deleted ID.
  - For the Jet 3 file: `deleted` is 100 and no row is read.
  - Requirements 1 and 2.

- [x] 3. Show them
  - Files: `src/main.ts`, `index.html`, `src/style.css`.
  - Requirement 1.

- [x] 4. Export them
  - Files: `src/export.ts`, `test/export.test.ts`.
  - A test with the Jackcess fixture opens the zip's `database.sqlite` and finds 100 rows in `Ghosts (deleted)` and 200 in `Ghosts`.
  - Requirement 3.

- [ ] 5. Say so
  - Files: `README.md`.
  - Add a short section "Deleted rows". It says what the page shows, that Access 97 and some tools keep a deleted row until the file is compacted, that Access 2000 and later clear it at once, and that a row the page cannot read is counted, never guessed.
  - Requirements 1 and 3.
