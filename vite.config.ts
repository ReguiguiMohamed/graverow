import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  build: { target: 'es2022' },
  resolve: {
    // mdb-reader's own Windows-1252 table drops bytes 81, 8D, 8F, 90 and 9D. Never remove this.
    alias: [
      {
        find: /^\.\/dependencies\/iconv-lite\/index\.js$/,
        replacement: fileURLToPath(new URL('./src/latin1.ts', import.meta.url)),
      },
    ],
  },
  test: {
    server: { deps: { inline: ['mdb-reader'] } },
  },
})
