# Design

Vite and TypeScript, plain DOM. Pure logic lives in modules that never touch the DOM, so vitest
runs them in Node. Only `src/main.ts` touches the DOM.

Data flow: file bytes -> `openDatabase` -> table list and rows -> grid (`main.ts`) or `exportZip`.

## `src/latin1.ts`

- **Purpose:** keep every byte of Jet 3 text.
- **Signature:** `export function decodeWindows1252(buffer: Buffer): string`
- **How it works:** returns `buffer.toString('latin1')`, so each Jet 3 byte becomes the character
  with the same code (0 to 255). mdb-reader's own table maps bytes 81, 8D, 8F, 90 and 9D to one
  replacement character, which loses Persian, Serbian, Czech and most Japanese and Chinese text.
- **Tests:** covered by the property test in `test/codepage.test.ts`.

## `vite.config.ts`

- **Purpose:** make mdb-reader use our own code in both the build and vitest.
- **How it works:**
  - Alias
    `{ find: /^\.\/dependencies\/iconv-lite\/index\.js$/, replacement: <absolute path of src/latin1.ts> }`
    and `test.server.deps.inline: ['mdb-reader']`. This exact setup was proven in a scratch project
    with vitest 5.1 and in a vite build. The alias is never removed.
  - Three more aliases that match only the specifiers mdb-reader's `data/index.js` uses:
    `./currency.js`, `./repid.js` and `./datetime.js`. They point at `src/patch/currency.ts`,
    `src/patch/repid.ts` and `src/patch/datetime.ts`.
- **Tests:** the read tests and the real-file tests fail if an alias stops applying.

## `src/patch/*.ts`

- **Purpose:** replace three mdb-reader 3.2.0 data readers.
- **How it works:**
  - `currency.ts` and `repid.ts` copy the bytes before reading, so the page buffer never changes.
    Currency returns the exact decimal string.
  - `datetime.ts` applies the rule in `oracle/dates-1c/rule.md`. The day is `trunc(d)`. The
    milliseconds are `round half up(abs(frac(d)) * 86400000)`, with the carry into the next day,
    computed in integers. It returns a `Date` whose UTC fields are the wall clock.
  - The app formats a date as `toISOString()` without the `Z`.
- **Tests:** `test/read.test.ts` and `test/dates.test.ts`.

## `src/tables/<cp>.json`

- **Purpose:** the Windows decoding of one code page.
- **Source:** copied unchanged from `oracle/codepages/tables/<cp>.json`.
- **Shape:** `{cp, single, double}`. `single[b]` is the list of code points Windows gives for byte
  `b`. `double[lead][trail]` is the list for a lead and trail pair.

## `src/codepage.ts`

- **Purpose:** turn the Latin-1 text from mdb-reader into text in the code page the user picked.
- **Signatures:**
  - `export const CODE_PAGES: { cp: number; name: string }[]`, which gains 1258.
  - `export async function loadTable(cp: number): Promise<void>`
  - `export async function loadAllTables(): Promise<void>`
  - `export function decode(bytes: Uint8Array, cp: number): string`
  - `export function recode(text: string, cp: number): string`
- **How it works:**
  - The tables are loaded with dynamic `import()`. `main.ts` awaits `loadAllTables` and the sql.js
    wasm fetch at the top level, so the page makes no request after it has loaded.
  - `decode` walks the bytes. A lead byte with a byte after it uses `double`. Everything else uses
    `single`.
  - `recode` turns the latin1 text from mdb-reader back into bytes and calls `decode`.
  - The result matches what Windows `MultiByteToWideChar` gives with flags 0, in every browser.
    The tables come from that function, so a byte Windows maps to a code point is decoded the same
    way here. `TextDecoder` and `labelFor` are not used, because browsers differ from Windows on
    some bytes.
- **Tests:** every string in `test/fixtures/strings/<cp>.json` decodes to its code points, and one
  fixed Persian example.

## `src/ole.ts`

- **Purpose:** find what an OLE Object value holds.
- **Signature:**
  `export function unwrapOle(bytes: Uint8Array): { kind: 'image' | 'file' | 'link' | 'bin'; ext: string; mime: string | null; data: Uint8Array; name?: string; link?: string }`
- **How it works, in this order:**
  1. Skip the Access header (`15 1C`, length at +2), then read the OLE1 stream: uint32 version,
     uint32 format id, three length prefixed strings (class name, topic, item), uint32 native data
     size and the native data.
  2. A linked object, by format id or by class `Access.OLE2Link`, gives `link` with the path, using
     the layout in `oracle/ole-real/link-layout.json`.
  3. Class `Package`: parse the native data by the layout in `r4-ole.md`. The result is `file`, or
     `image` when the bytes start with an image signature.
  4. Native data starting with `D0 CF 11 E0 A1 B1 1A E1`: read the compound file (header, FAT,
     directory, stream by sector chain, mini stream for small streams) and return the `Package`
     stream as `file`, with `ext` from the class (`Word.Document.12` is `docx`). Any other
     compound file is `bin`. The signature scan never runs on compound data, since its sectors are
     not contiguous.
  5. Class `PBrush` or `Paint.Picture` with a `BM` header: the BMP cut to its size field.
  6. Otherwise the image signature scan on non-compound data: JPEG `FF D8 FF`, PNG `89 50 4E 47`,
     GIF `47 49 46 38`, BMP `42 4D` whose uint32 size field at +2 fits in the remaining bytes,
     TIFF `49 49 2A 00` or `4D 4D 00 2A`, WMF `D7 CD C6 9A`. Else `bin` with the whole value.
