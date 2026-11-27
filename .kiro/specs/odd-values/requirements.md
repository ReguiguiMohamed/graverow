# Requirements: odd values

## 1. Dates Jet cannot hold

As a person with an old .mdb, I want a damaged date to show as the number it is stored as, so one bad cell never hides the rest of the table.

1. WHEN a date cell holds a double that is NaN, infinite, or outside the range a JavaScript Date holds THE system SHALL show the stored number in the grid.
2. WHEN a date cell holds such a double THE system SHALL NOT stop the table or the export.
3. WHEN a date cell holds such a double THE export SHALL hold that number, and NULL when the double is NaN.

## 2. Nothing else changes

As a user, I want every other value exported as before.

1. THE export SHALL write every cell that is not an odd date exactly as it did before this change.

## 3. Round trip

As a user, I want the exported SQLite file to hold what the page shows.

1. THE export SHALL keep every column type's value through a round trip into SQLite.

## 4. Say so

As a user, I want to know what happens to a date Jet cannot hold.

1. THE README SHALL say what happens to a date Jet cannot hold.
