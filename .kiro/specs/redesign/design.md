# Design: redesign

## Overview

The page brings old data back, and the deleted rows are the part no other free viewer shows. The look starts from that. This step picks a direction only. All three use system fonts, CSS and inline SVG, an 8px grid, one neutral surface scale with one accent and the success, warning and danger colors, a body line height from 1.4 to 1.6, tabular figures for counts and numbers, motion from 150 to 250 ms, and AA contrast in light and dark. In each one the drop area is the one primary action of the First_Screen, the export button the one primary action of the Work_Area, and the File_Bar sticks to the top while a file is open.

## Directions

### A. Archive

The page reads like a finding aid in a records office. Prose sits in a column of about 40rem with wide margins, and the grids take the full width below it. Headings, body and cells use one system sans stack, with headings at a four step scale, and counts sit in small caps with tabular figures, like a catalogue number. The surfaces are a warm grey scale, close to unbleached paper in light and to slate in dark. The accent is one deep ink blue that turns to a soft blue in dark. Rules are hairlines, and there are no card shadows. Deleted rows look like a separate entry in the catalogue. The Deleted_Grid sits under a full width double hairline. Its box carries a 4px accent bar on the start edge, and each row starts with a narrow gutter that holds the mark `§` and the row number. The caption has the count in small caps.

### B. Instrument

The page reads like a calm disk tool that shows what is on the platter. The layout is a sticky File_Bar over a two pane grid area. Live rows come first and deleted rows follow, with the Ghost_Note as a labelled readout between them. The UI uses the system sans stack. Cells, headers and counts use the system monospace stack (`ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace`), so columns line up like a hex view. The surfaces are a cool graphite scale, near white in light and near black in dark. The accent is one amber, used only for the primary action, the focus ring and deleted rows. Deleted rows look like recovered slots. The Deleted_Grid gutter shows a 45 degree hatch drawn with `repeating-linear-gradient` in the accent at 3 to 1 contrast. Each deleted row has a dashed bottom border where live rows have a solid one, and the caption starts with an inline SVG of an empty slot.

### C. Restoration

The page reads like a conservator's bench, where a torn page is mended and the mend stays visible. The layout is one centred column of about 48rem with generous space between steps. Grids may run wider than the column on a desktop. Headings and the Ghost_Note use the system serif stack, and body and cells use the system sans stack. Text is ink black on an off white paper in light, and pale ink on a dark brown grey in dark. The one accent is a muted ochre, like conservation tape, darkened enough for AA. Deleted rows look like a mended fragment. The Deleted_Grid starts below a thin stitched line, an inline SVG of short dashes with small cross ticks. Its cells use italic text, and its box has a pale ochre wash that the live grid does not have. The mend reads through the stitch and the italic even with the wash removed.

## Recommendation

Direction A, Archive. The users hold a family, club or shop archive, and a records office look tells them the page treats their data with care, without the cold feel of Instrument or the risk that Restoration's stitch slides into costume. Its deleted row marks are a start edge bar, a double rule and a `§` gutter. Two of them are not color, and all are plain CSS with no pattern to tune for contrast in two themes. One sans stack with weight 600 headings gives a clear type scale with few sizes. The hairline rules keep the page light when a grid is 200 rows long.

## Decision

**Direction A, Archive, is the chosen direction.** The rest of this design builds it out. The Instrument and Restoration sections above are kept for the record only; nothing below draws on them.

## Architecture

No change to the data path. `src/read.ts` and `src/export.ts` stay byte for byte as they are (requirement 10.5). The redesign touches three files only: `index.html` (markup and ids), `src/style.css` (all tokens and rules) and `src/main.ts` (wiring, new controls, the full value view). No framework, no new dependency (requirements 10.1, 10.2, tech.md).

Data flow is unchanged: file bytes -> `openDatabase` -> `{ tables, rows, ghosts, label }` -> grids and the File_Bar (`main.ts`), or `exportZip`. `main.ts` is still the only module that touches the DOM, so the Node tests keep running on the hand rolled fake DOM.

```
index.html  ── ids, landmarks, the two sample buttons, the File_Bar container
src/style.css ── :root tokens (light), prefers-color-scheme dark, all layout and state rules
src/main.ts ── events, open/show, the File_Bar, the full value <dialog>, the jump control, the samples
   │
   ├─ read.ts (unchanged)   openDatabase -> rows / ghosts / label
   ├─ export.ts (unchanged) exportZip
   ├─ codepage.ts           loadAllTables, loadTable, CODE_PAGES
   └─ ole.ts                unwrapOle
```

