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

- [ ] 2. Code pages
  - Files: `src/codepage.ts`, `src/tables/*.json`, `test/codepage.test.ts`,
    `test/fixtures/strings/*.json`.
  - Copy the tables from `oracle/codepages/tables/` and the strings from
    `oracle/codepages/strings/<cp>.json`.
  - Tests: every string in every strings file decodes to its code points. Keep the Persian example.
    There is no comparison with Node's `TextDecoder`.
  - Requirements: 3.

- [ ] 3. OLE
  - Files: `src/ole.ts`, `test/ole.test.ts`, `test/fixtures/ole/`.
  - Copy `1.ole` to `5.ole` and `expected.json` from `oracle/ole-real/`.
  - Tests:
    - Each real object gives exactly the kind, name, ext, length and SHA-256 in `expected.json`.
    - Property tests: a generated `Package` round trips any name and bytes, a generated link
      returns its path, and a BMP is cut at its size field.
  - Requirements: 4.

- [ ] 4. Read
  - Files: `src/read.ts`, `src/patch/*.ts`, `vite.config.ts`, `test/read.test.ts`,
    `test/dates.test.ts`, `test/fixtures/dates.json`.
  - Copy `oracle/dates-1c/sample.json` to `dates.json`.
  - Tests:
    - The RC4 vector.
    - The header code page of a Jet made file.
    - System and linked tables are not listed.
    - A currency column read twice is equal both times, at both int64 ends and 0.0001.
    - Every row of `dates.json` gives `python` under TZ `UTC`, `Asia/Tehran`,
      `America/Los_Angeles` and `Pacific/Chatham`, setting `process.env.TZ` before each run.
  - Requirements: 1, 2, 3, 8.

- [ ] 5. Export
  - Files: `src/export.ts`, `test/export.test.ts`, `test/fixtures/hard-names.mdb`.
  - Copy `oracle/jet/hard-names-small.mdb`.
  - Tests, on its export:
    - Every zip path is `images/<a>/<b>.<ext>` with one segment each, none of the replaced
      characters, no reserved name, and no two paths equal without regard to case.
    - sql.js opens `database.sqlite` and its table names equal the Jet names.
    - Currency TEXT is exact.
  - Requirements: 5.

- [ ] 6. UI
  - Files: `index.html`, `src/main.ts`, `src/style.css`.
  - Tests: none added. The pure modules it calls are tested in tasks 2 to 5.
  - Requirements: 1, 2, 3, 4. Every user caused error ends in a short message on the page.

- [ ] 7. Offline build
  - Files: `vite.config.ts` and `src/main.ts` (load the sql.js wasm from a local asset). `npm run
    build` emits the wasm file into `dist/`.
  - Tests: `test/build.test.ts`. The built files make no request outside the page, and the CSP tag
    is present.
  - Requirements: 6.

- [ ] 8. Real files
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

- [ ] 9. Accessibility
  - Files: `index.html`, `src/main.ts`, `src/style.css`, `test/page.test.ts`.
  - Tests: the test reads `index.html` as text and checks `lang="en"`, the CSP tag, a `<label>` for
    the file input and the code page select, and `role="status"`. It reads `src/main.ts` and checks
    `scope="col"`, `dir="auto"` and an `alt` on thumbnails.
  - Requirements: 7.

- [ ] 10. Oracle comparison
  - Files: `test/oracle.test.ts`, skipped when `ORACLE_DIR` is unset.
  - Tests: for each page folder in `ORACLE_DIR\jet\matrix-1c\fresh\`, read `fixture.mdb` with the
    app's own path (the code page set to that folder's page) and compare every cell with
    `jackcess-raw.json`. Write each difference to `ORACLE_DIR\app-vs-jackcess.json`. The test fails
    on a difference that is not listed in `KNOWN_DIFFERENCES.md` at the repository root.
  - Requirements: 3, 5, 8.
