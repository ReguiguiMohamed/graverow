# Implementation Plan: redesign

## Overview

Build Direction A, Archive, in `index.html`, `src/style.css` and `src/main.ts` only. Each task is small, names its files, and either adds a test to `test/redesign.test.ts` or `test/a11y.test.ts` that fails before the task, or says what to look at in the browser (375px and 1280px, light and dark, reduced motion, keyboard only). Every task leaves `npm run check` (`tsc --noEmit && vitest run`) green.

Limits that hold for every task: no new entry in `dependencies` or `devDependencies`, no web font, no outside address, the CSP meta tag in `index.html` kept character for character, no network request after the start fetches, `src/read.ts` and `src/export.ts` byte for byte unchanged, every Fixed_Message and the export layout kept, the `test/grid-cell.test.ts` pins kept (requirement 10.8 states the only condition for a change), and every assertion of the existing tests kept. A fake DOM is extended only by what the new code needs, and only in the new test files.

## Tasks

- [x] 1. Tokens and themes
  - [x] 1.1 Declare the tokens and use them
    - Files: `src/style.css`, `test/redesign.test.ts`.
    - Declare on `:root` every light token of the design (surfaces `--s-0` to `--s-3`, `--line`, `--line-strong`, `--ink`, `--ink-2`, `--accent`, `--on-accent`, `--accent-soft`, `--success`, `--warning`, `--danger`), the space, type, radius, hairline and motion tokens, and the dark values under `@media (prefers-color-scheme: dark)` on `:root`.
    - Replace every raw color, spacing, font size, line height, radius and duration outside `:root` with `var(...)`. Set `body` to `var(--font-sans)` and `line-height: var(--leading-body)`.
    - Keep the `td`, `table` and `#grid,\n#ghost-grid` rules in the form `test/grid-cell.test.ts` reads, with the pinned values.
    - Test that fails today: `redesign.test.ts` parses `src/style.css` and asserts both token sets are declared with the design values; no hex, `rgb(`, `hsl(` or named color, no raw `px` in `margin`, `padding`, `gap`, `font-size`, `line-height`, `border-radius`, `transition` or `animation` outside `:root` (hairline borders use `var(--hairline)`); every `--space-*` is a multiple of 4 and `--space-2` is 8px; `--leading-body` is between 1.4 and 1.6; every `font-family` is a system stack; no `@font-face`, no `@import`, no `url(` to an outside address.
    - Browser: light and dark at 1280px, the page reads as warm paper and slate.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.8, 10.2, 10.8_

  - [x] 1.2 Write property test for token contrast
    - **Property 2: Every defined token pair meets its contrast target**
    - Files: `test/redesign.test.ts`.
    - Resolve the tokens for light and dark from `src/style.css`. With fast-check (>= 100 runs) pick a theme and a pair from the text-on-surface set (`--ink`, `--ink-2`, `--accent`, `--success`, `--warning`, `--danger` on `--s-0` to `--s-3`, and `--on-accent` on `--accent`) or the mark set (`--line-strong`, `--accent` on `--s-0` to `--s-3`). Assert the WCAG 2.1 ratio is >= 4.5 for text and >= 3 for marks. Assert the `:focus-visible` outline is at least 2px and uses `var(--accent)`.
    - Tag: `Feature: redesign, Property 2: Every defined token pair meets its contrast target`.
    - **Validates: Requirements 6.4, 9.5, 9.8, 9.9**

