import fc from 'fast-check'
import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import initSqlJs from 'sql.js'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadTable } from '../src/codepage'
import { exportZip } from '../src/export'
import { unwrapOle } from '../src/ole'
import { DAMAGED, NOT_ACCESS, openDatabase, type Rescued } from '../src/read'

const out = process.env.FUZZ_OUT
const filesDir = process.env.FUZZ_FILES
const fixtures = new URL('./fixtures/', import.meta.url)

// Reads past the end of a byte view are recorded here. The patched readers run unchanged, so a
// read past the end shows up even where JavaScript would return undefined or a neighbour's bytes.
const { outside, fence, samePadding } = vi.hoisted(() => {
  const outside: string[] = []
  const fence = (bytes: Uint8Array, where: string): Uint8Array =>
    new Proxy(bytes, {
      get(target, key) {
        if (typeof key === 'string' && /^-?\d+$/.test(key) && (Number(key) < 0 || Number(key) >= target.length)) {
          outside.push(`${where} read byte ${key} of ${target.length}`)
        }
        return Reflect.get(target, key)
      },
    })
  // A DataView reads the ArrayBuffer behind a view, so a fence cannot see it. Two copies with
  // different bytes around them give different results only if the reader looked outside.
  const padded = (bytes: Uint8Array, fill: number) => {
    const room = new Uint8Array(bytes.length + 32).fill(fill)
    room.set(bytes, 16)
    return room.subarray(16, 16 + bytes.length)
  }
  const outcome = (read: () => unknown) => {
    try {
      const value = read()
      return value instanceof Date ? `date ${value.getTime()}` : `${typeof value} ${String(value)}`
    } catch (error) {
      return `throws ${String(error)}`
    }
  }
  const samePadding =
    <T,>(where: string, read: (bytes: Uint8Array) => T) =>
    (bytes: Uint8Array): T => {
      if (outcome(() => read(padded(bytes, 0))) !== outcome(() => read(padded(bytes, 0xff)))) {
        outside.push(`${where} read past ${bytes.length} bytes`)
      }
      return read(bytes)
    }
  return { outside, fence, samePadding }
})

vi.mock('../src/patch/rows', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/patch/rows')>()
  return {
    ...real,
    rowSlots: (...[first, format, getDataPage]: Parameters<typeof real.rowSlots>) => {
      const pages = new Map<Uint8Array, Uint8Array>()
      const fenced = (page: Uint8Array) => {
        const wrapped = fence(page, 'rowSlots')
        pages.set(wrapped, page)
        return wrapped
      }
      return real
        .rowSlots(fenced(first), format, (n) => fenced(getDataPage(n)))
        .map(([page, start, end]) => [pages.get(page)!, start, end])
    },
    ghostSlots: (...[page, format]: Parameters<typeof real.ghostSlots>) => real.ghostSlots(fence(page, 'ghostSlots'), format),
  }
})
vi.mock('../src/patch/datetime', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/patch/datetime')>()
  return { readDateTime: samePadding('readDateTime', real.readDateTime) }
})
vi.mock('../src/patch/currency', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/patch/currency')>()
  return { readCurrency: samePadding('readCurrency', real.readCurrency) }
})
vi.mock('../src/patch/repid', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/patch/repid')>()
  return { readRepID: (bytes: Uint8Array) => real.readRepID(fence(bytes, 'readRepID')) }
})

const SEED = 37
const RUNS = 800
// The largest fixture reads in under 50 ms, so 2 seconds means a loop.
const LIMIT_MS = 2000

const healthy = new Map(
  readdirSync(fixtures)
    .filter((f) => f.endsWith('.mdb'))
    .sort()
    .map((f) => [f, new Uint8Array(readFileSync(new URL(f, fixtures)))]),
)