### Startup fetches (requirement 1.5, 1.8, 10.4)

At the top level `main.ts` already kicks off `loadAllTables()` and the sql.js wasm fetch without awaiting them, so the page answers events while they run (`test/page-early.test.ts`). The redesign adds the two Sample_Files to that set:

```ts
import bakeryUrl from '../test/fixtures/golpar-1998.mdb?url'
import deletedUrl from '../test/fixtures/ghost-jackcess.mdb?url'
const samples = [
  { button: $('sample'), url: bakeryUrl, name: 'golpar-1998.mdb', promise: null },
  { button: $('sample-deleted'), url: deletedUrl, name: 'ghost-jackcess.mdb', promise: null },
]
// At start each sample gets promise = fetchBytes(url); a rejection sets it back to null.
```

Vite copies each fixture into `assets/` as a hashed local file because `assetsInlineLimit: 0` is set, and serves it same origin, which `connect-src 'self'` allows. The CSP meta tag in `index.html` is unchanged (requirement 10.3). A failed start fetch sets that sample's `promise` to `null`; activating its button then fetches again (requirement 1.8), and a second failure shows a short message and keeps the First_Screen and the other sample button usable (requirement 1.9).

## Layout

### First screen, 375px (phone)

```
┌───────────────────────────────┐ 375px
│ Access 97 Rescue              │  h1
│ Open an old Access 97 .mdb …  │  one sentence, wraps on phone
│                               │
│  ┌─────────────────────────┐  │  #drop  (primary, dashed, large)
│  │  Drop a .mdb file here,  │  │
│  │  or press Enter to       │  │
│  │  choose one.             │  │
│  └─────────────────────────┘  │
│  [ Sample ] [ Deleted rows ]  │  #sample, #sample-deleted (secondary, outline)
│  (file input, visually tied)  │
│  status line (role=status)    │  #status
└───────────────────────────────┘  all of the above inside 667px, no scroll
```

### First screen, 1280px (desktop)

```
┌──────────────────────────────────────── 1280px ───────────────────────────────┐
│ Access 97 Rescue                                                               │
│ Open an old Access 97 .mdb file and get the data out. … never uploaded.        │  one line
│                                                                                │
│   ┌───────────────────────── #drop (max ~40rem, centred) ─────────────────┐   │
│   │           Drop a .mdb file here, or press Enter to choose one.         │   │
│   └───────────────────────────────────────────────────────────────────────┘   │
│   [ Try a sample file ]  [ Try deleted rows ]                                  │
│   status line                                                                  │
└────────────────────────────────────────────────────────────────────────────────┘
```

The intro sentence (requirement 1.2) stays on one line at 1280px and may wrap at 375px. The drop area is drawn as the one primary action; the two sample buttons are secondary (outline) actions, side by side when the width allows, so that both are inside 375x667 (requirements 1.3, 1.4).

### Open file, 375px

```
┌───────────────────────────────┐  #file-bar  position: sticky; top: 0
│ golpar-1998.mdb   [Open other]│  #file-name + #open-another
│ [Try deleted rows]            │  #next-deleted (own row, only for the bakery sample, requirement 2.12)
│ ‹ Products(8) Orders(42) … ›  │  #tables, own-box horizontal scroll (req 2.4, 8)
│ Code page [windows-1252 ▾]    │  #codepage
│ [ Export as zip ]             │  #export  (primary)
├───────────────────────────────┤
│ Products                      │  #table-title (h2)
│ 100 of 100 deleted rows can   │  #ghost-note  →  [ Go to deleted rows ] #ghost-jump
│ be read.                      │
│ Only the first 200 of 250 …   │  #limit
│ ┌───────────────────────────┐ │  #grid  (live, own-box scroll, sticky header)
│ │ th th th  (sticky)        │ │
│ │ …rows…                    │ │
│ └───────────────────────────┘ │
│ ═══════════════════════════   │  double hairline (requirement 4.4)
│ ▌Deleted rows: 100 recovered  │  #ghost-grid caption, 4px accent bar on start edge
│ ┌───────────────────────────┐ │
│ │ §  1 │ th th …             │ │  § gutter + row number
│ └───────────────────────────┘ │
└───────────────────────────────┘
```

