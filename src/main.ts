import './process'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import './style.css'
import { CODE_PAGES, loadAllTables, loadTable } from './codepage'
import { exportZip } from './export'
import { unwrapOle } from './ole'
import { openDatabase, PASSWORD_NOTE, type Rescued } from './read'

const MAX_ROWS = 200
const THUMBNAIL = new Set(['jpg', 'png', 'gif', 'bmp'])

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const drop = $('drop')
const fileInput = $<HTMLInputElement>('file')
const status = $('status')
const work = $('work')
const select = $<HTMLSelectElement>('codepage')
const codepageNote = $('codepage-note')
const tableList = $('tables')
const linked = $('linked')
const exportButton = $<HTMLButtonElement>('export')
const tableTitle = $('table-title')
const limit = $('limit')
const grid = $('grid')
const ghostNote = $('ghost-note')
const ghostGrid = $('ghost-grid')

let db: Rescued | null = null
let fileName = ''
let current: string | null = null
let urls: string[] = []
let sql: Promise<SqlJsStatic> | null = initSqlJs({ locateFile: () => wasmUrl })

function say(message: string, error = false) {
  status.textContent = message
  status.classList.toggle('error', error)
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

function blobUrl(data: Uint8Array, mime: string | null): string {
  const url = URL.createObjectURL(new Blob([data as BlobPart], mime ? { type: mime } : undefined))
  urls.push(url)
  return url
}

function releaseUrls() {
  urls.forEach((u) => URL.revokeObjectURL(u))
  urls = []
}

function download(name: string, data: Uint8Array, mime: string | null): HTMLAnchorElement {
  const a = document.createElement('a')
  a.href = blobUrl(data, mime)
  a.download = name
  a.textContent = `Download ${name}`
  return a
}

function oleCell(value: Uint8Array, table: string, column: string, row: number): Node {
  const ole = unwrapOle(value)
  const box = document.createElement('div')
  if (ole.kind === 'link') {
    box.textContent = `Linked file: ${ole.link}`
  } else if (ole.kind === 'image' && THUMBNAIL.has(ole.ext)) {
    const img = document.createElement('img')
    img.src = blobUrl(ole.data, ole.mime)
    img.alt = `Picture in table ${table}, row ${row}, column ${column}`
    box.append(img)
  } else if (ole.kind === 'bin') {
    box.textContent = `OLE object (${value.length} bytes) `
    box.append(download(`object.bin`, ole.data, null))
  } else {
    box.append(download(ole.name ?? `object.${ole.ext}`, ole.data, ole.mime))
  }
  return box
}

function cellValue(value: unknown, type: string, table: string, column: string, row: number): Node | string {
  if (value === null || value === undefined) return ''
  if (type === 'ole') return oleCell(value as Uint8Array, table, column, row)
  if (value instanceof Date) return value.toISOString().slice(0, -1)
  if (value instanceof Uint8Array) return `Binary (${value.length} bytes)`
  if (type === 'boolean') return value ? 'Yes' : 'No'
  return String(value)
}

function buildGrid(
  rows: Record<string, unknown>[],
  info: Rescued['tables'][number],
  cp: number,
  tableLabel: string,
  caption?: string,
): HTMLTableElement {
  const table = document.createElement('table')
  if (caption) table.createCaption().textContent = caption
  const head = table.createTHead().insertRow()
  const columns = info.columns.map((c) => ({ label: db!.label(c.name, cp), type: c.type }))
  for (const c of columns) {
    const th = document.createElement('th')
    th.setAttribute('scope', 'col')
    th.textContent = c.label
    head.append(th)
  }
  const body = table.createTBody()
  rows.slice(0, MAX_ROWS).forEach((row, i) => {
    const tr = body.insertRow()
    for (const c of columns) {
      const td = tr.insertCell()
      td.setAttribute('dir', 'auto')
      td.append(cellValue(row[c.label], c.type, tableLabel, c.label, i + 1))
    }
  })
  return table
}

function clearGhosts() {
  ghostNote.hidden = true
  ghostNote.textContent = ''
  ghostGrid.replaceChildren()
}

function showTable(name: string) {
  if (!db) return
  const cp = Number(select.value)
  releaseUrls()
  current = name
  const info = db.tables.find((t) => t.name === name)!
  const tableLabel = db.label(name, cp)
  let rows: Record<string, unknown>[]
  let ghosts = { deleted: 0, rows: [] as Record<string, unknown>[] }
  try {
    rows = db.rows(name, cp)
  } catch (e) {
    grid.replaceChildren()
    clearGhosts()
    limit.textContent = ''
    say(messageOf(e), true)
    return
  }
  try {
    ghosts = db.ghosts(name, cp)
  } catch {
    // Deleted rows are a bonus. A failure here must not hide the live rows.
  }
  say('')
  for (const button of tableList.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.table === name))
  }
  tableTitle.textContent = tableLabel
  tableTitle.hidden = !tableLabel
  limit.textContent =
    rows.length > MAX_ROWS ? `Only the first ${MAX_ROWS} of ${rows.length} rows are shown.` : ''

  grid.replaceChildren(buildGrid(rows, info, cp, tableLabel))

  clearGhosts()
  if (ghosts.deleted > 0) {
    ghostNote.textContent = `${ghosts.rows.length} of ${ghosts.deleted} deleted rows can be read.`
    ghostNote.hidden = false
    ghostGrid.replaceChildren(
      buildGrid(ghosts.rows, info, cp, `${tableLabel} (deleted)`, `Deleted rows: ${ghosts.rows.length} recovered`),
    )
  }
}

