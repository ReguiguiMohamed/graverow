# Access 97 Rescue

Live page: https://reguiguimohamed.github.io/mdb-rescue/

Access 97 Rescue opens old Microsoft Access 97 databases (`.mdb`, Jet 3) in the browser. It shows the tables, shows OLE Object pictures as pictures, and exports the data as a zip with a SQLite database and image files. The file is read on your device, nothing is uploaded, and the page makes no network request once it has loaded.

Jet 4 `.mdb` files (Access 2000 to 2003) open too.

## Try it

1. Open https://reguiguimohamed.github.io/mdb-rescue/.
2. Press "Try a sample file". The page opens [golpar-1998.mdb](test/fixtures/golpar-1998.mdb), a made-up demo file from an imaginary bakery. It shows Persian text, the product pictures and two tables.
3. Press "Try deleted rows" in the file bar. The page opens [ghost-jackcess.mdb](test/fixtures/ghost-jackcess.mdb), a test file made for this project, and shows the table Ghosts with the note "100 of 100 deleted rows can be read."
4. Press "Go to deleted rows" to move to the "Deleted rows" grid.
5. Press "Export as zip".

"Open another file" in the file bar is for your own files.

Whether you get deleted rows back depends on the file. The test file keeps them. Some files do not.

## Use it

1. Open the page. The System, Light and Dark switch at the top right sets the theme.
2. Drop a `.mdb` file on the drop area, or click it or press Enter on it to choose one. The "Access file" input also chooses one.
3. The page shows the first table that has deleted rows, or the first table when none has any. Pick another table from the buttons under the file name. Each button shows the table's row count. The grid shows the first 200 rows. Long text has a "Show all" button that opens the whole value.
4. If the text looks wrong, pick another code page in "Text code page".
5. Press "Export as zip".
6. Press "Open another file", or drop a `.mdb` file anywhere on the page, to open the next one.

The export is `<original name>-rescued.zip`. It holds `database.sqlite` and an `images/` folder with one file per OLE value, in `images/<table>/<row>_<column>.<ext>`.

## Code pages

Jet 3 files do not record their code page reliably, so the page preselects the one in the file header when it is on the list and windows-1252 otherwise. You can change it. The list is windows-1252, windows-1250, windows-1251, windows-1253, windows-1254, windows-1255, windows-1256, windows-1257, windows-1258, windows-874, shift_jis, gbk, euc-kr and big5. Text in a Jet 4 file is already Unicode, so the code page picker is off for it.

## Deleted rows

![The Deleted rows grid for the Ghosts table of the test file, under the note "100 of 100 deleted rows can be read." Its caption reads "Deleted rows: 100 recovered" and each row starts with a section mark and its number.](docs/ghost-grid.png)

When a table has deleted rows, the page shows "N of M deleted rows can be read." under the table name, with a "Go to deleted rows" button. Under the main grid it shows the note again and a second grid captioned "Deleted rows: N recovered". Each row of that grid starts with a section mark and its number. Deleted rows never appear among the live rows. The export adds a table named `<table> (deleted)` and puts its pictures in `images/<table> (deleted)/`.

Access 97 and some other tools keep the data of a deleted row until the file is compacted. The Jet 4 engine cleared the deleted rows in the files we tested, so those rows are counted but hold nothing to read. The file format does not tell you which writer made the file, so a file can keep deleted rows or clear them in either format.

M counts the row slots Jet marked deleted with flags 0xC000. A slot marked 0x8000 alone is the moved copy of a row, as in Jackcess `TableImpl.java`, so it is not shown as deleted. N counts the ones the page could decode. A row the page cannot read is counted in M and skipped, never guessed.

## Limits

The page reads files and exports them. It does not edit data or write `.mdb` files, and it has no queries, forms, reports or macros. A file with a database password is read without the password. A date that Jet cannot hold (NaN, infinite or outside the range of a JavaScript date) shows as the number stored in the file, and the export holds that number or NULL when it is NaN. [KNOWN_DIFFERENCES.md](KNOWN_DIFFERENCES.md) lists the cells where the page and Jackcess 4.0.8 disagree.

## Run it locally

Use Node 22.

```bash
npm ci
```

```bash
npm run check
```

```bash
npm run build
```

```bash
npm run preview
```

## Built with Kiro

Kiro IDE wrote and ran the `redesign` spec in a Spec session with Claude Opus 5.5. `kiro-cli` did the rest in more than 100 non-interactive runs.

Four specs in `.kiro/specs/` hold 33 tasks marked done: `mdb-rescue` 11, `ghost-rows` 5, `odd-values` 3 and `redesign` 14.

Five steering files state the product, tech, style, design and Jet format. `jet-format.md` loads only for `src/patch/**`. The `check` Stop hook runs `npm run check` after each turn.

There are three custom agents in `.kiro/agents/`. `jet-pages` builds the deleted row reader and `odd-values` handles dates Jet cannot hold. Their PostToolUse hooks, `ghost-tests` and `odd-values-tests`, run their tests after each write. `ui-review` reads the built page in Edge through Playwright MCP 0.0.85 and cannot write. It made 81 tool calls in three reviews.

The `jet-rescue` power holds one skill, one reference file and one MCP server.

Tests hold 16 fast-check property definitions in 7 files. The earlier ones found two counterexamples, both test mistakes. The two properties in `test/fuzz.test.ts` damage file bytes. They then found three faults in the product that the other tests missed. A row slot was read past the end of its page. A money or date field was read past its end. A table definition looped forever. All three are fixed.

All 14 `redesign` tasks were ticked, with tests passing, while a real browser showed requirement 4.1 failing: the deleted row note was not on the first screen. The tests used a fake DOM and read CSS as text. `kiro-cli` fixed it.

Sonnet 5.5, Opus 5.5 and GPT-5.6 Sol tried to recover more deleted rows from 550 real files (1878 tables). None recovered one more row or was merged. One shared test fix was kept.

## Credits

- mdb-reader (MIT) reads the `.mdb` files. `vite.config.ts` applies patches to its row reading, its table definition reading with a loop check, and its currency, replication ID, date and OLE handling, so values stay the same on every read and text keeps every byte.
- sql.js (MIT) writes the SQLite database.
- fflate (MIT) writes the zip.
- The Jackcess test files under `test/fixtures/` (Apache 2.0, see `test/fixtures/NOTICE.md`).

## License

MIT, see [LICENSE](LICENSE).
