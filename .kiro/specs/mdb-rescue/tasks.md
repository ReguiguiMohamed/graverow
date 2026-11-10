# Tasks

- [x] 1. Scaffold
  - Files: `package.json` with the scripts from tech.md, `tsconfig.json`, `vite.config.ts`,
    `index.html` with the CSP tag, `src/main.ts` printing the app title, `LICENSE` (MIT, copyright
    2026 Mohamed Reguigui), `.gitignore` (node_modules, dist), `.kiro/hooks/check.json`.
  - Install the allowed dependencies and no others.
  - `.kiro/hooks/check.json` has exactly this content:
    `{"version":"v1","hooks":[{"name":"check","trigger":"Stop","action":{"type":"command","command":"npm run check"},"timeout":120,"enabled":true}]}`
  - Tests: `test/smoke.test.ts` with one passing test.
  - Requirements: 6.

- [x] 2. Code pages
  - Files: `src/codepage.ts`, `src/tables/*.json`, `test/codepage.test.ts`,
    `test/fixtures/strings/*.json`.
  - Copy the tables from `oracle/codepages/tables/` and the strings from
    `oracle/codepages/strings/<cp>.json`.
  - Tests: every string in every strings file decodes to its code points. Keep the Persian example.
    There is no comparison with Node's `TextDecoder`.
  - Requirements: 3.

- [x] 3. OLE
  - Files: `src/ole.ts`, `test/ole.test.ts`, `test/fixtures/ole/`.
  - Copy `1.ole` to `5.ole` and `expected.json` from `oracle/ole-real/`.
  - Tests:
    - Each real object gives exactly the kind, name, ext, length and SHA-256 in `expected.json`.
    - Property tests: a generated `Package` round trips any name and bytes, a generated link
      returns its path, and a BMP is cut at its size field.
  - Requirements: 4.

- [x] 4. Read
  - Files: `src/read.ts`, `src/patch/*.ts`, `vite.config.ts`, `test/read.test.ts`,
    `test/dates.test.ts`, `test/fixtures/dates.json`, `test/fixtures/password-jet3.mdb`,
    `test/fixtures/password-jet3.json`.
  - Copy `oracle/dates-1c/sample.json` to `dates.json`. Copy `oracle/jet/password-jet3.mdb` and
    `password-jet3.json` to `test/fixtures/`.
  - Tests:
    - The RC4 vector.
    - The header code page of a Jet made file.
    - System and linked tables are not listed.
    - A currency column read twice is equal both times, at both int64 ends and 0.0001.
    - Every row of `dates.json` gives `python` under TZ `UTC`, `Asia/Tehran`,
      `America/Los_Angeles` and `Pacific/Chatham`, setting `process.env.TZ` before each run.
    - `password-jet3.mdb` opens with `hasPassword` true, `PASSWORD_NOTE` is the sentence of
      requirement 1.6, and every row of `People` equals the JSON (text as code points).
    - A file of text bytes throws the 1.2 message. The first 2048 bytes of `password-jet3.mdb`
      throw the 1.3 message.
  - Requirements: 1, 2, 3, 8.

- [x] 5. Export
  - Files: `src/export.ts`, `test/export.test.ts`, `test/fixtures/hard-names.mdb`,
    `test/fixtures/hard-names-raw.json`.
  - Copy `oracle/jet/hard-names-small.mdb`. Copy `oracle/jet/hard-names-small-raw.json` to
    `test/fixtures/hard-names-raw.json`.
  - Tests, on its export:
    - The zip holds 128 files under `images/`.
    - Every zip path is `images/<a>/<b>.<ext>` with one segment each, none of the replaced
      characters, no reserved name, and no two paths equal without regard to case.
    - sql.js opens `database.sqlite` and its table names equal the table names in
      `hard-names-raw.json`, not names the test computes.
    - Currency and numeric TEXT is exact.
    - A unit test: `x`, `X` and `x~2` give three distinct names.
  - Requirements: 5.

- [x] 6. UI
  - Files: `index.html`, `src/main.ts`, `src/style.css`.
  - Tests: none added. The pure modules it calls are tested in tasks 2 to 5.
  - Requirements: 1, 2, 3, 4. Every user caused error ends in a short message on the page.

- [x] 7. Offline build
  - Files: `vite.config.ts` and `src/main.ts` (load the sql.js wasm from a local asset). `npm run
    build` emits the wasm file into `dist/`.
  - Tests: `test/build.test.ts`. The built files make no request outside the page, and the CSP tag
    is present.
  - Requirements: 6.