The File_Bar keeps the file name, the selected table, the code page picker and the export button on screen while the page or a grid scrolls (requirement 2.3). The Ghost_Note and its jump control sit directly under the title, inside the first screenful, so a visitor sees that deleted rows exist without scrolling (requirements 4.1, 4.2). The Ghost_Note stays directly above the Deleted_Grid (requirement 4.3, ghost-rows 1.1).

### Open file, 1280px

Same File_Bar, sticky at the top across the full width. The table list sits on one row and only scrolls inside its own box if it overflows (requirement 2.4). The grids use the extra width (requirement 8.4): each grid box is full width with `overflow: auto`, and the `table` stays `width: max-content` so a wide table scrolls inside its own box rather than stretching the document (requirements 3.7 kept values, 8.3, mdb-rescue 7.6).

## Tokens

All colors, spacing, font sizes, line heights, radius, hairline widths and motion durations are declared as custom properties on `:root` in `src/style.css` and used only through `var(...)` outside `:root` (requirement 6.3). One neutral surface scale, one accent, and one each of success, warning, danger (requirement 6.4).

### Light theme (`:root`)

| Token | Value | Role |
| --- | --- | --- |
| `--s-0` | `#F7F5F0` | page background (unbleached paper) |
| `--s-1` | `#FFFEFB` | grid and control surface |
| `--s-2` | `#EDEAE3` | header cells, File_Bar fill |
| `--s-3` | `#E3DFD6` | pressed / selected table fill |
| `--line` | `#D9D4C9` | hairline rules (decorative only) |
| `--line-strong` | `#7A7468` | control borders, focus-adjacent edges |
| `--ink` | `#1F1D1A` | body and cell text |
| `--ink-2` | `#575249` | secondary text, notes |
| `--accent` | `#1F3A68` | primary action, focus ring, deleted marks |
| `--on-accent` | `#FFFFFF` | text on the accent |
| `--accent-soft` | `#E4E9F2` | drag-over fill, selected bar backing |
| `--success` | `#2B6636` | success text |
| `--warning` | `#7F5300` | warning text |
| `--danger` | `#9E2A20` | error text and mark |

### Dark theme (`@media (prefers-color-scheme: dark)` on `:root`)

| Token | Value | Role |
| --- | --- | --- |
| `--s-0` | `#1A1C1F` | page background (slate) |
| `--s-1` | `#212428` | grid and control surface |
| `--s-2` | `#2A2E33` | header cells, File_Bar fill |
| `--s-3` | `#33383E` | pressed / selected table fill |
| `--line` | `#3A3F45` | hairline rules (decorative only) |
| `--line-strong` | `#7F868E` | control borders |
| `--ink` | `#E8E6E1` | body and cell text |
| `--ink-2` | `#B3AFA7` | secondary text, notes |
| `--accent` | `#8FB1E8` | primary action, focus ring, deleted marks |
| `--on-accent` | `#10141B` | text on the accent |
| `--accent-soft` | `#24324A` | drag-over fill, selected bar backing |
| `--success` | `#7DC38A` | success text |
| `--warning` | `#DDB25A` | warning text |
| `--danger` | `#F0897F` | error text and mark |

The light and dark themes answer `prefers-color-scheme` (requirements 6.1, 6.2). A `System / Light / Dark` switch in the h1 row overrides it: the media query block targets `:root:not([data-theme="light"])`, and the same dark values are repeated on `:root[data-theme="dark"]`. Each theme sets `color-scheme`. `main.ts` sets `data-theme` on `<html>` (removed for System) and stores the choice in localStorage.

### Spacing (requirement 6.5: multiples of 4px, base step 8px)

`--space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px; --space-7: 48px; --space-8: 64px;`

### Type

- `--font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;` (everywhere: UI, body, headings, caption, `§` gutter; requirement 6.8, system stacks only). No serif.
- Headings weight 600 with `--tracking-tight: -0.01em`. Body 16px, antialiased, `text-rendering: optimizeLegibility`.
- Scale (four steps plus body): `--text-sm: 0.875rem; --text-base: 1rem; --text-h2: 1.375rem; --text-h1: 2rem;`
- `--leading-body: 1.5;` (requirement 6.6, between 1.4 and 1.6)
- Row counts, deleted row counts and Number_Column values use `font-variant-numeric: tabular-nums;` (requirements 6.7, 3.5). Catalogue counts add `font-variant-caps: small-caps;`.

