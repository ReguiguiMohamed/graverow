# Access 97 Rescue

Live page: https://reguiguimohamed.github.io/mdb-rescue/

Access 97 Rescue opens old Microsoft Access 97 databases (`.mdb`, Jet 3) in the browser. It shows the tables, shows OLE Object pictures as pictures, and exports the data as a zip with a SQLite database and image files. The file is read on your device, nothing is uploaded, and the page makes no network request once it has loaded.

## Try it

1. Open https://reguiguimohamed.github.io/mdb-rescue/.
2. Drop [ghost-jackcess.mdb](test/fixtures/ghost-jackcess.mdb) on the page.
3. Pick the table Ghosts.
4. Read the note and the "Deleted rows" grid.
5. Press the export button.

## Use it

1. Open the page.
2. Drop a `.mdb` file on it, or choose one with the file input.
3. Pick a table to see its columns and its first 200 rows.
4. If the text looks wrong, pick another code page.
5. Press the export button.

The export is `<original name>-rescued.zip`. It holds `database.sqlite` and an `images/` folder with one file per OLE value, in `images/<table>/<row>_<column>.<ext>`.

## Code pages

Jet 3 files do not record their code page reliably, so the page preselects the one in the file header when it is on the list and windows-1252 otherwise. You can change it. The list is windows-1252, windows-1250, windows-1251, windows-1253, windows-1254, windows-1255, windows-1256, windows-1257, windows-1258, windows-874, shift_jis, gbk, euc-kr and big5.

## Deleted rows

![The Deleted rows grid under the main grid for the Ghosts table, with the note that says how many deleted rows can be read.](docs/ghost-grid.png)

When a table has deleted rows, the page shows "N of M deleted rows can be read." and a second grid captioned "Deleted rows" under the main grid. Deleted rows never appear among the live rows. The export adds a table named `<table> (deleted)` and puts its pictures in `images/<table> (deleted)/`.

Access 97 and some other tools keep the data of a deleted row until the file is compacted. The Jet 4 engine cleared the deleted rows in the files we tested, so those rows are counted but hold nothing to read. The file format does not tell you which writer made the file, so a file can keep deleted rows or clear them in either format.

M counts the row slots Jet marked deleted with flags 0xC000. A file that marks a deleted row with 0x8000 alone is not covered, and those rows are missed. N counts the ones the page could decode. A row the page cannot read is counted in M and skipped, never guessed.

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

Three specs in `.kiro/specs/` hold requirements, design and tasks, with 19 numbered tasks marked done. `mdb-rescue` is the original spec. It fixed what the page must do before any code was written, including the exact error messages and the export layout. `ghost-rows` and `odd-values` are two feature specs added alongside it, for deleted rows and for dates Jet cannot hold.

The 4 steering files in `.kiro/steering/` state the product, the tech choices, the writing style and the Jet format. They keep the dependency list short and the wording plain.

The `check` hook in `.kiro/hooks/` is a Stop hook. It runs `npm run check` when an agent turn ends, so type errors and failing tests show up before the next turn starts.

Three custom agents in `.kiro/agents/` each have one job. `jet-pages` builds the deleted row reader from the `ghost-rows` spec. Its `ghost-tests` PostToolUse hook runs the ghost tests after each file write. `odd-values` works from the `odd-values` spec. Its `odd-values-tests` hook runs the date, odd value and round trip tests after each file write.

`ui-review` looks at the built page in Edge through Playwright MCP 0.0.85. It can read files and use the browser, and it cannot write. The three completed UI review logs hold 81 Playwright tool calls.

The `jet-rescue` power in `powers/jet-rescue/` packs the Jet data page layout and the pinned Playwright MCP server for anyone rescuing an old .mdb.

The tests include 8 fast-check property definitions. The last run of `npm run check` before this README passed 127 tests and skipped 3.

The work ran through non-interactive `kiro-cli` runs. 90 transcripts in `logs/kiro-*.log` contain tool activity.

## Credits

- mdb-reader (MIT) reads the `.mdb` files. `vite.config.ts` applies patches to its row reading and its currency, replication ID, date and OLE handling, so values stay the same on every read and text keeps every byte.
- sql.js (MIT) writes the SQLite database.
- fflate (MIT) writes the zip.
- The Jackcess test files under `test/fixtures/` (Apache 2.0, see `test/fixtures/NOTICE.md`).

## License

MIT, see [LICENSE](LICENSE).