- [x] 8. Real files
  - Files: `test/real.test.ts`, `test/fixtures/golpar-1998.mdb`, `test/fixtures/demo.json`,
    `test/fixtures/NOTICE.md`.
  - Copy `golpar-1998.mdb` and `demo.json` from
    `C:\Users\ahmed\OpenSourceContributions\kiroween\scratch\demo\`. `NOTICE.md` says the data is
    made up demo data written for this project (MIT), and lists each picture with its title,
    creator, URL and license from `SOURCES.md`.
  - Tests:
    - The `NWIND_MDB` test, skipped when the variable is unset.
    - The golpar file opens as Jet 3 with the header page 1256, and both tables list with 12 and 20
      rows.
    - Every `Name`, `Description` and `Customer` equals the JSON when decoded with 1256.
      `Products.Name` row 1 decoded with 1252 does not.
    - Photos 1 to 8 unwrap to `bmp` with the JSON's length, and rows 9 to 12 have none.
    - The export holds `images/Products/1_Photo.bmp` to `8_Photo.bmp`.
  - Requirements: 3, 4, 5.

- [x] 9. Accessibility
  - Files: `index.html`, `src/main.ts`, `src/style.css`, `test/page.test.ts`.
  - Tests: the test reads `index.html` as text and checks `lang="en"`, the CSP tag, a `<label>` for
    the file input and the code page select, and `role="status"`. It reads `src/main.ts` and checks
    `scope="col"`, `dir="auto"` and an `alt` on thumbnails.
  - Requirements: 7.

- [x] 10. Oracle comparison
  - Files: `test/oracle.test.ts`, skipped when `ORACLE_DIR` is unset.
  - Requirements: 1, 3, 4, 5, 8.
  - Input: `ORACLE_DIR\compare-3.json`, a list of `{id, mdb, jackcess, cp}`. `mdb` and `jackcess` are
    paths relative to `ORACLE_DIR`. `cp` is the code page for a Jet 3 file and null for Jet 4. The
    list holds the corpus, the 14 code page files, the hard names file, the two real OLE files, the
    password file and the Jet 4 file `jet4-mixed` (made with `Engine Type=5`).
  - App dump: for each entry, read the file through `openDatabase` and `rows` with that code page
    and write `ORACLE_DIR\app\<zone>\<id>.json`. The zone is `process.env.TZ`, `UTC` when unset,
    with `/` replaced by `-`.
  - Dump format: `{file, sha256, producer, jet, codePage, hasPassword, tables}` in that key order.
    `file` is the entry's `mdb`, `sha256` is of the file bytes, `producer` is `"mdb-rescue"`, `jet`
    is 3 or 4, `codePage` is the entry's `cp`. `tables` is a list of `{name, columns, rows}` in the
    order the app lists them, `columns` a list of `{name, type}` with mdb-reader's type names, and
    `rows` a list of arrays in column order.
  - Values in the dump:
    - byte, integer and long as JSON numbers, boolean as `true` or `false`.
    - currency and numeric as the exact decimal string.
    - float and double as numbers, or the strings `"NaN"`, `"Infinity"` and `"-Infinity"`.
    - datetime as `YYYY-MM-DDTHH:MM:SS.sss`.
    - text and memo as strings.
    - ole and binary as `{len, sha256}` of the raw bytes.
    - repid as `{UPPER CASE GUID}` with the braces.
    - null as `null`.
    - The same file gives the same bytes on every run and in every zone: no time stamps, no
      absolute paths.
  - Zip: when the zone is `UTC`, also write `ORACLE_DIR\app\zip\<id>.zip`, the bytes `exportZip`
    returns for that file and code page.
  - Comparison: compare each dump with the Jackcess dump at `jackcess`. Each difference is one
    entry `{file, table, row, column, app, jackcess, known}`, where `file` is the entry id and
    `row` the row index from 0:
    - a table on one side only: one entry with `row` and `column` null, `app` and `jackcess` the
      table name or null.
    - a column on one side only, or with another type: one entry with `row` null, `app` and
      `jackcess` the type or null. The cells of that column are not compared.
    - a different row count: one entry with `row` and `column` null, `app` and `jackcess` the
      counts. Cells are compared over the rows both sides have.
    - a cell that differs: one entry with the two raw values.
    - Before comparing a cell: a datetime without a fraction gets `.000`, currency and numeric
      compare as exact decimals (`1.1` equals `1.1000`), float and double compare as numbers
      (`"NaN"` equals `"NaN"`). Everything else compares exactly.
  - Result: write every difference to `ORACLE_DIR\app-vs-jackcess.json`. `known` is true when a
    scope in `KNOWN_DIFFERENCES.md` at the repository root covers it. The test fails on any
    difference with `known` false, and the message gives the count.
  - `KNOWN_DIFFERENCES.md` format: one section per class, headed `## KDn: title`. Each section has
    lines `Scope: ["file id","table","column"]`, compact JSON on one line. `"*"` matches any
    value. A table level entry has a null column, so only `"*"` in the third place covers it. The
    file may not exist yet, and then no difference is known.

- [x] 11. Fuzzing
  - Files: `test/fuzz.test.ts`, skipped when `FUZZ_OUT` is unset.
  - Requirements: 1.2, 1.3, 1.4.
  - Mode one, when `FUZZ_FILES` is unset: cases `FUZZ_FROM` to `FUZZ_TO`, both included, over the
    `.mdb` files in `test/fixtures` in name order. Case n uses a fixed PRNG (for example
    mulberry32) seeded with n, so a case number always gives the same bytes. The PRNG picks the
    file and one mutation: truncate at a random length, set 1 to 64 random bytes to random values,
    zero one page, or fill one page with random bytes. The page size is 2048 for Jet 3 and 4096
    for Jet 4.
  - Mode two, when `FUZZ_FILES=<dir>` is set: each file in that directory is one case, numbered
    from 0 in name order, read as it is.
  - Per case it appends one line to the JSONL file `FUZZ_OUT` with `appendFileSync` before it
    starts, `{"case":n,"start":true}`, and one when it ends,
    `{"case":n,"ms":t,"outcome":o,"message":m}`. The start line is written first so a hang leaves
    it on disk.
  - A case runs `openDatabase`, `rows` of every table, `unwrapOle` on every OLE cell and
    `exportZip`. `outcome` is `data` when all of them return, `friendly` when one throws an `Error`
    whose message is exactly the 1.2 or 1.3 sentence, and `uncaught` for any other throw. `message`
    is the error message, or null.
  - It never fails on an outcome, it only records. Its timeout is one hour, so the caller's own
    timeout decides.
