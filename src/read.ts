import { Buffer as BufferPolyfill } from 'buffer/'
import MDBReader, { ColumnType } from 'mdb-reader'
import { recode } from './codepage'

// mdb-reader looks Buffer up as a global. Browsers have none, so the buffer package fills in.
globalThis.Buffer ??= BufferPolyfill as unknown as typeof globalThis.Buffer

export const NOT_ACCESS = 'This file is not an Access database.'
export const DAMAGED = 'This Access database is damaged and cannot be read.'
export const PASSWORD_NOTE = 'This database has a password. It was read without it.'

export interface TableInfo {
  /** The name as mdb-reader reads it. Jet 3 names need `label` to be shown. */
  name: string
  rowCount: number
  columns: { name: string; type: ColumnType }[]
}

export interface Rescued {
  jet3: boolean
  hasPassword: boolean
  codePageFromHeader: number
  skippedLinked: number
  tables: TableInfo[]
  label(name: string, cp: number): string
  rows(table: string, cp: number): Record<string, unknown>[]
  ghosts(table: string, cp: number): { deleted: number; rows: Record<string, unknown>[] }
}

const HEADER_KEY = Uint8Array.of(0xc7, 0xda, 0x39, 0x6b)
const HEADER_START = 0x18
const HEADER_LENGTH = 126
const HEADER_CODE_PAGE = 0x3c
const VERSION_BYTE = 0x14

export function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i)
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 255
    ;[s[i], s[j]] = [s[j], s[i]]
  }
  const out = new Uint8Array(data.length)
  for (let k = 0, i = 0, j = 0; k < data.length; k++) {
    i = (i + 1) & 255
    j = (j + s[i]) & 255
    ;[s[i], s[j]] = [s[j], s[i]]
    out[k] = data[k] ^ s[(s[i] + s[j]) & 255]
  }
  return out
}

function isAccessFile(data: Uint8Array): boolean {
  const magic = String.fromCharCode(...data.subarray(4, 19))
  return (
    data.length > VERSION_BYTE &&
    data[0] === 0 &&
    data[1] === 1 &&
    data[2] === 0 &&
    data[3] === 0 &&
    (magic === 'Standard Jet DB' || magic === 'Standard ACE DB')
  )
}

function headerCodePage(data: Uint8Array): number {
  const plain = rc4(HEADER_KEY, data.subarray(HEADER_START, HEADER_START + HEADER_LENGTH))
  const at = HEADER_CODE_PAGE - HEADER_START
  return plain[at] | (plain[at + 1] << 8)
}

export function openDatabase(data: Uint8Array): Rescued {
  if (!isAccessFile(data)) throw new Error(NOT_ACCESS)

  const jet3 = data[VERSION_BYTE] === 0
  let reader: MDBReader
  let hasPassword: boolean
  let skippedLinked: number
  let tables: TableInfo[]
  try {
    reader = new MDBReader(Buffer.from(data))
    hasPassword = reader.getPassword() !== null
    skippedLinked = reader.getTableNames({ normalTables: false, linkedTables: true }).length
    tables = reader.getTableNames({ normalTables: true, systemTables: false, linkedTables: false }).map((name) => {
      // Damaged catalog rows can give a table or column with no name.
      if (typeof name !== 'string') throw new Error(DAMAGED)
      const table = reader.getTable(name)
      const columns = table.getColumns()
      if (columns.some((c) => typeof c.name !== 'string')) throw new Error(DAMAGED)
      return {
        name,
        rowCount: table.rowCount,
        columns: columns.map((c) => ({ name: c.name, type: c.type })),
      }
    })
  } catch {
    throw new Error(DAMAGED)
  }

  const label = (name: string, cp: number) => (jet3 ? recode(name, cp) : name)

  const recodeRows = (table: string, raw: Record<string, unknown>[], cp: number) => {
    if (!jet3) return raw
    const isText = new Set(
      tables.find((t) => t.name === table)?.columns.filter((c) => c.type === 'text' || c.type === 'memo').map((c) => c.name),
    )
    return raw.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([name, value]) => [
          label(name, cp),
          isText.has(name) && typeof value === 'string' ? recode(value, cp) : value,
        ]),
      ),
    )
  }

  return {
    jet3,
    hasPassword,
    // 0 for Jet 4, which has no code page.
    codePageFromHeader: jet3 ? headerCodePage(data) : 0,
    skippedLinked,
    tables,
    label,
    rows(table, cp) {
      let raw: Record<string, unknown>[]
      try {
        raw = reader.getTable(table).getData()
      } catch {
        throw new Error(DAMAGED)
      }
      return recodeRows(table, raw, cp)
    },
    ghosts(table, cp) {
      let found: { deleted: number; rows: Record<string, unknown>[] }
      try {
        found = (reader.getTable(table) as unknown as { getGhosts(): typeof found }).getGhosts()
      } catch {
        throw new Error(DAMAGED)
      }
      return { deleted: found.deleted, rows: recodeRows(table, found.rows, cp) }
    },
  }
}
