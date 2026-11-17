# Requirements: ghost rows

## 1. See deleted rows

As a person with an old .mdb, I want to see the rows that were deleted but are still in the file.

1. WHEN a table has deleted rows THE system SHALL show "N of M deleted rows can be read." above a second grid captioned "Deleted rows", where M counts every deleted slot of the table and N the rows read back.
2. IF M is 0 THEN THE system SHALL show neither the note nor the grid.
3. THE deleted rows grid SHALL show at most the first 200 rows, like the main grid.

## 2. Never mix them up

As a user, I want deleted rows kept apart from live rows, so I never mistake one for the other.

1. THE system SHALL NOT show a deleted row among the live rows.
2. THE system SHALL NOT show a moved copy (`0x8000` alone) in either grid.
3. IF a deleted slot fails to decode THEN THE system SHALL count it in M and skip it.

## 3. Export them

As a user, I want the deleted rows in the export, so I can keep them.

1. WHEN at least one deleted row was read THE export SHALL add a table named `<table> (deleted)` with the same columns, built by the same code as the live table.
2. THE export SHALL put the pictures of that table in `images/<table> (deleted)/`.
