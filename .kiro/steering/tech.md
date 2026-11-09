# Tech

- Vite and TypeScript, plain DOM. No UI framework.
- Runtime dependencies, and no others: `mdb-reader`, `sql.js`, `fflate`, `buffer`.
- Dev dependencies, and no others: `vite`, `typescript`, `vitest`, `fast-check`, `@types/sql.js`,
  `@types/node`.
- Scripts in package.json: `build` (tsc --noEmit && vite build), `preview` (vite preview),
  `test` (vitest run), `check` (tsc --noEmit && vitest run). No `dev` script: Vite's dev
  pre-bundling skips the alias below, so look at the page with build then preview.
- mdb-reader decodes Jet 3 text through a lossy Windows-1252 table. `vite.config.ts` aliases its
  internal `./dependencies/iconv-lite/index.js` to `src/latin1.ts`, which keeps every byte, and
  `src/codepage.ts` decodes the bytes with the code page the user picks. Never remove the alias.
- Source lives in `src/`, tests in `test/` as `*.test.ts`. One module per concern:
  `codepage.ts`, `ole.ts`, `read.ts`, `export.ts`, `main.ts`.
- Pure logic (code pages, OLE unwrapping, reading, export) never touches the DOM, so tests run in
  Node. Only `main.ts` touches the DOM.
- No network at runtime. The sql.js wasm file is bundled as a local asset. `index.html` carries a
  Content-Security-Policy meta tag that blocks outside connections.
- Errors the user can cause (wrong file type, password, damaged file) end in a short plain message
  on the page, never in an uncaught exception.
