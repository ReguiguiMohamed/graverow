// The stream code inside mdb-reader's dependencies reads `process` at load time. Browsers have
// none, so this stub supplies the few members it touches. It must load before mdb-reader.
const g = globalThis as unknown as { process?: unknown }

g.process ??= {
  browser: true,
  env: {},
  version: '',
  versions: {},
  nextTick: (fn: (...args: unknown[]) => void, ...args: unknown[]) => queueMicrotask(() => fn(...args)),
}