- [x] 2. Layout shell and first screen
  - Files: `index.html`, `src/style.css`, `test/redesign.test.ts`.
  - Order the First_Screen as: `h1`, the one intro sentence (what the Page does and that the file stays on the device, short, no dash), the `#drop` area, the `#sample` button `Try a sample file` and the `#sample-deleted` button `Try deleted rows` side by side, the `#progress` sign (hidden), the `#status` line. Add the `#file-bar` container with `#file-name` and `#open-another` inside `#work`, and move `#tables`, `#codepage`, `#codepage-note`, `#linked` and `#export` into it with their ids unchanged.
  - Draw `#drop` as the one primary action (accent dashed border, large target) and `#sample` and `#sample-deleted` as secondary outline buttons. Headings use `var(--font-serif)`.
  - Drag over: the existing `over` class changes the border from dashed to solid and thickens it, as well as the `--accent-soft` fill.
  - Test that fails today: the CSP meta tag equals a string constant copied character for character from the current `index.html`; `#drop` is the first element after `h1` and the intro sentence; `#sample`, `#file-bar`, `#file-name`, `#open-another`, `#progress` exist; every kept id of the design is still present; `#sample` has the secondary class and `#drop` the primary one; the `over` rule changes `border-style` or `border-width`, not only a color.
  - Browser: at 375x667 and 1280x800, light and dark, the title, sentence, drop area and both sample buttons fit with no scroll; the sentence is one line at 1280px; drag a file over the drop area and see the border change.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.10, 10.3, 10.10_

- [x] 3. Sample files
  - Files: `src/main.ts`, `test/redesign.test.ts`.
  - At the top level of `main.ts`, start one fetch per sample, from `../test/fixtures/golpar-1998.mdb?url` and `../test/fixtures/ghost-jackcess.mdb?url`, next to `loadAllTables()` and the wasm fetch, without awaiting them; a failure sets that sample's promise to `null`.
  - Add one `trySample(sample)` for `#sample` (`golpar-1998.mdb`) and `#sample-deleted` (`ghost-jackcess.mdb`): fetch again when the sample's promise is `null`, then pass the bytes to `openFile` as a file with the sample's name. On a second failure call `say('The sample file could not be loaded.', true)` and leave the First_Screen as it is.
  - Test that fails today, on a copy of the fake DOM in `redesign.test.ts` with a stubbed `fetch` that serves the fixture bytes: both sample URLs are fetched before any event; a click on `#sample` shows `Products` and `Orders` with eight pictures; a click on `#sample-deleted` shows `Ghosts` with the Ghost_Note `100 of 100 deleted rows can be read.` and a `#ghost-grid` caption `Deleted rows: 100 recovered`; when the start fetch of a sample rejects, its click fetches again; when that fetch also rejects, `#status` reads `The sample file could not be loaded.`, `#drop` is still shown and the other button still works.
  - Keep `test/page-early.test.ts` and `test/preload.test.ts` green unchanged.
  - _Requirements: 1.5, 1.6, 1.7, 1.8, 1.9, 10.4_

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Open file bar
  - [x] 5.1 Fill and pin the File_Bar
    - Files: `src/main.ts`, `src/style.css`, `test/redesign.test.ts`.
    - On open, set `#file-name` to the file name. Make `#file-bar` `position: sticky; top: 0` with the `--s-2` fill. Give `#tables` `overflow-x: auto` inside its own box so the page gets no sideways scroll. Draw `#export` as the one primary button and every other button (table buttons, `#open-another`, `#sample`, `#sample-deleted`) as secondary. `#open-another` (`Open another file`) opens the file picker.
    - Test that fails today: after opening the Jackcess fixture on the fake DOM, `#file-name` holds `ghost-jackcess.mdb`, `#tables` lists every user table with its row count, and a click on `#open-another` clicks `#file`; the CSS has the sticky `#file-bar` rule, `overflow-x: auto` on `#tables`, and only `#export` uses the primary button class in the Work_Area.
    - Browser: at 375px and 1280px, scroll the page and a grid; the file name, the selected table, the code page picker and the export button stay on screen.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.7_

  - [x] 5.2 Show the first table with deleted rows
    - Files: `src/main.ts`, `test/redesign.test.ts`.
    - After open, show the first table whose `ghosts(table, cp).deleted` is greater than 0, or the first table when none has deleted rows. A failure in `ghosts` counts as 0.
    - Test that fails today: on the fake DOM with a stub `Rescued` whose first table has no deleted rows and whose second has some, `#table-title` shows the second; with `test/fixtures/hard-names.mdb`, the first table is shown.
    - _Requirements: 2.6_

  - [x] 5.3 Open a file dropped anywhere
    - Files: `src/main.ts`, `test/redesign.test.ts`.
    - While a file is open, `dragover` and `drop` on `document` toggle the same class and open a dropped `.mdb` through `openFile`. The `#drop` listeners stay as they are.
    - Test that fails today: on the fake DOM, a `drop` event on `document` with a `.mdb` file opens it and updates `#file-name`.
    - _Requirements: 2.8_

