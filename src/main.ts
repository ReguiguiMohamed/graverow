import './process'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import './style.css'
import { CODE_PAGES, loadAllTables, loadTable } from './codepage'
import { exportZip } from './export'
import { unwrapOle } from './ole'
import { openDatabase, PASSWORD_NOTE, type Rescued } from './read'
import bakeryUrl from '../test/fixtures/golpar-1998.mdb?url'
import deletedUrl from '../test/fixtures/ghost-jackcess.mdb?url'

// Theme: the stored choice applies first. System removes data-theme so the media query decides.
// Storage can be blocked, so every access is guarded.
type Theme = 'system' | 'light' | 'dark'
const THEMES: Theme[] = ['system', 'light', 'dark']
const THEME_KEY = 'theme'

function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (!root) return
  if (theme === 'system') delete root.dataset.theme
  else root.dataset.theme = theme
}

function storedTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY) as Theme | null
    return t && THEMES.includes(t) ? t : 'system'
  } catch {
    return 'system'
  }
}

function storeTheme(theme: Theme) {
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, theme)
  } catch {
    // The choice still applies for this visit.
  }
}

const initialTheme = storedTheme()
applyTheme(initialTheme)

const MAX_ROWS = 200
const THUMBNAIL = new Set(['jpg', 'png', 'gif', 'bmp'])
// Number_Columns: right aligned with tabular figures so digits line up.
const NUMBER_TYPES = new Set<string>(['byte', 'integer', 'long', 'bigint', 'float', 'double', 'currency', 'numeric'])

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
for (const theme of THEMES) {
  const input = $<HTMLInputElement>(`theme-${theme}`)
  input.checked = theme === initialTheme
  input.addEventListener('change', () => {
    applyTheme(theme)
    storeTheme(theme)
  })
}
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
// A summary line under the table title, so the deleted rows are reachable from the first screen.
const ghostSummary = $('ghost-summary')
const ghostSummaryText = $('ghost-summary-text')
const ghostJump = $<HTMLButtonElement>('ghost-jump')
ghostJump.addEventListener('click', () => {
  ghostGrid.scrollIntoView({ block: 'start' })
  ghostGrid.focus()
})
const fileNameEl = $('file-name')
const openAnother = $<HTMLButtonElement>('open-another')
// Shown only while the bakery sample is open, so a visitor can reach the deleted rows sample.
const nextDeleted = $<HTMLButtonElement>('next-deleted')
const progress = $('progress')
const empty = $('empty')
// Hidden once a file is open, so the file bar and the deleted rows fit on a phone screen.
const firstScreen = ['intro', 'drop', 'actions'].map((id) => $(id))
const fullValue = $('full-value') as HTMLDialogElement
const fullValueTitle = $('full-value-title')
const fullValueText = $('full-value-text')
const fullValueClose = $<HTMLButtonElement>('full-value-close')
// Text longer than this, or with more line breaks, is clamped to about four lines in the grid.
const CLAMP_CHARS = 200
const CLAMP_LINES = 4
let fullValueOpener: HTMLElement | null = null

function openFullValue(opener: HTMLElement, title: string, value: string) {
  fullValueOpener = opener
  fullValueTitle.textContent = title
  fullValueText.textContent = value
  fullValue.showModal()
}

// Escape and the close button both end in the close event, which returns focus to the opener.
fullValueClose.addEventListener('click', () => fullValue.close())
fullValue.addEventListener('close', () => {
  fullValueOpener?.focus()
  fullValueOpener = null
})

const isLong = (s: string) => s.length > CLAMP_CHARS || s.split('\n').length > CLAMP_LINES

let db: Rescued | null = null
let fileName = ''
let current: string | null = null
let urls: string[] = []
let sql: Promise<SqlJsStatic> | null = initSqlJs({ locateFile: () => wasmUrl })

const fetchBytes = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`Sample request failed: ${r.status}`)
    return r.arrayBuffer()
  })

interface Sample {
  button: HTMLButtonElement
  url: string
  name: string
  promise: Promise<ArrayBuffer> | null
}
const samples: Sample[] = [
  { button: $<HTMLButtonElement>('sample'), url: bakeryUrl, name: 'golpar-1998.mdb', promise: null },
  { button: $<HTMLButtonElement>('sample-deleted'), url: deletedUrl, name: 'ghost-jackcess.mdb', promise: null },
]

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

function download(name: string, data: Uint8Array, mime: string | null, where: string): HTMLAnchorElement {
  const a = document.createElement('a')
  a.href = blobUrl(data, mime)
  a.download = name
  a.textContent = `Download ${name}`
  // The visible text comes first. The place keeps the name unique across rows and across both grids.
  a.setAttribute('aria-label', `Download ${name}, ${where}`)
  return a
}