### Radius and rules

`--radius-sm: 4px; --radius-md: 8px; --hairline: 1px;`
The double hairline above the Deleted_Grid is `border-top: 3px double var(--line-strong);` (3px is the minimum CSS renders as two lines). The start-edge accent bar is `border-inline-start: 4px solid var(--accent);`.

### Motion (requirement 7)

`--motion: 200ms; --motion-min: 150ms; --motion-max: 250ms; --ease: cubic-bezier(0.2, 0, 0, 1);`
Every transition and animation except the progress sign runs once, 150 to 250 ms (requirement 7.2).

### Contrast (verified)

Ratios computed with the WCAG 2.1 formula. Text needs >= 4.5:1, borders/focus/marks >= 3:1. Worst case shown for each token against the surfaces it appears on.

**Light.** `--ink`: >= 12.6 on every surface. `--ink-2`: 5.83 (on `--s-3`) to 7.69 — text pass. `--accent` as text: 8.48 to 11.17 — pass; `--on-accent` on `--accent`: 11.27 — pass. `--success` 5.17, `--warning` 5.03, `--danger` 5.63 worst case — text pass. `--line-strong` border: 3.49 (on `--s-3`) to 4.60 — border pass. `--accent` as focus ring and deleted mark: >= 8.48 — pass. `--line` is decorative (1.47) and never carries meaning, so it is exempt from the 3:1 rule (requirement 9.9 covers borders, focus and marks only).

**Dark.** `--ink`: >= 9.48. `--ink-2`: 5.41 to 7.81 — text pass. `--accent` as text: 5.42 to 7.82 — pass; `--on-accent` on `--accent`: 8.46 — pass. `--success` 5.66, `--warning` 5.96, `--danger` 4.84 worst case — text pass. `--line-strong` border: 3.21 (on `--s-3`) to 4.64 — border pass. `--accent` focus ring and deleted mark: >= 5.42 — pass.

All pairs meet requirements 9.8 (text 4.5:1) and 9.9 (borders, focus, marks 3:1) in both themes. The focus outline is `3px solid var(--accent)` with `outline-offset: 2px`, which is at least 2px thick at >= 3:1 (requirement 9.5).

## States (requirement 5)

Every message reuses the exact existing string. The Status_Region is the one place for status and errors (requirement 9.7, mdb-rescue 7.2). Changing it between empty and one line must not move anything below it, so `#status` keeps `min-height: var(--leading-body)` worth of space (requirement 5.12), as it does today.

| State | Status_Region text | Page |
| --- | --- | --- |
| Nothing open | empty | First_Screen with drop area, intro, both sample buttons (requirement 5.1) |
| Opening | `Opening the file.` | progress sign `#progress` next to the drop area (requirement 5.2) |
| Opened | file name and table count | Work_Area; see new wording below (requirement 5.3) |
| Password | `This database has a password. It was read without it.` | tables shown (requirement 5.4, mdb-rescue 1.6) |
| No user table | empty | Work_Area says the database has no tables; export button and open-another control kept (requirement 5.5) |
| Not Access | `This file is not an Access database.` error | drop area stays usable (requirement 5.6, mdb-rescue 1.2) |
| Damaged | `This Access database is damaged and cannot be read.` error | drop area stays usable (requirement 5.7, mdb-rescue 1.3) |
| Export running | `Building the zip.` | export button disabled (requirement 5.9) |
| Export done | `Export finished.` | export button enabled (requirement 5.10) |
| Export failed | `The export failed. ` + reason, error | page usable (requirement 5.11, mdb-rescue 5.10) |
| Sample fetch failed | new short message (below) | First_Screen usable (requirement 1.9) |

Errors are marked by a sign that is not color (a leading warning glyph in `#status.error::before`) and by the danger color (requirement 5.8).

### New wording (per style.md: short, plain, no dashes, no marketing)

- Opened announcement, requirement 5.3: `Opened <file name>. <N> tables.` (singular `1 table.`).
- No user table, requirement 5.5, shown in the Work_Area body: `This database has no tables.`
- Jump control label, requirement 4.2: `Go to deleted rows`.
- Sample buttons, requirement 1.3: `Try a sample file` and `Try deleted rows`.
- Open-another control, requirement 2.7: `Open another file`.
- Next-deleted control, requirement 2.12: `Try deleted rows`, shown in the File_Bar only while the bakery sample is open.
- Sample fetch failure, requirement 1.9, in Status_Region: `The sample file could not be loaded.`