- [x] 6. Grid
  - [x] 6.1 Sticky header and number columns
    - Files: `src/main.ts`, `src/style.css`, `test/redesign.test.ts`.
    - Add `#grid thead th, #ghost-grid thead th { position: sticky; top: 0; }`. In `buildGrid`, add the class `num` to header and cells of a Number_Column (byte, integer, long, bigint, float, double, currency, numeric). `.num` sets `text-align: end; font-variant-numeric: tabular-nums;`. Keep `scope="col"`, `dir="auto"`, the caption path, the 200 row limit and `td img` at most 96 by 96.
    - Test that fails today: the sticky header rule and the `.num` rule exist; on the fake DOM a table with a long and a text column marks only the long column cells `num`.
    - Browser: at 375px and 1280px scroll a grid; the header stays at the top of its box; numbers line up at the end; a value of 24 characters with no space stays on one line.
    - _Requirements: 3.1, 3.2, 3.5, 3.6, 3.7, 6.7_

  - [x] 6.2 Clamp long text and open the full value
    - Files: `index.html`, `src/main.ts`, `src/style.css`, `test/redesign.test.ts`.
    - Add `<dialog id="full-value">` with a heading, a text area for the value and a close button. In `buildGrid`, a text or memo value longer than about four lines at the cell width is shown clamped to 4 lines (`-webkit-line-clamp: 4` with the `max-height` fallback) and followed by a button `Full value, <column> row <n>` that opens the dialog with `showModal()`. Escape and the close button close it, and focus returns to the opening button.
    - Extend the fake DOM in `redesign.test.ts` only with `showModal` and `close`.
    - Test that fails today: on the fake DOM with a stub table whose memo holds 2,000 characters, the cell has the clamp class and a button named `Full value, Notes row 1`; clicking it opens `#full-value` with the whole value; the close button closes it and focus returns to the button. Short values get no button.
    - Browser, keyboard only: Tab to the button, Enter opens, Escape closes, focus is back on the button.
    - _Requirements: 3.3, 3.4, 9.3_

  - [x] 6.3 Write property test for grid cell width
    - **Property 4: Grid cells cap width and never set a minimum**
    - Files: `test/redesign.test.ts`.
    - With fast-check (>= 100 runs) generate tables of random column types and random values (long memos, short words, empty, numbers) and render them with `buildGrid` on the fake DOM. Assert every rendered cell is a `td` covered by the `td` rule, which still has `max-width: 24rem` and `overflow-wrap: anywhere` and no `min-width`, that no cell carries an inline width, and that `table` is `width: max-content` and `#grid,\n#ghost-grid` has `max-height: 70vh`, using the same rule parser as `test/grid-cell.test.ts`.
    - Tag: `Feature: redesign, Property 4: Grid cells cap width and never set a minimum`.
    - **Validates: Requirements 3.2, 8.3, 10.8**