- **Tests:** each real object gives the kind, name, ext, length and SHA-256 in `expected.json`.
  Property tests: a generated `Package` round trips any name and bytes, a generated link returns
  its path, and a BMP is cut at its size field. Unknown bytes give `bin`.

## `src/read.ts`

- **Purpose:** open the database and read rows with the right text.
- **Signature:**
  `export function openDatabase(data: Uint8Array): { jet3: boolean; hasPassword: boolean; codePageFromHeader: number; skippedLinked: number; tables: TableInfo[]; rows(table: string, cp: number): Record<string, unknown>[] }`
- **How it works:**
  - Uses mdb-reader with the `buffer` package as Buffer.
  - Tables come from
    `getTableNames({ normalTables: true, systemTables: false, linkedTables: false })`. This hides
    system tables by the flags in `MSysObjects`. `skippedLinked` counts the linked tables left
    out, and the UI says so.
  - Jet version is byte `0x14` of the file (0 means Jet 3).
  - `hasPassword` is true when mdb-reader's `getPassword()` returns a value.
  - Table names, column names and text values go through `recode` only when `jet3` is true.
  - `codePageFromHeader` is for Jet 3: RC4 decrypt a copy of bytes `0x18` to `0x18 + 126` with the
    key `C7 DA 39 6B`, then read the uint16 little endian at `0x3C`. The RC4 function is about ten
    lines in this module. The UI preselects it when it is in `CODE_PAGES`, 1252 otherwise, and
    labels the preselection as taken from the file header.
  - Reading goes through the patched currency, replication ID and date readers.
  - Failures become an `Error` whose message is exactly the sentence of requirement 1.2 or 1.3.
  - The module exports `PASSWORD_NOTE`, the sentence of requirement 1.6. `main.ts` shows it when
    `hasPassword` is true.
- **Tests:** Jet version byte, the RC4 function against a published vector, the header code page of
  a Jet made file, the not an Access file message, system and linked tables not listed, a currency
  column read twice, the dates in `test/fixtures/dates.json` under four time zones, and the
  password file, the text file and the cut file of task 4.

## `src/export.ts`

- **Purpose:** build the download.
- **Signature:** `export function exportZip(db, cp, SQL): Uint8Array`, where `SQL` is the
  initialized sql.js module.
- **How it works:** builds the SQLite file and the image files, then zips them with fflate
  `zipSync`. Column types follow requirement 5: currency and numeric are exact decimal TEXT. Every
  OLE value except a link is written under `images/`, whatever its kind. The name rule:
  - Replace `< > : " / \ | ? *` and every character below U+0020 with `_`.
  - Remove trailing dots and spaces. An empty result becomes `_`.
  - Prefix `_` to `CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9` and `LPT1` to `LPT9`, with or
    without an extension, in any case.
  - When a result matches a name already taken without regard to case, it gets `~N`, with the
    smallest N from 2 up whose result is also free. So `x`, `X` and `x~2` give three distinct
    names.
  - The rule is used for table names in zip paths and for column names in file names.
  - In SQLite, every table and column name is the Jet name in double quotes, with `"` doubled.
- **Tests:** on the export of `test/fixtures/hard-names.mdb`: the zip holds 128 files under
  `images/`, every zip path is
  `images/<a>/<b>.<ext>` with one segment each, none of the replaced characters, no reserved name,
  and no two paths equal without regard to case. sql.js opens `database.sqlite` and its table names
  equal the table names in `test/fixtures/hard-names-raw.json`. Currency and numeric TEXT is exact.
  A unit test checks that `x`, `X` and `x~2` give three distinct names.

## `src/main.ts`

- **Purpose:** the page. Drop zone, file input, code page select, table list, row grid, export
  button.
- **How it works:** catches every error from `openDatabase` and `exportZip` and puts the message on
  the page. Object URLs for thumbnails are revoked when the table changes. How it meets
  requirement 7:
  - Labels: every control has a `<label>`. The drop zone has `tabindex="0"` and opens the file
    picker on Enter or Space.
  - Status: messages go into one element with `role="status"`.
  - Thumbnails: `alt` is built from the table, row and column names.
  - Grid: header cells are `<th scope="col">`, and text cells get `dir="auto"`.
  - Page: `<html lang="en">`, and `:focus-visible` has an outline on every control.
  - Narrow screens: the page has no fixed widths, and the grid sits in a box with
    `overflow: auto`.
- **Tests:** `test/page.test.ts` reads `index.html` and `src/main.ts` as text. The DOM itself is not
  run in Node. The build test and the real-file tests cover what it calls.

## Testing

vitest in Node. Property tests with fast-check where a module has a round trip.

## Evidence

Each module's tests compare against a file from the research, copied into `test/fixtures/` where
the test needs it.

- `src/codepage.ts`: `oracle/codepages/tables/<cp>.json` (the tables) and
  `oracle/codepages/strings/<cp>.json` (the test strings).
- `src/ole.ts`: `oracle/ole-real/expected.json`, `1.ole` to `5.ole`, and `link-layout.json`.
- `src/read.ts` and `src/patch/*.ts`: `oracle/dates-1c/sample.json` and `rule.md`,
  `oracle/jet/locales.json`, `oracle/jet/matrix-1c/fresh/<cp>/jackcess-raw.json`, and
  `oracle/jet/password-jet3.mdb` with `password-jet3.json`.
- `src/export.ts`: `oracle/jet/hard-names-small.mdb` and `oracle/jet/hard-names-small-raw.json`.
- `src/main.ts`: none. `test/page.test.ts` checks the markup.
- Real files: `scratch/demo/golpar-1998.mdb` and `demo.json`.
