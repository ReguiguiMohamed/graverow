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

- **Purpose:** make mdb-reader use `latin1.ts` in both the build and vitest.
- **How it works:** alias
  `{ find: /^\.\/dependencies\/iconv-lite\/index\.js$/, replacement: <absolute path of src/latin1.ts> }`
  and `test.server.deps.inline: ['mdb-reader']`. This exact setup was proven in a scratch project
  with vitest 5.1 and in a vite build. The alias is never removed.
- **Tests:** the real-file tests in `test/real.test.ts` fail if the alias stops applying.

## `src/codepage.ts`

- **Purpose:** turn the Latin-1 text from mdb-reader into text in the code page the user picked.
- **Signatures:**
  - `export const CODE_PAGES: string[]`
  - `export function recode(text: string, label: string): string`
  - `export function labelFor(codePage: number): string`
- **How it works:** `recode` turns each character code back into a byte and decodes the bytes with
  `new TextDecoder(label)`, windows-1252 included. `labelFor` maps 874, 932, 936, 949, 950 and 1250
  to 1257 to their labels (932 shift_jis, 936 gbk, 949 euc-kr, 950 big5, others windows-N) and
  anything else to windows-1252.
- **Tests:** property test over bytes and every label in `CODE_PAGES`, one fixed Persian example,
  and `labelFor` cases.

## `src/ole.ts`

- **Purpose:** find the picture inside an OLE Object value.
- **Signature:**
  `export function unwrapOle(bytes: Uint8Array): { ext: string; mime: string | null; data: Uint8Array }`
- **How it works:**
  1. If the bytes start with `15 1C`, skip the Access OLE header. Its length is the uint16 little
     endian at offset 2.
  2. Parse the OLE1 stream: uint32 version, uint32 format id, then three length prefixed strings
     (class name, topic, item), then uint32 native data size and the native data.
  3. Inside the native data (or the whole value if step 1 or 2 fails), find the first image
     signature: JPEG `FF D8 FF`, PNG `89 50 4E 47`, GIF `47 49 46 38`, BMP `42 4D` whose uint32
     size field at +2 fits in the remaining bytes, TIFF `49 49 2A 00` or `4D 4D 00 2A`, WMF
     `D7 CD C6 9A`.
  4. Return from the signature to the end of the native data, except BMP, which is cut to its size
     field. With no match, return `{ ext: 'bin', mime: null, data: bytes }`.
- **Tests:** property test that wraps a payload in a generated Access header and OLE1 stream with
  random trailing bytes and expects the exact payload back. Unknown bytes give `bin`.

## `src/read.ts`

- **Purpose:** open the database and read rows with the right text.
- **Signature:**
  `export function openDatabase(data: Uint8Array): { jet3: boolean; hasPassword: boolean; codePage: string; tables: TableInfo[]; rows(table: string, codePage: string): Record<string, unknown>[] }`
- **How it works:**
  - Uses mdb-reader with the `buffer` package as Buffer.
  - Jet version is byte `0x14` of the file (0 means Jet 3).
  - `hasPassword` is true when mdb-reader's `getPassword()` returns a value.
  - Table names, column names and text values go through `recode` only when `jet3` is true.
  - `codePage` is the picker default. For Jet 3, RC4 decrypt a copy of bytes `0x18` to `0x18 + 126`
    with the key `C7 DA 39 6B`, read the uint16 little endian at `0x3C` and pass it to `labelFor`.
    The RC4 function is about ten lines in this module. For Jet 4 it is `utf-16`, unused.
  - Failures become an `Error` whose message is the user facing sentence from requirement 1.
- **Tests:** Jet version byte, the RC4 function against a published vector, and the not an Access
  file message, using small hand made byte arrays. Real tables and passwords are covered by
  `test/real.test.ts`.

## `src/export.ts`

- **Purpose:** build the download.
- **Signature:** `export function exportZip(db, codePage, SQL): Uint8Array`, where `SQL` is the
  initialized sql.js module.
- **How it works:** builds the SQLite file and the image files, then zips them with fflate
  `zipSync`. Column types follow requirement 5.5.
- **Tests:** a fake db object. Unzip the result, open `database.sqlite` with sql.js, check column
  types, one recoded text value, one image path, and that the image file exists in the zip.

## `src/main.ts`

- **Purpose:** the page. Drop zone, file input, code page select, table list, row grid, export
  button.
- **How it works:** catches every error from `openDatabase` and `exportZip` and puts the message on
  the page. Object URLs for thumbnails are revoked when the table changes.
- **Tests:** none in Node, since it is the only module that touches the DOM. The build test and the
  real-file tests cover what it calls.

## Testing

vitest in Node. Property tests with fast-check where a module has a round trip.