- [x] 7. Deleted rows
  - [x] 7.1 Jump to the deleted rows
    - Files: `index.html`, `src/main.ts`, `src/style.css`, `test/redesign.test.ts`.
    - Add `#ghost-jump` (`Go to deleted rows`) next to `#ghost-note`, under `#table-title`, so both sit in the first screenful. Its click calls `scrollIntoView` and `focus()` on the `#ghost-grid` box. Give `#grid` and `#ghost-grid` `tabindex="0"` and an accessible name. `clearGhosts()` also hides `#ghost-jump`. The Ghost_Note stays directly above the Deleted_Grid.
    - Extend the fake DOM in `redesign.test.ts` only with no-op `scrollIntoView` and a `focus` that records the element.
    - Test that fails today: with the Jackcess fixture, `#ghost-jump` is shown and its click focuses `#ghost-grid`; with `hard-names.mdb` (M is 0), `#ghost-note`, `#ghost-jump` and `#ghost-grid` are hidden.
    - Browser: at 375x667 and 1280x800 open the Deleted_Sample; the Ghost_Note and the jump control are visible without scroll; keyboard only, the jump moves focus to the Deleted_Grid.
    - _Requirements: 4.1, 4.2, 4.3, 4.7, 9.4_

  - [x] 7.2 Mark the Deleted_Grid
    - Files: `src/main.ts`, `src/style.css`, `test/redesign.test.ts`.
    - Put `border-top: 3px double var(--line-strong)` above the Deleted_Grid and `border-inline-start: 4px solid var(--accent)` on its box. In `buildGrid` for the Deleted_Grid only, add a first gutter column that holds `§` and the row number, drawn in the serif. The caption stays `Deleted rows: N recovered`, set in the serif with the count in tabular small caps.
    - Keep `test/ghost-caption.test.ts` green unchanged.
    - Test that fails today: the CSS has the double rule and the start bar on `#ghost-grid`; on the fake DOM each Deleted_Grid row starts with a cell holding `§` and its number, and the Live_Grid has no such cell; the caption text is unchanged.
    - Browser: light and dark, the Deleted_Grid reads as a separate entry with the bar and the `§` gutter.
    - _Requirements: 4.4, 4.5, 6.7, 9.9_

  - [x] 7.3 Write property test for live and deleted rows
    - **Property 1: Deleted and live rows never mix**
    - Files: `test/redesign.test.ts`.
    - With fast-check (>= 100 runs) pick a fixture from `test/fixtures` (including `ghost-jackcess.mdb` and `hard-names.mdb`), one of its tables and a code page, render it on the fake DOM, and read the row keys of `#grid` and `#ghost-grid`. Assert the `#grid` rows are among the live rows `db.rows` returns, the `#ghost-grid` rows are among `db.ghosts().rows`, and the two sets share no row.
    - Tag: `Feature: redesign, Property 1: Deleted and live rows never mix`.
    - **Validates: Requirements 4.6**

- [x] 8. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Every state
  - [x] 9.1 Opening, opened, no tables and export
    - Files: `src/main.ts`, `test/redesign.test.ts`.
    - Show `#progress` next to the drop area while a file opens and hide it after. After open, announce `Opened <file name>. <N> tables.` (`1 table.` for one). With no user table, show `This database has no tables.` in the Work_Area and keep `#export` and `#open-another`. Keep the password message, `Building the zip.` with `#export` disabled, and `Export finished.` with it enabled.
    - Test that fails today: on the fake DOM, `#progress` is shown while `openFile` awaits and hidden after; `#status` reads `Opened ghost-jackcess.mdb. <N> tables.` with N the fixture's user table count (`1 table.` when N is 1); a stub `Rescued` with no tables shows `This database has no tables.` with `#export` and `#open-another` shown.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.9, 5.10_

  - [x] 9.2 Errors and a steady status line
    - Files: `src/style.css`, `test/redesign.test.ts`.
    - `#status.error::before` adds a warning glyph and `#status.error` uses `var(--danger)`. `#status` keeps a `min-height` of one line so a change between empty and one line moves nothing below it. Every status and error stays in `#status`.
    - Test that fails today: the CSS has the `::before` rule with non-empty `content` and the danger color on `#status.error`, and `#status` has a `min-height`; on the fake DOM, a non Access file and a damaged file show their Fixed_Message with the `error` class and `#drop` still shown.
    - Browser: open a `.txt` renamed to `.mdb`; the drop area below the status line does not move.
    - _Requirements: 5.6, 5.7, 5.8, 5.11, 5.12, 9.7_

  - [x] 9.3 Write property test for fixed messages
    - **Property 3: Every Fixed_Message appears unchanged**
    - Files: `test/redesign.test.ts`.
    - With fast-check (>= 100 runs) pick a Fixed_Message from the list of requirement 10.6 (with the template parts such as `N`, `<path>` and `<reason>` as they are written in the source) and assert it is present character for character in `src/main.ts` or `index.html`. In the same file, assert the new strings (`Try a sample file`, `Try deleted rows`, `Open another file`, `Go to deleted rows`, `This database has no tables.`, `The sample file could not be loaded.`, the opened announcement and the intro sentence) contain no em dash or en dash.
    - Tag: `Feature: redesign, Property 3: Every Fixed_Message appears unchanged`.
    - **Validates: Requirements 10.6, 10.10, 5.4, 5.6, 5.7, 5.9, 5.10, 5.11**