const step = fc.oneof(
  fc.record({
    kind: fc.constant('bytes' as const),
    // Most page headers and slot tables sit in the first 64 bytes of a page.
    changes: fc.array(fc.tuple(fc.nat(), fc.oneof(fc.nat(63), fc.nat(4095)), fc.nat(255)), { minLength: 1, maxLength: 64 }),
  }),
  fc.record({ kind: fc.constant('swap' as const), a: fc.nat(), b: fc.nat() }),
  fc.record({ kind: fc.constant('cut' as const), keep: fc.double({ min: 0, max: 1, noNaN: true }) }),
)

// The arbitrary holds the recipe, not the bytes, so a counterexample prints as a short line.
const hostile = fc.record({
  file: fc.constantFrom(...healthy.keys()),
  steps: fc.array(step, { minLength: 1, maxLength: 3 }),
})

type Hostile = typeof hostile extends fc.Arbitrary<infer H> ? H : never

function damage({ file, steps }: Hostile): Uint8Array {
  let bytes = new Uint8Array(healthy.get(file)!)
  const size = bytes[0x14] === 0 ? 2048 : 4096
  for (const s of steps) {
    const pages = Math.max(1, Math.floor(bytes.length / size))
    if (s.kind === 'bytes') {
      for (const [page, offset, value] of s.changes) {
        const at = (page % pages) * size + (offset % size)
        if (at < bytes.length) bytes[at] = value
      }
    } else if (s.kind === 'swap') {
      const a = (s.a % pages) * size
      const b = (s.b % pages) * size
      const page = bytes.slice(a, a + size)
      bytes.copyWithin(a, b, b + size)
      bytes.set(page, b)
    } else {
      bytes = bytes.slice(0, Math.floor(bytes.length * s.keep))
    }
  }
  return bytes
}

// vm stops a synchronous loop at the time limit, which a test timeout cannot do.
function expectSafe(bytes: Uint8Array, read: (db: Rescued) => void): void {
  outside.length = 0
  let thrown: unknown = null
  try {
    runInNewContext('run()', { run: () => read(openDatabase(bytes)) }, { timeout: LIMIT_MS })
  } catch (error) {
    thrown = error
  }
  expect((thrown as { code?: string } | null)?.code, `no answer within ${LIMIT_MS} ms`).not.toBe('ERR_SCRIPT_EXECUTION_TIMEOUT')
  if (thrown !== null) {
    expect(thrown).toBeInstanceOf(Error)
    expect([NOT_ACCESS, DAMAGED]).toContain((thrown as Error).message)
  }
  expect(outside, outside.slice(0, 3).join('; ')).toEqual([])
}

