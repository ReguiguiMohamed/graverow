# Design: ghost rows

## `src/patch/rows.ts`

`export function ghostSlots(page: Uint8Array, format: DataPageFormat): { deleted: number; slots: [number, number][] }`

It walks the same slot table as `rowSlots`, with the same `bounds`. `deleted` counts every slot with both bits. `slots` holds `[start, end]` (end inclusive) of each one longer than 4 bytes.

## `vite.config.ts`

A third pair in `EDITS` inserts this method before the anchor `#getDataPage(page) {` of mdb-reader's `Table.js`. The import becomes `import { rowSlots as __rowSlots, ghostSlots as __ghostSlots } from ...`.

```js
getGhosts() {
  const columns = this.#getColumnDefinitions();
  let deleted = 0;
  const rows = [];
  for (const dataPage of this.#dataPages) {
    const page = this.#getDataPage(dataPage);
    const g = __ghostSlots(page, this.#database.format);
    deleted += g.deleted;
    for (const [s, e] of g.slots) {
      try { rows.push(...this.#getDataFromPage(page, [[s, e]], columns)); } catch {}
    }
  }
  return { deleted, rows };
}
```

The anchor must keep its trailing ` {` so it matches the method and none of its calls.

## `src/read.ts`

`ghosts(table: string, cp: number): { deleted: number; rows: Record<string, unknown>[] }` on the object `openDatabase` returns. It calls `getGhosts()` through a cast, because mdb-reader's types do not know it. It maps the rows through the same Jet 3 recoding as `rows`.

## `src/main.ts` and `index.html`

- `<p id="ghost-note" hidden>` and `<div id="ghost-grid">` go after `#grid`.
- The grid building code in `showTable` moves into one function that both grids call.
- The deleted rows table has `<caption>Deleted rows</caption>`.

## `src/export.ts`

Inside the loop over tables, after the live table, call `db.ghosts`. When it returned rows, run the same per-table code with the label `` `${label} (deleted)` ``.

## Testing

`test/ghost-slots.test.ts` and `test/ghost-rows.test.ts`. The `jet-pages` agent runs them after every write.