function oleCell(value: Uint8Array, table: string, column: string, row: number): Node {
  const ole = unwrapOle(value)
  const box = document.createElement('div')
  const where = `table ${table}, row ${row}, column ${column}`
  if (ole.kind === 'link') {
    box.textContent = `Linked file: ${ole.link}`
  } else if (ole.kind === 'image' && THUMBNAIL.has(ole.ext)) {
    const img = document.createElement('img')
    img.src = blobUrl(ole.data, ole.mime)
    img.alt = `Picture in table ${table}, row ${row}, column ${column}`
    box.append(img)
  } else if (ole.kind === 'bin') {
    box.textContent = `OLE object (${value.length} bytes) `
    box.append(download(`object.bin`, ole.data, null, where))
  } else {
    box.append(download(ole.name ?? `object.${ole.ext}`, ole.data, ole.mime, where))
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
  gutter = false,
): HTMLTableElement {
  const table = document.createElement('table')
  if (caption) table.createCaption().textContent = caption
  const head = table.createTHead().insertRow()
  const columns = info.columns.map((c) => ({ label: db!.label(c.name, cp), type: c.type }))
  // The Deleted_Grid starts each row with a gutter cell: a section mark and the row number.
  if (gutter) {
    const th = document.createElement('th')
    th.setAttribute('scope', 'col')
    th.className = 'gutter'
    const name = document.createElement('span')
    name.className = 'visually-hidden'
    name.textContent = 'Row'
    th.append(name)
    head.append(th)
  }
  for (const c of columns) {
    const th = document.createElement('th')
    th.setAttribute('scope', 'col')
    if (NUMBER_TYPES.has(c.type)) th.className = 'num'
    th.textContent = c.label
    head.append(th)
  }
  const body = table.createTBody()
  rows.slice(0, MAX_ROWS).forEach((row, i) => {
    const tr = body.insertRow()
    if (gutter) {
      const th = document.createElement('th')
      th.setAttribute('scope', 'row')
      th.className = 'gutter'
      const mark = document.createElement('span')
      mark.setAttribute('aria-hidden', 'true')
      mark.textContent = '§'
      th.append(mark, ` ${i + 1}`)
      tr.append(th)
    }
    for (const c of columns) {
      const td = tr.insertCell()
      td.setAttribute('dir', 'auto')
      if (NUMBER_TYPES.has(c.type)) td.className = 'num'
      const value = cellValue(row[c.label], c.type, tableLabel, c.label, i + 1)
      if ((c.type === 'text' || c.type === 'memo') && typeof value === 'string' && isLong(value)) {
        const clamp = document.createElement('div')
        clamp.className = 'clamp'
        clamp.textContent = value
        const more = document.createElement('button')
        more.type = 'button'
        more.className = 'secondary more'
        more.textContent = 'Show all'
        const rowName = gutter ? 'deleted row' : 'row'
        const name = `Show all, ${c.label} ${rowName} ${i + 1}`
        more.setAttribute('aria-label', name)
        more.addEventListener('click', () => openFullValue(more, `${c.label}, ${rowName} ${i + 1}`, value))
        td.append(clamp, more)
      } else {
        td.append(value)
      }
    }
  })
  return table
}

function clearGhosts() {
  ghostNote.hidden = true
  ghostNote.textContent = ''
  ghostGrid.replaceChildren()
  ghostGrid.hidden = true
  ghostSummary.hidden = true
  ghostSummaryText.textContent = ''
  ghostJump.hidden = true
}

// The first table shown after opening is one with deleted rows, since that is what most users came for.
function deletedCount(opened: Rescued, name: string, cp: number): number {
  try {
    return opened.ghosts(name, cp).deleted
  } catch {
    return 0
  }
}

function showTable(name: string): boolean {
  if (!db) return false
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
    limit.hidden = true
    say(messageOf(e), true)
    return false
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
  limit.hidden = !limit.textContent

  grid.replaceChildren(buildGrid(rows, info, cp, tableLabel))

  clearGhosts()
  if (ghosts.deleted > 0) {
    ghostNote.textContent = `${ghosts.rows.length} of ${ghosts.deleted} deleted rows can be read.`
    ghostNote.hidden = false
    ghostSummaryText.textContent = ghostNote.textContent
    ghostSummary.hidden = false
    ghostJump.hidden = false
    ghostGrid.hidden = false
    ghostGrid.replaceChildren(
      buildGrid(ghosts.rows, info, cp, `${tableLabel} (deleted)`, `Deleted rows: ${ghosts.rows.length} recovered`, true),
    )
  }
  return true
}

function showTableList() {
  if (!db) return
  const cp = Number(select.value)
  tableList.replaceChildren(
    ...db.tables.map((t) => {
      const li = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'secondary tab'
      button.dataset.table = t.name
      button.setAttribute('aria-pressed', String(t.name === current))
      button.textContent = `${db!.label(t.name, cp)} `
      const count = document.createElement('span')
      count.className = 'count'
      count.textContent = String(t.rowCount)
      button.append(count)
      button.addEventListener('click', () => showTable(t.name))
      li.append(button)
      return li
    }),
  )
  linked.textContent = db.skippedLinked
    ? `${db.skippedLinked} linked ${db.skippedLinked === 1 ? 'table was' : 'tables were'} left out.`
    : ''
  linked.hidden = !linked.textContent
}

// sample is set only for the bundled samples, so a visitor's file with the same name is not mistaken for one.
async function openFile(file: File, sample: Sample | null = null) {
  say('Opening the file.')
  progress.hidden = false
  try {
    const opened = openDatabase(new Uint8Array(await file.arrayBuffer()))
    const fromHeader = CODE_PAGES.some((c) => c.cp === opened.codePageFromHeader)
    const cp = fromHeader ? opened.codePageFromHeader : 1252
    if (opened.jet3) await loadTable(cp)

    // Read before hiding anything: a browser drops focus from a control the moment it is hidden.
    const active = document.activeElement
    releaseUrls()
    db = opened
    fileName = file.name
    nextDeleted.hidden = sample !== samples[0]
    fileNameEl.textContent = file.name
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
    limit.hidden = true
    showTableList()
    // With no user table the Work_Area still offers export and opening another file.
    empty.textContent = 'This database has no tables.'
    empty.hidden = opened.tables.length > 0
    work.hidden = false
    const lostFocus = !!active && ((active === nextDeleted && nextDeleted.hidden) || firstScreen.some((el) => el.contains(active)))
    for (const el of firstScreen) el.hidden = true
    const first = opened.tables.find((t) => deletedCount(opened, t.name, cp) > 0) ?? opened.tables[0]
    const n = opened.tables.length
    // The password note is a fixed message and wins over the opened announcement.
    if (!first || showTable(first.name))
      say(opened.hasPassword ? PASSWORD_NOTE : `Opened ${file.name}. ${n} ${n === 1 ? 'table' : 'tables'}.`)
    if (lostFocus) {
      const tab = [...tableList.querySelectorAll('button')].find((b) => b.dataset.table === current)
      ;(tab ?? openAnother).focus()
    }
  } catch (e) {
    say(messageOf(e), true)
  } finally {
    progress.hidden = true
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

// The preloaded sample is used when it arrived. A failed preload, or a preload that fails now,
// gets one more request before the user is told.
async function trySample(sample: Sample) {
  const pending = sample.promise
  let bytes: ArrayBuffer | null = null
  try {
    bytes = await (pending ?? fetchBytes(sample.url))
  } catch {
    if (pending) {
      try {
        bytes = await fetchBytes(sample.url)
      } catch {
        // Reported below.
      }
    }
  }
  if (!bytes) {
    sample.promise = null
    say('The sample file could not be loaded.', true)
    return
  }
  sample.promise = Promise.resolve(bytes)
  await openFile(new File([bytes], sample.name), sample)
}

for (const sample of samples) sample.button.addEventListener('click', () => void trySample(sample))
nextDeleted.addEventListener('click', () => void trySample(samples[1]))
openAnother.addEventListener('click', () => fileInput.click())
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
// While a file is open, a .mdb dropped anywhere on the page opens. A drop on #drop is already
// handled there and has its default prevented, so it is skipped here.
const isMdb = (f: File | undefined): f is File => !!f && /\.mdb$/i.test(f.name)
document.addEventListener('dragover', (e) => {
  if (!db || e.defaultPrevented) return
  e.preventDefault()
  work.classList.add('over')
})
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) work.classList.remove('over')
})
document.addEventListener('drop', (e) => {
  work.classList.remove('over')
  if (!db || e.defaultPrevented) return
  e.preventDefault()
  const file = e.dataTransfer?.files[0]
  if (isMdb(file)) void openFile(file)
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
for (const sample of samples) {
  const preload = fetchBytes(sample.url)
  sample.promise = preload
  preload.catch(() => {
    if (sample.promise === preload) sample.promise = null
  })
}
