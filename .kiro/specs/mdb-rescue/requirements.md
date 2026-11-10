# Requirements

Access 97 Rescue opens an old Access 97 `.mdb` file in the browser and gets the data out. The file
is read on the user's device and never uploaded.

## 1. Open a file

**User story:** As someone holding an old `.mdb`, I want to drop or pick the file on the page, so
that I can see what is inside without Access.

### Acceptance criteria

1. WHEN the user drops a `.mdb` file on the page or picks one with the file input, THE system SHALL
   read it in the browser and make no network request.
2. IF the file is not an Access database, THEN THE system SHALL show exactly this message:
   `This file is not an Access database.`
3. IF the file is an Access database but is damaged, THEN THE system SHALL show exactly this
   message: `This Access database is damaged and cannot be read.`
4. IF opening a file fails, THEN THE system SHALL keep the page usable so the user can drop or pick
   another file.
5. WHEN the file has a database password, THE system SHALL open it anyway, because Jet stores the
   password but does not encrypt the data with it.
6. WHEN a file with a database password is opened, THE system SHALL show the note: This database
   has a password. It was read without it.

## 2. Browse tables

**User story:** As a user, I want to see the tables and their rows, so that I can check the data is
the data I am looking for.

### Acceptance criteria

1. WHEN a database is open, THE system SHALL list its user tables with their row counts.
2. THE system SHALL hide system tables by the flags Jet stores in `MSysObjects`, not by the `MSys`
   name prefix.
3. THE system SHALL NOT list linked tables. WHEN a database has linked tables, THE system SHALL say
   how many were left out.
4. WHEN the user selects a table, THE system SHALL show its columns and its first 200 rows.
5. IF a table has more than 200 rows, THEN THE system SHALL say that only the first 200 are shown.

## 3. Text code page

**User story:** As a user with a database written on a non-Latin Windows system, I want to pick the
code page, so that Arabic, Cyrillic, Greek, Hebrew, Central European, Thai, Vietnamese, Japanese,
Chinese or Korean text shows correctly.

### Acceptance criteria

1. THE system SHALL offer a code page picker with these entries: windows-1252 (the default),
   windows-1250, windows-1251, windows-1253, windows-1254, windows-1255, windows-1256,
   windows-1257, windows-1258 (Vietnamese), windows-874, shift_jis, gbk, euc-kr and big5.
2. WHEN the user picks a code page for a Jet 3 file, THE system SHALL show every text cell, table
   name and column name decoded with that code page.
3. THE system SHALL decode Jet 3 text and names exactly as Windows `MultiByteToWideChar` decodes
   them with flags 0, in every browser. THE system SHALL NOT use the browser's `TextDecoder` for
   Jet 3 text.
4. WHEN a Jet 3 file is opened, THE system SHALL preselect the code page recorded in the file
   header when it is one of the entries in the picker, and windows-1252 otherwise. THE system SHALL
   say that the preselection comes from the file header.
5. Jet writes a 1252 header into files made under the 1257 and 1258 locales, so the header can be
   wrong. THE picker SHALL stay usable after the preselection.
6. WHEN a Jet 4 file is opened, THE system SHALL disable the picker and show a one line note that
   the text is already Unicode.

## 4. OLE pictures

**User story:** As a user whose database holds pictures in OLE Object columns, I want to see them as
pictures, so that I do not have to decode bytes by hand.

### Acceptance criteria

An OLE value is one of these kinds.

1. An image. WHEN it is a JPEG, PNG, GIF or BMP, THE system SHALL show it as a thumbnail. WHEN it
   is a TIFF or WMF, THE system SHALL recognize it and offer it as a download.
2. A `Package`. THE system SHALL offer the embedded file under its original name, byte identical.
3. A linked object. THE system SHALL show `Linked file: <path>` and offer no download.
4. A compound document whose native data is an OLE2 compound file. THE system SHALL offer the
   embedded file from its `Package` stream (for example a `.docx`), byte identical.
5. A Paint picture. THE system SHALL show the bitmap Access stored. It can differ from the original
   file in the resolution field of the BMP header, and THE system SHALL NOT claim otherwise.
6. Anything else. THE system SHALL show `OLE object (N bytes)`, where N is the byte length, and
   offer the raw value as a `.bin` download.
7. Each real object in `oracle/ole-real/expected.json` SHALL give the kind, name, length and
   SHA-256 listed there.
8. WHEN the user selects a different table, THE system SHALL release the thumbnails of the previous
   table.

## 5. Export

**User story:** As a user, I want to download my data in a modern format, so that I can use it in
any current tool.

### Acceptance criteria

1. WHEN the user presses the export button, THE system SHALL download `<original name>-rescued.zip`.
2. THE zip SHALL hold `database.sqlite` and, for every OLE value except a link, a file at
   `images/<table>/<row>_<column>.<ext>`, with the row counted from 1 in table order. Values of
   kind `bin` and `file` are written there too, not only images.
3. THE system SHALL write text in the SQLite file decoded with the code page chosen in the picker.
4. THE system SHALL write each OLE column as TEXT holding the zip path of its file, `linked: <path>`
   for a link, or NULL when the cell is empty.
5. THE system SHALL map byte, integer and long to INTEGER, float and double to REAL, booleans to
   0 or 1, and other binary data to BLOB. Fixed binary columns hold at most 255 bytes.
6. THE system SHALL export currency and numeric as exact decimal TEXT, so `-922337203685477.5808`
   and `922337203685477.5807` survive.
7. THE system SHALL export dates as TEXT `YYYY-MM-DDTHH:MM:SS.sss` with no zone, by the rule in
   `oracle/dates-1c/rule.md`. The result is the same in every time zone.
8. THE system SHALL export a null Yes/No as 0, because Jet stores no null for it.
9. Table, column and file names SHALL follow the name rule in design.md. Two names SHALL NOT map to
   the same zip path, and no zip path SHALL leave `images/` or be invalid on Windows.
10. IF the export fails, THEN THE system SHALL show a short message and keep the page usable.

## 6. Privacy

**User story:** As a user with private data, I want to know that nothing leaves my device, so that I
can open the file safely.

### Acceptance criteria

1. WHEN the page has loaded, THE system SHALL make no network request.
2. THE sql.js wasm file SHALL be a local asset of the built page.
3. THE `index.html` file SHALL carry this Content-Security-Policy meta tag:
   `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline';
   img-src 'self' blob: data:; connect-src 'self'`.

## 7. Accessibility

**User story:** As a user who relies on a keyboard or a screen reader, or who reads right to left, I
want the page to work for me, so that I can rescue my data without help.

### Acceptance criteria

1. Every control SHALL have a visible label. THE file drop zone SHALL be reachable with Tab and
   open with Enter or Space.
2. Status and error messages SHALL be in an element with `role="status"`.
3. Thumbnails SHALL have alt text naming the table, row and column.
4. THE row grid SHALL use `<th scope="col">`. Text cells SHALL have `dir="auto"`, so Arabic,
   Persian and Hebrew read right to left.
5. THE `<html>` element SHALL have `lang="en"`. Focus SHALL be visible on every control.
6. WHEN the window is 375 pixels wide, THE page SHALL have no horizontal scroll. THE row grid SHALL scroll in its
   own box.

## 8. Values do not change on reading

**User story:** As a user, I want the same values every time I look, so that I can trust what I
export.

### Acceptance criteria

1. Reading a table twice SHALL give the same values. mdb-reader 3.2.0 flips currency and
   replication ID bytes in its page buffer when it reads them, and THE system SHALL NOT let that
   change a later read.
