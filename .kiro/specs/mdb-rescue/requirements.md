# Requirements

Access 97 Rescue opens an old Access 97 `.mdb` file in the browser and gets the data out. The file
is read on the user's device and never uploaded.

## 1. Open a file

**User story:** As someone holding an old `.mdb`, I want to drop or pick the file on the page, so
that I can see what is inside without Access.

### Acceptance criteria

1. WHEN the user drops a `.mdb` file on the page or picks one with the file input, THE system SHALL
   read it in the browser and make no network request.
2. IF the file is not an Access database, THEN THE system SHALL show a short message saying it is
   not an Access database.
3. IF the file is an Access database but is damaged, THEN THE system SHALL show a short message
   saying the file is damaged.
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
2. THE system SHALL hide every table whose name starts with `MSys`.
3. WHEN the user selects a table, THE system SHALL show its columns and its first 200 rows.
4. IF a table has more than 200 rows, THEN THE system SHALL say that only the first 200 are shown.

## 3. Text code page

**User story:** As a user with a database written on a non-Latin Windows system, I want to pick the
code page, so that Arabic, Cyrillic, Greek, Hebrew, Central European, Thai, Japanese, Chinese or
Korean text shows correctly.

### Acceptance criteria

1. THE system SHALL offer a code page picker with these entries: windows-1252 (the default),
   windows-1250, windows-1251, windows-1253, windows-1254, windows-1255, windows-1256,
   windows-1257, windows-874, shift_jis, gbk, euc-kr and big5.
2. WHEN the user picks a code page for a Jet 3 file, THE system SHALL show every text cell, table
   name and column name decoded with that code page.
3. WHEN a Jet 3 file is opened, THE system SHALL preselect the code page recorded in the file
   header when it is one of the entries in the picker, and windows-1252 otherwise.
4. WHEN a Jet 4 file is opened, THE system SHALL disable the picker and show a one line note that
   the text is already Unicode.

## 4. OLE pictures

**User story:** As a user whose database holds pictures in OLE Object columns, I want to see them as
pictures, so that I do not have to decode bytes by hand.

### Acceptance criteria

1. WHEN a cell holds an OLE object that contains a JPEG, PNG, GIF or BMP image, THE system SHALL
   show the image as a thumbnail.
2. WHEN a cell holds an OLE object that contains a TIFF or WMF image, THE system SHALL recognize it
   and offer the image as a download.
3. IF a cell holds an OLE object that contains no recognized image, THEN THE system SHALL show
   `OLE object (N bytes)`, where N is the byte length, and offer the raw bytes as a `.bin`
   download.
4. WHEN the user selects a different table, THE system SHALL release the thumbnails of the previous
   table.

## 5. Export

**User story:** As a user, I want to download my data in a modern format, so that I can use it in
any current tool.

### Acceptance criteria

1. WHEN the user presses the export button, THE system SHALL download `<original name>-rescued.zip`.
2. THE zip SHALL hold `database.sqlite` and the image files at
   `images/<table>/<row>_<column>.<ext>`, with the row counted from 1 in table order.
3. THE system SHALL write text in the SQLite file decoded with the code page chosen in the picker.
4. THE system SHALL write each OLE column as TEXT holding the relative image path, or NULL when the
   cell is empty.
5. THE system SHALL map numbers to INTEGER or REAL, dates to ISO 8601 TEXT, booleans to 0 or 1, and
   other binary data to BLOB.
6. IF the export fails, THEN THE system SHALL show a short message and keep the page usable.

## 6. Privacy

**User story:** As a user with private data, I want to know that nothing leaves my device, so that I
can open the file safely.

### Acceptance criteria

1. WHEN the page has loaded, THE system SHALL make no network request.
2. THE sql.js wasm file SHALL be a local asset of the built page.
3. THE `index.html` file SHALL carry this Content-Security-Policy meta tag:
   `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline';
   img-src 'self' blob: data:; connect-src 'self'`.
