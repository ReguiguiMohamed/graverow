# Requirements Document

Redesign of Access 97 Rescue.

## Introduction

The page today is a plain form. This change reworks its look and flow so a first-time visitor on a phone or a desktop sees at once what the page does, can try it with one click, and finds deleted rows without looking for them. Reading, export and every message the other specs fix stay as they are.

## Glossary

- **Page**: the built web page: `index.html`, `src/main.ts` and `src/style.css`.
- **First_Screen**: what the Page shows while no file is open.
- **Work_Area**: what the Page shows while a file is open (`#work`).
- **File_Bar**: the part of the Work_Area that holds the file name, the table list with row counts, the code page picker and the export button.
- **Live_Grid**: the grid of live rows in `#grid`.
- **Deleted_Grid**: the grid of deleted rows in `#ghost-grid`.
- **Ghost_Note**: the line "N of M deleted rows can be read." in `#ghost-note`, directly above the Deleted_Grid (ghost-rows 1.1).
- **Ghost_Summary**: the line under the table title in `#ghost-summary`. It repeats the text of the Ghost_Note and holds the control of 4.2.
- **Status_Region**: the element with `role="status"` (`#status`).
- **Bakery_Sample**: `test/fixtures/golpar-1998.mdb`, the made-up Access 97 bakery database, bundled as a local asset of the built Page. It has the tables `Products` (12 rows, Persian text, pictures on rows 1 to 8) and `Orders` (20 rows).
- **Deleted_Sample**: `test/fixtures/ghost-jackcess.mdb`, bundled as a local asset of the built Page. Its table `Ghosts` has 200 live rows and 100 deleted rows that can be read.
- **Sample_File**: the Bakery_Sample or the Deleted_Sample.
- **Phone_Viewport**: a window 375 by 667 CSS pixels.
- **Desktop_Viewport**: a window 1280 by 800 CSS pixels.
- **Token**: a CSS custom property declared on `:root`.
- **Fixed_Message**: a message whose exact text another spec or a test fixes. The list is in requirement 10.
- **Number_Column**: a column of type byte, integer, long, bigint, float, double, currency or numeric.

## Requirements

### 1. First screen

As a first-time visitor, I want to see what the page does and try it at once, so I know it is worth my file.

1. WHILE no file is open THE Page SHALL show the drop area as the first element after the page title, fully inside the Phone_Viewport and the Desktop_Viewport without scrolling.
2. WHILE no file is open THE Page SHALL show one sentence that says what the Page does and that the file stays on the device, on one line in the Desktop_Viewport.
3. WHILE no file is open THE Page SHALL show a button named "Try a sample file" for the Bakery_Sample and a button named "Try deleted rows" for the Deleted_Sample, side by side when the width allows, inside the Phone_Viewport and the Desktop_Viewport without scrolling.
4. THE Page SHALL draw the drop area as the one primary action of the First_Screen and both sample buttons as secondary actions.
5. WHEN the Page starts THE Page SHALL fetch both Sample_Files together with the wasm file and the code page tables, before any user action.
6. WHEN the user activates "Try a sample file" THE Page SHALL open the Bakery_Sample under the name `golpar-1998.mdb` and show its table `Products` with the pictures, with no further action.
7. WHEN the user activates "Try deleted rows" THE Page SHALL open the Deleted_Sample under the name `ghost-jackcess.mdb` and show the table `Ghosts` with its Ghost_Note and Deleted_Grid, with no further action.
8. IF the fetch of a Sample_File at start failed THEN THE Page SHALL fetch that Sample_File again when the user activates its button.
9. IF the second fetch of a Sample_File fails THEN THE Page SHALL show a short message in the Status_Region and keep the First_Screen and the other sample button usable.
10. WHEN a file is dragged over the drop area THE Page SHALL show a visible change of the drop area that does not rely on color alone.

### 2. Open file

As a user with a file open, I want the file name, the tables, the code page and the export button in reach, so I never scroll back to find them.

