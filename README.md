<p align="center">
  <img src="docs/logo.svg" width="120" alt="The Graverow mark: a paper headstone on a dark blue tile with two rows in the stone and one orange row sliding out of its edge">
</p>

<h1 align="center">Graverow</h1>

<p align="center">
  Open an old Access 97 database in your browser and get the data out.<br>
  Deleted rows that are still in the file come back too.
</p>

<p align="center">
  <a href="https://github.com/ReguiguiMohamed/graverow/actions/workflows/pages.yml"><img src="https://github.com/ReguiguiMohamed/graverow/actions/workflows/pages.yml/badge.svg" alt="Deploy to Pages"></a>
</p>

<p align="center">
  <a href="https://reguiguimohamed.github.io/graverow/"><b>Live page</b></a>
  ·
  <a href="#deleted-rows">Deleted rows</a>
  ·
  <a href="#results">Results</a>
  ·
  <a href="#built-with-kiro">Built with Kiro</a>
</p>

Access 2013 and later do not open Access 97 files (`.mdb`, Jet 3). Graverow reads the file in the browser, shows the tables and pictures, and exports everything to SQLite. The deleted rows sample, a test file written with Jackcess, opens with the note "100 of 100 deleted rows can be read." The name is grave plus row: a deleted row that can still be read comes back.

<table>
  <tr>
    <td width="50%">
      <img src="docs/start.png" alt="The first screen: a dashed drop area that reads Drop a .mdb file here, or choose one, the buttons Try a sample file and Try deleted rows, a file picker and a System, Light and Dark switch at the top right.">
      <p><b>Start</b><br>Drop a file, choose one, or open one of the two samples.</p>
    </td>
    <td width="50%">
      <img src="docs/open.png" alt="The bakery sample open on its Products table. Names and descriptions are in Persian, read with code page windows-1256, and each row shows a photo of bread or cake.">
      <p><b>Pictures and text</b><br>The bakery sample shows Persian text and its OLE photos as pictures. File: <a href="test/fixtures/golpar-1998.mdb">golpar-1998.mdb</a>.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/deleted.png" alt="The Ghosts table of the deleted rows sample under the note 100 of 100 deleted rows can be read. The grid captioned Deleted rows: 100 recovered has a blue bar on its left and starts each row with a section mark and its number.">
      <p><b>Deleted rows</b><br>Deleted rows get their own grid under the live rows. File: <a href="test/fixtures/ghost-jackcess.mdb">ghost-jackcess.mdb</a>.</p>
    </td>
    <td width="50%">
      <img src="docs/dark.png" alt="The bakery sample in the dark theme, with the same Products table, Persian text and photos.">
      <p><b>Dark theme</b><br>The page follows the system theme, or Light or Dark if you pick one.</p>
    </td>
  </tr>
</table>

## Try it

1. Open https://reguiguimohamed.github.io/graverow/.
2. Press "Try a sample file". The page opens the bakery sample with two tables, Persian text and product photos.
3. Press "Try deleted rows" in the file bar. The page opens the deleted rows sample on the table Ghosts and shows "100 of 100 deleted rows can be read."
4. Press "Go to deleted rows" to move to the grid captioned "Deleted rows: 100 recovered".
5. Press "Export as zip".

"Open another file" in the file bar opens your own file. A `.mdb` file dropped anywhere on the page opens too.

## How it works

