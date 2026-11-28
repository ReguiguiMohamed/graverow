import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const ROWS_MODULE = fileURLToPath(new URL('./src/patch/rows.ts', import.meta.url)).replaceAll('\\', '/')

// Table.js imports its own package by relative path, so it cannot be aliased. Exact edits route
// its row reading through src/patch/rows.ts, add getGhosts for deleted rows and stop at a table
// definition page seen before, since a loop of those pages never ends. A miss throws so the build and tests fail.
const EDITS: [from: string, to: string][] = [
  [
    'while (nextDefinitionPage > 0) {',
    `const __seenDefinitions = new Set();
        while (nextDefinitionPage > 0) {
            if (__seenDefinitions.has(nextDefinitionPage)) throw new Error('Table definition pages form a loop');
            __seenDefinitions.add(nextDefinitionPage);`,
  ],
  [
    'const recordOffsets = this.#getRecordOffsets(pageBuffer);',
    'const recordOffsets = __rowSlots(pageBuffer, this.#database.format, (p) => this.#getDataPage(p));',
  ],
  [
    'const recordsOnPage = this.#getDataFromPage(pageBuffer, recordOffsetsToLoad, columns);',
    'const recordsOnPage = recordOffsetsToLoad.flatMap(([p, s, e]) => this.#getDataFromPage(p, [[s, e]], columns));',
  ],
  [
    '#getDataPage(page) {',
    `getGhosts() {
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
  #getDataPage(page) {`,
  ],
]

const mdbRows = {
  name: 'mdb-reader-rows',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!/mdb-reader\/lib\/(node|browser)\/Table\.js$/.test(id.split('?')[0].replaceAll('\\', '/'))) return null
    let out = code
    for (const [from, to] of EDITS) {
      if (out.split(from).length !== 2) throw new Error(`mdb-reader Table.js: expected one match for ${from}`)
      out = out.replace(from, () => to)
    }
    return { code: `import { rowSlots as __rowSlots, ghostSlots as __ghostSlots } from ${JSON.stringify(ROWS_MODULE)};\n${out}`, map: null }
  },
}

// readMemo follows long value rows until a zero link. A repeated row means a loop, which would
// otherwise run until the claimed length is reached.
const MEMO_LOOP_GUARD =
  "const __seen = new Set(); do { if (__seen.has(pageRow)) throw new Error('Memo page chain is damaged'); __seen.add(pageRow);"

const mdbMemo = {
  name: 'mdb-reader-memo',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!/mdb-reader\/lib\/(node|browser)\/data\/memo\.js$/.test(id.split('?')[0].replaceAll('\\', '/'))) return null
    if (code.split('do {').length !== 2) throw new Error('mdb-reader memo.js: expected one match for do {')
    return { code: code.replace('do {', () => MEMO_LOOP_GUARD), map: null }
  },
}

export default defineConfig({
  base: './',
  plugins: [mdbRows, mdbMemo],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  resolve: {
    // mdb-reader's own Windows-1252 table drops bytes 81, 8D, 8F, 90 and 9D. Never remove this.
    alias: [
      {
        find: /^\.\/dependencies\/iconv-lite\/index\.js$/,
        replacement: fileURLToPath(new URL('./src/latin1.ts', import.meta.url)),
      },
      // mdb-reader 3.2.0 flips currency and replication ID bytes in its page buffer and
      // reads dates in the local time zone. These match only the imports in its data/index.js.
      ...['currency', 'repid', 'datetime', 'ole'].map((name) => ({
        find: new RegExp(`^\\./${name}\\.js$`),
        replacement: fileURLToPath(new URL(`./src/patch/${name}.ts`, import.meta.url)),
      })),
    ],
  },
  test: {
    server: { deps: { inline: ['mdb-reader'] } },
  },
})