These are the only new reader-facing strings; every other string is a Fixed_Message carried unchanged (requirement 10.6).

## Deleted rows

- The Ghost_Note `#ghost-note` holds `N of M deleted rows can be read.` built exactly as today in `showTable` (requirement 10.6, ghost-rows 1.1).
- Next to the note, a `#ghost-jump` control (`Go to deleted rows`) moves the view and focus to the `#ghost-grid` box with `scrollIntoView` and `focus()` (requirement 4.2). The grid box has `tabindex="0"` so it can take focus (requirement 9.4).
- The Deleted_Grid is a separate `#ghost-grid` below a full-width double hairline (requirement 4.4, first non-color means).
- Its box carries a 4px start-edge accent bar (second non-color means) and, as a third, a `§` gutter column that holds the mark and the row number. Two of the three means are not color.
- The caption stays `Deleted rows: N recovered`, built by `buildGrid`'s existing caption path (requirement 4.5, ghost-caption.test.ts).
- Each deleted row shows only in `#ghost-grid` and each live row only in `#grid` (requirement 4.6, ghost-rows 2.1), which `read.ts` guarantees and `ghost-rows.test.ts` already proves.
- When M is 0, the note, the jump control and the Deleted_Grid are all hidden by `clearGhosts()` (requirement 4.7, ghost-rows 1.2).

## Grid

- Sticky header: `#grid thead th, #ghost-grid thead th { position: sticky; top: 0; }` so the header stays visible while its box scrolls (requirement 3.1).
- No letter-by-letter breaks for short values: cells keep `overflow-wrap: anywhere` and `max-width: 24rem` (requirement 3.2, grid-cell.test.ts pinned values kept, requirement 10.8). A value of at most 24 characters with no space fits on one line at this width.
- Four-line clamp with disclosure (requirements 3.3, 3.4): a text or memo cell taller than four lines is shown clamped (`display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden;` with an `max-height` fallback of `calc(4 * var(--leading-body) * 1em)`), followed by a control named after the column and row (e.g. `Full value, Notes row 3`). The control opens a native `<dialog id="full-value">` that shows every character; Escape and its close button close it, and the browser returns focus to the opening control. A `<dialog>` gives Escape-to-close and focus return without script. The clamp and the control only appear for long values, so no existing fake-DOM test exercises this path.
- Number_Column cells are right aligned with tabular figures: a `num` class sets `text-align: end; font-variant-numeric: tabular-nums;` on byte, integer, long, bigint, float, double, currency and numeric columns (requirements 3.5, 6.7).
- Thumbnails stay at most 96 by 96 CSS pixels (requirement 3.6, kept from `td img`).
- At most the first 200 rows per grid, unchanged in `main.ts` `MAX_ROWS` (requirement 3.7, mdb-rescue 2.4, ghost-rows 1.3).
- Each grid box scrolls inside itself and is reachable with Tab via `tabindex="0"` and an accessible name (requirements 8.3, 9.3, 9.4).

## Motion

- Animate only state changes: drag-over, opening, export running, a table shown, and the Deleted_Grid appearing (requirement 7.1). Each uses `transition` or a one-shot `animation` of `var(--motion)` with `var(--ease)` (requirement 7.2).
- The progress sign `#progress` is the one continuous animation.
- Reduced motion:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; }
  #progress { /* shown as a still mark, no spin */ }
}
```

This runs no transition or animation and shows the progress sign still (requirement 7.3).

## Element ids

**Kept unchanged** (tests and `main.ts` depend on them): `app`, `drop`, `file`, `status`, `work`, `codepage`, `codepage-note`, `tables`, `linked`, `export`, `table-title`, `limit`, `grid`, `ghost-note`, `ghost-grid`.

**Added**: `sample` (Try a sample file button), `sample-deleted` (Try deleted rows button), `file-bar` (sticky container), `file-name` (file name text), `open-another` (open another file button), `next-deleted` (Try deleted rows button in the file bar, bakery sample only), `ghost-jump` (jump to deleted rows), `progress` (progress sign), `full-value` (the disclosure `<dialog>`).

**Changed**: none renamed. The existing controls move inside `#file-bar` in the markup but keep their ids, so `heading.test.ts`, `page.test.ts`, `page-limit.test.ts`, `page-image.test.ts` and `ghost-caption.test.ts` still find them. The exact lines `tableTitle.hidden = !tableLabel` and the `tableTitle.textContent = ''` / `tableTitle.hidden = true` pair stay in `main.ts` (heading.test.ts).