1. WHEN a file opens THE File_Bar SHALL show the file name.
2. WHEN a file opens THE File_Bar SHALL list every user table with its row count (mdb-rescue 2.1).
3. WHILE a file is open and the user scrolls the page or a grid THE File_Bar SHALL keep the file name, the selected table, the code page picker and the export button inside the Phone_Viewport and the Desktop_Viewport.
4. IF the table list does not fit the width of the File_Bar THEN THE File_Bar SHALL let the table list scroll inside its own box and keep the page free of sideways scroll.
5. THE Page SHALL draw the export button as the one primary action of the Work_Area, and every other button as a secondary action.
6. WHEN a file opens with at least one table THE Page SHALL show the first table that has deleted rows, or the first table when none has deleted rows.
7. WHILE a file is open THE Page SHALL keep a named control in the File_Bar that opens another file.
8. WHILE a file is open THE Page SHALL open a `.mdb` file dropped anywhere on the Page.
9. WHILE a file is open THE Page SHALL hide the intro sentence, the drop area, both sample buttons and the file picker, and SHALL keep the control of 2.7 (and the control of 2.12 when it applies), the drop of 2.8, the progress sign and the Status_Region.
10. WHEN a file opens and the focus was on a control that 2.9 or 2.12 hides THE Page SHALL move the focus to the selected table tab, or to the control of 2.7 when the file has no user table.
11. IF a file fails to open while another file is open THEN THE Page SHALL keep the open file in the Work_Area and keep the control of 2.7 and the drop of 2.8 usable.
12. WHILE the Bakery_Sample is open THE File_Bar SHALL show a secondary button named "Try deleted rows" (#next-deleted) next to the control of 2.7, with the same height and style as that control. THE Page SHALL hide it for every other file, including a file the user chose that has the same name as the Bakery_Sample, and after a failed open of another file it SHALL match the file that is still shown.
13. WHEN the user activates "Try deleted rows" in the File_Bar THE Page SHALL open the Deleted_Sample through the same function as the button of 1.7, and SHALL apply 2.10 to the focus.
14. WHILE the Bakery_Sample or the Deleted_Sample is open THE Page SHALL show no sideways scroll in the Phone_Viewport and the Desktop_Viewport, and with the Deleted_Sample open the Ghost_Summary and its control of 4.2 SHALL be inside the first screenful without scrolling.

### 3. Grid

As a user reading a table, I want a grid that is easy to scan, so I can check the data is the data I am looking for.

1. WHILE the user scrolls the Live_Grid or the Deleted_Grid THE Page SHALL keep the header row of that grid visible at the top of its box.
2. THE Page SHALL show each column header, and each cell value of at most 24 characters with no space, on one line.
3. WHEN a text or memo cell holds more than 4 lines at the cell width THE Page SHALL show the first 4 lines and a control named after the column and row that opens the full value.
4. WHEN the user opens a full value THE Page SHALL show every character of the value, and SHALL close the view and return focus to the opening control on Escape or on its close button.
5. THE Page SHALL align the values of every Number_Column to the end of the cell and draw them with tabular figures.
6. THE Page SHALL show JPEG, PNG, GIF and BMP pictures as thumbnails of at most 96 by 96 CSS pixels (mdb-rescue 4.1).
7. THE Page SHALL show at most the first 200 rows in each grid (mdb-rescue 2.4, ghost-rows 1.3).

### 4. Deleted rows

As a person with an old .mdb, I want to see at once that a table has deleted rows, so I do not miss the rows I came for.

1. WHEN a table with M greater than 0 is shown THE Page SHALL place the Ghost_Summary inside the Phone_Viewport and the Desktop_Viewport without scrolling.
2. WHEN a table with M greater than 0 is shown THE Page SHALL offer a control in the Ghost_Summary that moves the view and the focus to the Deleted_Grid.
3. THE Page SHALL keep the Ghost_Note directly above the Deleted_Grid, as ghost-rows 1.1 fixes.
4. THE Page SHALL draw the Deleted_Grid apart from the Live_Grid by at least two visual means, at least one of them not a color.
5. THE Page SHALL keep the caption `Deleted rows: N recovered` on the Deleted_Grid, where N is the number of rows read back.
6. THE Page SHALL show each deleted row only in the Deleted_Grid and each live row only in the Live_Grid (ghost-rows 2.1).
7. IF M is 0 THEN THE Page SHALL show none of the Ghost_Summary, the Ghost_Note, the control of 4.2 nor the Deleted_Grid (ghost-rows 1.2).

### 5. Every state

As a user, I want every step to look finished and tell me what is going on, so I never wonder if the page is stuck.

1. WHILE no file is open THE Page SHALL show the First_Screen.
2. WHILE a file is opening THE Page SHALL show `Opening the file.` in the Status_Region and a visible progress sign, below the drop area while no file is open and above the Work_Area while another file is open (2.9).
3. WHEN a file opens THE Status_Region SHALL announce the file name and the number of tables.
4. WHEN a file with a database password opens THE Status_Region SHALL show `This database has a password. It was read without it.` and THE Page SHALL show the tables.
5. WHEN a file opens with no user table THE Page SHALL say in the Work_Area that the database has no tables, and keep the export button and the control that opens another file.
6. IF the file is not an Access database THEN THE Page SHALL show `This file is not an Access database.` as an error, and keep the drop area usable while no file is open, or keep the open file as 2.11 says while another file is open.
7. IF the file is damaged THEN THE Page SHALL show `This Access database is damaged and cannot be read.` as an error, and keep the drop area usable while no file is open, or keep the open file as 2.11 says while another file is open.
8. THE Page SHALL mark each error by a sign that is not a color and by the danger color.
9. WHILE an export runs THE Page SHALL show `Building the zip.` in the Status_Region and disable the export button.
10. WHEN an export ends THE Page SHALL show `Export finished.` in the Status_Region and enable the export button.
11. IF an export fails THEN THE Page SHALL show `The export failed. ` followed by the reason, as an error, and keep the page usable (mdb-rescue 5.10).
12. WHEN the Status_Region changes between empty and a one line message THE Page SHALL keep every element below the Status_Region in place.

### 6. Themes and tokens

As a user, I want the page to match my system theme or the theme I pick, so it is comfortable to read at any hour.

1. WHILE the theme switch is on System and the system asks for a light theme THE Page SHALL use the light theme.
2. WHILE the theme switch is on System and the system asks for a dark theme THE Page SHALL use the dark theme.
3. THE Page SHALL declare every color, spacing step, font size, line height, radius and motion duration in `src/style.css` as a Token, and use only Tokens for those values outside `:root`.
4. THE Page SHALL use one neutral surface scale, one accent color, and one color each for success, warning and danger.
5. THE Page SHALL set every spacing Token to a multiple of 4 CSS pixels, on a base step of 8 CSS pixels.
6. THE Page SHALL set the body line height between 1.4 and 1.6.
7. THE Page SHALL draw row counts, deleted row counts and Number_Column values with tabular figures.
8. THE Page SHALL use only system font stacks.
9. THE Page SHALL show a theme switch named Theme with the three choices System, Light and Dark, in the row of the page title. System follows the system theme, and Light or Dark applies that theme whatever the system asks for.
10. WHEN the user picks a theme THE Page SHALL apply it at once and remember it on the device, and SHALL apply the remembered choice when the Page starts on a later visit.
11. IF the browser blocks storage THEN THE Page SHALL still apply the picked theme for the rest of the visit.

### 7. Motion

As a user, I want motion that tells me what changed, and none when I ask for none.

1. THE Page SHALL animate only a change of state: a file dragged over, a file opening, an export running, a table shown, and the Deleted_Grid appearing.
2. THE Page SHALL give every transition and every animation except the progress sign a duration from 150 to 250 milliseconds, run once.
3. WHILE the system asks for reduced motion THE Page SHALL run no transition and no animation, and show the progress sign still.

### 8. Small and wide screens

As a user on a phone, I want to see everything without sideways scrolling.

1. WHILE the window is 375 CSS pixels wide THE Page SHALL keep the document width at 375 CSS pixels in every state of requirement 5, with each Sample_File and with `test/fixtures/hard-names.mdb` open.
2. WHILE the window is 375 CSS pixels wide THE Page SHALL show every control and every text in full.
3. IF a grid is wider than its box THEN THE Page SHALL scroll that grid inside its own box (mdb-rescue 7.6).
4. WHILE the window is 1280 CSS pixels wide THE Page SHALL use the extra width for the grids.

### 9. Accessibility

As a user who relies on a keyboard or a screen reader, I want the whole page to work for me (WCAG 2.2 AA).

1. THE Page SHALL give every control, the table list, the File_Bar, the Live_Grid box and the Deleted_Grid box an accessible name.
2. THE Page SHALL hide every element that holds no text and no child from the accessibility tree, except the Status_Region.
3. THE Page SHALL let the user open a file, try each Sample_File, pick a table, pick a code page, scroll each grid, open and close a full value, jump to the Deleted_Grid and export, with the keyboard alone.
4. THE Page SHALL make each grid box that scrolls reachable with Tab.
5. THE Page SHALL show a focus outline at least 2 CSS pixels thick with a contrast of at least 3 to 1 on every focused control, in both themes.
6. WHEN a control gets focus THE Page SHALL keep that control at least partly visible beside the File_Bar.
7. THE Page SHALL put every status and error message in the Status_Region (mdb-rescue 7.2).
8. THE Page SHALL give all text a contrast of at least 4.5 to 1 against its background, in both themes.
9. THE Page SHALL give control borders, the focus outline and the marks of the Deleted_Grid a contrast of at least 3 to 1 against their background, in both themes.
10. THE Page SHALL give every control a target of at least 24 by 24 CSS pixels.
11. WHILE the window is 320 CSS pixels wide THE Page SHALL show every control and every text without sideways scroll of the document.
12. THE Page SHALL keep `lang="en"`, `<th scope="col">`, `dir="auto"` on text cells and the thumbnail alt text `Picture in table <table>, row <row>, column <column>` (mdb-rescue 7.3 to 7.5).
13. THE Page SHALL keep a visible label on every control, and keep the drop area reachable with Tab and opening the file picker on Enter or Space (mdb-rescue 7.1).

### 10. Limits

As the maintainer, I want the redesign to leave the data path and the privacy promise as they are.

1. THE Page SHALL add no entry to `dependencies` or `devDependencies` in `package.json`.
2. THE Page SHALL load no web font, no outside address and no image other than local files, CSS and inline SVG.
3. THE `index.html` file SHALL keep the Content-Security-Policy meta tag of mdb-rescue 6.3, character for character.
4. WHEN the Page has loaded and its start fetches have ended THE Page SHALL make no network request while the user tries a Sample_File, opens a file, picks a table, picks a code page or exports.
5. THE redesign SHALL leave `src/read.ts` and `src/export.ts` byte for byte as they are.
6. THE Page SHALL show each Fixed_Message with the exact text it has today: `This file is not an Access database.`, `This Access database is damaged and cannot be read.`, `This database has a password. It was read without it.` (mdb-rescue 1.2, 1.3, 1.6), `Only the first 200 of N rows are shown.` (mdb-rescue 2.5), `N linked tables were left out.` and `1 linked table was left out.` (mdb-rescue 2.3), the code page notes of mdb-rescue 3.4 and 3.6, `Linked file: <path>` and `OLE object (N bytes)` (mdb-rescue 4.3, 4.6), `N of M deleted rows can be read.` and the caption `Deleted rows: N recovered` (ghost-rows 1.1, `test/ghost-caption.test.ts`), `Opening the file.`, `Building the zip.`, `Export finished.` and `The export failed. <reason>`.
7. THE export SHALL keep the zip name `<original name>-rescued.zip` and the layout of mdb-rescue 5.1, 5.2 and ghost-rows 3.1, 3.2.
8. THE Page SHALL keep the values `test/grid-cell.test.ts` pins (`td` max-width 24rem, `td` overflow-wrap anywhere, no `td` min-width, `table` width max-content, `#grid, #ghost-grid` max-height 70vh), unless a new value still wraps long text and still keeps each grid shorter than the Phone_Viewport and the Desktop_Viewport.
9. THE redesign SHALL keep every assertion of the tests that read `src/main.ts` as text or run it on a fake DOM, and SHALL extend a fake DOM only by what the new code needs.
10. THE Page SHALL keep every new text the user reads in the voice of `.kiro/steering/style.md`: short plain sentences, no em dash or en dash, no marketing word.
11. WHEN a task of this spec is done THE project SHALL pass `npm run check`.