- [x] 10. Motion
  - Files: `src/style.css`, `src/main.ts`, `test/redesign.test.ts`.
  - Add one-shot transitions or animations of `var(--motion)` with `var(--ease)` for the drag over, the file opening, the export running, a table shown and the Deleted_Grid appearing. The `#progress` spin is the only `infinite` animation. Add the `@media (prefers-reduced-motion: reduce)` block of the design that turns off every transition and animation and shows `#progress` still.
  - Test that fails today: every `transition` and `animation` outside `:root` uses a motion token whose value is 150 to 250 ms; only the `#progress` rule has `infinite`; the reduced motion block sets `transition: none` and `animation: none` for `*, *::before, *::after`.
  - Browser: with reduced motion on, open each sample and export; nothing moves and the progress sign is still.
  - _Requirements: 7.1, 7.2, 7.3_

- [x] 11. Small and wide screens
  - Files: `src/style.css`, `test/redesign.test.ts`.
  - Let the File_Bar wrap at small widths, give flex and grid children `min-width: 0`, keep the grid boxes `overflow: auto` with full width at 1280px, and keep every control and text in full at 320px and 375px.
  - Test that fails today: no rule outside the grid `table` sets a fixed `width` or `min-width` above 320px; `#grid` and `#ghost-grid` have `overflow: auto`; `#file-bar` has `flex-wrap: wrap`.
  - Browser: at 320px and 375px, in every state of requirement 5, with each sample and with `test/fixtures/hard-names.mdb` open, the document is no wider than the window and every control and text shows in full; at 1280px the grids use the full width.
  - _Requirements: 2.4, 8.1, 8.2, 8.3, 8.4, 9.11_

- [x] 12. Accessibility pass
  - [x] 12.1 Static accessibility checks
    - Files: `index.html`, `src/style.css`, `src/main.ts`, `test/a11y.test.ts`.
    - Fix what the checks find: an accessible name on `#tables`, `#file-bar`, `#grid`, `#ghost-grid` and every control; a visible label on every control; `aria-hidden="true"` on empty decorative elements (for example `#progress` while still and the `§` glyph, not the row number); `min-height` and `min-width` of 24px on every control; `scroll-padding-top` on `html` equal to the File_Bar height so a focused control stays visible beside it; the `:focus-visible` outline of the design.
    - Test that fails today, `a11y.test.ts`: `lang="en"`; `#status` has `role="status"`; every `button`, `select` and `input` has a label or an accessible name; `tabindex="0"` on `#drop`, `#grid` and `#ghost-grid`; `:focus-visible` uses `3px solid var(--accent)`; a 24px minimum target rule covers `button, select, input`; `font-variant-numeric: tabular-nums` on counts, the caption count and `.num`; `scroll-padding-top` is set; `main.ts` still writes `scope="col"`, `dir="auto"` and the alt text `Picture in table <table>, row <row>, column <column>`; `#drop` opens the picker on Enter and Space.
    - Browser, keyboard only, light and dark: open a file, try each sample, pick a table, pick a code page, scroll each grid, open and close a full value, jump to the deleted rows and export, with a visible focus ring each time.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.10, 9.12, 9.13_

  - [x] 12.2 Write property test for accessible names
    - **Property 5: Every control has an accessible name**
    - Files: `test/a11y.test.ts`.
    - Render the page on the fake DOM with the Jackcess fixture open. With fast-check (>= 100 runs) pick an element from the set of controls (buttons, the table list, the File_Bar, both grid boxes, the code page select, the full value dialog) and assert it has a non-empty accessible name from its text, `aria-label`, `aria-labelledby` or a `label`. Then pick any rendered element that holds no text and no child and assert it is `#status` or has `aria-hidden="true"` or is hidden.
    - Tag: `Feature: redesign, Property 5: Every control has an accessible name`.
    - **Validates: Requirements 9.1, 9.2**