1. The page reads the file into memory with `File.arrayBuffer()`. [`src/read.ts`](src/read.ts) checks the header and reads the code page stored in it. The Content-Security-Policy in [`index.html`](index.html) allows no outside connection.
2. [mdb-reader](https://github.com/andipaetzold/mdb-reader) reads the tables and live rows. [`vite.config.ts`](vite.config.ts) patches it at build time and points its text decoder at [`src/latin1.ts`](src/latin1.ts), which keeps every byte.
3. [`src/codepage.ts`](src/codepage.ts) decodes Jet 3 text bytes with the code page you pick, from the tables in [`src/tables/`](src/tables/).
4. The `getGhosts` patch in [`vite.config.ts`](vite.config.ts) loops over the data pages of a table. [`src/patch/rows.ts`](src/patch/rows.ts) reads the row slots of one page and finds the ones flagged deleted. A deleted slot that still holds more than 4 bytes goes through the same row decoder as a live row.
5. [`src/ole.ts`](src/ole.ts) unwraps OLE Object values into BMP, JPEG, PNG, GIF, TIFF and WMF pictures, packaged files and links.
6. [`src/export.ts`](src/export.ts) writes the SQLite database with sql.js and the zip with fflate.

The idea the product rests on:

```mermaid
flowchart LR
  page["Data page<br>one slot per row"] --> flags{"Slot flags"}
  flags -->|"none: live row"| decoder["Row decoder"]
  flags -->|"0x4000: pointer"| moved["Follow it to the moved row"] --> decoder
  flags -->|"0x8000 alone: moved copy"| skip["Skipped"]
  flags -->|"0xC000: deleted"| bytes{"More than 4 bytes<br>still on the page?"}
  bytes -->|"no"| counted["Counted in M only"]
  bytes -->|"yes"| ghost["Same row decoder"]
  decoder --> live["Live grid<br>SQLite table"]
  ghost --> deleted["Deleted rows grid<br>SQLite table 'table (deleted)'"]
```

## Deleted rows

When a table has deleted rows, the page shows "N of M deleted rows can be read." under the table name.

- M counts the row slots flagged 0xC000, which Jet uses for a deleted row. A slot flagged 0x8000 alone is the moved copy of a row and is not counted.
- N counts the deleted rows the page could decode. A row it cannot decode is counted in M and skipped, never guessed.

Deleted rows never appear among the live rows. The page opens on the first table that has deleted rows.

Access 97 and Jackcess keep the bytes of a deleted row until the file is compacted. The sample was written with Jackcess 5.0.4 and gives 100 of 100. The Jet 4.0 engine clears them: [`ghost-jet3.mdb`](test/fixtures/ghost-jet3.mdb), written with the Jet 4.0 OLE DB provider, gives 0 of 100. The file does not record which program wrote it.

The export adds a table named `<table> (deleted)` and puts its pictures in `images/<table> (deleted)/`.

## Using it

**Code pages.** Jet 3 stores text as bytes in a Windows code page. The page preselects the code page in the file header when it is on the list, and windows-1252 otherwise. If the text looks wrong, pick another one in "Text code page". The list is windows-1250 to windows-1258, windows-874, shift_jis, gbk, euc-kr and big5. Jet 4 files (Access 2000 to 2003) open too. Their text is already Unicode, so the picker is off.

**Export.** "Export as zip" saves `<file name>-rescued.zip`. It holds `database.sqlite` with one table per Access table, and `images/<table>/<row>_<column>.<ext>` with one file per OLE value. The SQLite cell holds the file path. A linked OLE value holds `linked: <path>` instead.

**Themes.** The System, Light and Dark switch at the top right sets the theme. The page remembers the choice.

## Results

| Check | Result | Conditions |
| --- | --- | --- |
| `npm run check` | 229 tests passed and 3 skipped, in 28 test files. | Node 22.17.0 on Windows. The 3 skipped tests need files outside the repository, named by `ORACLE_DIR`, `NWIND_MDB` or `FUZZ_OUT`. |
| Property tests | 16 fast-check properties in 7 files. The 2 fuzz properties in [`test/fuzz.test.ts`](test/fuzz.test.ts) found three product faults, all fixed: a row slot read past the end of its page, an empty money or date field that read the next 8 bytes, and a table definition that looped forever. | The fuzz properties change bytes of the test files, with seeds 37 and 38 and 800 runs each. |
| Jackcess 4.0.8 comparison | 77 test files, 502 tables, 620,349 cells. 44 differences, all listed in [`KNOWN_DIFFERENCES.md`](KNOWN_DIFFERENCES.md). 0 unlisted. | [`test/oracle.test.ts`](test/oracle.test.ts) runs it when `ORACLE_DIR` points at the files. They are not in the repository. |
| Model comparison | Sonnet 5.5 (9.42 credits), Opus 5.5 (21.99) and GPT-5.6 Sol (46.00) each tried to recover more deleted rows. None recovered one more row. None was merged. One shared test fix was kept. | 550 real files with 1878 tables. |

## Built with Kiro

| Kiro feature | What it did | Where |
| --- | --- | --- |
| Specs | Four specs with 33 tasks, all done: `mdb-rescue` 11, `ghost-rows` 5, `odd-values` 3, `redesign` 14. | [`.kiro/specs/`](.kiro/specs/) |
| Kiro IDE | Wrote and ran the `redesign` spec in a Spec session with Claude Opus 5.5. | [`.kiro/specs/redesign/`](.kiro/specs/redesign/) |
| kiro-cli | Did the rest of the work in more than 100 non-interactive runs. | Run logs are kept outside the repository. |
| Steering | Five files. Product, tech and style always load. Design loads for the page files. Jet format loads only for `src/patch/**`. | [`.kiro/steering/`](.kiro/steering/) |
| Hooks | The `check` Stop hook runs `npm run check` after each turn. The `ghost-tests` and `odd-values-tests` PostToolUse hooks run an agent's tests after each write. | [`.kiro/hooks/check.json`](.kiro/hooks/check.json), [`.kiro/agents/`](.kiro/agents/) |
| Custom agents | `jet-pages` built the deleted row reader. `odd-values` handled dates Jet cannot hold and the export round trip. `ui-review` reviews the built page in Edge and cannot write files. | [`jet-pages.json`](.kiro/agents/jet-pages.json), [`odd-values.json`](.kiro/agents/odd-values.json), [`ui-review.json`](.kiro/agents/ui-review.json) |
| MCP | Playwright MCP 0.0.85 drove Edge for `ui-review`: 81 tool calls in three reviews. | [`ui-review.json`](.kiro/agents/ui-review.json) |
| Power | `jet-rescue` holds one skill, one reference on Jet data page slots and the Playwright MCP server. | [`powers/jet-rescue/`](powers/jet-rescue/) |

All 14 `redesign` tasks were ticked and the tests passed while a real browser showed the deleted row note off the first screen. The tests used a fake DOM and read CSS as text. kiro-cli fixed it.

## Repository map

| Path | What it holds |
| --- | --- |
| [`src/`](src/) | The page: reading, code pages, OLE, export, and `main.ts`, the only module that touches the DOM. `patch/` holds the mdb-reader patches, `tables/` the code page tables. |
| [`test/`](test/) | Vitest tests. `fixtures/` holds the test files. |
| [`docs/`](docs/) | The logo, the social image and the screenshots. |
| [`public/`](public/) | The favicon. |
| [`.kiro/`](.kiro/) | Specs, steering, hooks and custom agents. |
| [`powers/`](powers/) | The `jet-rescue` power. |
| [`.github/workflows/pages.yml`](.github/workflows/pages.yml) | Runs check and build, then deploys `dist/` to GitHub Pages. |
| [`index.html`](index.html) | The page markup and its Content-Security-Policy. |
| [`vite.config.ts`](vite.config.ts) | The build, the mdb-reader patches and the text decoder alias. |
| [`KNOWN_DIFFERENCES.md`](KNOWN_DIFFERENCES.md) | Every cell where the page and Jackcess 4.0.8 disagree, and why. |

## Built with

TypeScript 7.0.2 and Vite 8.3.7, plain DOM. mdb-reader 3.2.0 reads the files, sql.js 1.15.2 writes SQLite, fflate 0.8.3 writes the zip, and buffer 6.0.3 gives mdb-reader a `Buffer` in the browser. Vitest 5.1.0 and fast-check 4.10.2 run the tests.

## Run it locally

Use Node 22. There is no dev server script, because Vite's dev mode skips the text decoder alias. Build, then preview.

```bash
npm ci
npm run check
npm run build
npm run preview
```

## Limits

- The page reads and exports. It does not edit data or write `.mdb` files. It has no queries, forms, reports or macros.
- The grid shows the first 200 rows of a table. The export holds all of them.
- A file with a database password is read without the password.
- Linked tables are left out.
- Deleted rows come back only if the program that wrote the file kept their bytes and the file was not compacted since.
- Jet 3 text is right only with the right code page. The code page in the header can be wrong.
- A date that Jet cannot hold (NaN, infinite or out of range) shows as the number stored in the file. The export holds that number, or NULL for NaN.

## Test data and credits

- The test files are in [`test/fixtures/`](test/fixtures/). [`test/fixtures/NOTICE.md`](test/fixtures/NOTICE.md) gives the source and licence of each. The demo data is made up and MIT. The bakery photos are CC0 from Wikimedia Commons. The Jackcess test files are Apache 2.0.
- mdb-reader (MIT) reads the `.mdb` files. `vite.config.ts` patches its row reading, its table definition reading with a loop check, its memo reading, and its currency, replication ID, date and OLE handling, so values stay the same on every read and text keeps every byte.
- sql.js (MIT) writes the SQLite database.
- fflate (MIT) writes the zip.
- buffer (MIT) supplies `Buffer` in the browser.

## License

MIT, see [LICENSE](LICENSE). Built by Mohamed Reguigui.

Microsoft Access is a trademark of Microsoft. Graverow is not affiliated with Microsoft.
