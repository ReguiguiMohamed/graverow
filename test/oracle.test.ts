import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadTable } from '../src/codepage'
import { exportZip } from '../src/export'
import { openDatabase } from '../src/read'

const ORACLE_DIR = process.env.ORACLE_DIR ?? ''
const zone = (process.env.TZ ?? 'UTC').replaceAll('/', '-')

interface Entry {
  id: string
  mdb: string
  jackcess: string
  cp: number | null
}
interface Column {
  name: string
  type: string
}
interface Table {
  name: string
  columns: Column[]
  rows: unknown[][]
}
interface Dump {
  file: string
  sha256: string
  producer: string
  jet: number
  codePage: number | null
  hasPassword: boolean
  tables: Table[]
}
interface Difference {
  file: string
  table: string | null
  row: number | null
  column: string | null
  app: unknown
  jackcess: unknown
  known: boolean
}

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

function dumpValue(type: string, value: unknown): unknown {
  if (value === null || value === undefined) return null
  switch (type) {
    case 'float':
    case 'double': {
      const n = value as number
      return Number.isNaN(n) ? 'NaN' : n === Infinity ? 'Infinity' : n === -Infinity ? '-Infinity' : n
    }
    case 'datetime': {
      const date = value as Date
      return Number.isNaN(date.getTime()) ? 'Invalid Date' : date.toISOString().slice(0, -1)
    }
    case 'ole':
    case 'binary':
      return { len: (value as Uint8Array).length, sha256: sha256(value as Uint8Array) }
    case 'repid':
      return `{${String(value).toUpperCase()}}`
    default:
      return typeof value === 'bigint' || typeof value === 'object' ? String(value) : value
  }
}

function dumpFile(bytes: Uint8Array, entry: Entry): Dump {
  const db = openDatabase(bytes)
  const cp = entry.cp ?? 1252
  return {
    file: entry.mdb,
    sha256: sha256(bytes),
    producer: 'mdb-rescue',
    jet: db.jet3 ? 3 : 4,
    codePage: entry.cp,
    hasPassword: db.hasPassword,
    tables: db.tables.map((table) => {
      const columns = table.columns.map((c) => ({ name: db.label(c.name, cp), type: c.type }))
      const rows = db.rows(table.name, cp).map((row) =>
        columns.map((c) => dumpValue(c.type, row[c.name])),
      )
      return { name: db.label(table.name, cp), columns, rows }
    }),
  }
}

function decimal(value: unknown): unknown {
  if (typeof value !== 'string' || !/^-?\d+(\.\d*)?$/.test(value)) return value
  const negative = value.startsWith('-')
  let [whole, fraction = ''] = value.replace('-', '').split('.')
  whole = whole.replace(/^0+(?=\d)/, '')
  fraction = fraction.replace(/0+$/, '')
  const text = fraction ? `${whole}.${fraction}` : whole
  return negative && text !== '0' ? `-${text}` : text
}

function normalize(type: string, value: unknown): unknown {
  if (value === null || value === undefined) return null
  if (type === 'datetime' && typeof value === 'string' && !value.includes('.')) return `${value}.000`
  if (type === 'currency' || type === 'numeric') return decimal(value)
  if ((type === 'float' || type === 'double') && typeof value === 'string' && value !== 'NaN') {
    return value === 'Infinity' || value === '-Infinity' ? value : Number(value)
  }
  return value
}

function compare(id: string, app: Dump, jackcess: Dump): Omit<Difference, 'known'>[] {
  const out: Omit<Difference, 'known'>[] = []
  const add = (table: string | null, row: number | null, column: string | null, a: unknown, j: unknown) =>
    out.push({ file: id, table, row, column, app: a, jackcess: j })

  const names = [...new Set([...app.tables, ...jackcess.tables].map((t) => t.name))]
  for (const name of names) {
    const a = app.tables.find((t) => t.name === name)
    const j = jackcess.tables.find((t) => t.name === name)
    if (!a || !j) {
      add(name, null, null, a ? name : null, j ? name : null)
      continue
    }
    const pairs: { name: string; type: string; ai: number; ji: number }[] = []
    for (const column of new Set([...a.columns, ...j.columns].map((c) => c.name))) {
      const ai = a.columns.findIndex((c) => c.name === column)
      const ji = j.columns.findIndex((c) => c.name === column)
      const at = a.columns[ai]?.type ?? null
      const jt = j.columns[ji]?.type ?? null
      if (at !== jt) add(name, null, column, at, jt)
      else pairs.push({ name: column, type: at as string, ai, ji })
    }
    if (a.rows.length !== j.rows.length) add(name, null, null, a.rows.length, j.rows.length)
    for (let row = 0; row < Math.min(a.rows.length, j.rows.length); row++) {
      for (const p of pairs) {
        const av = a.rows[row][p.ai]
        const jv = j.rows[row][p.ji]
        if (JSON.stringify(normalize(p.type, av)) !== JSON.stringify(normalize(p.type, jv))) {
          add(name, row, p.name, av, jv)
        }
      }
    }
  }
  return out
}

function knownScopes(): unknown[][] {
  const path = new URL('../KNOWN_DIFFERENCES.md', import.meta.url)
  if (!existsSync(path)) return []
  return [...readFileSync(path, 'utf8').matchAll(/^Scope:\s*(\[.*\])\s*$/gm)].map(
    (m) => JSON.parse(m[1]) as unknown[],
  )
}

function isKnown(d: Omit<Difference, 'known'>, scopes: unknown[][]): boolean {
  const parts = [d.file, d.table, d.column]
  return scopes.some((s) => parts.every((p, i) => s[i] === '*' || s[i] === p))
}

describe.skipIf(!ORACLE_DIR)('Oracle comparison', () => {
  const entries: Entry[] = ORACLE_DIR
    ? (JSON.parse(readFileSync(join(ORACLE_DIR, 'compare-3.json'), 'utf8')) as Entry[])
    : []
  const differences: Difference[] = []
  const scopes = knownScopes()
  let SQL: SqlJsStatic

  beforeAll(async () => {
    SQL = await initSqlJs()
  })

  it.each(entries.map((e) => [e.id, e] as const))('%s', async (_id, entry) => {
    if (entry.cp !== null) await loadTable(entry.cp)
    const bytes = new Uint8Array(readFileSync(join(ORACLE_DIR, entry.mdb)))
    const dump = dumpFile(bytes, entry)
    const out = join(ORACLE_DIR, 'app', zone, `${entry.id}.json`)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, JSON.stringify(dump))

    if (zone === 'UTC') {
      const zip = exportZip(openDatabase(bytes), entry.cp ?? 1252, SQL)
      const zipPath = join(ORACLE_DIR, 'app', 'zip', `${entry.id}.zip`)
      mkdirSync(dirname(zipPath), { recursive: true })
      writeFileSync(zipPath, zip)
    }

    const jackcess = JSON.parse(readFileSync(join(ORACLE_DIR, entry.jackcess), 'utf8')) as Dump
    for (const d of compare(entry.id, dump, jackcess)) {
      differences.push({ ...d, known: isKnown(d, scopes) })
    }
  }, 600_000)

  it('has no unknown difference from Jackcess', () => {
    writeFileSync(join(ORACLE_DIR, 'app-vs-jackcess.json'), JSON.stringify(differences, null, 2))
    const unknown = differences.filter((d) => !d.known)
    expect(unknown.length, `${unknown.length} differences are not in KNOWN_DIFFERENCES.md`).toBe(0)
  })
})
