# Access 97 Rescue

Access 97 Rescue opens old Microsoft Access 97 databases (`.mdb`, Jet 3) in the browser. It shows the tables, shows OLE Object pictures as pictures, and exports the data as a zip with a SQLite database and image files. The file is read on your device, nothing is uploaded, and the page makes no network request once it has loaded.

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

When a table has deleted rows, the page shows "N of M deleted rows can be read." and a second grid captioned "Deleted rows" under the main grid. Deleted rows never appear among the live rows. The export adds a table named `<table> (deleted)` and puts its pictures in `images/<table> (deleted)/`.

Access 97 and some other tools keep the data of a deleted row until the file is compacted. The Jet 4 engine cleared the deleted rows in the files we tested, so those rows are counted but hold nothing to read. The file format does not tell you which writer made the file, so a file can keep deleted rows or clear them in either format.

M counts the row slots Jet marked deleted with flags 0xC000. A file that marks a deleted row with 0x8000 alone
is not covered, and those rows are missed. N counts the ones the page could decode. A row the page cannot read is counted in M and skipped, never guessed.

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

The spec in `.kiro/specs/mdb-rescue/` holds the requirements, the design and the task list. It fixed what the page must do before any code was written, including the exact error messages and the export layout.

The steering files in `.kiro/steering/` state the product, the tech choices and the writing style. They keep the dependency list short and the wording plain.

The `check` hook in `.kiro/hooks/` runs `npm run check` when an agent turn ends. It catches type errors and failing tests before the next turn starts.

## Credits

- mdb-reader (MIT) reads the `.mdb` files. `vite.config.ts` applies patches to its row reading and its currency, replication ID, date and OLE handling, so values stay the same on every read and text keeps every byte.
- sql.js (MIT) writes the SQLite database.
- fflate (MIT) writes the zip.
- The Jackcess test files under `test/fixtures/` (Apache 2.0, see `test/fixtures/NOTICE.md`).

## License

MIT, see [LICENSE](LICENSE).