describe('hostile bytes', () => {
  beforeAll(() => loadTable(1252))

  it('reading every table of a mutated fixture fails only with a plain Error, in bounds and in time', () => {
    fc.assert(
      fc.property(hostile, (recipe) =>
        expectSafe(damage(recipe), (db) => {
          for (const t of db.tables) db.rows(t.name, 1252)
        }),
      ),
      { seed: SEED, numRuns: RUNS },
    )
  }, 60_000)

  it('the deleted rows scan of a mutated fixture fails only with a plain Error, in bounds and in time', () => {
    fc.assert(
      fc.property(hostile, (recipe) =>
        expectSafe(damage(recipe), (db) => {
          for (const t of db.tables) db.ghosts(t.name, 1252)
        }),
      ),
      { seed: SEED + 1, numRuns: RUNS },
    )
  }, 60_000)

  // Shrunk counterexamples. Each raises the row count or a slot offset of one Jet 3 data page past
  // its 2048 bytes.
  const readRows = (db: Rescued) => db.tables.forEach((t) => db.rows(t.name, 1252))
  const readGhosts = (db: Rescued) => db.tables.forEach((t) => db.ghosts(t.name, 1252))
  it.each([
    ['password-jet3.mdb', 22, 9, 3, readRows],
    ['memo-70000.mdb', 223, 31, 72, readRows],
    ['hard-names.mdb', 318, 9, 4, readGhosts],
    ['memo-70000.mdb', 216, 9, 4, readGhosts],
  ] as const)('%s with byte %i:%i set to %i stays inside the page', (file, page, offset, value, read) => {
    expectSafe(damage({ file, steps: [{ kind: 'bytes', changes: [[page, offset, value]] }] }), read)
  })

  // Shrunk counterexample. One changed byte gives a Currency and a Date/Time field of 0 bytes.
  it('ghost-jet3.mdb with byte 465:14 set to 243 reads no field past its end', () => {
    expectSafe(damage({ file: 'ghost-jet3.mdb', steps: [{ kind: 'bytes', changes: [[465, 14, 243]] }] }), readRows)
  })

  // Shrunk counterexample. The first table definition page names itself as the next one.
  it('ghost-jet3.mdb with byte 2:4 set to 2 ends in time', () => {
    expectSafe(damage({ file: 'ghost-jet3.mdb', steps: [{ kind: 'bytes', changes: [[2, 4, 2]] }] }), readRows)
  })
})

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function mutate(n: number, files: Uint8Array[]): Uint8Array {
  const random = mulberry32(n)
  const below = (limit: number) => Math.floor(random() * limit)
  const source = files[below(files.length)]
  const bytes = new Uint8Array(source)
  const pageSize = bytes[0x14] === 0 ? 2048 : 4096
  const pages = Math.max(1, Math.floor(bytes.length / pageSize))
  switch (below(4)) {
    case 0:
      return bytes.slice(0, below(bytes.length + 1))
    case 1:
      for (let i = 1 + below(64); i > 0; i--) bytes[below(bytes.length)] = below(256)
      return bytes
    case 2:
      bytes.fill(0, below(pages) * pageSize, (below(pages) + 1) * pageSize)
      return bytes
    default: {
      const start = below(pages) * pageSize
      for (let i = start; i < Math.min(start + pageSize, bytes.length); i++) bytes[i] = below(256)
      return bytes
    }
  }
}

async function runCase(bytes: Uint8Array, SQL: Awaited<ReturnType<typeof initSqlJs>>): Promise<void> {
  const db = openDatabase(bytes)
  const cp = db.codePageFromHeader === 0 ? 1252 : db.codePageFromHeader
  await loadTable(cp).catch(() => loadTable(1252))
  for (const table of db.tables) {
    const rows = db.rows(table.name, cp)
    const oleColumns = table.columns.filter((c) => c.type === 'ole').map((c) => db.label(c.name, cp))
    for (const row of rows) {
      for (const column of oleColumns) {
        const value = row[column]
        if (value instanceof Uint8Array) unwrapOle(value)
      }
    }
  }
  exportZip(db, cp, SQL)
}

describe.skipIf(!out)('fuzz', () => {
  it(
    'records the outcome of every case',
    async () => {
      const SQL = await initSqlJs()
      await loadTable(1252)
      const record = (line: object) => appendFileSync(out!, JSON.stringify(line) + '\n')

      const cases: (() => Uint8Array)[] = []
      if (filesDir) {
        for (const name of readdirSync(filesDir).sort()) {
          cases.push(() => new Uint8Array(readFileSync(join(filesDir, name))))
        }
      } else {
        const names = readdirSync(fixtures).filter((f) => f.endsWith('.mdb')).sort()
        const files = names.map((f) => new Uint8Array(readFileSync(new URL(f, fixtures))))
        const from = Number(process.env.FUZZ_FROM ?? 0)
        const to = Number(process.env.FUZZ_TO ?? 0)
        for (let n = from; n <= to; n++) cases.push(() => mutate(n, files))
      }
      const first = filesDir ? 0 : Number(process.env.FUZZ_FROM ?? 0)

      for (let i = 0; i < cases.length; i++) {
        const n = first + i
        record({ case: n, start: true })
        const began = Date.now()
        let outcome = 'data'
        let message: string | null = null
        try {
          await runCase(cases[i](), SQL)
        } catch (error) {
          if (error instanceof Error) {
            message = error.message
            outcome = message === NOT_ACCESS || message === DAMAGED ? 'friendly' : 'uncaught'
          } else {
            message = String(error)
            outcome = 'uncaught'
          }
        }
        record({ case: n, ms: Date.now() - began, outcome, message })
      }
    },
    3_600_000,
  )
})
