import { expect, it, vi } from 'vitest'

// A bare-bones DOM, just enough for main.ts to run in Node.
class El {
  children: El[] = []
  listeners: Record<string, (e?: unknown) => void> = {}
  dataset: Record<string, string> = {}
  textContent = ''
  texts: string[] = []
  hidden = false
  value = ''
  disabled = false
  files: unknown[] = []
  classList = { toggle() {}, add() {}, remove() {} }
  addEventListener(type: string, fn: (e?: unknown) => void) {
    this.listeners[type] = fn
  }
  setAttribute() {}
  querySelectorAll() {
    return this.children
  }
  add() {}
  append(...n: El[]) {
    this.children.push(...n.filter((x) => x instanceof El))
    this.texts.push(...n.filter((x): x is never => typeof x === 'string'))
  }
  replaceChildren(...n: El[]) {
    this.children = []
    this.append(...n)
  }
  insertRow() {
    const row = new El()
    this.children.push(row)
    return row
  }
  insertCell() {
    const cell = new El()
    this.children.push(cell)
    return cell
  }
  createTHead() {
    return new El()
  }
  createTBody() {
    return this
  }
}

const elements = new Map<string, El>()
vi.stubGlobal('document', {
  getElementById: (id: string) => elements.get(id) ?? elements.set(id, new El()).get(id)!,
  createElement: () => new El(),
  addEventListener() {},
})
vi.stubGlobal('Option', class {})

const ROWS = 250
vi.mock('sql.js', () => ({ default: async () => ({}) }))
vi.mock('../src/read', () => ({
  PASSWORD_NOTE: '',
  openDatabase: () => ({
    jet3: false,
    hasPassword: false,
    codePageFromHeader: 1252,
    skippedLinked: 0,
    tables: [
      {
        name: 'T',
        rowCount: ROWS,
        columns: [
          { name: 'A', type: 'text' },
          { name: 'B', type: 'boolean' },
        ],
      },
    ],
    label: (s: string) => s,
    rows: () => Array.from({ length: ROWS }, (_, i) => ({ A: `row ${i}`, B: i === 0 })),
  }),
}))

async function openFirstTable() {
  await import('../src/main')
  const file = { name: 'a.mdb', arrayBuffer: async () => new ArrayBuffer(0) }
  const input = elements.get('file')!
  input.files = [file]
  input.listeners.change()
  await new Promise((r) => setTimeout(r, 0))
  elements.get('tables')!.children[0].children[0].listeners.click()
  return elements.get('grid')!.children[0]
}

it('reveals the workspace when a database opens', async () => {
  const work = document.getElementById('work') as unknown as El
  work.hidden = true
  await openFirstTable()
  expect(work.hidden).toBe(false)
})

it('shows 200 rows of a longer table and says so', async () => {
  const table = await openFirstTable()
  expect(table.children).toHaveLength(200)
  expect(elements.get('limit')!.textContent).toBe('Only the first 200 of 250 rows are shown.')
})

it('locks the code page selector for a Jet 4 file', async () => {
  await openFirstTable()
  const select = elements.get('codepage')!
  expect(select.disabled).toBe(true)
  expect(select.value).toBe('1252')
})

it('shows true as Yes and false as No', async () => {
  const body = await openFirstTable()
  expect(body.children[0].children[1].texts).toEqual(['Yes'])
  expect(body.children[1].children[1].texts).toEqual(['No'])
})