import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import initSqlJs from 'sql.js'
import { describe, it } from 'vitest'
import { loadTable } from '../src/codepage'
import { exportZip } from '../src/export'
import { unwrapOle } from '../src/ole'
import { DAMAGED, NOT_ACCESS, openDatabase } from '../src/read'

const out = process.env.FUZZ_OUT
const filesDir = process.env.FUZZ_FILES
const fixtures = new URL('./fixtures/', import.meta.url)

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
