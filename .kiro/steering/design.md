---
inclusion: fileMatch
fileMatchPattern: '{index.html,src/style.css,src/main.ts}'
---

# Design: Archive

The page looks like a finding aid in a records office. Calm, plain, one primary action per view.
Deleted rows are the part no other free viewer shows, so they are kept apart and easy to find.

## Tokens

Declare every color, spacing step, font size, line height, radius, hairline width and motion
duration on `:root` in `src/style.css`. Outside `:root`, use only `var(...)`, never a raw value.

Light (`:root`):
`--s-0:#F7F5F0; --s-1:#FFFEFB; --s-2:#EDEAE3; --s-3:#E3DFD6; --line:#D9D4C9;`
`--line-strong:#7A7468; --ink:#1F1D1A; --ink-2:#575249; --accent:#1F3A68; --on-accent:#FFFFFF;`
`--accent-soft:#E4E9F2; --success:#2B6636; --warning:#7F5300; --danger:#9E2A20;`

Dark, declared twice with the same values: `@media (prefers-color-scheme: dark)` on
`:root:not([data-theme="light"])`, and `:root[data-theme="dark"]`. Each theme sets `color-scheme`.
`--s-0:#1A1C1F; --s-1:#212428; --s-2:#2A2E33; --s-3:#33383E; --line:#3A3F45;`
`--line-strong:#7F868E; --ink:#E8E6E1; --ink-2:#B3AFA7; --accent:#8FB1E8; --on-accent:#10141B;`
`--accent-soft:#24324A; --success:#7DC38A; --warning:#DDB25A; --danger:#F0897F;`

Spacing (multiples of 4px, base step 8px):
`--space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px; --space-5:24px; --space-6:32px;`
`--space-7:48px; --space-8:64px;`

Type:
`--font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;`
`--tracking-tight: -0.01em;`
`--text-sm:0.875rem; --text-base:1rem; --text-h2:1.375rem; --text-h1:2rem; --leading-body:1.5;`

Shape and motion:
`--radius-sm:4px; --radius-md:8px; --hairline:1px;`
`--motion:200ms; --motion-min:150ms; --motion-max:250ms; --ease:cubic-bezier(0.2,0,0,1);`

## Rules

- Spacing: use the space tokens only. No raw px margins or paddings outside `:root`.
- Type: one sans stack (`--font-sans`) everywhere, no serif. Headings weight 600 with
  `--tracking-tight`; body 16px with `-webkit-font-smoothing: antialiased` and
  `text-rendering: optimizeLegibility`. System stacks only, no web font.
- Theme: a `System / Light / Dark` radio group in a fieldset (hidden legend "Theme") at the top
  right of the h1 row. `main.ts` sets `data-theme` on `<html>` (removed for System) and keeps the
  choice in localStorage. No inline script. Row counts, deleted counts and number cells use
  `font-variant-numeric: tabular-nums`; catalogue counts may add `small-caps`.
- Color: one neutral surface scale (`--s-0`..`--s-3`), one accent, one each of success, warning,
  danger. Text >= 4.5:1 against its surface; borders, the focus ring and deleted marks >= 3:1.
  `--line` is decorative only; never use it to carry meaning.
- One primary action per view: the drop area on the first screen, the export button in the work
  area. Everything else is a secondary (outline) control.
- Deleted rows: a separate grid under a `3px double var(--line-strong)` rule, a
  `border-inline-start:4px solid var(--accent)` bar, and a `§` gutter with the row number. Two of
  the three marks are not color. Keep the caption `Deleted rows: N recovered` and the note
  `N of M deleted rows can be read.` with a `Go to deleted rows` control, inside the first
  screenful.
- Focus: `:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }`. Keep a
  focused control at least partly visible beside the sticky File_Bar.
- Targets: every control is at least 24 by 24 CSS pixels.
- Motion: animate only state changes (drag-over, opening, export running, a table shown, the
  deleted grid appearing), once, 150 to 250 ms, with `--ease`. The progress sign is the only
  continuous animation. Under `prefers-reduced-motion: reduce` turn off all transitions and
  animations and show the progress sign still.
- States: every status and error goes in `#status` (`role="status"`). A status change between
  empty and one line must not move anything below it. Mark errors by a non-color sign and the
  danger color.
- Mark: `public/favicon.svg`, with the same drawing in `docs/logo.svg` and `docs/social.svg`. A
  paper headstone with a rounded top on an ink blue tile (`#1F3A68`), standing on a light blue
  (`#8FB1E8`) ground line. Two ink rows sit in the stone, and one orange (`#E06A2C`) row slides out
  of its right edge: the row that comes back. Flat shapes on a 32 by 32 grid with even edges, at
  most three rows, no text, gradient, filter or outside reference, under 1.5 KB. Orange appears
  only in the mark. On the page it is an `<img alt="">` inside the `h1`, before the name, `1em`
  square, so the header keeps its height.
- Keep the Content-Security-Policy meta tag in `index.html` character for character. Load no web
  font, no outside address, no image other than local files, CSS and inline SVG.
- Keep every id tests rely on: `app, drop, file, status, work, codepage, codepage-note, tables,
  linked, export, table-title, limit, grid, ghost-note, ghost-grid`. Added ids: `sample, sample-deleted,
  file-bar, file-name, open-another, next-deleted, ghost-jump, progress, full-value`.

## Do / don't

- Do keep the grid cell values pinned by tests: `td` max-width 24rem, `overflow-wrap: anywhere`,
  no `td` min-width, `table` width max-content, `#grid, #ghost-grid` max-height 70vh.
- Do leave `src/read.ts` and `src/export.ts` byte for byte unchanged.
- Don't add a dependency, a web font, a card shadow, a gradient or an icon font.
- Don't use em dashes or en dashes, or marketing words, in any text the user reads. Short plain
  sentences (style.md).