- [x] 13. Guard the limits
  - Files: `test/redesign.test.ts`.
  - Test: `package.json` `dependencies` and `devDependencies` equal the current lists; `src/read.ts` and `src/export.ts` match SHA-256 hashes recorded from the files as they are when this task starts (the redesign never edits them); `index.html` and `src/style.css` reference no `http:` or `https:` address and no font file.
  - Test on the fake DOM with a counting `fetch`: after the start fetches settle, trying each sample, opening a file, picking a table, picking a code page and exporting make no further `fetch` call. Keep `test/export.test.ts` green for the zip name `<original name>-rescued.zip` and its layout.
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.7, 10.9_

- [x] 14. Final checkpoint - Browser review
  - Ensure all tests pass, ask the user if questions arise.
  - Run `npm run check`, then review the built page in the browser: 375x667 and 1280x800, light and dark, reduced motion, keyboard only. Check the First_Screen fits with no scroll, the bakery sample opens `Products` with its pictures, the deleted rows sample opens `Ghosts` with the Ghost_Note and the Deleted_Grid, the File_Bar stays on screen, the full value dialog opens and closes on Escape with focus returned, no sideways scroll at 320px and 375px, and no network request after load while trying a sample, opening, picking a table or code page, or exporting.
  - _Requirements: 1.1, 2.3, 3.4, 4.1, 7.3, 8.1, 9.3, 10.4, 10.11_

## Notes

- No task is optional; every sub-task, property tests included, is to be done.
- Every task leaves `npm run check` green and keeps every existing test assertion.
- Property tests use `fast-check`, already a dev dependency, at >= 100 runs.
- Fake DOM extensions (`scrollIntoView`, `focus`, `showModal`, `close`) live only in the new test files.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2"] },
    { "id": 3, "tasks": ["3"] },
    { "id": 4, "tasks": ["4"] },
    { "id": 5, "tasks": ["5.1"] },
    { "id": 6, "tasks": ["5.2"] },
    { "id": 7, "tasks": ["5.3"] },
    { "id": 8, "tasks": ["6.1"] },
    { "id": 9, "tasks": ["6.2"] },
    { "id": 10, "tasks": ["6.3"] },
    { "id": 11, "tasks": ["7.1"] },
    { "id": 12, "tasks": ["7.2"] },
    { "id": 13, "tasks": ["7.3"] },
    { "id": 14, "tasks": ["8"] },
    { "id": 15, "tasks": ["9.1"] },
    { "id": 16, "tasks": ["9.2"] },
    { "id": 17, "tasks": ["9.3"] },
    { "id": 18, "tasks": ["10"] },
    { "id": 19, "tasks": ["11"] },
    { "id": 20, "tasks": ["12.1"] },
    { "id": 21, "tasks": ["12.2", "13"] },
    { "id": 22, "tasks": ["14"] }
  ]
}
```