function showTableList() {
  if (!db) return
  const cp = Number(select.value)
  tableList.replaceChildren(
    ...db.tables.map((t) => {
      const li = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.table = t.name
      button.textContent = `${db!.label(t.name, cp)} (${t.rowCount})`
      button.addEventListener('click', () => showTable(t.name))
      li.append(button)
      return li
    }),
  )
  linked.textContent = db.skippedLinked
    ? `${db.skippedLinked} linked ${db.skippedLinked === 1 ? 'table was' : 'tables were'} left out.`
    : ''
}

async function openFile(file: File) {
  say('Opening the file.')
  try {
    const opened = openDatabase(new Uint8Array(await file.arrayBuffer()))
    const fromHeader = CODE_PAGES.some((c) => c.cp === opened.codePageFromHeader)
    const cp = fromHeader ? opened.codePageFromHeader : 1252
    if (opened.jet3) await loadTable(cp)

    releaseUrls()
    db = opened
    fileName = file.name
    current = null
    select.value = String(cp)
    select.disabled = !opened.jet3
    codepageNote.textContent = opened.jet3
      ? `Code page preselected from the file header: ${CODE_PAGES.find((c) => c.cp === cp)!.name}. Change it if the text looks wrong.`
      : 'The text in this file is already Unicode.'
    grid.replaceChildren()
    clearGhosts()
    tableTitle.textContent = ''
    tableTitle.hidden = true
    limit.textContent = ''
    showTableList()
    work.hidden = false
    say(opened.hasPassword ? PASSWORD_NOTE : '')
  } catch (e) {
    say(messageOf(e), true)
  }
}

for (const { cp, name } of CODE_PAGES) select.add(new Option(name, String(cp)))

select.addEventListener('change', async () => {
  try {
    await loadTable(Number(select.value))
    showTableList()
    if (current) showTable(current)
  } catch (e) {
    say(messageOf(e), true)
  }
})

exportButton.addEventListener('click', async () => {
  if (!db) return
  exportButton.disabled = true
  say('Building the zip.')
  try {
    sql ??= initSqlJs({ locateFile: () => wasmUrl })
    const zip = exportZip(db, Number(select.value), await sql)
    const a = document.createElement('a')
    const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }))
    a.href = url
    a.download = `${fileName.replace(/\.mdb$/i, '')}-rescued.zip`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    say('Export finished.')
  } catch (e) {
    sql = null
    say(`The export failed. ${messageOf(e)}`, true)
  } finally {
    exportButton.disabled = false
  }
})

drop.addEventListener('click', () => fileInput.click())
drop.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fileInput.click()
  }
})
drop.addEventListener('dragover', (e) => {
  e.preventDefault()
  drop.classList.add('over')
})
drop.addEventListener('dragleave', () => drop.classList.remove('over'))
drop.addEventListener('drop', (e) => {
  e.preventDefault()
  drop.classList.remove('over')
  const file = e.dataTransfer?.files[0]
  if (file) void openFile(file)
})
fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0]
  if (file) void openFile(file)
  fileInput.value = ''
})

// Every code page and the wasm file are fetched in the background so opening or exporting a file
// later needs no request. The page answers the user without waiting for them. A failed fetch is
// tried again when it is used.
loadAllTables().catch(() => {})
sql?.catch(() => (sql = null))
