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
  - Files: `src/latin1.ts`, `src/codepage.ts`, the alias in `vite.config.ts`.
  - Tests: `test/codepage.test.ts`.
    - Property test: for any bytes and any label in `CODE_PAGES`,
      `recode(decodeWindows1252(Buffer.from(bytes)), label)` equals
      `new TextDecoder(label).decode(bytes)`.
    - Fixed example: bytes `81 8D 8F 90` in windows-1256 give the Persian letters پ چ ڈ گ.
    - `labelFor` for 1256, 932 and an unknown number.
  - Requirements: 3.

- [ ] 3. OLE unwrapping
  - Files: `src/ole.ts`.
  - Tests: `test/ole.test.ts`.
    - Property test: any image payload (start it with each signature, then random bytes) wrapped in
      a generated Access OLE header and OLE1 stream, with random trailing bytes after the native
      data, unwraps to exactly the payload (BMP cut to its size field).
    - Unknown bytes come back as `bin`.
  - Requirements: 4.

- [ ] 4. Reading
  - Files: `src/read.ts`.
  - Tests: `test/read.test.ts`, using small hand made byte arrays.
    - The Jet version byte.
    - The RC4 function against the test vector: key `Key`, plaintext `Plaintext`, ciphertext
      `BB F3 16 E8 D9 40 AF 0A D3`.
    - The not an Access file message.
  - Reading real tables and passwords are covered in task 8.
  - Requirements: 1, 2, 3.

- [ ] 5. Export
  - Files: `src/export.ts`.
  - Tests: `test/export.test.ts`. Use a fake db object, unzip the result, open `database.sqlite`
    with sql.js, and check column types, one recoded text value, one image path, and that the image
    file exists in the zip.
  - Requirements: 5.

- [ ] 6. UI
  - Files: `src/main.ts`, `index.html`, `src/style.css`.
  - Tests: none added. The pure modules it calls are tested in tasks 2 to 5.
  - Requirements: 1, 2, 3, 4, 5. Every user caused error ends in a short message on the page.

- [ ] 7. Offline build
  - Files: `vite.config.ts` and `src/main.ts` (load the sql.js wasm from a local asset). `npm run
    build` emits the wasm file into `dist/`.
  - Tests: `test/build.test.ts` reads `dist/` after a build and fails if any file contains
    `http://` or `https://` outside comments and license text.
  - Requirements: 6.

- [ ] 8. Real files
  - Files: `test/fixtures/` holding the fixture files listed in
    `C:\Users\ahmed\OpenSourceContributions\kiroween\fixtures.txt`, and `test/fixtures/NOTICE.md`
    with each file's source and license.
  - Tests: `test/real.test.ts`.
    - For each Jet 3 fixture: it opens, `codePage` is windows-1252, tables list, and export runs
      without throwing.
    - The file with `with-password` in its name opens with `hasPassword` true, the others with
      `hasPassword` false.
    - One more test runs only when the environment variable `NWIND_MDB` holds a path
      (`it.skipIf`): it opens that file and checks that every value in `Employees.Photo` and
      `Categories.Picture` unwraps to `bmp`, starts with `BM`, and is shorter than the raw value
      (the OLE footer is cut). That file is never copied into the repo.
  - Requirements: 1, 2, 3, 4, 5.