## Components and Interfaces

All of the below lives in `src/main.ts`. No framework. The redesign adds functions and leaves the existing ones in place:

- `trySample(sample)`, one function for `#sample`, `#sample-deleted` and `#next-deleted` (which opens the deleted sample): if `sample.promise` is null, re-fetch; then open the bytes as a `File`-like value named `sample.name` through the existing `openFile`, so `golpar-1998.mdb` opens with its pictures (requirement 1.6) and `ghost-jackcess.mdb` opens with its Ghost_Note and Deleted_Grid (requirement 1.7), with no further action. On failure, `say('The sample file could not be loaded.', true)` and keep the First_Screen (requirement 1.9).
- `openFile(file, sample)`: unchanged flow. `trySample` passes the sample, which shows `#next-deleted` only when it is the bakery sample, so a visitor file with the same name hides it. The state changes only after a successful open, so a failed open leaves the button matching the file still shown. It reads the focused element before hiding anything, and moves focus to the selected table tab when `#next-deleted` or a first screen control had it. It also sets `#file-name`, announces `Opened <name>. <N> tables.`, shows the progress sign while running and hides it after (requirements 5.2, 5.3), and handles the no-table case (requirement 5.5).
- `buildGrid(...)`: unchanged signature; gains the `num` class on Number_Column cells and the clamp-plus-disclosure for long text/memo cells. The caption and `scope="col"` and `dir="auto"` behavior stay (page.test.ts, ghost-caption.test.ts).
- `showTable(name)`: unchanged, plus it wires `#ghost-jump` when `ghosts.deleted > 0` and clears it in `clearGhosts()`.
- Drop target is the whole page while a file is open (requirement 2.8): the existing `drop`/`dragover` listeners move to also cover `document` with the same class toggle, guarded so a drop anywhere opens a `.mdb`.
- `read.ts` and `export.ts` are imported and called exactly as today; neither is edited (requirement 10.5).

### Fake-DOM extensions (requirement 10.9)

The Node tests use a hand-rolled `El` class, not jsdom (no new dependency allowed, requirement 10.1). New code must not break the existing fake DOMs:

- The sample, open-another, next-deleted and jump controls use only `addEventListener`, `textContent`, `hidden` and `click()`, all already supported.
- `scrollIntoView` and `focus()` are called only on the jump path, which the existing tests do not trigger; `redesign.test.ts` adds no-op `scrollIntoView`/`focus` to its own `El` copy, extending the fake DOM only by what the new code needs.
- The `<dialog>` `showModal`/`close` are called only on the long-value path, which the existing tests do not trigger; `redesign.test.ts` adds them to its own `El` when it tests that path.

## Data Models

No new data model. `main.ts` consumes the `Rescued` shape from `read.ts` unchanged: `tables: { name, rowCount, columns: { name, type }[] }[]`, `label(name, cp)`, `rows(table, cp)`, `ghosts(table, cp): { deleted, rows }`. The Number_Column set is derived from `column.type` in `{ byte, integer, long, bigint, float, double, currency, numeric }`.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This redesign changes look and wiring, not the data path. Most acceptance criteria are layout, theme, motion and accessibility rules best checked by static parsing of `index.html`/`src/style.css` or by the browser agent, not by property-based testing over generated inputs. The few criteria that do vary with input, or that enumerate a fixed set, are stated as properties below.

### Property 1: Deleted and live rows never mix

*For any* Access database and any table, every row rendered in `#grid` is a live row and every row rendered in `#ghost-grid` is a deleted row, and the two sets share no row.

**Validates: Requirements 4.6**

### Property 2: Every defined token pair meets its contrast target

*For all* color token pairs the design uses as text-on-surface (>= 4.5:1) or as border/focus/mark-on-surface (>= 3:1), in both the light and the dark theme, the computed WCAG contrast ratio meets the target.

**Validates: Requirements 6.4, 9.8, 9.9, 9.5**

### Property 3: Every Fixed_Message appears unchanged

