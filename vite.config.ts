import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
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
