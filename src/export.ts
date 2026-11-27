import { zipSync } from 'fflate'
import type { SqlJsStatic, SqlValue } from 'sql.js'
import { unwrapOle } from './ole'
import { DAMAGED, type Rescued } from './read'

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

/** Makes names that are safe in a zip path on Windows and unique without regard to case. */
export function nameMaker(): (name: string) => string {
  const taken = new Set<string>()
  return (name) => {
    let base = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '') || '_'
    if (RESERVED.test(base.split('.')[0])) base = `_${base}`
    let result = base
    for (let n = 2; taken.has(result.toLowerCase()); n++) result = `${base}~${n}`
    taken.add(result.toLowerCase())
    return result
  }
}

// SQLite reads SQL text up to the first NUL, so a name holding one cannot be quoted.
const quote = (name: string) => {
  if (name.includes('\u0000')) throw new Error(DAMAGED)
  return `"${name.replaceAll('"', '""')}"`
}

const SQL_TYPE: Record<string, string> = {
  byte: 'INTEGER',
  integer: 'INTEGER',
  long: 'INTEGER',
  bigint: 'INTEGER',
  boolean: 'INTEGER',
  float: 'REAL',
  double: 'REAL',
  binary: 'BLOB',
  // Not TEXT, which would turn the number of a date Jet cannot hold into text.
  datetime: 'NUMERIC',
}

// SQLite folds only ASCII letters when it compares names, so "É" and "é" stay distinct.
// A repeated name cannot be kept as the Jet name, and rows are looked up by table name.
function uniqueSqlNames(): (name: string) => string {
  const taken = new Set<string>()
  return (name) => {
    const key = name.replace(/[A-Z]/g, (c) => c.toLowerCase())
    if (taken.has(key)) throw new Error(DAMAGED)
    taken.add(key)
    return name
  }
}

export function exportZip(db: Rescued, cp: number, SQL: SqlJsStatic): Uint8Array {
  const sqlite = new SQL.Database()
  const files: Record<string, Uint8Array> = {}
  try {
    const tableName = nameMaker()
    const sqlTableName = uniqueSqlNames()
    const addTable = (table: Rescued['tables'][number], label: string, tableRows: Record<string, unknown>[]) => {
      const dir = tableName(label)
      const sqlTable = sqlTableName(label)
      const columnName = nameMaker()
      const sqlColumnName = uniqueSqlNames()
      const columns = table.columns.map((c) => ({
        label: db.label(c.name, cp),
        sql: sqlColumnName(db.label(c.name, cp)),
        type: c.type,
        file: columnName(db.label(c.name, cp)),
      }))
      sqlite.run(
        `CREATE TABLE ${quote(sqlTable)} (${columns.map((c) => `${quote(c.sql)} ${SQL_TYPE[c.type] ?? 'TEXT'}`).join(', ')})`,
      )
      const insert = sqlite.prepare(
        `INSERT INTO ${quote(sqlTable)} VALUES (${columns.map(() => '?').join(', ')})`,
      )
      tableRows.forEach((row, index) => {
        const values = columns.map((c): SqlValue => {
          const value = row[c.label]
          if (c.type === 'boolean') return value ? 1 : 0
          if (value === null || value === undefined) return null
          if (c.type === 'ole') {
            const ole = unwrapOle(value as Uint8Array)
            if (ole.kind === 'link') return `linked: ${ole.link}`
            const path = `images/${dir}/${index + 1}_${c.file}.${ole.ext}`
            files[path] = ole.data
            return path
          }
          if (c.type === 'repid') return `{${String(value).toUpperCase()}}`
          if (value instanceof Date) return value.toISOString().slice(0, -1)
          if (value instanceof Uint8Array) return value
          if (typeof value === 'number' || typeof value === 'string') return value
          return String(value)
        })
        insert.run(values)
      })
      insert.free()
    }
    for (const table of db.tables) {
      const label = db.label(table.name, cp)
      addTable(table, label, db.rows(table.name, cp))
      const ghost = db.ghosts(table.name, cp)
      if (ghost.rows.length) addTable(table, `${label} (deleted)`, ghost.rows)
    }
    files['database.sqlite'] = sqlite.export()
  } finally {
    sqlite.close()
  }
  return zipSync(files)
}