*For all* Fixed_Messages listed in requirement 10.6, the exact string is present, character for character, in `src/main.ts` or `index.html`.

**Validates: Requirements 10.6, 5.4, 5.6, 5.7, 5.9, 5.10, 5.11**

### Property 4: Grid cells cap width and never set a minimum

*For any* rendered cell, the cell has `max-width: 24rem` and `overflow-wrap: anywhere` and no `min-width`, and the `table` is `width: max-content`, so a long memo wraps and the grid stays shorter than the viewport.

**Validates: Requirements 3.2, 8.3, 10.8**

### Property 5: Every control has an accessible name

*For any* control the page renders (buttons, the table list, the File_Bar, the grid boxes, the code page select), the element has a non-empty accessible name, and no element without text and without children is in the accessibility tree except the Status_Region.

**Validates: Requirements 9.1, 9.2**

## Error Handling

- Wrong file type, damaged file, password and export failure keep their exact messages and keep the page usable (requirements 5.4, 5.6, 5.7, 5.11), handled by the existing `try/catch` in `openFile` and the export click handler.
- The sample fetch is best-effort: a start failure is swallowed and retried on use; a use failure shows `The sample file could not be loaded.` and leaves the First_Screen working (requirements 1.8, 1.9).
- Reading deleted rows stays a bonus: a failure in `db.ghosts` is caught and must not hide the live rows (kept from `showTable`).
- Errors are shown, never thrown to the console (tech.md): every user-caused failure ends in a short plain message in `#status`.

## Testing Strategy

Dual approach: example and static tests for the layout, theme, motion and accessibility rules; a small number of property/enumeration tests for the criteria above. No new dependency, so DOM tests use the existing fake DOM or read files as text (requirements 10.1, 10.9). Property tests that apply use `fast-check` (already a dev dependency) at >= 100 runs, tagged `Feature: redesign, Property {n}: {text}`.

- **Kept green unchanged**: `grid-cell.test.ts`, `heading.test.ts`, `page.test.ts`, `page-early.test.ts`, `page-image.test.ts`, `page-limit.test.ts`, `ghost-caption.test.ts`, `build.test.ts`, `preload.test.ts`, `smoke.test.ts`, and every `read`/`export`/`ole`/`codepage`/`ghost-rows` test. The redesign must not change their assertions (requirement 10.9).
- **`test/redesign.test.ts`** (new):
  - Property 2: parse `src/style.css`, resolve every token for light and dark, and assert every text pair >= 4.5:1 and every border/focus/mark pair >= 3:1. Enumerates the fixed token set.
  - Property 3: read `src/main.ts` and `index.html` as text and assert every Fixed_Message of requirement 10.6 is present verbatim.
  - Property 4: reuse the `grid-cell` rule parser to re-assert the pinned `td`/`table`/`#grid,#ghost-grid` values (requirement 10.8).
  - Example: markup carries `#sample`, `#sample-deleted`, `#file-bar`, `#file-name`, `#open-another`, `#ghost-jump`, `#progress`, the sticky `#file-bar`, the double-hairline rule and the start-edge accent bar.
  - Example on the fake DOM: activating `#sample-deleted` opens the Deleted_Sample and shows the Ghost_Note and a captioned `#ghost-grid` (requirement 1.7); activating `#sample` opens `golpar-1998.mdb` with eight pictures (requirement 1.6) and shows `#next-deleted`, which opens the Deleted_Sample, hides itself and moves the focus to the table tab (requirements 2.12, 2.13); the jump control is wired only when deleted rows exist.
- **`test/a11y.test.ts`** (new): static checks over `index.html` and `src/style.css` for `lang="en"`, `role="status"`, a label or accessible name on every control, `tabindex="0"` on the drop area and both grid boxes, the focus outline token (>= 2px, accent), the 24px minimum target size rule, and `font-variant-numeric: tabular-nums` on counts and numbers. These cover the statically checkable parts of requirement 9.
- **Browser checks** (requirement 10.11, `npm run check`, and the read-only `ui-review` Playwright agent): first screen fits 375x667 and 1280x800 without scroll; the File_Bar stays on screen while scrolling; the full-value dialog opens, closes on Escape and returns focus; reduced motion stops animation; light and dark themes render; no network request fires after load while trying a sample, opening, picking a table or code page, or exporting (requirement 10.4).

Each task of this spec must leave `npm run check` passing (requirement 10.11).
